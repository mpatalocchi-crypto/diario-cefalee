// Backup su Dropbox (OAuth 2 con PKCE, senza server). Accesso limitato alla cartella dell'app.
(function () {
  const AUTH = "https://www.dropbox.com/oauth2/authorize";
  const TOKEN = "https://api.dropboxapi.com/oauth2/token";
  const UPLOAD = "https://content.dropboxapi.com/2/files/upload";
  const DOWNLOAD = "https://content.dropboxapi.com/2/files/download";
  let accessToken = null, scadenza = 0, timer = null, inCorso = false;

  const b64url = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const disponibile = () => !!CONFIG.dropboxAppKey;
  const collegato = () => !!(Store.state.meta.dropbox && Store.state.meta.dropbox.refresh);

  // Passo 1: apre la pagina di Dropbox. Senza redirect, Dropbox mostra un codice da copiare nell'app:
  // funziona anche dall'app installata sulla schermata Home, dove il ritorno da un altro sito non è affidabile.
  async function avvia() {
    // La finestra si apre subito, nel tocco dell'utente: Safari blocca le finestre aperte dopo un'attesa
    const w = window.open("", "_blank");
    const verifier = b64url(crypto.getRandomValues(new Uint8Array(48)));
    const challenge = b64url(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
    Store.state.meta.dropboxVerifier = verifier;
    await Store.save(true);
    const url = `${AUTH}?client_id=${encodeURIComponent(CONFIG.dropboxAppKey)}&response_type=code&code_challenge=${challenge}&code_challenge_method=S256&token_access_type=offline`;
    if (w) w.location.href = url; else window.location.href = url;
  }

  // Passo 2: scambia il codice incollato con un token che resta valido nel tempo
  async function conferma(codice) {
    const body = new URLSearchParams({ code: codice.trim(), grant_type: "authorization_code", code_verifier: Store.state.meta.dropboxVerifier || "", client_id: CONFIG.dropboxAppKey });
    const r = await fetch(TOKEN, { method: "POST", body });
    if (!r.ok) throw new Error("Codice non valido o scaduto. Riprova da \"Collega Dropbox\".");
    const j = await r.json();
    accessToken = j.access_token; scadenza = Date.now() + (j.expires_in - 60) * 1000;
    Store.state.meta.dropbox = { refresh: j.refresh_token, account: j.account_id };
    delete Store.state.meta.dropboxVerifier;
    await Store.save(true);
    await backup();
  }

  async function token() {
    if (accessToken && Date.now() < scadenza) return accessToken;
    const body = new URLSearchParams({ grant_type: "refresh_token", refresh_token: Store.state.meta.dropbox.refresh, client_id: CONFIG.dropboxAppKey });
    const r = await fetch(TOKEN, { method: "POST", body });
    if (!r.ok) throw new Error("Accesso a Dropbox scaduto: ricollega Dropbox dal Profilo.");
    const j = await r.json();
    accessToken = j.access_token; scadenza = Date.now() + (j.expires_in - 60) * 1000;
    return accessToken;
  }

  async function backup() {
    if (!disponibile() || !collegato() || inCorso) return;
    if (!navigator.onLine) { Store.state.meta.backupInSospeso = true; return; }
    inCorso = true;
    try {
      const t = await token();
      const dati = JSON.stringify({ app: "diario-cefalee", salvato: U.toISO(U.now()), dati: Store.datiBackup() });
      const r = await fetch(UPLOAD, { method: "POST", headers: { Authorization: `Bearer ${t}`, "Content-Type": "application/octet-stream", "Dropbox-API-Arg": JSON.stringify({ path: CONFIG.dropboxFile, mode: "overwrite", mute: true }) }, body: dati });
      if (!r.ok) throw new Error("upload " + r.status);
      Store.state.meta.ultimoBackup = U.toISO(U.now());
      Store.state.meta.backupInSospeso = false;
      Store.state.meta.erroreBackup = null;
    } catch (e) {
      Store.state.meta.backupInSospeso = true;
      Store.state.meta.erroreBackup = e.message;
    } finally {
      inCorso = false;
      await Store.save(true);
    }
  }

  async function ripristina() {
    const t = await token();
    const r = await fetch(DOWNLOAD, { method: "POST", headers: { Authorization: `Bearer ${t}`, "Dropbox-API-Arg": JSON.stringify({ path: CONFIG.dropboxFile }) } });
    if (!r.ok) throw new Error("Nessun backup trovato su Dropbox.");
    const j = JSON.parse(await r.text());
    if (j.app !== "diario-cefalee" || !j.dati) throw new Error("Il file su Dropbox non è un backup del Diario cefalee.");
    Store.replace(j.dati);
    await Store.save();
    return j.salvato;
  }

  async function scollega() {
    Store.state.meta.dropbox = null; Store.state.meta.ultimoBackup = null; accessToken = null;
    await Store.save(true);
  }

  // Backup automatico: 3 secondi dopo ogni modifica, e al ritorno della connessione
  function pianifica() { clearTimeout(timer); timer = setTimeout(backup, 3000); }
  window.addEventListener("online", () => { if (Store.state.meta.backupInSospeso) backup(); });

  window.Dropbox = { disponibile, collegato, avvia, conferma, backup, ripristina, scollega, pianifica };
})();
