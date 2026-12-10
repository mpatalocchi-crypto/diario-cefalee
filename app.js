// Interfaccia della web app
(function () {
  const A = document.getElementById("app");
  const st = () => Store.state;
  let view = { name: "home", p: {} }, stack = [], draft = null, modale = null;

  // ---------- Icone ----------
  const I = {
    back: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#1C1B1A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    gear: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#1C1B1A" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>',
    plus: '<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg>',
    out: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg>',
    pill: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2F3E9E" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="9" width="18" height="7" rx="3.5" transform="rotate(-35 12 12.5)"/><path d="M9.5 8.5l5 7"/></svg>',
    cal: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2F3E9E" stroke-width="1.8" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>',
    next: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#8A867E" stroke-width="2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>',
    prev: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1C1B1A" stroke-width="2" stroke-linecap="round"><path d="M15 5l-7 7 7 7"/></svg>',
    nextd: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1C1B1A" stroke-width="2" stroke-linecap="round"><path d="M9 5l7 7-7 7"/></svg>'
  };
  const e = U.esc;

  // ---------- Navigazione ----------
  function go(name, p = {}) { stack.push(view); view = { name, p }; draft = null; render(); window.scrollTo(0, 0); }
  function sostituisci(name, p = {}) { view = { name, p }; draft = null; render(); window.scrollTo(0, 0); }
  function indietro() { view = stack.pop() || { name: "home", p: {} }; draft = null; render(); window.scrollTo(0, 0); }
  function home() { stack = []; view = { name: "home", p: {} }; draft = null; render(); window.scrollTo(0, 0); }
  function toast(msg) { const t = document.createElement("div"); t.className = "toast"; t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 2600); }
  const testa = (titolo, extra = "") => `<div class="top"><div style="display:flex;align-items:center;gap:2px;min-width:0"><button class="back" data-a="back" aria-label="Indietro">${I.back}</button><h1>${titolo}</h1></div>${extra}</div>`;
  const chip = (on, a, v, label, extra = "") => `<button class="chip${on ? " on" : ""}" data-a="${a}" data-v="${v}" ${extra} aria-pressed="${on}">${label}</button>`;

  // ---------- Formati ----------
  function quandoTesto(iso) {
    const d = U.fromISO(iso), oggi = new Date(); oggi.setHours(0, 0, 0, 0);
    const g = new Date(d); g.setHours(0, 0, 0, 0);
    const diff = Math.round((oggi - g) / 86400000);
    const giorno = diff === 0 ? "oggi" : diff === 1 ? "ieri" : `il ${U.dm(d)}`;
    return `${giorno} alle ${U.hm(d)}`;
  }
  function periodoTesto(a) {
    const i = U.fromISO(a.inizio);
    if (!a.fine) return `${U.dm(i)} · dalle ${U.hm(i)} · in corso`;
    const f = U.fromISO(a.fine);
    const stesso = U.dayKey(i) === U.dayKey(f);
    return stesso ? `${U.dm(i)} · ${U.hm(i)} – ${U.hm(f)}` : `${i.getDate()}–${U.dm(f)} · ${U.hm(i)} – ${U.hm(f)}`;
  }
  const nomeLato = v => (U.LATI.find(x => x[0] === v) || [])[1] || "";
  const nomeTipo = v => (U.TIPI.find(x => x[0] === v) || [])[1] || "";
  const nomeSint = v => (U.SINTOMI.find(x => x[0] === v) || [])[1] || v;

  // ---------- Schermate ----------
  const V = {};
  // Se l'elemento da mostrare non esiste più (es. eliminato), torna alla schermata precedente
  function ripiega() { view = stack.pop() || { name: "home", p: {} }; draft = null; return (V[view.name] || V.home)(); }

  V.home = () => {
    if (!st().meta.avviato) return V.primo();
    const ap = Store.attaccoAperto(), oggi = new Date(), ko = U.dayKey(oggi), g = st().giorni[ko] || {};
    const titolo = `${U.GIORNI_SETT[oggi.getDay()][0].toUpperCase() + U.GIORNI_SETT[oggi.getDay()].slice(1)} ${oggi.getDate()} ${U.MESI[oggi.getMonth()].toLowerCase()}`;
    let h = `<div class="top"><div><div class="sub">${titolo}</div><h1>Diario cefalee</h1></div><button class="iconbtn" data-a="go" data-v="profilo" aria-label="Profilo">${I.gear}</button></div><div class="wrap">`;
    if (ap) {
      const dosi = Store.dosiDi(ap.id);
      h += `<div class="banner"><span class="t">Emicrania in corso</span><span class="d" id="durata">${U.durata(Date.now() - U.fromISO(ap.inizio))}</span>
        <span style="font-size:14px;color:#5C4A3A">Iniziata ${quandoTesto(ap.inizio)} · <button class="link" style="padding:0" data-a="go" data-v="modifica" data-id="${ap.id}">modifica</button></span></div>
        <button class="btn" style="min-height:68px" data-a="go" data-v="dose" data-att="${ap.id}">${I.plus}Aggiungi farmaco</button>
        <button class="btn out" style="min-height:68px" data-a="go" data-v="chiusura" data-id="${ap.id}">${I.check}Fine attacco</button>
        <div class="card"><h2>Farmaci presi in questo attacco</h2>${dosi.length ? dosi.map(x => { const f = Store.farmaco(x.farmacoId) || {}; return `<div class="row"><div style="display:flex;align-items:center;gap:10px"><span class="sig">${e(f.sigla)}</span><span>${e(f.nome)} ${e(f.dose)}</span></div><b>${x.quando.slice(11, 16)}</b></div>`; }).join("") : '<span class="muted">Nessuno per ora.</span>'}
        <span class="faint">Le domande della scheda arrivano con "Fine attacco".</span></div>`;
    } else {
      h += `<button class="big" data-a="inizio">${I.plus.replace('width="24" height="24"', 'width="40" height="40"')}<b>Inizio attacco</b><span>Registra l'ora adesso</span></button>
        <button class="link" style="align-self:center" data-a="go" data-v="modifica">Inserisci un attacco passato</button>`;
    }
    h += `<div class="card"><div class="row"><h2>Segna giorno · oggi</h2><button class="link" style="padding:4px 0" data-a="go" data-v="giorni">Altro giorno ›</button></div>
      <div class="grid2">${chip(g.M, "mp", "M", "M · Mestruazione", `data-k="${ko}"`)}${chip(g.P, "mp", "P", "P · Pillola", `data-k="${ko}"`)}</div></div>`;
    const celle = Regole.compila(st(), U.now()), pref = ko.slice(0, 7);
    let gd = 0, gf = 0, dosiTot = 0;
    for (const [k, c] of Object.entries(celle)) if (k.startsWith(pref)) { if (c.ore.size) gd++; if (c.dosi.length) gf++; dosiTot += c.dosi.length; }
    h += `<div class="card"><h2>${U.MESI[oggi.getMonth()]} finora</h2><div class="stats"><div><b>${gd}</b><span>giorni con dolore</span></div><div><b>${gf}</b><span>giorni con farmaci</span></div><div><b>${dosiTot}</b><span>dosi totali</span></div></div></div>
      <button class="btn sec" data-a="go" data-v="esporta">${I.out}Esporta i dati</button>
      <span class="faint" style="text-align:center">Versione ${CONFIG.versione}</span></div>`;
    return h;
  };

  V.dose = () => {
    const p = view.p, fs = st().farmaci;
    if (!draft) {
      const ultima = [...st().assunzioni].sort((a, b) => b.quando.localeCompare(a.quando))[0];
      draft = { farmacoId: (ultima && ultima.farmacoId) || (fs[0] && fs[0].id) || "__new", modo: "adesso", ora: U.toISO(U.now()), nome: "", sigla: "", dose: "" };
      if (!fs.length) draft.farmacoId = "__new";
    }
    const nuovo = draft.farmacoId === "__new";
    let h = testa("Aggiungi farmaco") + `<div class="wrap">
      <label class="f"><span class="lbl" style="color:var(--ink)">Farmaco</span>
      <select class="in" data-b="farmacoId" data-r="1">${fs.map(f => `<option value="${f.id}"${f.id === draft.farmacoId ? " selected" : ""}>${e(f.nome)} ${e(f.dose)} (${e(f.sigla)})</option>`).join("")}<option value="__new"${nuovo ? " selected" : ""}>+ Nuovo farmaco…</option></select></label>`;
    if (nuovo) h += formFarmaco();
    else h += `<span class="muted">La lettera tra parentesi è la sigla stampata sulla scheda.</span>`;
    h += `<div class="lbl">Quando l'ha preso</div><div class="grid2">${chip(draft.modo === "adesso", "modo", "adesso", `Adesso · ${U.hm(new Date())}`)}${chip(draft.modo === "altra", "modo", "altra", "Altra ora")}</div>`;
    if (draft.modo === "altra") h += `<input class="in" type="datetime-local" data-b="ora" value="${draft.ora}" aria-label="Data e ora della dose">`;
    h += `<p class="err" id="err"></p><button class="btn" data-a="salvaDose">Salva</button></div>`;
    return h;
  };

  function formFarmaco() {
    return `<div class="card"><h2>Nuovo farmaco</h2>
      <label class="f">Nome<input class="in" data-b="nome" value="${e(draft.nome)}" placeholder="Es. Brufen" autocomplete="off"></label>
      <div class="grid2"><label class="f">Sigla sulla scheda<input class="in" data-b="sigla" value="${e(draft.sigla)}" placeholder="B" maxlength="3" autocomplete="off"></label>
      <label class="f">Dose e forma<input class="in" data-b="dose" value="${e(draft.dose)}" placeholder="600 mg, compressa" autocomplete="off"></label></div>
      <span class="faint">Un dosaggio diverso dello stesso farmaco va inserito come farmaco nuovo, con un'altra sigla.</span></div>`;
  }

  function validaFarmaco(nome, sigla, escludiId) {
    if (!nome.trim() || !sigla.trim()) return "Inserisci nome e sigla del farmaco.";
    const s = sigla.trim().toUpperCase();
    if (st().farmaci.some(f => f.id !== escludiId && f.sigla.toUpperCase() === s)) return `La sigla ${s} è già usata da un altro farmaco.`;
    return "";
  }

  V.chiusura = () => {
    const a = st().attacchi.find(x => x.id === view.p.id);
    if (!a) return ripiega();
    if (!draft) draft = { modo: view.p.fine ? "altra" : "adesso", fine: view.p.fine || U.toISO(U.now()), lato: a.lato || "", tipo: a.tipo || "", sintomi: [...(a.sintomi || [])], note: a.note || "" };
    let h = testa("Fine attacco") + `<div class="wrap"><span class="muted">Iniziato ${quandoTesto(a.inizio)}</span>
      <div class="lbl">Finito alle</div><div class="grid2">${chip(draft.modo === "adesso", "modo", "adesso", `Adesso · ${U.hm(new Date())}`)}${chip(draft.modo === "altra", "modo", "altra", "Altra ora")}</div>`;
    if (draft.modo === "altra") h += `<input class="in" type="datetime-local" data-b="fine" value="${draft.fine}" aria-label="Data e ora di fine">`;
    h += domande() + `<p class="err" id="err"></p><button class="btn" data-a="salvaChiusura">Salva attacco</button></div>`;
    return h;
  };

  function domande() {
    return `<div class="lbl">Dolore da un solo lato?</div><div class="grid3">${U.LATI.map(([v, l]) => chip(draft.lato === v, "lato", v, l)).join("")}</div>
      <div class="lbl">Sintomi associati</div><div class="grid3">${U.SINTOMI.map(([v, l]) => chip(draft.sintomi.includes(v), "sint", v, v === "movimento" ? "Peggiora col movimento" : l, 'style="font-size:14px"')).join("")}</div>
      <div class="lbl">Tipo di dolore</div><div class="grid3">${U.TIPI.map(([v, l]) => chip(draft.tipo === v, "tipo", v, l)).join("")}</div>
      <label class="f"><span class="lbl" style="color:var(--ink)">Note <span style="font-weight:400;color:var(--muted)">(stampate nel riquadro Note)</span></span><input class="in" data-b="note" value="${e(draft.note)}" placeholder="Es. dormito poco"></label>`;
  }

  V.modifica = () => {
    const id = view.p.id, a = id ? st().attacchi.find(x => x.id === id) : null;
    if (id && !a) return ripiega();
    if (!draft) {
      const n = U.now();
      draft = a ? { inizio: a.inizio, fine: a.fine || "", lato: a.lato || "", tipo: a.tipo || "", sintomi: [...(a.sintomi || [])], note: a.note || "" }
        : { inizio: U.toISO(new Date(n.getTime() - 2 * 3600000)), fine: U.toISO(n), lato: "", tipo: "", sintomi: [], note: "" };
    }
    let h = testa(a ? "Modifica attacco" : "Attacco passato", a ? '<button class="link danger" data-a="eliminaAttacco">Elimina</button>' : "") + `<div class="wrap">
      <div class="grid2"><label class="f">Inizio<input class="in" type="datetime-local" data-b="inizio" value="${draft.inizio}"></label>
      <label class="f">Fine${a && !a.fine ? " (vuota = in corso)" : ""}<input class="in" type="datetime-local" data-b="fine" value="${draft.fine}"></label></div>` + domande();
    if (a) {
      const dosi = Store.dosiDi(a.id);
      h += `<div class="card"><div class="row"><h2>Farmaci presi</h2><button class="link" data-a="go" data-v="dose" data-att="${a.id}">+ Aggiungi</button></div>
        ${dosi.length ? dosi.map(x => { const f = Store.farmaco(x.farmacoId) || {}; const d = U.fromISO(x.quando); return `<div class="row"><span><b style="color:var(--acc)">${e(f.sigla)}</b> ${e(f.nome)} ${e(f.dose)}</span><span style="display:flex;align-items:center;gap:4px">${U.dm(d)} ${U.hm(d)}<button class="link danger" style="padding:8px" data-a="eliminaDose" data-id="${x.id}" aria-label="Elimina dose">✕</button></span></div>`; }).join("") : '<span class="muted">Nessun farmaco.</span>'}</div>
        <span class="faint">Ultima modifica: ${a.modificato ? U.dmy(U.fromISO(a.modificato)) + " alle " + a.modificato.slice(11, 16) : "-"}</span>`;
    } else h += `<span class="faint">Dopo il salvataggio potrai aggiungere i farmaci presi.</span>`;
    h += `<p class="err" id="err"></p><button class="btn" data-a="salvaModifica">${a ? "Salva modifiche" : "Salva attacco"}</button></div>`;
    return h;
  };

  V.storico = () => {
    const m = view.p.m || U.dayKey(new Date()).slice(0, 7);
    const [y, mm] = m.split("-").map(Number);
    const att = st().attacchi.filter(a => a.inizio.startsWith(m) || (a.fine && a.fine.startsWith(m))).sort((a, b) => b.inizio.localeCompare(a.inizio));
    const giorni = Object.keys(st().giorni).filter(k => k.startsWith(m) && (st().giorni[k].M || st().giorni[k].P)).sort().reverse();
    const sposta = d => { const x = new Date(y, mm - 1 + d, 1); return U.dayKey(x).slice(0, 7); };
    let h = testa("Storico", '<button class="btn sec small" style="width:auto" data-a="go" data-v="modifica">+ Attacco passato</button>') + `<div class="wrap">
      <div class="row"><button class="back" style="margin:0" data-a="mese" data-v="${sposta(-1)}" aria-label="Mese precedente">${I.prev}</button><b>${U.MESI[mm - 1]} ${y}</b><button class="back" style="margin:0" data-a="mese" data-v="${sposta(1)}" aria-label="Mese successivo">${I.nextd}</button></div>`;
    if (!att.length && !giorni.length) h += '<span class="muted" style="text-align:center">Nessun dato in questo mese.</span>';
    for (const a of att) {
      const dosi = Store.dosiDi(a.id);
      const dur = a.fine ? U.durata(U.fromISO(a.fine) - U.fromISO(a.inizio)).replace(" min", "") : "in corso";
      const det = [nomeLato(a.lato), nomeTipo(a.tipo), (a.sintomi || []).map(nomeSint).join(", ")].filter(Boolean).join(" · ") || "Domande non compilate";
      h += `<button class="item" data-a="go" data-v="modifica" data-id="${a.id}"><div class="row" style="align-items:baseline"><b style="font-size:16px">${periodoTesto(a)}</b><span class="muted">${dur}</span></div>
        <span style="font-size:14px;color:#4A4742">${e(det)}</span>${dosi.length ? `<div class="tags">${dosi.map(x => `<span class="tag">${e((Store.farmaco(x.farmacoId) || {}).sigla)} ${x.quando.slice(11, 16)}</span>`).join("")}</div>` : ""}
        ${a.note ? `<span class="muted">${e(a.note)}</span>` : ""}<span class="faint">Modificato il ${a.modificato ? U.dm(U.fromISO(a.modificato)) + " alle " + a.modificato.slice(11, 16) : "-"}</span></button>`;
    }
    for (const k of giorni) { const g = st().giorni[k]; h += `<button class="item" data-a="go" data-v="giorni" data-k="${k}"><div class="row"><span>${U.dmy(U.fromDayKey(k))}</span><b style="color:var(--acc)">${[g.M ? "M" : "", g.P ? "P" : ""].filter(Boolean).join(" · ")}</b></div></button>`; }
    return h + "</div>";
  };

  V.farmaci = () => {
    if (!draft) draft = { edit: null, nome: "", sigla: "", dose: "" };
    let h = testa("Farmaci") + '<div class="wrap">';
    if (!st().farmaci.length) h += '<span class="muted">Nessun farmaco salvato. Aggiungine uno qui sotto o durante un attacco.</span>';
    for (const f of st().farmaci) {
      if (draft.edit === f.id) h += `<div class="card"><h2>Correggi farmaco</h2>${campiFarmaco()}<p class="err" id="err"></p><div class="grid2"><button class="btn sec small" data-a="annullaFarmaco">Annulla</button><button class="btn small" data-a="salvaFarmaco">Salva</button></div></div>`;
      else h += `<button class="item" style="flex-direction:row;align-items:center;gap:12px" data-a="modFarmaco" data-id="${f.id}"><span class="sig">${e(f.sigla)}</span><span style="flex:1;display:flex;flex-direction:column"><b>${e(f.nome)}</b><span class="muted">${e(f.dose)}</span></span>${I.next}</button>`;
    }
    if (!draft.edit) h += `<div class="card"><h2>Nuovo farmaco</h2>${campiFarmaco()}<span class="faint">Un dosaggio diverso va inserito come farmaco nuovo. I farmaci si possono correggere ma non eliminare.</span><p class="err" id="err"></p><button class="btn small" data-a="salvaFarmaco">Salva farmaco</button></div>`;
    return h + "</div>";
  };
  const campiFarmaco = () => `<label class="f">Nome<input class="in" data-b="nome" value="${e(draft.nome)}" placeholder="Es. Brufen" autocomplete="off"></label>
    <div class="grid2"><label class="f">Sigla sulla scheda<input class="in" data-b="sigla" value="${e(draft.sigla)}" placeholder="B" maxlength="3" autocomplete="off"></label>
    <label class="f">Dose e forma<input class="in" data-b="dose" value="${e(draft.dose)}" placeholder="600 mg, compressa" autocomplete="off"></label></div>`;

  V.giorni = () => {
    if (!draft) { const k = view.p.k || U.dayKey(new Date()); draft = { sel: k, m: k.slice(0, 7) }; }
    const [y, mm] = draft.m.split("-").map(Number);
    const primo = new Date(y, mm - 1, 1), nd = new Date(y, mm, 0).getDate(), lead = (primo.getDay() + 6) % 7, oggi = U.dayKey(new Date());
    let celle = "";
    for (let i = 0; i < lead; i++) celle += "<span></span>";
    for (let d = 1; d <= nd; d++) {
      const k = `${draft.m}-${U.pad(d)}`, g = st().giorni[k] || {};
      celle += `<button class="${k === draft.sel ? "sel" : ""}${k === oggi && k !== draft.sel ? " today" : ""}" data-a="selGiorno" data-v="${k}"><span>${d}</span><small>${[g.M ? "M" : "", g.P ? "P" : ""].filter(Boolean).join(" ")}</small></button>`;
    }
    const sp = d => U.dayKey(new Date(y, mm - 1 + d, 1)).slice(0, 7);
    const sd = U.fromDayKey(draft.sel), g = st().giorni[draft.sel] || {};
    return testa("Segna giorno") + `<div class="wrap"><span class="muted">Tocca un giorno, poi M o P. Si salva subito; un secondo tocco toglie il segno.</span>
      <div class="card"><div class="row"><button class="back" style="margin:0" data-a="meseG" data-v="${sp(-1)}" aria-label="Mese precedente">${I.prev}</button><b>${U.MESI[mm - 1]} ${y}</b><button class="back" style="margin:0" data-a="meseG" data-v="${sp(1)}" aria-label="Mese successivo">${I.nextd}</button></div>
      <div class="cal">${["L", "M", "M", "G", "V", "S", "D"].map(x => `<span class="h">${x}</span>`).join("")}${celle}</div></div>
      <div class="card"><h2>${U.GIORNI_SETT[sd.getDay()]} ${sd.getDate()} ${U.MESI[sd.getMonth()].toLowerCase()}</h2>
      <div class="grid2">${chip(g.M, "mp", "M", "M · Mestruazione", `data-k="${draft.sel}"`)}${chip(g.P, "mp", "P", "P · Pillola", `data-k="${draft.sel}"`)}</div></div></div>`;
  };

  V.esporta = () => {
    if (!draft) { const o = new Date(); draft = { dal: U.dayKey(new Date(o.getFullYear(), o.getMonth() - 1, 1)), al: U.dayKey(o), formato: "pdf" }; }
    const ok = draft.dal && draft.al && draft.dal <= draft.al;
    let riepilogo = "";
    if (ok) {
      const celle = Regole.compila(st(), U.now());
      let gd = 0, gf = 0, gm = 0;
      for (const [k, c] of Object.entries(celle)) if (k >= draft.dal && k <= draft.al) { if (c.ore.size) gd++; if (c.dosi.length) gf++; if (c.dosi.length > 1) gm++; }
      const mesi = Esporta.mesiDelPeriodo(draft.dal, draft.al);
      riepilogo = `<div class="card"><h2>Il file conterrà</h2>
        ${draft.formato === "pdf" ? `<div class="row"><span>Pagine (una per mese)</span><b>${mesi.length} · ${mesi.map(([, m]) => U.MESI[m - 1].slice(0, 3).toLowerCase()).join(", ")}</b></div>` : `<div class="row"><span>Fogli</span><b>Attacchi, Farmaci, Giorni M/P</b></div>`}
        <div class="row"><span>Giorni con dolore</span><b>${gd}</b></div><div class="row"><span>Giorni con farmaci</span><b>${gf}</b></div><div class="row"><span>Giorni con più dosi</span><b>${gm}</b></div></div>`;
    }
    return testa("Esporta i dati") + `<div class="wrap"><div class="grid2"><label class="f">Dal<input class="in" type="date" data-b="dal" data-r="1" value="${draft.dal}"></label><label class="f">Al<input class="in" type="date" data-b="al" data-r="1" value="${draft.al}"></label></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn sec small" style="width:auto" data-a="rapido" data-v="scorso">Mese scorso</button><button class="btn sec small" style="width:auto" data-a="rapido" data-v="questo">Questo mese</button><button class="btn sec small" style="width:auto" data-a="rapido" data-v="tre">Ultimi 3 mesi</button></div>
      <div class="lbl">Formato</div><div class="grid2">${chip(draft.formato === "pdf", "formato", "pdf", "<b>PDF</b><br><small>scheda per il medico</small>", 'style="min-height:62px"')}${chip(draft.formato === "xlsx", "formato", "xlsx", "<b>Excel</b><br><small>tabelle dei dati</small>", 'style="min-height:62px"')}</div>
      ${ok ? riepilogo : '<p class="err">La data di inizio deve venire prima di quella di fine.</p>'}
      <button class="btn" data-a="creaFile" ${ok ? "" : "disabled"}>${I.out}Crea file</button>
      <span class="muted" style="text-align:center">Poi Condividi: stampa, Mail, WhatsApp o File.</span></div>`;
  };

  function bloccoDropbox(primoAvvio) {
    if (!Dropbox.disponibile()) return primoAvvio ? '<span class="muted">Il backup su Dropbox non è ancora configurato in questa versione.</span>' : "";
    const m = st().meta;
    if (Dropbox.collegato()) {
      return `<div style="display:flex;align-items:center;gap:10px"><span class="dot" style="background:${m.backupInSospeso ? "var(--warn)" : "var(--ok)"}"></span><span style="font-size:14px">Collegato a Dropbox · ${m.ultimoBackup ? "ultimo salvataggio " + quandoTesto(m.ultimoBackup) : "nessun salvataggio ancora"}</span></div>
        ${m.erroreBackup ? `<span class="err">${e(m.erroreBackup)}</span>` : ""}
        ${primoAvvio ? "" : '<div class="grid2"><button class="btn sec small" data-a="ripristina">Ripristina</button><button class="btn sec small" data-a="scollega">Scollega</button></div>'}`;
    }
    return `<button class="btn sec small" data-a="collegaDropbox">Collega Dropbox</button>
      ${m.dropboxVerifier ? `<span class="muted">Autorizza su Dropbox, copia il codice che compare e incollalo qui.</span><input class="in" data-b="codice" placeholder="Codice di Dropbox" autocomplete="off"><button class="btn small" data-a="confermaDropbox">Conferma</button><p class="err" id="errDb"></p>` : ""}`;
  }

  V.profilo = () => {
    const p = st().profilo;
    if (!draft) draft = { nome: p.nome, cognome: p.cognome, nascita: p.nascita, codice: "" };
    return testa("Profilo") + `<div class="wrap"><div class="card"><h2>Dati anagrafici</h2>
      <div class="grid2"><label class="f">Nome<input class="in" data-b="nome" value="${e(draft.nome)}" autocomplete="given-name"></label><label class="f">Cognome<input class="in" data-b="cognome" value="${e(draft.cognome)}" autocomplete="family-name"></label></div>
      <label class="f">Data di nascita<input class="in" type="date" data-b="nascita" value="${e(draft.nascita)}"></label>
      <span class="muted">Vanno nell'intestazione di ogni pagina del PDF.</span><button class="btn small" data-a="salvaProfilo">Salva profilo</button></div>
      <div class="card menu" style="padding:4px 16px"><button data-a="go" data-v="farmaci"><span class="sig">${I.pill}</span><span class="t"><b>Farmaci</b><span>Elenco salvato, aggiungi o correggi</span></span>${I.next}</button><div class="sep"></div>
      <button data-a="go" data-v="storico"><span class="sig">${I.cal}</span><span class="t"><b>Storico attacchi</b><span>Attacchi passati, modificabili</span></span>${I.next}</button></div>
      <div class="card"><h2>Backup</h2>${bloccoDropbox(false)}
      <div class="grid2"><button class="btn sec small" data-a="esportaBackup">Salva file di backup</button><label class="btn sec small" style="cursor:pointer">Carica backup<input type="file" accept="application/json,.json" data-a="importa" style="display:none"></label></div>
      <span class="faint">Il file di backup serve se Dropbox non è collegato o per spostare i dati su un altro telefono.</span></div>
      <span class="faint" style="text-align:center">Versione ${CONFIG.versione}</span></div>`;
  };

  V.primo = () => {
    const p = st().profilo;
    if (!draft) draft = { nome: p.nome, cognome: p.cognome, nascita: p.nascita, codice: "" };
    const installata = window.navigator.standalone === true || matchMedia("(display-mode: standalone)").matches;
    const perm = "Notification" in window ? Notification.permission : "non disponibile";
    return `<div class="top" style="padding-top:28px"><div><h1 style="font-size:27px">Benvenuta nel Diario cefalee</h1><div class="muted" style="font-size:15px;margin-top:6px">Quattro passi, una volta sola. I dati restano su questo iPhone e sul tuo Dropbox.</div></div></div>
      <div class="wrap">
      <div class="card step"><span class="n">1</span><div class="c"><b>Aggiungi alla schermata Home</b>${installata ? '<span class="muted">Fatto: l\'app è installata.</span>' : '<span class="muted">In Safari tocca Condividi, poi "Aggiungi alla schermata Home". Poi apri sempre l\'app dall\'icona.</span>'}</div></div>
      <div class="card step"><span class="n">2</span><div class="c"><b>I tuoi dati per la scheda</b>
        <div class="grid2"><input class="in" data-b="nome" value="${e(draft.nome)}" placeholder="Nome" aria-label="Nome"><input class="in" data-b="cognome" value="${e(draft.cognome)}" placeholder="Cognome" aria-label="Cognome"></div>
        <label class="f">Data di nascita<input class="in" type="date" data-b="nascita" value="${e(draft.nascita)}"></label></div></div>
      <div class="card step"><span class="n">3</span><div class="c"><b>Numero sull'icona</b><span class="muted">Mostra sull'icona quando un attacco è aperto. Nessun messaggio.</span>
        ${perm === "granted" ? '<span class="muted">Consentito.</span>' : perm === "denied" ? '<span class="muted">Negato: si può riattivare da Impostazioni › Notifiche.</span>' : perm === "non disponibile" ? '<span class="muted">Disponibile dopo l\'installazione nella schermata Home.</span>' : '<button class="btn sec small" data-a="permesso">Consenti</button>'}</div></div>
      <div class="card step"><span class="n">4</span><div class="c"><b>Backup su Dropbox</b><span class="muted">Salva i dati dopo ogni modifica, solo nella cartella dell'app.</span>${bloccoDropbox(true)}</div></div>
      <p class="err" id="err"></p><button class="btn" data-a="inizia">Inizia</button>
      <span class="faint" style="text-align:center">I farmaci si aggiungono dopo, dal Profilo o durante un attacco.</span></div>`;
  };

  // ---------- Controllo dopo 6 ore ----------
  function controllo6h() {
    const ap = Store.attaccoAperto();
    if (!ap || modale || view.name === "chiusura") return;
    const rif = Math.max(U.fromISO(ap.inizio).getTime(), st().meta.ultimoControllo ? U.fromISO(st().meta.ultimoControllo).getTime() : 0);
    if (Date.now() - rif < CONFIG.oreControllo * 3600000) return;
    modale = { fine: U.toISO(U.now()) };
    const ore = Math.floor((Date.now() - U.fromISO(ap.inizio)) / 3600000);
    const o = document.createElement("div"); o.className = "overlay"; o.id = "modale";
    o.innerHTML = `<div class="sheet" role="dialog" aria-labelledby="q6"><h2 id="q6">L'attacco è ancora in corso?</h2><span class="muted" style="font-size:15px">Iniziato ${quandoTesto(ap.inizio)}, ${ore} ore fa.</span>
      <button class="btn" data-a="ancora">Sì, ancora in corso</button>
      <div class="card" style="gap:10px"><b>No, è finito alle</b><input class="in" type="datetime-local" id="fine6h" value="${modale.fine}"><button class="btn out small" data-a="finito6h" data-id="${ap.id}">Chiudi e rispondi alle domande</button></div></div>`;
    document.body.appendChild(o);
  }
  const chiudiModale = () => { const m = document.getElementById("modale"); if (m) m.remove(); modale = null; };

  // ---------- Azioni ----------
  const errore = (msg, id = "err") => { const el = document.getElementById(id); if (el) el.textContent = msg; else toast(msg); };
  const tocca = a => { a.modificato = U.toISO(U.now()); };
  const Act = {
    back: () => indietro(),
    go: d => go(d.v, { id: d.id, att: d.att, k: d.k }),
    mese: d => sostituisci("storico", { m: d.v }),
    meseG: d => { draft.m = d.v; render(); },
    selGiorno: d => { draft.sel = d.v; render(); },
    async inizio() {
      if (Store.attaccoAperto()) return toast("C'è già un attacco aperto.");
      const n = U.toISO(U.now());
      st().attacchi.push({ id: U.id(), inizio: n, fine: null, lato: "", tipo: "", sintomi: [], note: "", modificato: n });
      st().meta.ultimoControllo = null;
      await Store.save(); render();
    },
    async mp(d) {
      const g = st().giorni[d.k] = Object.assign({ M: false, P: false }, st().giorni[d.k]);
      g[d.v] = !g[d.v];
      if (!g.M && !g.P) delete st().giorni[d.k];
      await Store.save(); render();
    },
    modo: d => { draft.modo = d.v; render(); },
    lato: d => { draft.lato = draft.lato === d.v ? "" : d.v; render(); },
    tipo: d => { draft.tipo = draft.tipo === d.v ? "" : d.v; render(); },
    sint: d => { const i = draft.sintomi.indexOf(d.v); i >= 0 ? draft.sintomi.splice(i, 1) : draft.sintomi.push(d.v); render(); },
    async salvaDose() {
      let fid = draft.farmacoId;
      if (fid === "__new") {
        const err = validaFarmaco(draft.nome, draft.sigla, null);
        if (err) return errore(err);
        fid = U.id();
        st().farmaci.push({ id: fid, nome: draft.nome.trim(), sigla: draft.sigla.trim().toUpperCase(), dose: draft.dose.trim() });
      }
      const quando = draft.modo === "adesso" ? U.toISO(U.now()) : draft.ora;
      if (!quando) return errore("Inserisci data e ora.");
      st().assunzioni.push({ id: U.id(), farmacoId: fid, quando, attaccoId: view.p.att || null });
      const a = st().attacchi.find(x => x.id === view.p.att); if (a) tocca(a);
      await Store.save(); toast("Farmaco registrato"); indietro();
    },
    async salvaChiusura() {
      const a = st().attacchi.find(x => x.id === view.p.id);
      const fine = draft.modo === "adesso" ? U.toISO(U.now()) : draft.fine;
      if (!fine || fine < a.inizio) return errore("L'ora di fine deve venire dopo l'inizio (" + quandoTesto(a.inizio) + ").");
      Object.assign(a, { fine, lato: draft.lato, tipo: draft.tipo, sintomi: [...draft.sintomi], note: draft.note.trim() }); tocca(a);
      await Store.save(); toast("Attacco salvato"); home();
    },
    async salvaModifica() {
      const id = view.p.id;
      if (!draft.inizio) return errore("Inserisci l'inizio.");
      if (draft.fine && draft.fine < draft.inizio) return errore("La fine deve venire dopo l'inizio.");
      if (draft.fine && draft.fine > U.toISO(U.now())) return errore("La fine non può essere nel futuro.");
      if (!draft.fine) { const altro = Store.attaccoAperto(); if (altro && altro.id !== id) return errore("C'è già un attacco aperto: chiudilo prima o inserisci la fine."); }
      const dati = { inizio: draft.inizio, fine: draft.fine || null, lato: draft.lato, tipo: draft.tipo, sintomi: [...draft.sintomi], note: draft.note.trim() };
      if (id) { const a = st().attacchi.find(x => x.id === id); Object.assign(a, dati); tocca(a); await Store.save(); toast("Modifiche salvate"); indietro(); }
      else { const nid = U.id(); st().attacchi.push(Object.assign({ id: nid }, dati, { modificato: U.toISO(U.now()) })); await Store.save(); toast("Salvato: ora puoi aggiungere i farmaci"); sostituisci("modifica", { id: nid }); }
    },
    async eliminaAttacco() {
      if (!confirm("Eliminare questo attacco e i farmaci collegati?")) return;
      const id = view.p.id;
      st().attacchi = st().attacchi.filter(a => a.id !== id);
      st().assunzioni = st().assunzioni.filter(x => x.attaccoId !== id);
      await Store.save(); toast("Attacco eliminato"); indietro();
    },
    async eliminaDose(d) {
      if (!confirm("Eliminare questa dose?")) return;
      st().assunzioni = st().assunzioni.filter(x => x.id !== d.id);
      const a = st().attacchi.find(x => x.id === view.p.id); if (a) tocca(a);
      await Store.save(); render();
    },
    modFarmaco: d => { const f = Store.farmaco(d.id); draft = { edit: f.id, nome: f.nome, sigla: f.sigla, dose: f.dose }; render(); },
    annullaFarmaco: () => { draft = null; render(); },
    async salvaFarmaco() {
      const err = validaFarmaco(draft.nome, draft.sigla, draft.edit);
      if (err) return errore(err);
      const v = { nome: draft.nome.trim(), sigla: draft.sigla.trim().toUpperCase(), dose: draft.dose.trim() };
      if (draft.edit) Object.assign(Store.farmaco(draft.edit), v); else st().farmaci.push(Object.assign({ id: U.id() }, v));
      await Store.save(); toast("Farmaco salvato"); draft = null; render();
    },
    formato: d => { draft.formato = d.v; render(); },
    rapido: d => {
      const o = new Date();
      if (d.v === "scorso") { draft.dal = U.dayKey(new Date(o.getFullYear(), o.getMonth() - 1, 1)); draft.al = U.dayKey(new Date(o.getFullYear(), o.getMonth(), 0)); }
      if (d.v === "questo") { draft.dal = U.dayKey(new Date(o.getFullYear(), o.getMonth(), 1)); draft.al = U.dayKey(o); }
      if (d.v === "tre") { draft.dal = U.dayKey(new Date(o.getFullYear(), o.getMonth() - 2, 1)); draft.al = U.dayKey(o); }
      render();
    },
    async creaFile() {
      try {
        const pdf = draft.formato === "pdf";
        const blob = pdf ? Esporta.creaPDF(draft.dal, draft.al) : Esporta.creaExcel(draft.dal, draft.al);
        const nome = `Diario cefalee ${draft.dal} ${draft.al}.${pdf ? "pdf" : "xlsx"}`;
        const r = await Esporta.condividi(blob, nome);
        if (r === "scaricato") toast("File creato");
      } catch (err) { console.error(err); toast("Errore nella creazione del file: " + err.message); }
    },
    async salvaProfilo() {
      Object.assign(st().profilo, { nome: draft.nome.trim(), cognome: draft.cognome.trim(), nascita: draft.nascita });
      await Store.save(); toast("Profilo salvato");
    },
    async permesso() { try { await Notification.requestPermission(); } catch (err) {} aggiornaBadge(); render(); },
    async collegaDropbox() { await Dropbox.avvia(); render(); },
    async confermaDropbox() {
      if (!draft.codice) return errore("Incolla il codice di Dropbox.", "errDb");
      try { await Dropbox.conferma(draft.codice); toast("Dropbox collegato"); draft.codice = ""; render(); }
      catch (err) { errore(err.message, "errDb"); }
    },
    async ripristina() {
      if (!confirm("Sostituire i dati di questo telefono con quelli del backup su Dropbox?")) return;
      try { const quando = await Dropbox.ripristina(); toast("Dati ripristinati dal backup del " + (quando ? U.dmy(U.fromISO(quando)) : "")); draft = null; render(); }
      catch (err) { toast(err.message); }
    },
    async scollega() { if (confirm("Scollegare Dropbox? I backup già salvati restano su Dropbox.")) { await Dropbox.scollega(); render(); } },
    async esportaBackup() {
      const blob = new Blob([JSON.stringify({ app: "diario-cefalee", salvato: U.toISO(U.now()), dati: Store.datiBackup() }, null, 1)], { type: "application/json" });
      await Esporta.condividi(blob, `Diario cefalee backup ${U.dayKey(new Date())}.json`);
    },
    async inizia() {
      if (!draft.nome.trim() || !draft.cognome.trim()) return errore("Inserisci almeno nome e cognome: servono per la scheda.");
      Object.assign(st().profilo, { nome: draft.nome.trim(), cognome: draft.cognome.trim(), nascita: draft.nascita });
      st().meta.avviato = true;
      await Store.save(); home();
    },
    async ancora() { chiudiModale(); st().meta.ultimoControllo = U.toISO(U.now()); await Store.save(true); },
    finito6h: d => { const v = document.getElementById("fine6h").value; chiudiModale(); go("chiusura", { id: d.id, fine: v }); }
  };

  async function importa(input) {
    const f = input.files && input.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text());
      if (j.app !== "diario-cefalee" || !j.dati) throw new Error("Il file non è un backup del Diario cefalee.");
      if (!confirm(`Sostituire i dati di questo telefono con il backup del ${U.dmy(U.fromISO(j.salvato))}?`)) return;
      Store.replace(j.dati); await Store.save(); toast("Backup caricato"); draft = null; render();
    } catch (err) { toast(err.message); }
  }

  // ---------- Eventi ----------
  document.addEventListener("click", ev => {
    const el = ev.target.closest("[data-a]");
    if (!el || el.tagName === "INPUT") return;
    const fn = Act[el.dataset.a];
    if (fn) { ev.preventDefault(); fn(el.dataset, el); }
  });
  const lega = ev => {
    const el = ev.target;
    if (el.dataset && el.dataset.a === "importa" && ev.type === "change") return importa(el);
    if (!el.dataset || !el.dataset.b || !draft) return;
    draft[el.dataset.b] = el.value;
    if (el.dataset.r && ev.type === "change") render();
  };
  document.addEventListener("input", lega);
  document.addEventListener("change", lega);

  function render() {
    const fn = V[view.name] || V.home;
    A.innerHTML = fn();
    controllo6h();
  }

  function aggiornaBadge() {
    try {
      if (Store.attaccoAperto()) navigator.setAppBadge && navigator.setAppBadge(1);
      else navigator.clearAppBadge && navigator.clearAppBadge();
    } catch (err) {}
  }

  document.addEventListener("salvato", () => { aggiornaBadge(); Dropbox.pianifica(); });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { render(); if (st().meta.backupInSospeso) Dropbox.backup(); } });
  setInterval(() => { const el = document.getElementById("durata"); const ap = Store.attaccoAperto(); if (el && ap) el.textContent = U.durata(Date.now() - U.fromISO(ap.inizio)); controllo6h(); }, 30000);

  // Aggiornamenti: il service worker scarica la nuova versione e l'app si ricarica una volta
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    const avevaController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").catch(() => {});
    let ricaricata = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (avevaController && !ricaricata) { ricaricata = true; location.reload(); } });
  }

  Store.load().then(() => { aggiornaBadge(); render(); if (st().meta.backupInSospeso) Dropbox.backup(); });
  window.__app = { Act, go, home, render, get view() { return view; }, get draft() { return draft; } };
})();
