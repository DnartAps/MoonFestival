#!/usr/bin/env node
/* Moon Festival · prova automatica dei moduli (Cabina C72, 01/12/2026)
   Apre il sito vero in Chrome, compila i 10 moduli in italiano e in inglese con dati finti «PROVA C72»
   e li invia. Ogni invio usa un indirizzo diverso (nome+prova1@…, +prova2, …): le mail arrivano
   tutte nella stessa casella e non scatta il limite di 5 invii dalla stessa email.
   Prova anche quattro errori sul modulo artisti: domanda obbligatoria vuota, file sopra i 10 MB,
   foto HEIC (C94: si accettano solo JPEG e PNG), privacy non spuntata (il modulo deve fermarsi e dire cosa manca).

   Uso:
     node strumenti/prova-moduli.cjs <email>                 prova a secco: compila tutto ma NON invia
                                                              (l'invio allo script è simulato)
     node strumenti/prova-moduli.cjs <email> --invia         invia davvero allo script
   Opzioni:
     --sito <indirizzo>     di base https://dnartaps.github.io/MoonFestival/
     --moduli a,b,…         solo questi moduli (es. artisti,adotta)
     --lingue it,en         di base tutte e due
     --vedi                 apre Chrome visibile invece che nascosto
       --insieme <n>          invece della prova normale manda n invii nello stesso momento al primo modulo di
                            --moduli (di base cantina, che ha le foto): tutti devono essere salvati (C94)
     --axe                  controlla ogni passo con axe (WCAG 2.2 AA; serve .claude/axe.min.js) e scrive
                            nel rapporto i passi visti e gli id delle risposte inviate (C84)
   Serve playwright-core (in .claude/node, fuori da git) e Google Chrome installato.
   Alla fine scrive l'elenco degli invii (modulo, lingua, email, esito) in .claude/prove/ (fuori da git):
   serve per ritrovare e cancellare le righe di prova. */
'use strict';
const path = require('path'), fs = require('fs'), os = require('os');
let chromium;
try { ({ chromium } = require(path.join(__dirname, '..', '.claude', 'node', 'node_modules', 'playwright-core'))); }
catch (e) { ({ chromium } = require('playwright-core')); }

const PAGINE = {
  artisti: 'call-artisti.html', installazioni: 'call-installazioni.html', laboratori: 'call-laboratori.html',
  'moon-lab': 'call-moon-lab.html', volontari: 'call-volontari.html', cantina: 'call-cantina.html',
  adotta: 'call-adotta.html', registrazione: 'registrazione.html', 'moon-walk': 'moon-walk.html',
  'iscrizione-laboratori': 'iscrizione-laboratori.html'
};

/* ---------- argomenti ---------- */
const arg = process.argv.slice(2);
const email = arg.find(a => /@/.test(a));
if (!email) { console.error('Scrivi l’email di base, es. node strumenti/prova-moduli.cjs nome@associazionednart.it'); process.exit(1); }
const opz = n => { const i = arg.indexOf('--' + n); return i > -1 ? arg[i + 1] : null; };
const INVIA = arg.includes('--invia');
const SITO = (opz('sito') || 'https://dnartaps.github.io/MoonFestival/').replace(/\/?$/, '/');
const INSIEME = Number(opz('insieme')) || 0;
const MODULI = (opz('moduli') || (INSIEME ? 'cantina' : Object.keys(PAGINE).join(','))).split(',');
const LINGUE = (opz('lingue') || 'it,en').split(',');
const AXE = arg.includes('--axe') ? fs.readFileSync(path.join(__dirname, '..', '.claude', 'axe.min.js'), 'utf8') : null;
async function controllaAxe(page, r) {
  if (!AXE) return;
  const titolo = await page.$eval('.mod-blocco:not([hidden]) .mod-blocco__titolo', l => l.textContent.trim()).catch(() => '?');
  r.passi.push(titolo);
  /* dopo «Avanti» la pagina scorre: si aspetta che sia ferma, se no l'header fisso copre per un attimo un campo */
  await page.evaluate(() => new Promise(ok => { let y = -1, n = 0; const t = setInterval(() => { if (scrollY === y && ++n > 3) { clearInterval(t); ok(); } else if (scrollY !== y) { y = scrollY; n = 0; } }, 100); }));
  if (!(await page.evaluate(() => !!window.axe))) await page.evaluate(AXE);
  const v = await page.evaluate(() => window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] } })
    .then(x => x.violations.map(v => v.id + ' (' + v.nodes.length + ': ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ') + ')')));
  if (v.length) r.axe.push(titolo + ': ' + v.join(', '));
}
const [utente, dominio] = email.split('@');
let numero = 0;
const prossimaEmail = () => utente + '+prova' + (++numero) + '@' + dominio;

