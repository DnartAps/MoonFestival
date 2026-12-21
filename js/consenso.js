/* Moon Festival · banner dei cookie e Google Analytics (Cabina C45, 21/12/2026)
   - Google Analytics 4 (G-SJ1BJLZNST, proprietà «Info» dell'account Dnart) parte SOLO dopo il sì della persona:
     prima di quel momento il file di Google non viene nemmeno scaricato, quindi Google non riceve nessun segnale
     (Consent Mode v2 «di base», decisione di Simone del 04/12). Chiudere la scheda o scorrere non vale come consenso.
   - Il tag si accende solo su moonfestival.it e www.moonfestival.it: su dnartaps.github.io e in locale non parte,
     così le prove non sporcano i dati.
   - Banner con tre bottoni dello stesso peso (Accetta tutti, Rifiuta, Preferenze); nessuna categoria già attiva.
     «Preferenze cookie» in fondo a ogni pagina riapre la scelta; la scelta resta 6 mesi (localStorage «moon-consenso»).
   - Google Signals spento, nessuna personalizzazione degli annunci. Il Pixel di Meta non c'è (resta da fare).
   - Accessibilità: banner non modale messo prima dell'header (si raggiunge subito con Tab), mai sopra il focus
     (il fondo della pagina lascia lo spazio del banner); finestra Preferenze con <dialog> nativo (focus dentro, Esc chiude). */
