#!/usr/bin/env python3
"""Moon Festival · SEO e metadati (ambito: Simone).

Scrive nella <head> di ogni pagina il blocco tra
  <!-- SEO:inizio ... -->  e  <!-- SEO:fine -->
(titolo, descrizione, canonical, hreflang, Open Graph, dati strutturati)
e rigenera sitemap.xml e robots.txt.

Titoli e descrizioni NON si scrivono qui: stanno in js/testi.js
(chiavi titolo.<pagina> e descr.<pagina>, IT e EN).

C103: prima delle pagine inglesi lancia strumenti/inglese.py, che scrive en/<pagina>.html
dalla pagina italiana e da js/testi.js; poi scrive anche lì il blocco, in inglese.
Ogni lingua ha il suo indirizzo (/festival e /en/festival), il suo canonical e gli hreflang.

Uso, dalla cartella del sito:
    python3 strumenti/seo.py

Quando il sito va online sul dominio: INDICIZZA = True, poi rilanciare.
"""
import datetime
import glob
import html
import json
import os
import re

# ---------------- Impostazioni ----------------
BASE = "https://moonfestival.it/"   # indirizzo definitivo, con / finale
INDICIZZA = True                     # True = il sito si indicizza (passaggio a moonfestival.it, C18/C78/C114, 21/12/2026)
IMMAGINE = "assets/img/condivisione/llum-collettivo_MoonFestival_5ed_borgo-notte_condivisione.jpg"
IMMAGINE_W, IMMAGINE_H = 1200, 630
# C49 (Sarah 2): immagine di condivisione per sezione, 1200×630, con il suo testo alternativo (chiave di testi.js)
_OPEN_CALL = ("assets/img/condivisione/Stefano-Druetta_MoonFestival_3ed_piazza_condivisione.jpg",
              "alt.Stefano-Druetta_MoonFestival_3ed_piazza")
IMMAGINI_SEZIONE = {
    **{p: _OPEN_CALL for p in ("call.html", "call-artisti.html", "call-installazioni.html", "call-laboratori.html",
                               "call-volontari.html", "call-cantina.html", "call-adotta.html", "moon-walk.html",
                               "registrazione.html", "iscrizione-laboratori.html")},
    "programma.html": ("assets/img/condivisione/Stefano-Druetta_MoonFestival_3ed_performer-viola_condivisione.jpg",
                       "alt.Stefano-Druetta_MoonFestival_3ed_performer-viola"),
    "call-moon-lab.html": ("assets/img/condivisione/Moon-Lab_MoonFestival_4ed_tende-giocoleria_condivisione.jpg",
                           "alt.Moon-Lab_MoonFestival_4ed_tende-giocoleria"),
    # Simone 15/12: ogni pagina con una sua foto usa quella (la prima foto della pagina, 1200×630)
    "accessibilita.html": ("assets/img/condivisione/pagina-accessibilita_condivisione.jpg",
                           "alt.llum-collettivo_MoonFestival_5ed_tramonto-colline"),
    "chi-siamo.html": ("assets/img/condivisione/pagina-chi-siamo_condivisione.jpg",
                       "alt.llum-collettivo_MoonFestival_5ed_valigia"),
    "cos-e-il-moon.html": ("assets/img/condivisione/pagina-cos-e-il-moon_condivisione.jpg",
                           "alt.Stefano-Druetta_MoonFestival_3ed_performer-viola"),
    "festival.html": ("assets/img/condivisione/pagina-festival_condivisione.jpg",
                      "alt.Stefano-Druetta_MoonFestival_3ed_borgo"),
    "note-di-regia.html": ("assets/img/condivisione/pagina-note-di-regia_condivisione.jpg",
                           "alt.Martino-Zattarin_MoonFestival_4ed_fuoco-chiesa"),
    "partner.html": ("assets/img/condivisione/pagina-partner_condivisione.jpg",
                     "alt.Martino-Zattarin_MoonFestival_4ed_colline-tramonto"),
    "sostenibilita.html": ("assets/img/condivisione/pagina-sostenibilita_condivisione.jpg",
                           "alt.MoonFestival_gruppo-luna"),
    "sostieni.html": ("assets/img/condivisione/pagina-sostieni_condivisione.jpg",
                      "alt.Martino-Zattarin_MoonFestival_4ed_via-striscioni"),
    "territorio.html": ("assets/img/condivisione/pagina-territorio_condivisione.jpg",
                        "alt.Stefano-Druetta_MoonFestival_2ed_acrobata-luna"),
    "gallery-2023.html": ("assets/img/condivisione/pagina-gallery-2023_condivisione.jpg",
                          "alt.condivisione.gallery-2023"),
    "gallery-2024.html": ("assets/img/condivisione/pagina-gallery-2024_condivisione.jpg",
                          "alt.condivisione.gallery-2024"),
    "gallery-2025.html": ("assets/img/condivisione/pagina-gallery-2025_condivisione.jpg",
                          "alt.condivisione.gallery-2025"),
    "gallery-2026.html": ("assets/img/condivisione/pagina-gallery-2026_condivisione.jpg",
                          "alt.condivisione.gallery-2026"),
}
MAI_INDICIZZARE = {"cerca.html", "area-stampa.html"}     # pagine di servizio: sempre noindex, fuori dalla sitemap
# C128 · vecchi indirizzi delle pagine rinominate: pagine di rinvio scritte da questo script
RINVII = {"il-festival.html": "festival", "open-call.html": "call", "info-utili.html": "info",
          # C78: i vecchi indirizzi del sito su Adobe Portfolio (dalla sua sitemap del 21/12/2026) portano alle pagine nuove
          "home.html": "./", "sostieni-il-moon.html": "sostieni", "la-tua-cantina.html": "call-cantina",
          "gallery.html": "edizioni", "archivioprogramma2025.html": "edizioni", "il-festival25.html": "edizioni",
          "network.html": "chi-siamo", "porta-in-scena-la-democrazia.html": "call", "1.html": "edizioni", "2.html": "edizioni",
          # C154 punto 6c: Area stampa tolta dal sito finché non è pronta (la bozza è in .claude/bozze/)
          "area-stampa.html": "info#contatti"}

