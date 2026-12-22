/* Moon Festival · moduli di candidatura (ambito: Simone, funzioni)
   - Disegna il modulo indicato da data-modulo partendo da js/moduli-dati.js, in italiano o inglese.
   - A passi: una sezione alla volta (Chi sei, Il progetto, …) con Avanti/Indietro e la barra dei passi;
     "Avanti" controlla solo le domande della sezione. Domande grandi, scelte a bottoni.
   - Campi che compaiono solo in base a una risposta ("se"), contatore dei caratteri, controllo dei link
     (niente WeTransfer), file fino a 10 MB.
   - Errori: riepilogo in alto con i link ai campi + messaggio sotto ogni campo (WCAG 3.3.1, 3.3.3).
   - Bozza salvata su questo dispositivo mentre si compila (i file no).
   - Invio a Google Apps Script (indirizzo in js/moduli-config.js): una riga nel foglio Google
     e i file in una cartella Drive. Senza indirizzo il modulo funziona in modalità prova e non invia nulla.
   - Antispam: campo nascosto ("trappola") al posto del CAPTCHA (WCAG 3.3.8).
   - Ogni modulo si apre e si chiude da solo con le date (anche l'ora) di js/moduli-config.js;
     in anteprima (stagione scelta dal footer) resta compilabile con un avviso.
   - Opzioni esclusive: "Nessuna…" e "Niente di particolare…" tolgono le altre scelte, e viceversa.
   - Iscrizione ai laboratori: laboratori e turni arrivano da js/programma-dati.js dell'edizione.
   - Orari (16/11/2026): data senza ora = apre alle 9:00, chiude alle 15:00 del giorno dopo la scadenza.
   - Pagine condizionate (16/11/2026): una sezione con "se" si apre solo con quella risposta; i passi si rinumerano.
   - Comune (13/11/2026): dopo il CAP si sceglie il comune tra quelli di quel CAP (elenco in js/comuni-cap.js,
     caricato solo nelle pagine con i moduli); se è uno solo si compila da sé; se il CAP non è nell'elenco
     si scrive a mano. I cambiamenti sono annunciati ai lettori di schermo.
   - Una domanda nascosta nasconde anche quelle che dipendono da lei.
   - Nessuna candidatura persa (C94, 05/12/2026): foto solo JPEG e PNG controllate già qui; lunghezze massime
     uguali a quelle dello script; codice d'invio (idInvio) uguale nei tentativi, così lo script non scrive due
     volte; «Grazie» solo se lo script risponde ok, altrimenti il motivo (codice) e la bozza resta.
   - Bozze più leggere (C119, prova di sicurezza C91, 05/12/2026): la bozza scade dopo 7 giorni e non tiene mai
     codice fiscale, pausa di cura e risposte su salute, allergie e accessibilità (stesso elenco dello script:
     ALLERGIE_ID e SALUTE_ID in moduli-moon.gs). Restano in memoria solo finché la pagina è aperta. */