/* ---------- file finti ---------- */
const cartellaFile = fs.mkdtempSync(path.join(os.tmpdir(), 'moon-prova-'));
const JPG = Buffer.from('/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
const PDF = Buffer.from('%PDF-1.1\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n');
const fileFinto = (nome, dati) => { const p = path.join(cartellaFile, nome); fs.writeFileSync(p, dati); return p; };
const FILE = { jpg: fileFinto('PROVA-C72-foto.jpg', JPG), pdf: fileFinto('PROVA-C72-dossier.pdf', PDF),
  grande: fileFinto('PROVA-C72-troppo-grande.pdf', Buffer.alloc(11 * 1024 * 1024, 32)),
  heic: fileFinto('PROVA-C94-foto.heic', Buffer.from('000000186674797068656963000000006d696631686569630000', 'hex')) };

/* ---------- valori finti ---------- */
const TESTI = { codice_fiscale: 'PRVPRV90E10L219X', luogo_nascita: 'Torino', indirizzo: 'Via di prova 1', citta_estero: 'Prova, Francia' };
function valore(d, mail) {
  if (d.tipo === 'email') return mail;
  if (d.tipo === 'tel') return '+39 000 000 0000';
  if (d.tipo === 'date') return '1990-05-10';
  if (d.tipo === 'number') return String(Math.max(1, Number(d.min) || 0));
  if (d.tipo === 'url' || /(^|_)link/.test(d.nome)) return 'https://example.com/prova-c72';
  if (d.nome === 'cap') return '10090';
  if (d.tipo === 'textarea') return 'Prova automatica C72: si può cancellare.';
  if (TESTI[d.nome]) return TESTI[d.nome];
  if (d.nome === 'nome') return 'PROVA';
  if (d.nome === 'cognome') return 'C72';
  return 'PROVA C72';
}

/* campi visibili del passo aperto, con quello che serve per compilarli */
const LEGGI = () => {
  const blk = document.querySelector('#mod-form .mod-blocco:not([hidden])'); if (!blk) return [];
  const out = [];
  blk.querySelectorAll('.mod-campo:not([hidden])').forEach(w => {
    const nome = w.getAttribute('data-campo'); if (!nome || w.classList.contains('mod-campo--info')) return;
    const obbl = !!w.querySelector('.mod-stella');
    const radio = [...w.querySelectorAll('.mod-bottoni input[type=radio]')], box = [...w.querySelectorAll('.mod-bottoni input[type=checkbox]')];
    const cons = w.querySelector('.mod-consenso input[type=checkbox]'), file = w.querySelector('input[type=file]');
    const sel = w.querySelector('select'), ta = w.querySelector('textarea'), inp = [...w.querySelectorAll('input.mod-input')].filter(i => !i.closest('.mod-altro'))[0];
    if (radio.length || box.length) {
      const l = radio.length ? radio : box, scelte = l.filter(i => i.value !== 'Altro');
      out.push({ nome, tipo: radio.length ? 'radio' : 'box', obbl, fatto: l.some(i => i.checked), id: (scelte[0] || l[0]).id });
    } else if (cons) out.push({ nome, tipo: 'consenso', obbl: cons.required, fatto: cons.checked, id: cons.id });
    else if (file) out.push({ nome, tipo: 'file', obbl, fatto: !!w.querySelector('.mod-file__lista li:not(.mod-file__vuoto)'), id: file.id, accetta: file.accept || '' });
    else if (sel) out.push({ nome, tipo: 'select', obbl, fatto: !!sel.value, id: sel.id });
    else if (ta) out.push({ nome, tipo: 'textarea', obbl, fatto: !!ta.value, id: ta.id });
    else if (inp) out.push({ nome, tipo: inp.type, obbl, fatto: !!inp.value, id: inp.id, min: inp.min });
  });
  return out;
};
const q = id => '#' + id.replace(/([^\w-])/g, '\\$1');

async function compilaPasso(page, mail) {
  for (let giro = 0; giro < 8; giro++) {
    const da = (await page.evaluate(LEGGI)).filter(d => !d.fatto);
    let fatti = 0;
    for (const d of da) {
      if (d.tipo === 'consenso') { if (d.obbl) { await page.check(q(d.id)); fatti++; } continue; }
      /* scelte a bottoni: si spunta dal codice e si manda «change», come fa il clic (l'input vero è nascosto dal bottone) */
      if (d.tipo === 'radio' || d.tipo === 'box') { await page.$eval(q(d.id), el => { el.checked = true; el.dispatchEvent(new Event('change', { bubbles: true })); }); fatti++; continue; }
      if (d.tipo === 'select') { const v = await page.$eval(q(d.id), s => (([...s.options].find(o => o.value) || {}).value)); if (v) { await page.selectOption(q(d.id), v); fatti++; } continue; }
      if (d.tipo === 'file') { await page.setInputFiles(q(d.id), /pdf/.test(d.accetta) && !/image/.test(d.accetta) ? FILE.pdf : FILE.jpg); fatti++; continue; }
      await page.fill(q(d.id), valore(d, mail)); fatti++;
    }
    if (!fatti) return;
    await page.waitForTimeout(150);
  }
}

const errori = page => page.$$eval('.mod-riepilogo li', l => l.map(x => x.textContent.trim()));

async function prova(browser, modulo, lingua, conErrori) {
  const mail = prossimaEmail(), r = { modulo, lingua, email: mail, esito: '', note: [], passi: [], axe: [] };
  const ctx = await browser.newContext({ locale: lingua === 'en' ? 'en-GB' : 'it-IT' });
  const page = await ctx.newPage();
  const consoleErr = []; page.on('pageerror', e => consoleErr.push(String(e)));
  page.on('response', x => { if (x.status() >= 400) consoleErr.push(x.status() + ' ' + x.url()); });
  let inviato = null;
  if (!INVIA) await page.route(/script\.google\.com/, rt => { inviato = JSON.parse(rt.request().postData() || '{}'); rt.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' }); });
  else page.on('request', x => { if (/script\.google\.com/.test(x.url()) && x.method() === 'POST') inviato = JSON.parse(x.postData() || '{}'); });
  try {
    await page.goto(SITO + PAGINE[modulo] + (lingua === 'en' ? '?lang=en' : ''), { waitUntil: 'networkidle' });
    await page.waitForSelector('#mod-form');
    if (conErrori) {   /* 1) domanda obbligatoria vuota: Avanti deve fermarsi */
      await page.click('#mod-avanti'); await page.waitForTimeout(200);
      const e = await errori(page); r.note.push('obbligatoria vuota: ' + (e.length ? 'fermato (' + e.length + ' errori)' : 'NON FERMATO'));
    }
    for (let passo = 0; passo < 25; passo++) {
      await controllaAxe(page, r);
      await compilaPasso(page, mail);
      if (conErrori && !r.note.some(n => n.startsWith('file grande'))) {   /* 2) file sopra i 10 MB */
        const f = (await page.evaluate(LEGGI)).find(d => d.tipo === 'file' && /pdf/.test(d.accetta));
        if (f) {
          await page.setInputFiles(q(f.id), FILE.grande); await page.waitForTimeout(200);
          await page.click((await page.$('.mod-invia')) ? '.mod-invia' : '#mod-avanti'); await page.waitForTimeout(300);
          const e = await errori(page); r.note.push('file grande: ' + (e.some(t => /10 MB/.test(t)) ? 'fermato' : 'NON FERMATO (' + e.join(' | ') + ')'));
          await page.click('[data-togli="' + f.nome + '"][data-i="1"]').catch(() => {});
          await page.waitForTimeout(200);
        }
      }
      if (conErrori && !r.note.some(n => n.startsWith('foto HEIC'))) {   /* 3) foto HEIC: va rifiutata subito (C94) */
        const f = (await page.evaluate(LEGGI)).find(d => d.tipo === 'file' && /image\/jpeg/.test(d.accetta));
        if (f) {
          await page.setInputFiles(q(f.id), FILE.heic); await page.waitForTimeout(200);
          const msg = await page.$eval('[data-campo="' + f.nome + '"] .mod-errore', p => p.hidden ? '' : p.textContent).catch(() => '');
          r.note.push('foto HEIC: ' + (/JPEG/.test(msg) ? 'fermata («' + msg + '»)' : 'NON FERMATA'));
          const n = await page.$$eval('[data-togli="' + f.nome + '"]', l => l.length);
          if (n > 1) await page.click('[data-togli="' + f.nome + '"][data-i="' + (n - 1) + '"]');
          await page.waitForTimeout(200);
        }
      }
      if (await page.$('.mod-invia')) break;
      await page.click('#mod-avanti'); await page.waitForTimeout(250);
      const e = await errori(page); if (e.length) { r.esito = 'FERMO a un passo: ' + e.join(' | '); return r; }
    }
    if (!(await page.$('.mod-invia'))) { r.esito = 'FERMO: non arriva al tasto Invia'; return r; }
    if (conErrori && (await page.$('#m-privacy'))) {   /* 3) privacy non spuntata */
      await page.uncheck('#m-privacy'); await page.click('.mod-invia'); await page.waitForTimeout(300);
      const e = await errori(page); r.note.push('privacy non spuntata: ' + (e.length ? 'fermato' : 'NON FERMATO'));
      await page.check('#m-privacy');
    }
    await page.click('.mod-invia');
    await page.waitForSelector('.mod-esito', { timeout: 120000 });
    const ok = await page.$('.mod-esito--ok');
    r.esito = ok ? 'inviato' : 'ERRORE: ' + (await page.textContent('.mod-esito')).trim();
    if (inviato) r.note.push(inviato.campi.length + ' risposte, ' + inviato.file.length + ' file');
    if (inviato && AXE) { r.inviati = inviato.campi.map(c => c.id || c.nome); r.note.push('axe: ' + (r.axe.length ? r.axe.join(' | ') : '0 violazioni in ' + r.passi.length + ' passi')); }
  } catch (e) { r.esito = 'ERRORE dello script di prova: ' + String(e.message || e).split('\n')[0]; }
  finally {
    if (consoleErr.length) r.note.push('console: ' + consoleErr.slice(0, 3).join(' | '));
    await ctx.close();
  }
  return r;
}

(async () => {
  const browser = await chromium.launch({ channel: 'chrome', headless: !arg.includes('--vedi') });
  console.log((INVIA ? 'INVIO VERO' : 'Prova a secco (niente inviato)') + ' · ' + SITO + ' · ' + new Date().toLocaleString('it-IT'));
  const risultati = [];
  if (INSIEME) {   /* C94: n invii nello stesso momento allo stesso modulo */
    const m = MODULI[0], t0 = Date.now();
    console.log(INSIEME + ' invii insieme a «' + m + '»…');
    const tutti = await Promise.all(Array.from({ length: INSIEME }, () => prova(browser, m, LINGUE[0], false)));
    tutti.forEach(r => { risultati.push(r); console.log([r.esito === 'inviato' ? 'OK ' : 'NO ', m, r.email, r.esito].join('  ')); });
    console.log('Tempo totale: ' + Math.round((Date.now() - t0) / 1000) + ' s');
  }
  else for (const m of MODULI) for (const l of LINGUE) {
    if (!PAGINE[m]) { console.log('Modulo sconosciuto: ' + m); continue; }
    const r = await prova(browser, m, l, m === 'artisti' && l === LINGUE[0]);
    risultati.push(r);
    console.log([r.esito === 'inviato' ? 'OK ' : 'NO ', m, l, r.email, r.esito, r.note.join(' · ')].join('  '));
  }
  await browser.close();
  fs.rmSync(cartellaFile, { recursive: true, force: true });
  const dove = path.join(__dirname, '..', '.claude', 'prove'); fs.mkdirSync(dove, { recursive: true });
  const file = path.join(dove, 'prova-moduli_' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-') + (INVIA ? '' : '_secco') + '.json');
  fs.writeFileSync(file, JSON.stringify({ sito: SITO, invio: INVIA, quando: new Date().toISOString(), risultati }, null, 2));
  const ko = risultati.filter(r => r.esito !== 'inviato').length;
  console.log('\n' + (risultati.length - ko) + ' su ' + risultati.length + ' a posto. Elenco in ' + file);
  process.exit(ko ? 1 : 0);
})();
