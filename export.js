// Esportazione: PDF della scheda e file Excel
(function () {
  const W = 841.89, H = 595.28, M = 22, LAB = 104, COLW = (W - 2 * M - LAB) / 31, RH = 8.2;
  let logoData = null;
  fetch("logo-asl3.png").then(r => r.blob()).then(b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); })).then(d => (logoData = d)).catch(() => {});

  const SINT_PDF = [["nausea", "Nausea"], ["vomito", "Vomito"], ["luce", "Int. Luce"], ["rumori", "Int. Rumori"], ["odori", "Int. Odori"], ["movimento", "Peggiora con il\nmovimento"]];

  function mesiDelPeriodo(dal, al) {
    const out = []; const d = U.fromDayKey(dal); d.setDate(1); const fine = U.fromDayKey(al);
    while (d <= fine) { out.push([d.getFullYear(), d.getMonth() + 1]); d.setMonth(d.getMonth() + 1); }
    return out;
  }

  function creaPDF(dal, al) {
    const st = Store.state, stampa = U.now();
    const celle = Regole.compila(st, stampa);
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    doc.setProperties({ title: "Diario cefalee" });
    let prima = true;
    for (const [anno, mese] of mesiDelPeriodo(dal, al)) {
      if (!prima) doc.addPage();
      prima = false;
      const note = Regole.noteMese(st, anno, mese, dal, al, stampa);
      const resto = paginaScheda(doc, st, anno, mese, dal, al, celle, note);
      if (resto.length) { doc.addPage(); paginaNote(doc, { anno, mese, righe: resto }); }
    }
    const tot = doc.getNumberOfPages();
    for (let i = 1; i <= tot; i++) {
      doc.setPage(i);
      doc.setFont("helvetica", "normal"); doc.setFontSize(6.5); doc.setTextColor(90);
      doc.text(`Periodo stampato: ${U.dmy(U.fromDayKey(dal))} - ${U.dmy(U.fromDayKey(al))} · Generato con Diario cefalee il ${U.dmy(stampa)} alle ${U.hm(stampa)}`, M, H - M - 3);
      doc.text(`Pagina ${i} di ${tot}`, W - M, H - M - 3, { align: "right" });
      doc.setTextColor(0);
    }
    return doc.output("blob");
  }

  function intestazione(doc, st, anno, mese) {
    if (logoData) doc.addImage(logoData, "PNG", M, M, 75, 30);
    let y = M + 9;
    for (const [s, f, z] of [["DIPARTIMENTO SPECIALITA' MEDICHE", "bold", 10.5], ["S.C. NEUROLOGIA", "normal", 8.5], ["Direttore: Dr. Fabio Bandini", "italic", 8],
      ["CENTRO CEFALEE", "bold", 9], ["Responsabile: Dr. Fabio Valguarnera", "italic", 8], ["Largo Nevio Rosso 2 - Tel 010/8498359 - Fax 010/8498311", "normal", 8]]) {
      doc.setFont("times", f); doc.setFontSize(z); doc.text(s, W / 2, y, { align: "center" }); y += z + 1.6;
    }
    y += 3;
    const p = st.profilo;
    const campo = (et, val, x, dx) => { doc.setFont("times", "normal"); doc.setFontSize(9); doc.text(et, x, y); doc.setFont("times", "bold"); doc.setFontSize(9.5); doc.text(val, x + dx, y); };
    campo("Nome", `${p.nome} ${p.cognome}`.trim(), M, 28);
    campo("Data di nascita", p.nascita ? U.dmy(U.fromDayKey(p.nascita)) : "", M + 230, 68);
    campo("Mese", U.MESI[mese - 1], W - M - 210, 27);
    campo("Anno", String(anno), W - M - 80, 26);
    return y + 6;
  }

  function paginaScheda(doc, st, anno, mese, dal, al, celle, note) {
    doc.setLineWidth(0.5);
    const top = intestazione(doc, st, anno, mese);
    const ndays = new Date(anno, mese, 0).getDate();
    const gx = d => M + LAB + (d - 1) * COLW;
    const rows = [["head", "Ore / Giorno", RH + 1]];
    for (let h = 1; h <= 24; h++) rows.push(["ora", String(h), RH, h]);
    rows.push(["lato", "Dolore da un solo lato D/S", RH + 3]);
    rows.push(["sez", "Sintomi associati", 11]);
    for (const [k, l] of SINT_PDF) rows.push(["sint", l, l.includes("\n") ? 14 : RH, k]);
    rows.push(["sez", "Tipo di dolore", 11]);
    rows.push(["tipo", "P=Pulsante C=Costrittivo\nA=Altro", 14]);
    rows.push(["sez", "Farmaci al bisogno", 11]);
    rows.push(["fsig", "Tipo farmaco iniziale nome", RH + 1]);
    rows.push(["fore", "Orari di assunzione", RH + 1]);
    rows.push(["fn", "N°/24 ore", RH + 1]);
    rows.push(["sez", "Indicare con M i giorni di mestruazione e con P i giorni in cui assume la pillola", 11]);
    rows.push(["mest", "Mestruazione", RH + 1]);

    let yy = top;
    const centro = (x, y0, rh, s, font, size) => { doc.setFont(font[0], font[1]); doc.setFontSize(size); doc.text(s, x + COLW / 2, y0 + rh / 2 + size * 0.35, { align: "center" }); };
    for (const [tipo, lab, rh, key] of rows) {
      const y0 = yy;
      if (tipo === "sez") { doc.setFont("times", "normal"); doc.setFontSize(9.5); doc.text(lab, M, y0 + rh - 2.5); yy += rh; continue; }
      doc.rect(M, y0, LAB, rh);
      if (tipo === "ora") { doc.setFont("times", "bold"); doc.setFontSize(6.5); doc.text(lab, M + LAB / 2, y0 + rh / 2 + 2.2, { align: "center" }); }
      else {
        doc.setFont("times", tipo === "head" ? "bold" : "normal"); doc.setFontSize(6.2);
        const parts = lab.split("\n");
        parts.forEach((p, i) => doc.text(p, M + 2.5, parts.length > 1 ? y0 + 5.8 + i * 6.2 : y0 + rh / 2 + 2.2));
      }
      for (let d = 1; d <= 31; d++) {
        const x = gx(d);
        doc.rect(x, y0, COLW, rh);
        if (d > ndays) continue;
        if (tipo === "head") { centro(x, y0, rh, String(d), ["times", "bold"], 6.5); continue; }
        const k = `${anno}-${U.pad(mese)}-${U.pad(d)}`;
        if (k < dal || k > al) continue; // regola 8
        const c = celle[k];
        let v = "";
        if (tipo === "mest") { const gg = st.giorni[k] || {}; v = [gg.M ? "M" : "", gg.P ? "P" : ""].filter(Boolean).join(" "); }
        else if (c) {
          if (tipo === "ora") v = c.ore.has(key) ? "X" : "";
          else if (tipo === "lato") v = c.lati.join("/");
          else if (tipo === "sint") v = c.sintomi.has(key) ? "X" : "";
          else if (tipo === "tipo") v = c.tipi.join("/");
          else if (tipo === "fsig") { const s = []; c.dosi.forEach(x => { const f = Store.farmaco(x.farmacoId); const sg = f ? f.sigla : "?"; if (!s.includes(sg)) s.push(sg); }); v = s.join("/"); }
          else if (tipo === "fore" && c.dosi.length) v = c.dosi[0].quando.slice(11, 16) + (c.dosi.length > 1 ? "*" : "");
          else if (tipo === "fn" && c.dosi.length) v = String(c.dosi.length);
        }
        if (v) centro(x, y0, rh, v, ["helvetica", "bold"], tipo === "fore" ? 5.2 : 6.5);
      }
      yy += rh;
    }
    // Legenda e Note
    const by = yy + 8, bottom = H - M - 14, bh = bottom - by;
    doc.rect(M, by, 250, bh);
    doc.setFont("times", "bold"); doc.setFontSize(9); doc.text("Legenda farmaci", M + 6, by + 11);
    const usati = [];
    for (const x of [...st.assunzioni].sort((a, b) => a.quando.localeCompare(b.quando))) {
      const k = x.quando.slice(0, 10);
      if (k >= dal && k <= al && Number(k.slice(0, 4)) === anno && Number(k.slice(5, 7)) === mese && !usati.includes(x.farmacoId)) usati.push(x.farmacoId);
    }
    doc.setFont("times", "normal"); doc.setFontSize(8.5);
    usati.forEach((id, i) => { const f = Store.farmaco(id) || { sigla: "?", nome: "farmaco non trovato", dose: "" }; doc.text(`${f.sigla} = ${f.nome} ${f.dose}`.trim(), M + 6, by + 23 + i * 10.5); });
    const nx = M + 262, nw = W - M - nx;
    doc.rect(nx, by, nw, bh);
    doc.setFont("times", "bold"); doc.setFontSize(9); doc.text("Note", nx + 6, by + 11);
    doc.setFont("times", "normal"); doc.setFontSize(8.5);
    const linee = []; note.forEach(r => linee.push(...doc.splitTextToSize(r, nw - 12)));
    const maxRighe = Math.floor((bh - 26) / 10.5) + 1;
    const visibili = linee.length > maxRighe ? linee.slice(0, maxRighe - 1).concat(["(continua nella pagina seguente)"]) : linee;
    visibili.forEach((r, i) => doc.text(r, nx + 6, by + 23 + i * 10.5));
    return linee.length > maxRighe ? linee.slice(maxRighe - 1) : [];
  }

  function paginaNote(doc, p) {
    doc.setFont("times", "bold"); doc.setFontSize(12);
    doc.text(`Note - ${U.MESI[p.mese - 1]} ${p.anno} (continua)`, M, M + 14);
    doc.setFont("times", "normal"); doc.setFontSize(9.5);
    p.righe.forEach((r, i) => doc.text(r, M, M + 34 + i * 12));
  }

  // ---------- Excel ----------
  const serial = d => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) - Date.UTC(1899, 11, 30)) / 86400000;
  const DT = "dd/mm/yyyy hh:mm", DUR = "[h]:mm";

  function creaExcel(dal, al) {
    const st = Store.state, stampa = U.now();
    const XL = window.XLSX;
    const wb = XL.utils.book_new();
    const intest = `Periodo ${U.dmy(U.fromDayKey(dal))} - ${U.dmy(U.fromDayKey(al))} · generato il ${U.dmy(stampa)} ${U.hm(stampa)}`;
    const nelPeriodo = iso => { const k = iso.slice(0, 10); return k >= dal && k <= al; };

    // Attacchi
    const att = st.attacchi.filter(a => nelPeriodo(a.inizio) || (a.fine && nelPeriodo(a.fine))).sort((a, b) => a.inizio.localeCompare(b.inizio));
    const numero = {}; att.forEach((a, i) => (numero[a.id] = i + 1));
    const LATO = { D: "Destro", S: "Sinistro", E: "Entrambi" }, TIPO = { P: "Pulsante", C: "Costrittivo", A: "Altro" };
    const SN = [["nausea", "Nausea"], ["vomito", "Vomito"], ["luce", "Int. luce"], ["rumori", "Int. rumori"], ["odori", "Int. odori"], ["movimento", "Peggiora con il movimento"]];
    const r1 = [["Attacchi"], [intest], [], ["N°", "Inizio", "Fine", "Durata (h:mm)", "Lato", "Tipo di dolore", ...SN.map(s => s[1]), "Note"]];
    att.forEach((a, i) => {
      const r = 5 + i;
      r1.push([numero[a.id], { t: "n", v: serial(U.fromISO(a.inizio)), z: DT }, a.fine ? { t: "n", v: serial(U.fromISO(a.fine)), z: DT } : null,
        { t: "n", f: `IF(C${r}="","in corso",C${r}-B${r})`, z: DUR }, LATO[a.lato] || "", TIPO[a.tipo] || "",
        ...SN.map(s => ((a.sintomi || []).includes(s[0]) ? "X" : "")), a.note || ""]);
    });
    const last = 4 + att.length;
    r1.push([], ["Attacchi conclusi", null, null, { t: "n", f: `COUNT(D5:D${last})` }], ["Durata media", null, null, { t: "n", f: `IFERROR(AVERAGE(D5:D${last}),"")`, z: DUR }],
      ["Un attacco senza fine è ancora in corso al momento dell'esportazione e non entra nei totali."]);
    const ws1 = XL.utils.aoa_to_sheet(r1);
    ws1["!cols"] = [6, 17, 17, 12, 11, 14, 9, 9, 9, 9, 9, 13, 34].map(w => ({ wch: w }));
    XL.utils.book_append_sheet(wb, ws1, "Attacchi");

    // Farmaci presi
    const dosi = st.assunzioni.filter(x => nelPeriodo(x.quando)).sort((a, b) => a.quando.localeCompare(b.quando));
    const r2 = [["Farmaci presi"], [intest], [], ["Data e ora dose", "Sigla", "Farmaco", "Dose e forma", "Attacco N°", "Fine attacco", "Tempo dalla dose alla fine (h:mm)", "Dose n° nell'attacco"]];
    const ld = 4 + dosi.length;
    dosi.forEach((x, i) => {
      const r = 5 + i, f = Store.farmaco(x.farmacoId) || {};
      const look = `INDEX(Attacchi!$C$5:$C$${Math.max(last, 5)},MATCH(E${r},Attacchi!$A$5:$A$${Math.max(last, 5)},0))`;
      r2.push([{ t: "n", v: serial(U.fromISO(x.quando)), z: DT }, f.sigla || "", f.nome || "", f.dose || "", numero[x.attaccoId] || "",
        { t: "n", f: `IFERROR(IF(${look}="","",${look}),"")`, z: DT }, { t: "n", f: `IF(F${r}="","in corso",F${r}-A${r})`, z: DUR },
        { t: "n", f: `SUMPRODUCT(($E$5:$E$${ld}=E${r})*($A$5:$A$${ld}<=A${r}))` }]);
    });
    r2.push([], ["Tempo dalla dose alla fine: ore tra la dose e la fine dell'attacco collegato. Con più dosi nello stesso attacco, la seconda ha un tempo più breve."]);
    const ws2 = XL.utils.aoa_to_sheet(r2);
    ws2["!cols"] = [17, 7, 12, 18, 10, 17, 16, 11].map(w => ({ wch: w }));
    XL.utils.book_append_sheet(wb, ws2, "Farmaci presi");

    // Giorni M/P
    const r3 = [["Giorni M/P"], [intest], [], ["Data", "Mestruazione (M)", "Pillola (P)"]];
    Object.keys(st.giorni).filter(k => k >= dal && k <= al && (st.giorni[k].M || st.giorni[k].P)).sort()
      .forEach(k => r3.push([{ t: "n", v: serial(U.fromDayKey(k)), z: "dd/mm/yyyy" }, st.giorni[k].M ? "M" : "", st.giorni[k].P ? "P" : ""]));
    const ws3 = XL.utils.aoa_to_sheet(r3);
    ws3["!cols"] = [14, 16, 14].map(w => ({ wch: w }));
    XL.utils.book_append_sheet(wb, ws3, "Giorni MP");

    const out = XL.write(wb, { bookType: "xlsx", type: "array" });
    return new Blob([out], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  }

  async function condividi(blob, nome) {
    const file = new File([blob], nome, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: nome }); return "condiviso"; }
      catch (e) { if (e.name === "AbortError") return "annullato"; }
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    return "scaricato";
  }

  window.Esporta = { creaPDF, creaExcel, condividi, mesiDelPeriodo };
})();