(function () {
  var MAX_FILE = 10 * 1024 * 1024, MAX_TOTALE = 25 * 1024 * 1024;
  var root = document.getElementById('modulo');
  /* i campi che si aprono con una risposta usano l'attributo hidden: questa regola lo fa valere
     anche dove il CSS dà un display ai campi (es. .mod-campo { display: grid }). 16/11/2026 */
  if (root && !document.getElementById('mod-nascosti')) { var stNasc = document.createElement('style'); stNasc.id = 'mod-nascosti'; stNasc.textContent = '#modulo [hidden] { display: none !important; }'; document.head.appendChild(stNasc); }
  if (!root) return;
  var ID = root.getAttribute('data-modulo'), F = (window.MOON_MODULI || {})[ID];
  if (!F) return;
  var CONF = window.MOON_MODULI_CONFIG || {};
  var L = function () { return document.documentElement.getAttribute('lang') === 'en' ? 'en' : 'it'; };
  /* C158: l'indirizzo email non sta scritto nel file: dove un testo dei moduli lo richiede c'è {email} e si compone qui */
  var EMAIL = function () { return 'info' + String.fromCharCode(64) + ['associazionednart', 'it'].join('.'); };
  var tx = function (o) { return o ? String(o[L()] || o.it).replace(/\{email\}/g, EMAIL()) : ''; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var UI = {
    it: { obbl: 'obbligatoria', nota: 'Le domande con * sono obbligatorie. La bozza resta salvata solo su questo dispositivo, per 7 giorni, finché non invii o premi «Svuota il modulo». Codice fiscale e risposte su salute, allergie e accessibilità non si salvano: se chiudi la pagina, vanno scritte di nuovo.',
      altro: 'Altro', altroQuale: 'Specifica', caratteri: function (n, m) { return n + ' di ' + m + ' caratteri'; },
      scegliFile: 'Scegli i file', scegliUno: 'Scegli il file', togli: 'Togli', nessunFile: 'Nessun file scelto.',
      invia: 'Invia la candidatura', inviaBreve: 'Invia', svuota: 'Svuota il modulo', confermaSvuota: 'Sicur*? Tocca di nuovo per svuotare.',
      erroriTit: function (n) { return n === 1 ? 'C’è una risposta da sistemare' : 'Ci sono ' + n + ' risposte da sistemare'; },
      errVuoto: 'Questa risposta manca.', errScelta: 'Scegli almeno un’opzione.', errConsenso: 'Serve il tuo consenso per inviare.',
      errEmail: 'Controlla l’email: deve avere la forma nome@esempio.it.', errTel: 'Controlla il numero: solo cifre, spazi e +.', errTelCorto: 'Il numero sembra troppo corto.',
      errLink: 'Controlla il link: deve cominciare con https://', errWe: 'I link di WeTransfer scadono: usa Drive, Dropbox, Vimeo o YouTube.',
      errNumero: 'Scrivi un numero.', errNumeroMin: function (m) { return 'Scrivi un numero da ' + m + ' in su.'; }, errFileGrande: function (n) { return n + ' supera i 10 MB.'; }, errFileTroppi: function (m) { return 'Al massimo ' + m + (m === 1 ? ' file.' : ' file.'); },
      errTotale: 'I file insieme superano i 25 MB: togline qualcuno o usa un link.', errAltro: 'Scrivi cosa intendi con “Altro”.',
      errFileTipo: function (n, f) { return n + ': formato non accettato. Usa ' + f + '.'; }, o: ' o ',
      ko: { formato: 'Un file non è in un formato accettato: per le foto usa JPEG o PNG, per i documenti PDF. Le tue risposte sono ancora qui.',
        grande: 'Un file è troppo grande: al massimo 10 MB ciascuno e 25 MB in tutto. Le tue risposte sono ancora qui.',
        troppiFile: 'Ci sono più file di quelli che la domanda accetta. Le tue risposte sono ancora qui.',
        lungo: 'Una risposta è troppo lunga: accorciala e riprova. Le tue risposte sono ancora qui.',
        manca: 'Manca una risposta obbligatoria o un file: controlla il modulo e riprova. Le tue risposte sono ancora qui.',
        troppi: 'Hai inviato questo modulo molte volte in pochi minuti: riprova tra un quarto d’ora. Le tue risposte sono ancora qui.',
        rete: 'La connessione si è interrotta. Le tue risposte sono ancora qui: controlla la rete e riprova.' },
      invio: 'Invio in corso, non chiudere la pagina…', okTit: 'Grazie, abbiamo ricevuto la tua candidatura.',
      okTesto: function (e) { return 'Ti scriveremo ' + (e ? 'all’indirizzo ' + e : 'via email') + '. Se non trovi la nostra risposta, controlla anche nello spam.'; },
      koTit: 'L’invio non è riuscito.', koTesto: 'Le tue risposte sono ancora qui. Riprova tra poco; se il problema continua scrivici con il modulo «Contatti», in fondo alla pagina.',
      provaTit: 'Modulo di prova: niente è stato inviato.', provaTesto: 'Quando il sito sarà collegato al foglio Google, queste risposte arriveranno lì. Ecco cosa verrebbe inviato:',
      chiuso: 'Le candidature per questa call sono chiuse. Se hai una proposta scrivici con il modulo «Contatti», in fondo alla pagina.', bozza: 'Bozza salvata su questo dispositivo.',
      avanti: 'Avanti', indietro: 'Indietro', passo: function (i, n) { return 'Passo ' + i + ' di ' + n; }, passi: 'Passi del modulo', fatto: 'completato', attuale: 'passo attuale',
      errCap: 'Il CAP ha 5 cifre.', errComune: 'Scegli il comune.', comunePrima: 'Scrivi prima il CAP: qui compariranno i comuni.',
      comuneScegli: 'Scegli…', comuneNonTrovato: 'Non troviamo questo CAP nel nostro elenco: scrivi il nome del comune.',
      comuneAnnuncio: function (n, cap) { return n === 1 ? '' : (n ? 'CAP ' + cap + ': ' + n + ' comuni. Scegli il tuo nel campo Comune.' : 'CAP ' + cap + ' non trovato: scrivi il comune a mano.'); },
      comuneUno: function (c) { return 'Comune compilato: ' + c + '.'; }, errCF: 'Il codice fiscale ha 16 caratteri, lettere e numeri.',
      iscr: { invia: 'Invia', okTit: 'Grazie, ci sei!', chiuso: 'Le iscrizioni sono chiuse.', apre: function (d) { return 'Le iscrizioni aprono il ' + d + '.'; } },
      apreCall: function (d) { return 'Le candidature aprono il ' + d + '.'; },
      anteprimaChiuso: 'Anteprima: con le date di oggi questo modulo sarebbe chiuso. Puoi provarlo lo stesso.',
      labVuoti: 'Il programma dei laboratori 2027 non è ancora pubblicato: le iscrizioni apriranno ad agosto.',
      labEsempio: 'Anteprima: i laboratori qui sotto sono quelli del programma {anno}, solo per provare il modulo.',
      prima: 'Prima scegli il laboratorio.' },
    en: { obbl: 'required', nota: 'Questions marked * are required. Your draft is saved only on this device, for 7 days, until you send it or press “Clear the form”. Your tax code and answers about health, allergies and accessibility are not saved: if you close the page, you will need to fill them in again.',
      altro: 'Other', altroQuale: 'Please specify', caratteri: function (n, m) { return n + ' of ' + m + ' characters'; },
      scegliFile: 'Choose files', scegliUno: 'Choose file', togli: 'Remove', nessunFile: 'No file chosen.',
      invia: 'Send your application', inviaBreve: 'Send', svuota: 'Clear the form', confermaSvuota: 'Sure? Tap again to clear.',
      erroriTit: function (n) { return n === 1 ? 'One answer needs fixing' : n + ' answers need fixing'; },
      errVuoto: 'This answer is missing.', errScelta: 'Choose at least one option.', errConsenso: 'We need your consent to send the form.',
      errEmail: 'Check the email: it should look like name@example.com.', errTel: 'Check the number: digits, spaces and + only.', errTelCorto: 'The number looks too short.',
      errLink: 'Check the link: it must start with https://', errWe: 'WeTransfer links expire: use Drive, Dropbox, Vimeo or YouTube.',
      errNumero: 'Enter a number.', errNumeroMin: function (m) { return 'Enter a number of ' + m + ' or more.'; }, errFileGrande: function (n) { return n + ' is larger than 10 MB.'; }, errFileTroppi: function (m) { return 'Up to ' + m + (m === 1 ? ' file.' : ' files.'); },
      errTotale: 'The files together exceed 25 MB: remove some or use a link.', errAltro: 'Tell us what you mean by “Other”.',
      errFileTipo: function (n, f) { return n + ': this format is not accepted. Use ' + f + '.'; }, o: ' or ',
      ko: { formato: 'A file is not in an accepted format: use JPEG or PNG for photos and PDF for documents. Your answers are still here.',
        grande: 'A file is too large: up to 10 MB each and 25 MB in total. Your answers are still here.',
        troppiFile: 'There are more files than this question accepts. Your answers are still here.',
        lungo: 'One answer is too long: shorten it and try again. Your answers are still here.',
        manca: 'A required answer or file is missing: check the form and try again. Your answers are still here.',
        troppi: 'You have sent this form many times in a few minutes: try again in a quarter of an hour. Your answers are still here.',
        rete: 'The connection dropped. Your answers are still here: check your network and try again.' },
      invio: 'Sending, please do not close the page…', okTit: 'Thank you, we have received your application.',
      okTesto: function (e) { return 'We will write to you ' + (e ? 'at ' + e : 'by email') + '. If you cannot find our reply, check your spam folder too.'; },
      koTit: 'Sending failed.', koTesto: 'Your answers are still here. Try again shortly; if the problem continues write to us using the “Contact” form at the bottom of the page.',
      provaTit: 'Test form: nothing has been sent.', provaTesto: 'Once the website is connected to the Google Sheet, these answers will go there. This is what would be sent:',
      chiuso: 'Applications for this call are closed. If you have a proposal, write to us using the “Contact” form at the bottom of the page.', bozza: 'Draft saved on this device.',
      avanti: 'Next', indietro: 'Back', passo: function (i, n) { return 'Step ' + i + ' of ' + n; }, passi: 'Form steps', fatto: 'completed', attuale: 'current step',
      errCap: 'The postcode has 5 digits.', errComune: 'Choose your town.', comunePrima: 'Enter the postcode first: the towns will appear here.',
      comuneScegli: 'Choose…', comuneNonTrovato: 'We cannot find this postcode in our list: type the name of your town.',
      comuneAnnuncio: function (n, cap) { return n === 1 ? '' : (n ? 'Postcode ' + cap + ': ' + n + ' towns. Choose yours in the Town field.' : 'Postcode ' + cap + ' not found: type your town.'); },
      comuneUno: function (c) { return 'Town filled in: ' + c + '.'; }, errCF: 'The tax code has 16 characters, letters and numbers.',
      iscr: { invia: 'Send', okTit: 'Thank you, you are in!', chiuso: 'Sign-up is closed.', apre: function (d) { return 'Sign-up opens on ' + d + '.'; } },
      apreCall: function (d) { return 'Applications open on ' + d + '.'; },
      anteprimaChiuso: 'Preview: with today’s date this form would be closed. You can still try it.',
      labVuoti: 'The 2027 workshop programme has not been published yet: sign-up opens in August.',
      labEsempio: 'Preview: the workshops below are from the {anno} programme, only for trying out the form.',
      prima: 'Choose the workshop first.' }
  };
  var u = function () { return UI[L()]; };
  var ISCR = F.genere === 'iscrizione';
  var testo = function (k) { var x = u(); return ISCR && x.iscr[k] ? x.iscr[k] : x[k]; };

  /* ---------- aperto o chiuso (date e ore in js/moduli-config.js) ---------- */
  var ANTEPRIMA = (function () {
    try { var q = new URLSearchParams(location.search).get('periodo');
      if (q === 'auto') return false; if (q === 'base' || q === 'prima' || q === 'durante') return true;
      return !!sessionStorage.getItem('moon-periodo'); } catch (e) { return false; } })();
  function adesso() { var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes()); }
  /* regola del 16/11/2026: data senza ora = apre alle 9:00 di quel giorno, chiude alle 15:00 del giorno dopo la scadenza */
  function giornoDopo(g) { var d = new Date(g + 'T12:00'); d.setDate(d.getDate() + 1); var p = function (n) { return String(n).padStart(2, '0'); }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
  function finestra() {
    if ((window.MOON_PERIODI || {}).attivi === false && !ANTEPRIMA) return { aperto: true };   /* date spente (periodi.js) */
    var st = (CONF.stato || {})[ID] || {}, ora = adesso();
    var apre = st.apre ? (st.apre.length === 10 ? st.apre + 'T09:00' : st.apre) : '';
    var chiude = st.chiude ? (st.chiude.length === 10 ? giornoDopo(st.chiude) + 'T15:00' : st.chiude) : '';
    if (apre && ora < apre) return { aperto: false, prima: apre };
    if (chiude && ora > chiude) return { aperto: false };
    return { aperto: true };
  }
  function dataBella(iso) { var d = new Date(iso.slice(0, 10) + 'T12:00'), t = d.toLocaleDateString(L() === 'en' ? 'en-GB' : 'it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
    if (iso.length > 10) { var h = iso.slice(11, 16).replace(/^0/, '').replace(':00', ''); t += L() === 'en' ? ' at ' + (h.indexOf(':') < 0 ? h + ':00' : h) : ' alle ' + h; }
    return t; }

  /* ---------- laboratori e turni dal programma (solo modulo di iscrizione) ---------- */
  var LAB = (function () {
    var P = window.MOON_PROGRAMMA; if (!P) return { lista: [] };
    var lista = (P.attivita || []).filter(function (a) { return a.cat === 'lab'; });
    var stessaEdizione = String(P.anno) === String(CONF.edizione);
    if (!stessaEdizione && !ANTEPRIMA && (window.MOON_PERIODI || {}).attivi !== false) return { lista: [] };
    var giorni = {}; (P.giorni || []).forEach(function (g) { giorni[g.data] = g; });
    return { esempio: !stessaEdizione, anno: P.anno, lista: lista.map(function (a) {
      var turni = [];
      (a.date || []).forEach(function (d) { (a.inizi || []).forEach(function (m) {
        var hh = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), g = giorni[d] || {};
        turni.push({ it: (g.it || d) + ', ore ' + hh, en: (g.en || d) + ', ' + hh });
      }); });
      var tit = typeof a.titolo === 'object' ? a.titolo : { it: a.titolo, en: a.titolo };
      var art = a.artista ? (typeof a.artista === 'object' ? a.artista : { it: a.artista, en: a.artista }) : null;
      return { val: tit.it, it: tit.it + (art ? ' · ' + art.it : ''), en: (tit.en || tit.it) + (art ? ' · ' + (art.en || art.it) : ''), turni: turni };
    }) };
  })();
  function opzioniDi(c) {
    if (c.fonte === 'laboratori') return LAB.lista.map(function (l) { return { it: l.val, en: l.en, mostra: l }; });
    if (c.fonte === 'turni') { var l = LAB.lista.filter(function (z) { return z.val === valori.laboratorio; })[0]; return l ? l.turni.map(function (t) { return { it: t.it, en: t.en }; }) : []; }
    return c.opz || [];
  }
  var ESCLUSIVA = /^(Nessuna|Niente di particolare)/;

  /* ---------- CAP e comuni (js/comuni-cap.js) ---------- */
  var CAPDATI = window.MOON_CAP || null;
  function capDi(c) { return String(valori[c.cap || 'cap'] || '').trim(); }
  function comuniDi(cap) {
    if (!/^\d{5}$/.test(cap)) return null;          /* CAP non ancora completo */
    if (!CAPDATI) return [];                         /* elenco non caricato: si scrive a mano */
    return (CAPDATI.c[cap] || []).map(function (i) { return CAPDATI.n[i]; });
  }

  /* ---------- bozza (C119): mai le risposte sensibili, scadenza dopo 7 giorni ---------- */
  var BOZZA_MS = 7 * 24 * 60 * 60 * 1000;
  var NON_SALVARE = { 'moon-lab': ['bisogni'], 'moon-walk': ['camminare'], 'iscrizione-laboratori': ['accessibilita'],
                      'registrazione': ['esigenze', 'aspetti', 'accoglienza', 'info_pratiche'] };
  function sensibile(id) {
    return id === 'codice_fiscale' || id === 'pausa_cura' || /^(allergie(_si|_persone|_gravita|_\d+)?|gravita_\d+)$/.test(id) ||
      (NON_SALVARE[ID] || []).indexOf(id) > -1;
  }

  /* ---------- stato: valori, file scelti ---------- */
  var KEY = 'moon-modulo-' + ID, valori = {}, files = {}, errori = {}, mostraErrori = false, passo = 0, passoMax = 0, bozzaDaRipulire = false;
  try {
    valori = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
    var salvata = Number(valori._salvata || 0);
    if (salvata && Date.now() - salvata > BOZZA_MS) { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-passo'); valori = {}; }
    else if (localStorage.getItem(KEY) !== null && !salvata) bozzaDaRipulire = true;    /* bozza di prima del 05/12: si riscrive senza le risposte sensibili */
    delete valori._salvata;
    Object.keys(valori).forEach(function (k) { if (sensibile(k)) { delete valori[k]; bozzaDaRipulire = true; } });
  } catch (e) { valori = {}; }
  var campi = [], bloccoDi = {}; F.blocchi.forEach(function (b, i) { b.campi.forEach(function (c) { campi.push(c); bloccoDi[c.id] = i; }); });
  try { var pp = JSON.parse(localStorage.getItem(KEY + '-passo') || '{}'); passo = Math.min(pp.passo || 0, F.blocchi.length - 1); passoMax = Math.max(passo, Math.min(pp.max || 0, F.blocchi.length - 1)); } catch (e) {}
  var salvaPasso = function () { try { localStorage.setItem(KEY + '-passo', JSON.stringify({ passo: passo, max: passoMax })); } catch (e) {} };
  campi.forEach(function (c) { if (c.val && valori[c.id] == null) valori[c.id] = c.val.it; });
  campi.forEach(function (c) { if (c.tipo === 'comune') { var l = comuniDi(capDi(c)); if (l && l.length === 1) valori[c.id] = l[0]; } });
  var salva = (function () { var t; return function () { clearTimeout(t); t = setTimeout(function () {
    var bozza = { _salvata: Date.now() };
    Object.keys(valori).forEach(function (k) { if (!sensibile(k)) bozza[k] = valori[k]; });
    try { localStorage.setItem(KEY, JSON.stringify(bozza)); } catch (e) {}
  }, 400); }; })();
  if (bozzaDaRipulire) salva();

  /* pagine che si aprono solo con una certa risposta (16/11/2026): "se" sulla riga viola della sezione */
  function bloccoVisibile(b) { return !b || !b.se || visibile({ id: '', se: b.se }); }
  function visibili() { var v = []; F.blocchi.forEach(function (b, i) { if (bloccoVisibile(b)) v.push(i); }); return v; }
  function vicino(da, dir) { var v = visibili(); if (dir > 0) { for (var k = 0; k < v.length; k++) if (v[k] > da) return v[k]; return da; } for (var j = v.length - 1; j >= 0; j--) if (v[j] < da) return v[j]; return da; }
  function ultimoVisibile() { var v = visibili(); return v[v.length - 1]; }
  function visibile(c) {
    if (c.id && bloccoDi[c.id] != null && !bloccoVisibile(F.blocchi[bloccoDi[c.id]])) return false;
    if (!c.se) return true;
    var padre = campi.filter(function (k) { return k.id === c.se.campo; })[0];
    if (padre && padre !== c && !visibile(padre)) return false;
    var v = valori[c.se.campo];
    if (c.se.piuDi != null) return Number(v) > c.se.piuDi;
    if (v == null || v === '' || (Array.isArray(v) && !v.length)) return false;
    if (c.se.vale != null) { var vv = [].concat(c.se.vale); return Array.isArray(v) ? v.some(function (z) { return vv.indexOf(z) !== -1; }) : vv.indexOf(v) !== -1; }
    if (c.se.non != null) { var nn = [].concat(c.se.non); return Array.isArray(v) ? !v.every(function (z) { return nn.indexOf(z) !== -1; }) : nn.indexOf(v) === -1; }
    return true;
  }

  /* ---------- disegno ---------- */
  var fid = function (c) { return 'm-' + c.id; };
  function aiuto(c) { return c.aiuto ? '<p class="mod-aiuto" id="' + fid(c) + '-aiuto">' + esc(tx(c.aiuto)) + '</p>' : ''; }
  function erroreHtml(c) { return '<p class="mod-errore" id="' + fid(c) + '-err"' + (errori[c.id] && mostraErrori ? '' : ' hidden') + '>' + esc(errori[c.id] || '') + '</p>'; }
  function descr(c) { return (c.aiuto ? fid(c) + '-aiuto ' : '') + fid(c) + '-err'; }
  var stella = function (c) { return c.obbl ? ' <span class="mod-stella" aria-hidden="true">*</span>' : ''; };
  var inv = function (c) { return errori[c.id] && mostraErrori ? ' aria-invalid="true"' : ''; };

  /* lunghezze massime uguali a quelle dello script (C94, lunghezzaMassima in moduli-moon.gs) */
  function maxDi(c) { return c.max || c.maxlen || { testo: 300, cap: 5, email: 254, tel: 40, link: 600, data: 10, area: 4000 }[c.tipo] || 300; }
  /* file ammessi (C94): stesso controllo dello script, sul tipo dichiarato e sull'estensione */
  var EST = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };
  function fileAmmesso(f, accetta) {
    if (!accetta) return true;
    var ok = accetta.split(',').map(function (t) { return t.trim().toLowerCase(); });
    var est = ((/\.([a-z0-9]+)$/i.exec(f.name) || [])[1] || '').toLowerCase();
    return ok.indexOf(String(f.type || '').toLowerCase()) !== -1 && (!EST[est] || ok.indexOf(EST[est]) !== -1);
  }
  function formati(accetta) {
    var n = { 'application/pdf': 'PDF', 'image/jpeg': 'JPEG', 'image/png': 'PNG' }, l = String(accetta || '').split(',').map(function (t) { return n[t.trim()] || t.trim(); });
    return l.length > 1 ? l.slice(0, -1).join(', ') + u().o + l[l.length - 1] : l[0];
  }

  function campo(c) {
    var x = u(), id = fid(c), v = valori[c.id], req = c.obbl ? ' required aria-required="true"' : '';
    var et = esc(tx(c.et)), h = '';
    var tipoInput = { testo: 'text', email: 'email', tel: 'tel', data: 'date', numero: 'number', link: 'url', cap: 'text' }[c.tipo];
    if (tipoInput && !(c.tipo === 'link' && c.righe)) {
      h = '<label class="mod-domanda" for="' + id + '">' + et + stella(c) + '</label>' + aiuto(c) +
        '<input class="mod-input' + (c.tipo === 'numero' ? ' mod-input--corto' : '') + '" id="' + id + '" name="' + c.id + '" type="' + tipoInput + '"' +
        (c.auto ? ' autocomplete="' + c.auto + '"' : '') + (c.tipo === 'numero' ? ' inputmode="numeric" min="' + (c.min || 0) + '"' : '') +
        (c.tipo === 'link' ? ' placeholder="https://" inputmode="url"' : '') +
        (c.tipo === 'cap' ? ' inputmode="numeric" maxlength="5" pattern="[0-9]{5}"' : '') +
        ' maxlength="' + maxDi(c) + '"' + (c.maiuscolo ? ' autocapitalize="characters" spellcheck="false"' : '') +
        ' value="' + esc(v || '') + '" aria-describedby="' + descr(c) + '"' + req + inv(c) + '>';
    } else if (c.tipo === 'area' || (c.tipo === 'link' && c.righe)) {
      var n = (v || '').length;
      h = '<label class="mod-domanda" for="' + id + '">' + et + stella(c) + '</label>' + aiuto(c) +
        '<textarea class="mod-input mod-area" id="' + id + '" name="' + c.id + '" rows="' + (c.righe ? 3 : 5) + '" maxlength="' + maxDi(c) + '"' +
        ' aria-describedby="' + descr(c) + (c.max ? ' ' + id + '-conta' : '') + '"' + req + inv(c) + '>' + esc(v || '') + '</textarea>' +
        (c.max ? '<p class="mod-conta" id="' + id + '-conta" aria-live="polite">' + esc(x.caratteri(n, c.max)) + '</p>' : '');
    } else if (c.tipo === 'scelta' || c.tipo === 'scelte') {
      var multi = c.tipo === 'scelte', sel = multi ? (v || []) : v;
      var opz = opzioniDi(c).slice(); if (c.altro) opz.push({ it: 'Altro', en: 'Other', altro: true });
      if (c.fonte && !opz.length) return '<div class="mod-campo mod-campo--' + c.tipo + '" data-campo="' + c.id + '"' + (visibile(c) ? '' : ' hidden') + '><p class="mod-domanda">' + et + stella(c) + '</p><p class="mod-aiuto">' + esc(c.fonte === 'turni' ? x.prima : x.labVuoti) + '</p>' + erroreHtml(c) + '</div>';
      h = '<fieldset class="mod-gruppo" aria-describedby="' + descr(c) + '"' + (multi ? '' : ' role="radiogroup"') + (c.obbl && !multi ? ' aria-required="true"' : '') + inv(c) + '><legend class="mod-domanda">' + et + stella(c) + '</legend>' + aiuto(c) +
        '<div class="mod-bottoni">' + opz.map(function (o, i) {
          var val = o.it, on = multi ? sel.indexOf(val) !== -1 : sel === val;
          return '<label class="mod-bottone"><input type="' + (multi ? 'checkbox' : 'radio') + '" name="' + c.id + '" id="' + id + '-' + i + '" value="' + esc(val) + '"' + (on ? ' checked' : '') + '><span>' + esc(o.altro ? x.altro : tx(o.mostra || o)) + '</span></label>';
        }).join('') + '</div>' +
        (c.altro ? '<div class="mod-altro"' + ((multi ? sel.indexOf('Altro') !== -1 : sel === 'Altro') ? '' : ' hidden') + '><label class="mod-etichetta" for="' + id + '-altro">' + esc(x.altroQuale) + '</label><input class="mod-input" id="' + id + '-altro" name="' + c.id + '__altro" type="text" value="' + esc(valori[c.id + '__altro'] || '') + '"></div>' : '') +
        '</fieldset>';
    } else if (c.tipo === 'file') {
      var lista = files[c.id] || [], max = c.multipli || 1;
      h = '<label class="mod-domanda" for="' + id + '">' + et + stella(c) + '</label>' + aiuto(c) +
        '<div class="mod-file"><input class="mod-file__input" id="' + id + '" name="' + c.id + '" type="file"' + (max > 1 ? ' multiple' : '') + (c.accetta ? ' accept="' + c.accetta + '"' : '') + ' aria-describedby="' + descr(c) + ' ' + id + '-lista"' + inv(c) + '>' +
        '<ul class="mod-file__lista" id="' + id + '-lista" aria-live="polite">' + (lista.length ? lista.map(function (f, i) {
          return '<li><span>' + esc(f.name) + ' · ' + (f.size / 1048576).toFixed(1).replace('.', L() === 'it' ? ',' : '.') + ' MB</span><button type="button" class="mod-file__togli" data-togli="' + c.id + '" data-i="' + i + '">' + esc(x.togli) + '<span class="sr"> ' + esc(f.name) + '</span></button></li>';
        }).join('') : '<li class="mod-file__vuoto">' + esc(x.nessunFile) + '</li>') + '</ul></div>';
    } else if (c.tipo === 'consenso') {
      h = '<div class="mod-consenso"><input type="checkbox" id="' + id + '" name="' + c.id + '" value="Sì"' + (v ? ' checked' : '') + ' aria-describedby="' + descr(c) + '"' + req + inv(c) + '>' +
        '<label for="' + id + '">' + et + stella(c) + (c.link ? ' <a href="' + c.link + '" target="_blank" rel="noopener">' + (L() === 'en' ? 'Privacy notice' : 'Informativa privacy') + '<span class="sr"> ' + (L() === 'en' ? '(opens in a new tab)' : '(si apre in una nuova scheda)') + '</span></a>' : '') + '</label>' +
        (c.aiuto ? '<p class="mod-aiuto" id="' + id + '-aiuto">' + esc(tx(c.aiuto)) + '</p>' : '') + '</div>';
    } else if (c.tipo === 'comune') {
      var lst = comuniDi(capDi(c));
      if (lst === null) {
        h = '<p class="mod-domanda" id="' + id + '-et">' + et + stella(c) + '</p>' +
          '<p class="mod-aiuto" id="' + id + '-aiuto">' + esc(x.comunePrima) + '</p>';
      } else if (!lst.length) {
        h = '<label class="mod-domanda" for="' + id + '">' + et + stella(c) + '</label>' +
          '<p class="mod-aiuto" id="' + id + '-aiuto">' + esc(x.comuneNonTrovato) + '</p>' +
          '<input class="mod-input" id="' + id + '" name="' + c.id + '" type="text" autocomplete="address-level2" value="' + esc(v || '') + '" aria-describedby="' + id + '-aiuto ' + id + '-err"' + req + inv(c) + '>';
      } else {
        h = '<label class="mod-domanda" for="' + id + '">' + et + stella(c) + '</label>' + aiuto(c) +
          '<select class="mod-input mod-select" id="' + id + '" name="' + c.id + '" autocomplete="address-level2" aria-describedby="' + descr(c) + '"' + req + inv(c) + '>' +
          (lst.length > 1 ? '<option value="">' + esc(x.comuneScegli) + '</option>' : '') +
          lst.map(function (n) { return '<option' + (n === v ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('') + '</select>';
      }
    } else if (c.tipo === 'info') {
      return '<div class="mod-campo mod-campo--info" data-campo="' + c.id + '"' + (visibile(c) ? '' : ' hidden') + '><div class="mod-info"><p class="mod-info__testo">' + esc(tx(c.et)) + '</p>' +
        (c.aiuto ? '<p class="mod-info__aiuto">' + esc(tx(c.aiuto)) + '</p>' : '') + '</div></div>';
    }
    return '<div class="mod-campo mod-campo--' + c.tipo + '" data-campo="' + c.id + '"' + (visibile(c) ? '' : ' hidden') + '>' + h + erroreHtml(c) + '</div>';
  }

  function disegna() {
    var x = u();
    var info = document.getElementById('modulo-info');
    if (info && F.info) info.innerHTML = F.info.map(function (r) { return '<div><dt>' + esc(tx(r[0])) + '</dt><dd>' + esc(tx(r[1])) + '</dd></div>'; }).join('');
    var fin = finestra(), avvisi = '';
    if (!fin.aperto && !ANTEPRIMA) {
      root.innerHTML = '<div class="mod-esito" tabindex="-1"><p class="mod-esito__titolo">' + esc(fin.prima ? (ISCR ? x.iscr.apre(dataBella(fin.prima)) : x.apreCall(dataBella(fin.prima))) : testo('chiuso')) + '</p></div>';
      return;
    }
    if (!fin.aperto) avvisi += '<p class="mod-anteprima" role="note">' + esc(x.anteprimaChiuso) + '</p>';
    if (F.blocchi.some(function (b) { return b.campi.some(function (c) { return c.fonte; }); }) && LAB.esempio && LAB.lista.length) avvisi += '<p class="mod-anteprima" role="note">' + esc(x.labEsempio.replace('{anno}', LAB.anno)) + '</p>';
    if (!bloccoVisibile(F.blocchi[passo])) passo = vicino(passo, -1);
    var vis = visibili(), n = vis.length; firmaPagine = vis.join(',');
    var html = avvisi + '<p class="mod-nota">' + esc(x.nota) + '</p>' + passiHtml() +
      '<div id="mod-riepilogo"></div>' +
      '<form class="mod-form" id="mod-form" novalidate>' +
      '<div class="mod-trappola" aria-hidden="true"><label for="m-sito2">Lascia vuoto</label><input id="m-sito2" name="sito2" type="text" tabindex="-1" autocomplete="off"></div>';
    F.blocchi.forEach(function (b, i) {
      var pos = vis.indexOf(i);
      html += '<fieldset class="mod-blocco"' + (i === passo ? '' : ' hidden') + '><legend class="mod-blocco__titolo" id="mod-passo-' + i + '" tabindex="-1"><span class="mod-blocco__num">' + esc(x.passo((pos < 0 ? 0 : pos) + 1, n)) + '</span> ' + esc(tx(b.titolo)) + '</legend>' +
        (b.intro ? '<p class="mod-blocco__intro">' + esc(tx(b.intro)) + '</p>' : '') + b.campi.map(campo).join('') + '</fieldset>';
    });
    var ultimo = passo === ultimoVisibile();
    html += '<div class="mod-azioni">' + azioniHtml(ultimo) + '</div>' +
      '<p class="mod-stato" id="mod-stato" role="status" aria-live="polite"></p>' +
      '<p class="sr" id="mod-annuncio" aria-live="polite"></p></form>';
    root.innerHTML = html;
  }
  function passiHtml() {
    var x = u(), vis = visibili(), n = vis.length, qui = vis.indexOf(passo);
    return '<nav class="mod-passi" aria-label="' + esc(x.passi) + '"><ol>' + vis.map(function (i, k) {
        var b = F.blocchi[i], stato = i === passo ? ' aria-current="step"' : '';
        var et = '<span class="mod-passi__n">' + (k + 1) + '</span><span class="mod-passi__t">' + esc(tx(b.titolo)) + '</span>';
        var sr = i === passo ? ' <span class="sr">(' + esc(x.attuale) + ')</span>' : (i < passo ? ' <span class="sr">(' + esc(x.fatto) + ')</span>' : '');
        return '<li class="' + (i < passo ? 'fatto' : i === passo ? 'ora' : '') + '"' + stato + '>' + (i <= passoMax && i !== passo ? '<button type="button" data-passo="' + i + '">' + et + sr + '</button>' : '<span>' + et + sr + '</span>') + '</li>';
      }).join('') + '</ol><div class="mod-passi__barra" aria-hidden="true"><span style="width:' + Math.round((qui + 1) / n * 100) + '%"></span></div></nav>';
  }
  function azioniHtml(ultimo) {
    var x = u();
    return (passo > vicino(-1, 1) ? '<button type="button" class="mod-indietro" id="mod-indietro"><span aria-hidden="true">←</span> ' + esc(x.indietro) + '</button>' : '') +
      (ultimo ? '<button type="submit" class="bottone mod-invia">' + esc(testo('invia')) + '<svg class="bottone__freccia" aria-hidden="true"><use href="#freccia"/></svg></button>'
              : '<button type="button" class="bottone mod-avanti" id="mod-avanti">' + esc(x.avanti) + ' <span aria-hidden="true">→</span></button>') +
      '<button type="button" class="mod-svuota" id="mod-svuota">' + esc(x.svuota) + '</button>';
  }
  /* quando una risposta apre o chiude una pagina: si aggiornano l'elenco dei passi e i bottoni, senza ridisegnare il modulo */
  var firmaPagine = '';
  function aggiornaPagine() {
    var f = visibili().join(','); if (f === firmaPagine) return; firmaPagine = f;
    var nav = root.querySelector('.mod-passi'); if (nav) { var d = document.createElement('div'); d.innerHTML = passiHtml(); nav.replaceWith(d.firstChild); }
    var az = root.querySelector('.mod-azioni'); if (az) az.innerHTML = azioniHtml(passo === ultimoVisibile());
    var vis = visibili(), x = u();
    F.blocchi.forEach(function (b, i) { var t = root.querySelector('#mod-passo-' + i + ' .mod-blocco__num'); var pos = vis.indexOf(i); if (t && pos >= 0) t.textContent = x.passo(pos + 1, vis.length); });
  }

  /* ---------- lettura dei valori e aggiornamenti ---------- */
  function aggiornaDa(el) {
    var nome = el.name; if (!nome || nome === 'sito2') return;
    var c = campi.filter(function (k) { return k.id === nome.replace('__altro', ''); })[0]; if (!c) return;
    if (nome.indexOf('__altro') !== -1) { valori[nome] = el.value; }
    else if (c.tipo === 'scelte') {
      /* "Nessuna…" esclude le altre scelte e viceversa */
      var boxes = [].slice.call(root.querySelectorAll('input[name="' + nome + '"]'));
      if (el.checked && boxes.some(function (b) { return ESCLUSIVA.test(b.value); })) {
        var escl = ESCLUSIVA.test(el.value);
        boxes.forEach(function (b) { if (b !== el && (escl || ESCLUSIVA.test(b.value))) b.checked = false; });
      }
      valori[nome] = boxes.filter(function (b) { return b.checked; }).map(function (i) { return i.value; });
    }
    else if (c.tipo === 'scelta') { var s = root.querySelector('input[name="' + nome + '"]:checked'); valori[nome] = s ? s.value : ''; }
    else if (c.tipo === 'consenso') { valori[nome] = el.checked; }
    else if (c.tipo !== 'file') { valori[nome] = el.value; }
    if (c.tipo === 'scelta' || c.tipo === 'scelte') {
      var box = root.querySelector('[data-campo="' + c.id + '"] .mod-altro');
      if (box) { var on = c.tipo === 'scelte' ? valori[c.id].indexOf('Altro') !== -1 : valori[c.id] === 'Altro'; box.hidden = !on; }
    }
    if (c.tipo === 'cap') aggiornaComuni(c);
    if (nome === 'laboratorio') { campi.forEach(function (k) { if (k.fonte === 'turni') { valori[k.id] = ''; var w = root.querySelector('[data-campo="' + k.id + '"]'); if (w) { var d = document.createElement('div'); d.innerHTML = campo(k); w.replaceWith(d.firstChild); } } }); }
    if (c.tipo === 'area' && c.max) { var cc = document.getElementById(fid(c) + '-conta'); if (cc) cc.textContent = u().caratteri(el.value.length, c.max); }
    campi.forEach(function (k) { if (k.se) { var w = root.querySelector('[data-campo="' + k.id + '"]'); if (w) w.hidden = !visibile(k); } });
    aggiornaPagine();
    if (mostraErrori) { controlla(passo); aggiornaErrore(c); }
    salva();
  }
  function aggiornaComuni(capCampo) {
    campi.forEach(function (k) {
      if (k.tipo !== 'comune' || (k.cap || 'cap') !== capCampo.id) return;
      var cap = capDi(k), lst = comuniDi(cap), prima = valori[k.id] || '';
      var w0 = root.querySelector('[data-campo="' + k.id + '"]'), daLista = w0 && !!w0.querySelector('select');
      if (lst && !lst.length && daLista) valori[k.id] = '';   /* da un elenco a un CAP sconosciuto: si riscrive a mano */
      if (lst && lst.length === 1) valori[k.id] = lst[0];
      else if (lst && lst.length > 1 && lst.indexOf(prima) === -1) valori[k.id] = '';
      else if (lst === null && prima && (CAPDATI && Object.keys(CAPDATI.c).length)) valori[k.id] = '';
      var w = root.querySelector('[data-campo="' + k.id + '"]'), chiave = cap + '|' + (lst ? lst.length : '-');
      if (!w || w.getAttribute('data-lista') === chiave) return;
      var d = document.createElement('div'); d.innerHTML = campo(k); var nuovo = d.firstChild; nuovo.setAttribute('data-lista', chiave); w.replaceWith(nuovo);
      var ann = document.getElementById('mod-annuncio'), x = u();
      if (ann && lst) ann.textContent = lst.length === 1 ? x.comuneUno(lst[0]) : x.comuneAnnuncio(lst.length, cap);
    });
  }
  function aggiornaErrore(c) {
    var w = root.querySelector('[data-campo="' + c.id + '"]'); if (!w) return;
    var p = w.querySelector('.mod-errore'), msg = errori[c.id];
    if (!p) return; /* righe info: niente errori */
    p.textContent = msg || ''; p.hidden = !msg;
    w.querySelectorAll('input, textarea, select, fieldset').forEach(function (n) { if (msg) n.setAttribute('aria-invalid', 'true'); else n.removeAttribute('aria-invalid'); });
  }

  /* ---------- controllo ---------- */
  function controlla(soloBlocco) {
    var x = u(); errori = {};
    var tot = 0;
    campi.forEach(function (c) {
      if (!visibile(c) || c.tipo === 'info') return;
      if (soloBlocco != null && bloccoDi[c.id] !== soloBlocco) return;
      var v = valori[c.id], vuoto = v == null || v === '' || v === false || (Array.isArray(v) && !v.length);
      if (c.tipo === 'file') {
        var l = files[c.id] || [];
        if (c.obbl && !l.length) errori[c.id] = x.errVuoto;
        if (l.length > (c.multipli || 1)) errori[c.id] = x.errFileTroppi(c.multipli || 1);
        l.forEach(function (f) { tot += f.size; if (f.size > MAX_FILE) errori[c.id] = x.errFileGrande(f.name); else if (!fileAmmesso(f, c.accetta)) errori[c.id] = x.errFileTipo(f.name, formati(c.accetta)); });
        return;
      }
      if (c.obbl && vuoto) { errori[c.id] = c.tipo === 'consenso' ? x.errConsenso : c.tipo === 'scelte' ? x.errScelta : c.tipo === 'comune' ? (comuniDi(capDi(c)) === null ? x.comunePrima : x.errComune) : x.errVuoto; return; }
      if (vuoto) return;
      if (c.tipo === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) errori[c.id] = x.errEmail;
      if (c.tipo === 'tel') { if (!/^\+?[0-9 ().\-\/]+$/.test(v.trim())) errori[c.id] = x.errTel; else if (v.replace(/\D/g, '').length < 6) errori[c.id] = x.errTelCorto; }
      if (c.tipo === 'numero' && (isNaN(Number(v)) || (c.min != null && Number(v) < c.min))) errori[c.id] = c.min ? x.errNumeroMin(c.min) : x.errNumero;
      if (c.tipo === 'cap' && !/^\d{5}$/.test(String(v).trim())) errori[c.id] = x.errCap;
      if (c.id === 'codice_fiscale' && !/^[A-Za-z0-9]{16}$/.test(String(v).replace(/\s/g, ''))) errori[c.id] = x.errCF;
      if (c.tipo === 'link') {
        var righe = String(v).split(/\s+/).filter(Boolean);
        if (righe.some(function (r) { return /(^|\/\/|\.)(we\.tl|wetransfer\.com)/i.test(r); })) errori[c.id] = x.errWe;
        else if (righe.some(function (r) { return !/^https?:\/\/\S+\.\S+/i.test(r); })) errori[c.id] = x.errLink;
      }
      if (c.altro && (Array.isArray(v) ? v.indexOf('Altro') !== -1 : v === 'Altro') && !(valori[c.id + '__altro'] || '').trim()) errori[c.id] = x.errAltro;
    });
    if (tot > MAX_TOTALE) { var ultimo = campi.filter(function (c) { return c.tipo === 'file' && (files[c.id] || []).length; }).pop(); if (ultimo) errori[ultimo.id] = x.errTotale; }
    return Object.keys(errori);
  }
  function mostraRiepilogo(chiavi) {
    var x = u(), box = document.getElementById('mod-riepilogo');
    if (!chiavi.length) { box.innerHTML = ''; return; }
    box.innerHTML = '<div class="mod-riepilogo" tabindex="-1" role="alert"><p class="mod-riepilogo__titolo">' + esc(x.erroriTit(chiavi.length)) + '</p><ul>' +
      chiavi.map(function (k) { var c = campi.filter(function (z) { return z.id === k; })[0]; return '<li><a href="#' + primoControllo(c) + '">' + esc(tx(c.et).replace(/\s*\(.*$/, '')) + ': ' + esc(errori[k]) + '</a></li>'; }).join('') + '</ul></div>';
    box.firstChild.focus(); box.firstChild.scrollIntoView({ block: 'start' });
  }
  function primoControllo(c) {
    if (c.tipo === 'comune' && !document.getElementById(fid(c))) return 'm-' + (c.cap || 'cap');
    return (c.tipo === 'scelta' || c.tipo === 'scelte') ? fid(c) + '-0' : fid(c);
  }

  /* ---------- passi ---------- */
  function vaiA(i, conFocus) {
    passo = i; passoMax = Math.max(passoMax, i); salvaPasso();
    disegna();
    if (mostraErrori) { controlla(passo); campi.forEach(aggiornaErrore); }
    var tit = document.getElementById('mod-passo-' + passo);
    if (conFocus !== false && tit) { tit.focus(); root.scrollIntoView({ block: 'start' }); }
  }
  function avanti() {
    mostraErrori = true;
    var chiavi = controlla(passo);
    campi.forEach(aggiornaErrore);
    mostraRiepilogo(chiavi);
    if (chiavi.length) return;
    mostraErrori = false; errori = {};
    vaiA(vicino(passo, 1));
  }

  /* ---------- invio ---------- */
  function leggiFile(f) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok({ nome: f.name, tipo: f.type || 'application/octet-stream', dati: String(r.result).split(',')[1] }); };
      r.onerror = ko; r.readAsDataURL(f);
    });
  }
  function righePerFoglio() {
    var out = [];
    campi.forEach(function (c) {
      if (c.tipo === 'file' || c.tipo === 'info' || !visibile(c)) return;
      var v = valori[c.id];
      if (c.maiuscolo && v) v = String(v).replace(/\s/g, '').toUpperCase();
      if (Array.isArray(v)) v = v.map(function (z) { return z === 'Altro' && valori[c.id + '__altro'] ? 'Altro: ' + valori[c.id + '__altro'] : z; }).join(', ');
      else if (v === 'Altro' && valori[c.id + '__altro']) v = 'Altro: ' + valori[c.id + '__altro'];
      if (c.tipo === 'consenso') v = v ? 'Sì' : 'No';
      var b = F.blocchi[bloccoDi[c.id]];
      out.push({ id: c.id, etichetta: c.tipo === 'consenso' ? 'Consenso · ' + c.id : c.et.it, valore: v == null ? '' : String(v), sezione: b ? (b.titolo.it || b.titolo) : '' });  // sezione: serve al dossier dello script
    });
    /* età calcolata (16/11/2026): nel modulo non c'è nessun blocco sull'età, la selezione si fa dal foglio.
       Moon Lab: età al primo giorno del Moon Lab; gli altri moduli: età al primo giorno del festival. */
    var PER = window.MOON_PERIODI || {}, rif = ID === 'moon-lab' ? (PER.moonLab || {}).dal : (PER.festival || {}).dal;
    if (valori.nascita && rif && /^\d{4}-\d{2}-\d{2}$/.test(valori.nascita)) {
      var n = valori.nascita.split('-').map(Number), r = rif.split('-').map(Number);
      var eta = r[0] - n[0] - ((r[1] < n[1] || (r[1] === n[1] && r[2] < n[2])) ? 1 : 0);
      var quando = ID === 'moon-lab' ? 'all’inizio del Moon Lab' : 'all’inizio del festival';
      out.push({ id: 'eta_calcolata', etichetta: 'Età ' + quando + ' (calcolata)', valore: String(eta), sezione: 'Calcolato dal sito' });
      out.push({ id: 'maggiorenne', etichetta: 'Maggiorenne ' + quando + ' (calcolato)', valore: eta >= 18 ? 'Sì' : 'No', sezione: 'Calcolato dal sito' });
    }
    return out;
  }
  function esito(titolo, testo, extra, buono) {
    var box = document.createElement('div');
    box.className = 'mod-esito' + (buono ? ' mod-esito--ok' : '');
    box.setAttribute('tabindex', '-1');
    box.innerHTML = '<p class="mod-esito__titolo">' + esc(titolo) + '</p><p>' + esc(testo) + '</p>' + (extra || '');
    return box;
  }
  var idInvio = '';
  function invia(e) {
    e.preventDefault();
    var x = u();
    if (document.getElementById('m-sito2').value) return; /* trappola per i robot */
    mostraErrori = true;
    var chiavi = controlla();
    if (chiavi.length) {
      var primo = Math.min.apply(null, chiavi.map(function (k) { return bloccoDi[k]; }));
      if (primo !== passo) vaiA(primo, false);
      chiavi = controlla(primo); campi.forEach(aggiornaErrore); mostraRiepilogo(chiavi); return;
    }
    campi.forEach(aggiornaErrore);
    mostraRiepilogo(chiavi);
    var stato = document.getElementById('mod-stato'), bott = root.querySelector('.mod-invia');
    /* anno e scadenza li decide lo script (Cabina C6, D12): qui solo se l'invio arriva dall'anteprima ?periodo= */
    /* codice d'invio (C94): resta lo stesso se si riprova dopo un errore, così lo script non scrive due volte */
    if (!idInvio) idInvio = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12);
    var payload = { modulo: ID, genere: F.genere || 'call', anteprima: !!window.MOON_PERIODO_FORZATO, titolo: F.titolo.it, lingua: L(), pagina: location.href.split('?')[0], idInvio: idInvio, sito2: document.getElementById('m-sito2').value, campi: righePerFoglio(), file: [] };
    var daLeggere = [];
    campi.forEach(function (c) { if (c.tipo === 'file' && visibile(c)) (files[c.id] || []).forEach(function (f) { daLeggere.push(leggiFile(f).then(function (o) { o.campo = c.id; o.etichetta = c.et.it; payload.file.push(o); })); }); });
    if (!CONF.url) {
      var tab = '<dl class="mod-prova">' + payload.campi.filter(function (r) { return r.valore; }).map(function (r) { return '<div><dt>' + esc(r.etichetta) + '</dt><dd>' + esc(r.valore) + '</dd></div>'; }).join('') +
        Object.keys(files).map(function (k) { return (files[k] || []).map(function (f) { return '<div><dt>File</dt><dd>' + esc(f.name) + '</dd></div>'; }).join(''); }).join('') + '</dl>';
      var b = esito(x.provaTit, x.provaTesto, tab, false);
      document.getElementById('mod-riepilogo').innerHTML = ''; document.getElementById('mod-riepilogo').appendChild(b); b.focus(); b.scrollIntoView({ block: 'start' });
      return;
    }
    bott.disabled = true; stato.textContent = x.invio;
    Promise.all(daLeggere).then(function () {
      return fetch(CONF.url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) });
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r || !r.ok) { var er = new Error((r && r.errore) || 'errore'); er.codice = (r && r.codice) || ''; throw er; }
      idInvio = '';
      try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-passo'); } catch (z) {}
      var b = esito(testo('okTit'), x.okTesto(valori.email), '', true);
      root.innerHTML = ''; root.appendChild(b); b.focus();
      window.scrollTo({ top: root.getBoundingClientRect().top + window.scrollY - 120 });
    }).catch(function (err) {
      bott.disabled = false; stato.textContent = '';
      /* C94: il motivo del rifiuto, se lo script lo dice; senza risposta (rete) un messaggio sulla connessione */
      var cod = err && err.codice, testoKo = cod === 'chiuso' ? x.chiuso : (x.ko[cod] || (err instanceof TypeError ? x.ko.rete : x.koTesto));
      var b = esito(x.koTit, testoKo, '', false);
      var box = document.getElementById('mod-riepilogo'); box.innerHTML = ''; box.appendChild(b); b.focus(); b.scrollIntoView({ block: 'start' });
    });
  }

  /* ---------- eventi ---------- */
  root.addEventListener('input', function (e) { if (e.target.type !== 'file') aggiornaDa(e.target); });
  root.addEventListener('change', function (e) {
    var el = e.target;
    if (el.type === 'file') {
      var lista = files[el.name] || [];
      [].slice.call(el.files).forEach(function (f) { if (!lista.some(function (g) { return g.name === f.name && g.size === f.size; })) lista.push(f); });
      files[el.name] = lista; el.value = '';
      var c = campi.filter(function (k) { return k.id === el.name; })[0];
      if (mostraErrori) controlla(passo);
      else if (lista.some(function (f) { return !fileAmmesso(f, c.accetta); })) { controlla(passo); Object.keys(errori).forEach(function (k) { if (k !== c.id) delete errori[k]; }); mostraErrori = true; }
      var w = root.querySelector('[data-campo="' + c.id + '"]'); var nuovo = document.createElement('div'); nuovo.innerHTML = campo(c);
      w.replaceWith(nuovo.firstChild);
      document.getElementById(fid(c)).focus();
      return;
    }
    aggiornaDa(el);
  });
  root.addEventListener('click', function (e) {
    if (e.target.closest('#mod-avanti')) { avanti(); return; }
    if (e.target.closest('#mod-indietro')) { mostraErrori = false; errori = {}; vaiA(vicino(passo, -1)); return; }
    var pb = e.target.closest('[data-passo]');
    if (pb) { mostraErrori = false; errori = {}; vaiA(Number(pb.getAttribute('data-passo'))); return; }
    var t = e.target.closest('[data-togli]');
    if (t) {
      var id = t.getAttribute('data-togli'); (files[id] || []).splice(Number(t.getAttribute('data-i')), 1);
      var c = campi.filter(function (k) { return k.id === id; })[0];
      if (mostraErrori) controlla(passo);
      var w = root.querySelector('[data-campo="' + id + '"]'); var nuovo = document.createElement('div'); nuovo.innerHTML = campo(c);
      w.replaceWith(nuovo.firstChild); document.getElementById(fid(c)).focus();
      return;
    }
    if (e.target.id === 'mod-svuota') {
      var b = e.target;
      if (!b.getAttribute('data-sicuro')) { b.setAttribute('data-sicuro', '1'); b.textContent = u().confermaSvuota; return; }
      valori = {}; files = {}; errori = {}; mostraErrori = false;
      try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '-passo'); } catch (z) {}
      passo = 0; passoMax = 0;
      disegna(); document.getElementById('mod-form').querySelector('input:not([tabindex="-1"]), textarea').focus();
    }
  });
  root.addEventListener('keydown', function (e) {
    var t = e.target;
    if (e.key !== 'Enter' || passo >= ultimoVisibile() || !t.matches || !t.matches('.mod-form input:not([type=checkbox]):not([type=radio]):not([type=file])')) return;
    e.preventDefault(); avanti();
  });
  root.addEventListener('submit', function (e) { if (passo < ultimoVisibile()) { e.preventDefault(); avanti(); return; } invia(e); });
  document.addEventListener('moon:lingua', function () { if (document.getElementById('mod-form')) { disegna(); if (mostraErrori) { controlla(passo); campi.forEach(aggiornaErrore); } } });
  disegna();
})();