# Edizione in corso (dati confermati: documento "contenuti", 2.)
FESTIVAL = {
    "nome": "Moon Festival 2027",
    "inizio": "2027-09-03",
    "fine": "2027-09-05",
    "luogo": "San Raffaele Cimena",
    "comune": "San Raffaele Cimena",
    "cap": "10090",
    "provincia": "TO",
}
SOCIAL = [
    "https://www.instagram.com/moonfestival_/",
    "https://www.facebook.com/MoonFestival2023",
]
# C158: l'indirizzo email non sta più nel sito (nemmeno nei dati strutturati); si scrive con il modulo Scrivici
# ----------------------------------------------

CARTELLA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
INIZIO = "<!-- SEO:inizio · generato da strumenti/seo.py: non modificare a mano -->"
FINE = "<!-- SEO:fine -->"


def leggi_testi():
    testi = {}
    with open(os.path.join(CARTELLA, "js", "testi.js"), encoding="utf-8") as f:
        for riga in f:
            m = re.match(r'\s*"([^"]+)"\s*:\s*(\{.*\})\s*,?\s*$', riga)
            if m:
                testi[m.group(1)] = json.loads(m.group(2))
    return testi


def url_pagina(nome_file, lingua="it"):
    """C128: indirizzi senza .html (GitHub Pages apre /festival dal file festival.html).
    C103: le pagine inglesi stanno in /en/ (BASE + "en/festival", Home = BASE + "en/")."""
    base = BASE + ("en/" if lingua == "en" else "")
    return base if nome_file == "index.html" else base + nome_file[:-len(".html")]


def e(testo):
    return html.escape(testo, quote=True)


def favicon(radice):
    """C48 · favicon (sito-funzioni 28): percorsi relativi, così funzionano su GitHub Pages
    (/MoonFestival/) e su moonfestival.it. radice = "" per le pagine nella cartella del sito,
    "../" per quelle in una sottocartella come /en/ (C103)."""
    return [f'<link rel="icon" href="{radice}favicon.ico" sizes="32x32">',
            f'<link rel="icon" href="{radice}favicon.svg" type="image/svg+xml">',
            f'<link rel="apple-touch-icon" href="{radice}apple-touch-icon.png">',
            f'<link rel="manifest" href="{radice}site.webmanifest">']


def radice_di(percorso):
    """Quante cartelle sotto la cartella del sito sta la pagina: "" oppure "../" (o "../../")."""
    cartella = os.path.relpath(os.path.dirname(os.path.abspath(percorso)), CARTELLA)
    return "" if cartella == "." else "../" * (cartella.count(os.sep) + 1)