(function () {
  var ID = 'G-SJ1BJLZNST';
  var CHIAVE = 'moon-consenso';
  var DURATA = 183 * 24 * 3600 * 1000;                 // circa 6 mesi
  var TESTI = window.MOON_TESTI || {};
  var L = function () { return document.documentElement.lang === 'en' ? 'en' : 'it'; };
  var t = function (k) { return (TESTI[k] || {})[L()] || k; };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var inProduzione = /^(www\.)?moonfestival\.it$/.test(location.hostname);

  function leggi() {
    try {
      var v = JSON.parse(localStorage.getItem(CHIAVE));
      if (v && typeof v.stat === 'boolean' && v.t && Date.now() - v.t < DURATA) return v;
    } catch (e) { /* niente */ }
    return null;
  }
  function scrivi(stat) { try { localStorage.setItem(CHIAVE, JSON.stringify({ stat: stat, t: Date.now() })); } catch (e) { /* niente */ } }

  /* ---------- Google Analytics ---------- */
  var gaCaricato = false;
  function cancellaCookieGA() {
    var domini = ['', '.' + location.hostname.replace(/^www\./, '')];
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (n === '_ga' || n.indexOf('_ga_') === 0) {
        domini.forEach(function (d) { document.cookie = n + '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + (d ? '; domain=' + d : ''); });
      }
    });
  }
  function accendiGA() {
    if (!inProduzione) return;
    window['ga-disable-' + ID] = false;
    if (gaCaricato) { window.gtag('consent', 'update', { analytics_storage: 'granted' }); return; }
    gaCaricato = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' });
    window.gtag('js', new Date());
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('config', ID, { allow_google_signals: false, allow_ad_personalization_signals: false });
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID;
    document.head.appendChild(s);
  }
  function spegniGA() {
    window['ga-disable-' + ID] = true;
    if (gaCaricato && window.gtag) window.gtag('consent', 'update', { analytics_storage: 'denied' });
    cancellaCookieGA();
  }
  function applica(stat) { if (stat) accendiGA(); else spegniGA(); }

  /* ---------- Banner ---------- */
  var banner = null;
  function spazioBanner() {
    document.documentElement.style.setProperty('--cookie-h', banner ? banner.offsetHeight + 'px' : '0px');
  }
  function togliBanner() {
    if (banner && banner.parentNode) banner.parentNode.removeChild(banner);
    banner = null; spazioBanner();
  }
  function scegli(stat) { scrivi(stat); applica(stat); togliBanner(); }

  function mostraBanner() {
    if (banner) return;
    banner = document.createElement('section');
    banner.className = 'cookie';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-modal', 'false');
    banner.setAttribute('aria-labelledby', 'cookie-titolo');
    banner.innerHTML =
      '<div class="cookie__corpo"><h2 class="cookie__titolo" id="cookie-titolo">' + esc(t('cookie.banner.titolo')) + '</h2>' +
      '<p class="cookie__testo">' + esc(t('cookie.banner.testo')) + ' <a href="privacy#cookie">' + esc(t('cookie.banner.link')) + '</a></p></div>' +
      '<div class="cookie__bottoni">' +
      '<button type="button" class="cookie__b" data-az="accetta">' + esc(t('cookie.accetta')) + '</button>' +
      '<button type="button" class="cookie__b" data-az="rifiuta">' + esc(t('cookie.rifiuta')) + '</button>' +
      '<button type="button" class="cookie__b" data-az="preferenze">' + esc(t('cookie.preferenze')) + '</button></div>';
    banner.addEventListener('click', function (e) {
      var b = e.target.closest('[data-az]'); if (!b) return;
      var az = b.getAttribute('data-az');
      if (az === 'accetta') scegli(true);
      else if (az === 'rifiuta') scegli(false);
      else apriPreferenze(b);
    });
    var primo = document.querySelector('header') || document.body.firstChild;
    document.body.insertBefore(banner, primo);
    spazioBanner();
    window.addEventListener('resize', spazioBanner);
  }

  /* ---------- Finestra Preferenze ---------- */
  var dlg = null, apertoDa = null;
  function etichettaStato() {
    var c = dlg && dlg.querySelector('#cookie-stat'), s = dlg && dlg.querySelector('#cookie-stat-stato');
    if (c && s) s.textContent = t(c.checked ? 'cookie.pref.on' : 'cookie.pref.off');
  }
  function apriPreferenze(da) {
    apertoDa = da || null;
    var v = leggi(), stat = v ? v.stat : false;
    if (!dlg) {
      dlg = document.createElement('dialog');
      dlg.className = 'cookie-pref';
      dlg.setAttribute('aria-labelledby', 'cookie-pref-titolo');
      document.body.appendChild(dlg);
      dlg.addEventListener('click', function (e) {
        if (e.target === dlg || e.target.closest('[data-chiudi]')) { dlg.close(); return; }
        var b = e.target.closest('[data-az]'); if (!b) return;
        var az = b.getAttribute('data-az'), val;
        if (az === 'salva') val = dlg.querySelector('#cookie-stat').checked;
        else val = az === 'tutti';
        scrivi(val); applica(val); togliBanner();
        dlg.querySelector('#cookie-stat').checked = val;
        etichettaStato();
        dlg.querySelector('.cookie-pref__esito').textContent = t('cookie.pref.ok');
        setTimeout(function () { if (dlg.open) dlg.close(); }, 900);
      });
      dlg.addEventListener('change', function (e) { if (e.target.id === 'cookie-stat') etichettaStato(); });
      dlg.addEventListener('close', function () { if (apertoDa && document.body.contains(apertoDa)) apertoDa.focus(); });
    }
    dlg.innerHTML =
      '<div class="cookie-pref__cornice">' +
      '<div class="cookie-pref__testa"><h2 class="cookie-pref__titolo" id="cookie-pref-titolo">' + esc(t('cookie.pref.titolo')) + '</h2>' +
      '<button type="button" class="cookie-pref__x" data-chiudi><span aria-hidden="true">×</span><span class="sr">' + esc(t('gen.chiudi')) + '</span></button></div>' +
      '<p>' + esc(t('cookie.pref.testo')) + '</p>' +
      '<div class="cookie-pref__riga"><div><p class="cookie-pref__nome">' + esc(t('cookie.pref.nec.t')) + '</p><p class="cookie-pref__desc">' + esc(t('cookie.pref.nec.d')) + '</p></div></div>' +
      '<div class="cookie-pref__riga"><div><label class="cookie-pref__nome" for="cookie-stat">' + esc(t('cookie.pref.stat.t')) + '</label><p class="cookie-pref__desc" id="cookie-stat-d">' + esc(t('cookie.pref.stat.d')) + '</p></div>' +
      '<div class="cookie-pref__interruttore"><input type="checkbox" role="switch" id="cookie-stat" aria-describedby="cookie-stat-d"' + (stat ? ' checked' : '') + '><span id="cookie-stat-stato" aria-hidden="true"></span></div></div>' +
      '<div class="cookie-pref__azioni">' +
      '<button type="button" class="cookie__b cookie__b--scuro" data-az="salva">' + esc(t('cookie.pref.salva')) + '</button>' +
      '<button type="button" class="cookie__b cookie__b--scuro" data-az="tutti">' + esc(t('cookie.accetta')) + '</button>' +
      '<button type="button" class="cookie__b cookie__b--scuro" data-az="nessuno">' + esc(t('cookie.pref.nessuno')) + '</button></div>' +
      '<p class="cookie-pref__esito" role="status" aria-live="polite"></p></div>';
    etichettaStato();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    var f = dlg.querySelector('#cookie-stat'); if (f) f.focus();
  }

  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-cookie-preferenze]');
    if (!a) return;
    e.preventDefault(); apriPreferenze(a);
  });

  var v = leggi();
  if (v) applica(v.stat);
  else mostraBanner();
})();
