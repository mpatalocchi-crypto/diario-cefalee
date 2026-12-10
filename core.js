// Dati, salvataggio e regole di compilazione della scheda
(function () {
  const pad = n => String(n).padStart(2, "0");
  const U = {
    pad,
    esc: s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])),
    // Le date sono salvate come ora locale "YYYY-MM-DDTHH:MM", senza fuso orario
    toISO: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`,
    fromISO: s => { const [a, b = "00:00"] = s.split("T"); const [y, m, d] = a.split("-").map(Number); const [h, mi] = b.split(":").map(Number); return new Date(y, m - 1, d, h, mi); },
    dayKey: d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    fromDayKey: k => { const [y, m, d] = k.split("-").map(Number); return new Date(y, m - 1, d); },
    hm: d => `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    dm: d => `${d.getDate()}/${d.getMonth() + 1}`,
    dmy: d => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`,
    now: () => { const d = new Date(); d.setSeconds(0, 0); return d; },
    id: () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
    durata: ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)} h ${pad(m % 60)} min`; },
    MESI: ["Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno", "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"],
    GIORNI_SETT: ["domenica", "lunedì", "martedì", "mercoledì", "giovedì", "venerdì", "sabato"],
    SINTOMI: [["nausea", "Nausea"], ["vomito", "Vomito"], ["luce", "Luce"], ["rumori", "Rumori"], ["odori", "Odori"], ["movimento", "Movimento"]],
    LATI: [["D", "Destro"], ["S", "Sinistro"], ["E", "Entrambi"]],
    TIPI: [["P", "Pulsante"], ["C", "Costrittivo"], ["A", "Altro"]]
  };

  // ---------- Salvataggio su IndexedDB ----------
  const DB = {
    _db: null,
    open() {
      if (this._db) return Promise.resolve(this._db);
      return new Promise((res, rej) => {
        const r = indexedDB.open("diario-cefalee", 1);
        r.onupgradeneeded = () => r.result.createObjectStore("kv");
        r.onsuccess = () => { this._db = r.result; res(r.result); };
        r.onerror = () => rej(r.error);
      });
    },
    async get(k) {
      const db = await this.open();
      return new Promise((res, rej) => { const q = db.transaction("kv").objectStore("kv").get(k); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); });
    },
    async set(k, v) {
      const db = await this.open();
      return new Promise((res, rej) => { const t = db.transaction("kv", "readwrite"); t.objectStore("kv").put(v, k); t.oncomplete = () => res(); t.onerror = () => rej(t.error); });
    }
  };

  const vuoto = () => ({
    v: 1,
    profilo: { nome: "", cognome: "", nascita: "" },
    farmaci: [],      // {id, nome, sigla, dose}
    attacchi: [],     // {id, inizio, fine|null, lato, tipo, sintomi[], note, modificato}
    assunzioni: [],   // {id, farmacoId, quando, attaccoId|null}
    giorni: {},       // "YYYY-MM-DD": {M:bool, P:bool}
    meta: { avviato: false, ultimoControllo: null, dropbox: null, ultimoBackup: null, backupInSospeso: false }
  });

  const Store = {
    state: vuoto(),
    async load() {
      const s = await DB.get("state");
      if (s) this.state = Object.assign(vuoto(), s, { meta: Object.assign(vuoto().meta, s.meta || {}) });
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
      return this.state;
    },
    // silenzioso: salva solo lo stato tecnico (es. esito del backup) senza avviare un nuovo backup
    async save(silenzioso) {
      await DB.set("state", this.state);
      if (!silenzioso) document.dispatchEvent(new CustomEvent("salvato"));
    },
    replace(nuovo) { this.state = Object.assign(vuoto(), nuovo, { meta: Object.assign(vuoto().meta, this.state.meta) }); },
    datiBackup() { const { meta, ...dati } = this.state; return dati; },
    attaccoAperto() { return this.state.attacchi.find(a => !a.fine) || null; },
    farmaco(id) { return this.state.farmaci.find(f => f.id === id); },
    dosiDi(attaccoId) { return this.state.assunzioni.filter(x => x.attaccoId === attaccoId).sort((a, b) => a.quando.localeCompare(b.quando)); }
  };

  // ---------- Regole di conversione dati -> scheda (documento di progetto) ----------
  const rigaOra = h => (h === 0 ? 24 : h); // regola 1

  function giorniAttacco(a, stampa) {
    const fine = a.fine ? U.fromISO(a.fine) : stampa; // regola 3
    const out = [];
    const d = U.fromISO(a.inizio); d.setHours(0, 0, 0, 0);
    while (d <= fine) { out.push(U.dayKey(d)); d.setDate(d.getDate() + 1); }
    return out;
  }

  function compila(st, stampa) {
    const celle = {};
    const g = k => (celle[k] = celle[k] || { ore: new Set(), lati: [], tipi: [], sintomi: new Set(), dosi: [] });
    for (const a of st.attacchi) {
      const fine = a.fine ? U.fromISO(a.fine) : stampa;
      const t = U.fromISO(a.inizio); t.setMinutes(0, 0, 0);
      while (t < fine) { g(U.dayKey(t)).ore.add(rigaOra(t.getHours())); t.setHours(t.getHours() + 1); }
      for (const k of giorniAttacco(a, stampa)) { // regola 2
        const c = g(k);
        if ((a.lato === "D" || a.lato === "S") && !c.lati.includes(a.lato)) c.lati.push(a.lato); // regola 5
        if (a.tipo && !c.tipi.includes(a.tipo)) c.tipi.push(a.tipo);
        (a.sintomi || []).forEach(s => c.sintomi.add(s));
      }
    }
    for (const x of [...st.assunzioni].sort((a, b) => a.quando.localeCompare(b.quando))) g(x.quando.slice(0, 10)).dosi.push(x);
    return celle;
  }

  // Riquadro Note di una pagina mensile (regole 3, 6, 11)
  function noteMese(st, anno, mese, dal, al, stampa) {
    const inPeriodo = k => k >= dal && k <= al && Number(k.slice(0, 4)) === anno && Number(k.slice(5, 7)) === mese;
    const righe = [];
    const perGiorno = {};
    for (const x of [...st.assunzioni].sort((a, b) => a.quando.localeCompare(b.quando))) {
      const k = x.quando.slice(0, 10);
      if (inPeriodo(k)) (perGiorno[k] = perGiorno[k] || []).push(x);
    }
    for (const k of Object.keys(perGiorno).sort()) {
      const dosi = perGiorno[k];
      if (dosi.length < 2) continue;
      const d = U.fromDayKey(k);
      const orari = dosi.map(x => `${(Store.farmaco(x.farmacoId) || {}).sigla || "?"} ${x.quando.slice(11, 16)}`).join(", ");
      const att = st.attacchi.find(a => a.id === dosi[dosi.length - 1].attaccoId);
      const fine = att ? (att.fine ? `fine attacco ${att.fine.slice(11, 16)}` : "attacco in corso") : "senza attacco collegato";
      righe.push(`*${U.dm(d)}: ${orari} · ${fine}`);
    }
    for (const a of st.attacchi) {
      if (a.fine) continue;
      const k = a.inizio.slice(0, 10);
      if (inPeriodo(k)) righe.push(`${U.dm(U.fromDayKey(k))} attacco in corso dalle ${a.inizio.slice(11, 16)}, segnato fino alla stampa (${U.hm(stampa)})`);
    }
    for (const a of [...st.attacchi].sort((a, b) => a.inizio.localeCompare(b.inizio))) {
      if (!a.note) continue;
      const ds = giorniAttacco(a, stampa).filter(inPeriodo);
      if (!ds.length) continue;
      const p = U.fromDayKey(ds[0]), u = U.fromDayKey(ds[ds.length - 1]);
      const et = ds.length === 1 ? U.dm(p) : `${p.getDate()}-${U.dm(u)}`;
      righe.push(`${et}: ${a.note}`);
    }
    return righe;
  }

  window.U = U; window.Store = Store; window.Regole = { compila, noteMese, giorniAttacco };
})();