def briciole(s, lingua, nome_file):
    """C161: BreadcrumbList uguale al percorso già visibile in testata (<nav class=\"percorso\">)."""
    m = re.search(r'<nav class="percorso"[^>]*>(.*?)</nav>', s, re.S)
    if not m:
        return None
    voci = []
    for a in re.finditer(r'<a href="([^"]*)"[^>]*>(.*?)</a>|<span aria-current="page"[^>]*>(.*?)</span>', m.group(1), re.S):
        testo = re.sub(r"<[^>]+>", "", a.group(2) or a.group(3) or "").strip()
        if a.group(2) is not None:
            href = a.group(1)
            href = "" if href in ("./", ".", "") else href
            voci.append((testo, BASE + ("en/" if lingua == "en" else "") + href))
        else:
            voci.append((testo, url_pagina(nome_file, lingua)))
    if len(voci) < 2:
        return None
    return {"@context": "https://schema.org", "@type": "BreadcrumbList",
            "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": t, "item": u} for i, (t, u) in enumerate(voci)]}


def blocco(nome_file, chiave, titolo, descr, alt, radice="", lingua="it", pagina_html=""):
    url = url_pagina(nome_file, lingua)
    url_it, url_en = url_pagina(nome_file, "it"), url_pagina(nome_file, "en")
    img = BASE + (IMMAGINI_SEZIONE.get(nome_file) or (IMMAGINE,))[0]
    righe = [INIZIO, f"<title data-t-titolo=\"titolo.{chiave}\">{e(titolo)}</title>",
             f"<meta name=\"description\" content=\"{e(descr)}\">"] + favicon(radice)
    if not INDICIZZA or nome_file in MAI_INDICIZZARE:
        righe.append('<meta name="robots" content="noindex, follow">')
    righe += [
        f'<link rel="canonical" href="{url}">',
        f'<link rel="alternate" hreflang="it" href="{url_it}">',
        f'<link rel="alternate" hreflang="en" href="{url_en}">',
        f'<link rel="alternate" hreflang="x-default" href="{url_it}">',
        '<meta property="og:type" content="website">',
        '<meta property="og:site_name" content="Moon Festival">',
        f'<meta property="og:title" content="{e(titolo)}">',
        f'<meta property="og:description" content="{e(descr)}">',
        f'<meta property="og:url" content="{url}">',
        f'<meta property="og:locale" content="{"en_GB" if lingua == "en" else "it_IT"}">',
        f'<meta property="og:locale:alternate" content="{"it_IT" if lingua == "en" else "en_GB"}">',
        f'<meta property="og:image" content="{img}">',
        f'<meta property="og:image:width" content="{IMMAGINE_W}">',
        f'<meta property="og:image:height" content="{IMMAGINE_H}">',
        f'<meta property="og:image:alt" content="{e(alt)}">',
        '<meta name="twitter:card" content="summary_large_image">',
    ]
    if nome_file == "index.html":
        righe.append('<script type="application/ld+json">\n'
                     + json.dumps(dati_strutturati(descr), ensure_ascii=False, indent=1)
                     + '\n</script>')
    elif pagina_html:
        b = briciole(pagina_html, lingua, nome_file)
        if b:
            righe.append('<script type="application/ld+json">\n' + json.dumps(b, ensure_ascii=False, indent=1) + '\n</script>')
    righe.append(FINE)
    return "\n".join(righe)


def dati_strutturati(descr):
    f = FESTIVAL
    organizzazione = {
        "@type": "Organization", "@id": BASE + "#dnart", "name": "Dnart APS",
        "url": BASE + "chi-siamo", "taxID": "97709700013",
    }
    return {
        "@context": "https://schema.org",
        "@graph": [
            organizzazione,
            {"@type": "WebSite", "@id": BASE + "#sito", "url": BASE, "name": "Moon Festival",
             "inLanguage": ["it", "en"], "publisher": {"@id": BASE + "#dnart"}},
            {"@type": "Festival", "@id": BASE + "#festival", "name": f["nome"],
             "description": descr, "url": BASE, "image": [BASE + IMMAGINE],
             "startDate": f["inizio"], "endDate": f["fine"],
             "eventStatus": "https://schema.org/EventScheduled",
             "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
             "isAccessibleForFree": True, "inLanguage": ["it", "en"],
             "location": {"@type": "Place", "name": f["luogo"],
                          "address": {"@type": "PostalAddress", "addressLocality": f["comune"],
                                      "postalCode": f["cap"], "addressRegion": f["provincia"],
                                      "addressCountry": "IT"}},
             "offers": {"@type": "Offer", "price": "0", "priceCurrency": "EUR", "url": BASE,
                        "availability": "https://schema.org/InStock", "validFrom": "2026-12-21"},
             # C159: "performer" NON si inventa; si aggiunge ad agosto 2027 con il Programma, dai Confermat* del Master spettacoli
             "organizer": {"@id": BASE + "#dnart"},
             "sameAs": SOCIAL},
        ],
    }


def aggiorna_pagina(percorso, testi):
    nome = os.path.basename(percorso)
    lingua = "en" if os.path.basename(os.path.dirname(os.path.abspath(percorso))) == "en" else "it"
    with open(percorso, encoding="utf-8") as f:
        s = f.read()
    m = re.search(r'<title data-t-titolo="titolo\.([^"]+)">', s)
    if not m:
        return None, f"{nome}: manca <title data-t-titolo>"
    chiave = m.group(1)
    titolo = testi.get(f"titolo.{chiave}", {}).get(lingua)
    descr = testi.get(f"descr.{chiave}", {}).get(lingua)
    if not titolo or not descr:
        return None, f"{nome}: mancano titolo.{chiave} o descr.{chiave} in js/testi.js"
    sez = IMMAGINI_SEZIONE.get(nome)
    alt = testi[sez[1]][lingua] if sez else testi["seo.immagine.alt"][lingua]
    nuovo = blocco(nome, chiave, titolo, descr, alt, radice_di(percorso), lingua, s)
    if INIZIO in s:
        s = re.sub(re.escape(INIZIO) + r".*?" + re.escape(FINE), lambda _: nuovo, s, flags=re.S)
    else:
        s = re.sub(r'<title data-t-titolo="[^"]+">.*?</title>\s*', "", s, count=1, flags=re.S)
        s = re.sub(r'<meta name="description"[^>]*>\s*', "", s, count=1)
        s = s.replace('<meta name="viewport" content="width=device-width, initial-scale=1">',
                      '<meta name="viewport" content="width=device-width, initial-scale=1">\n' + nuovo, 1)
    with open(percorso, "w", encoding="utf-8") as f:
        f.write(s)
    return nome, None


def scrivi_sitemap(pagine):
    oggi = datetime.date.today().isoformat()
    righe = ['<?xml version="1.0" encoding="UTF-8"?>',
             '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" '
             'xmlns:xhtml="http://www.w3.org/1999/xhtml">']
    for nome in pagine:
        u, u_en = url_pagina(nome, "it"), url_pagina(nome, "en")
        for loc in (u, u_en):
            righe += ["  <url>", f"    <loc>{e(loc)}</loc>", f"    <lastmod>{oggi}</lastmod>",
                      f'    <xhtml:link rel="alternate" hreflang="it" href="{e(u)}"/>',
                      f'    <xhtml:link rel="alternate" hreflang="en" href="{e(u_en)}"/>',
                      f'    <xhtml:link rel="alternate" hreflang="x-default" href="{e(u)}"/>',
                      "  </url>"]
    righe.append("</urlset>")
    with open(os.path.join(CARTELLA, "sitemap.xml"), "w", encoding="utf-8") as f:
        f.write("\n".join(righe) + "\n")
    with open(os.path.join(CARTELLA, "robots.txt"), "w", encoding="utf-8") as f:
        f.write("User-agent: *\nAllow: /\nDisallow: /strumenti/\n\nSitemap: " + BASE + "sitemap.xml\n")


def scrivi_rinvii():
    """C128: i vecchi indirizzi con .html delle pagine rinominate portano alla pagina nuova,
    con lingua, anteprima e #ancora (es. info-utili.html?lang=en#orari → info?lang=en#orari)."""
    for vecchio, nuovo in RINVII.items():
        url = BASE + ('' if nuovo == './' else nuovo)
        pagina = f"""<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8">
<!-- Rinvio scritto da strumenti/seo.py (C128): non modificare a mano -->
<title>Moon Festival</title>
<meta name="robots" content="noindex, follow">
<link rel="canonical" href="{url}">
<meta http-equiv="refresh" content="0; url={nuovo}">
<script>location.replace('{nuovo}' + location.search + location.hash);</script>
</head>
<body>
<p>La pagina è stata spostata: <a href="{nuovo}">{url}</a>.</p>
<p lang="en">This page has moved: <a href="{nuovo}">{url}</a>.</p>
</body>
</html>
"""
        with open(os.path.join(CARTELLA, vecchio), "w", encoding="utf-8") as f:
            f.write(pagina)


def scrivi_rinvio_en():
    """C154 punto 6c: /en/area-stampa rimanda a /en/info#contatti (va scritto dopo inglese.genera, che ripulisce en/)."""
    nuovo = RINVII["area-stampa.html"]
    with open(os.path.join(CARTELLA, "area-stampa.html"), encoding="utf-8") as f:
        pagina = f.read()
    en = pagina.replace('lang="it"', 'lang="en"').replace(BASE + nuovo, BASE + "en/" + nuovo)
    os.makedirs(os.path.join(CARTELLA, "en"), exist_ok=True)
    with open(os.path.join(CARTELLA, "en", "area-stampa.html"), "w", encoding="utf-8") as f:
        f.write(en)


SPECIALI = {"404.html"}   # C161: pagine scritte da seo.py e fuori da sitemap, ricerca e pagine /en/


def scrivi_404():
    """C161: 404.html (GitHub Pages la mostra per ogni indirizzo che non esiste, anche dentro /en/).
    Stessa testata e stesso piè di pagina del sito (presi da accessibilita-sito.html), percorsi dalla radice
    perché la pagina può comparire a qualsiasi profondità, noindex; italiano sopra e inglese sotto."""
    with open(os.path.join(CARTELLA, "accessibilita-sito.html"), encoding="utf-8") as f:
        s = f.read()
    capo = "\n".join([INIZIO, "<title>Pagina non trovata · Moon Festival</title>",
                      '<meta name="robots" content="noindex, follow">'] + favicon("") + [FINE])
    s = re.sub(re.escape(INIZIO) + r".*?" + re.escape(FINE), lambda _: capo, s, flags=re.S)
    coll_it = [("/", "Home"), ("/call", "Open call"), ("/info", "Info utili"), ("/chi-siamo", "Chi siamo")]
    coll_en = [("/", "Home"), ("/call", "Open call"), ("/info", "Info"), ("/chi-siamo", "About")]
    def bottoni(coll):
        return '<div class="gruppo-bottoni" style="margin-top:24px">' + "".join(
            f'<a class="bottone" href="{u}"><span>{t}</span><svg aria-hidden="true"><use href="#freccia"/></svg></a>'
            for u, t in coll) + "</div>"
    main = ('<main id="contenuto">\n<section class="sfondo-rosa"><div class="contenitore hero-pagina__inner">'
            '<h1 class="h1">Questa pagina è finita fuori orbita.</h1>'
            '<p class="lead">L’abbiamo cercata dappertutto: nelle cantine, sotto le scenografie, dietro la chiesa. Niente. '
            'Forse l’indirizzo è cambiato con il sito nuovo, forse non è mai esistita. Intanto, da qui si torna sulla Terra:</p>'
            + bottoni(coll_it) + '</div></section>\n'
            '<section class="sfondo-bianco sezione"><div class="contenitore" lang="en">'
            '<h2 class="h2">This page has drifted out of orbit.</h2>'
            '<p class="lead">We looked everywhere: in the cellars, under the sets, behind the church. Nothing. '
            'Maybe the address changed with the new site, maybe it never existed. In the meantime, here is the way back to Earth:</p>'
            + bottoni(coll_en) + '</div></section>\n</main>')
    s = re.sub(r"<main\b.*?</main>", lambda _: main, s, flags=re.S)
    s = re.sub(r'\s*<div class="lingue".*?</div>', "", s, count=1, flags=re.S)   # il cambio lingua qui non ha una pagina «gemella»
    s = re.sub(r' data-interno="[^"]*"', "", s)
    s = re.sub(r'\b(href|src|action)="(?!https?:|/|#|mailto:|tel:|data:)([^"]*)"',
               lambda m: f'{m.group(1)}="/' + (m.group(2)[2:] if m.group(2).startswith("./") else ("" if m.group(2) == "." else m.group(2))) + '"', s)
    with open(os.path.join(CARTELLA, "404.html"), "w", encoding="utf-8") as f:
        f.write(s)


def main():
    testi = leggi_testi()
    scrivi_rinvii()
    scrivi_404()
    fatte, errori = [], []
    for percorso in sorted(glob.glob(os.path.join(CARTELLA, "*.html"))):
        if os.path.basename(percorso) in RINVII or os.path.basename(percorso) in SPECIALI:
            continue
        nome, errore = aggiorna_pagina(percorso, testi)
        (errori.append(errore) if errore else fatte.append(nome))
    # C103 · pagine inglesi: scritte dalle italiane appena aggiornate, poi il blocco SEO in inglese
    import inglese
    for nome in inglese.genera(escluse=tuple(RINVII) + tuple(SPECIALI), testi=testi):
        _, errore = aggiorna_pagina(os.path.join(CARTELLA, "en", nome), testi)
        if errore:
            errori.append("en/" + errore)
    scrivi_rinvio_en()
    pagine = ["index.html"] + [p for p in fatte if p != "index.html" and p not in MAI_INDICIZZARE]
    scrivi_sitemap(pagine)
    print(f"{len(fatte)} pagine aggiornate, anche in en/ · indicizza: {INDICIZZA} · base: {BASE}")
    for x in errori:
        print("ATTENZIONE:", x)


if __name__ == "__main__":
    main()
