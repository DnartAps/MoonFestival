#!/usr/bin/env python3
"""Moon Festival · pagine inglesi in /en/ (C103, regole sito-funzioni 4 e 26).

Da ogni pagina italiana della cartella del sito e da js/testi.js scrive en/<pagina>.html
con il testo inglese già nell'HTML (lang="en"):
  - elementi con data-t: contenuto = testo EN della chiave;
  - data-t-alt, data-t-aria, data-t-title, data-t-ph: alt, aria-label, title, placeholder in EN;
  - percorsi di css, js, assets, favicon: con ../ davanti; i link alle pagine restano
    uguali, così dalle pagine /en/ si va alle pagine /en/;
  - <html data-radice="../">: js/gallery.js e js/programma.js lo mettono davanti alle foto.
Il blocco SEO (titolo, descrizione, canonical, hreflang, Open Graph) lo scrive poi
strumenti/seo.py, che lancia questo script: di solito basta `python3 strumenti/seo.py`.

LE PAGINE IN en/ NON SI MODIFICANO MAI A MANO: si cambia la pagina italiana o js/testi.js
e si rilancia seo.py.

Uso da solo (solo per prova), dalla cartella del sito:
    python3 strumenti/inglese.py            scrive le pagine
    python3 strumenti/inglese.py --controlla  elenca i testi rimasti uguali all'italiano
"""
import glob
import html
import os
import re
import sys
from html.parser import HTMLParser

CARTELLA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
EN = os.path.join(CARTELLA, "en")
RADICE = "../"
VUOTI = {"area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source",
         "track", "wbr", "use", "path", "circle", "rect", "line", "polyline", "polygon", "ellipse", "stop"}
ATTRIBUTI = {"data-t-alt": "alt", "data-t-aria": "aria-label", "data-t-title": "title", "data-t-ph": "placeholder"}
NOTA = "<!-- Pagina scritta da strumenti/inglese.py (C103) dalla pagina italiana e da js/testi.js: non modificare a mano -->"


def leggi_testi():
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import seo  # stesso lettore di js/testi.js
    return seo.leggi_testi()


def pagine_italiane(escluse=()):
    return sorted(os.path.basename(p) for p in glob.glob(os.path.join(CARTELLA, "*.html"))
                  if os.path.basename(p) not in escluse)


class Zone(HTMLParser):
    """Trova, per ogni elemento con data-t, dove inizia e finisce il suo contenuto."""

    def __init__(self, testo):
        super().__init__(convert_charrefs=False)
        self.righe = [0]
        for riga in testo.splitlines(keepends=True):
            self.righe.append(self.righe[-1] + len(riga))
        self.pila, self.zone = [], []

    def posizione(self):
        r, c = self.getpos()
        return self.righe[r - 1] + c

    def handle_starttag(self, tag, attrs):
        if tag in VUOTI:
            return
        inizio = self.posizione() + len(self.get_starttag_text())
        self.pila.append((tag, dict(attrs).get("data-t"), inizio))

    def handle_startendtag(self, tag, attrs):
        pass

    def handle_endtag(self, tag):
        fine = self.posizione()
        for i in range(len(self.pila) - 1, -1, -1):
            if self.pila[i][0] == tag:
                t, chiave, inizio = self.pila[i]
                if chiave:
                    self.zone.append((inizio, fine, chiave))
                del self.pila[i:]
                return


def traduci_contenuti(s, testi, mancanti):
    p = Zone(s)
    p.feed(s)
    p.close()
    esterne, fine_ultima = [], -1
    for z in sorted(p.zone):             # solo le più esterne: dentro c'è già il testo EN intero
        if z[0] >= fine_ultima:
            esterne.append(z)
            fine_ultima = z[1]
    for inizio, fine, chiave in reversed(esterne):
        t = testi.get(chiave, {}).get("en")
        if t is None:
            mancanti.add(chiave)
            continue
        s = s[:inizio] + t + s[fine:]
    return s


def traduci_attributi(s, testi, mancanti):
    def tag(m):
        t = m.group(0)
        for dato, attributo in ATTRIBUTI.items():
            k = re.search(r'\s' + dato + r'="([^"]+)"', t)
            if not k:
                continue
            valore = testi.get(k.group(1), {}).get("en")
            if valore is None:
                mancanti.add(k.group(1))
                continue
            valore = html.escape(valore, quote=True)
            if re.search(r'\s' + attributo + r'="[^"]*"', t):
                t = re.sub(r'(\s' + attributo + r'=")[^"]*(")', lambda x: x.group(1) + valore + x.group(2), t, count=1)
            else:
                t = re.sub(r'\s' + dato + r'="', lambda x: f' {attributo}="{valore}"' + x.group(0), t, count=1)
        return t
    return re.sub(r'<[a-zA-Z][^<>]*\sdata-t-(?:alt|aria|title|ph)="[^"]*"[^<>]*>', tag, s)


def percorso(url, pagine):
    """../ davanti ai file del sito; i link alle pagine restano come sono."""
    if not url or re.match(r'^([a-z][a-z0-9+.-]*:|#|/|\?|\.\./)', url, re.I):
        return url
    if url in ("./", "."):
        return url
    nome = re.split(r'[?#]', url)[0]
    if nome in pagine:
        return url
    return RADICE + url


def correggi_percorsi(s, pagine):
    def attributo(m):
        nome, valore = m.group(2), m.group(3)
        if nome == "srcset":
            parti = [x.strip() for x in valore.split(",") if x.strip()]
            valore = ", ".join(" ".join([percorso(p.split()[0], pagine)] + p.split()[1:]) for p in parti)
        else:
            valore = percorso(valore, pagine)
        return f'{m.group(1)}{nome}="{valore}"'
    return re.sub(r'(\s)(href|src|srcset|data-src|poster|action)="([^"]*)"', attributo, s)


def scrivi_pagina(nome, testi, pagine, mancanti):
    with open(os.path.join(CARTELLA, nome), encoding="utf-8") as f:
        s = f.read()
    s = traduci_contenuti(s, testi, mancanti)
    s = traduci_attributi(s, testi, mancanti)
    s = correggi_percorsi(s, pagine)
    s = re.sub(r'<html lang="it"', f'<html lang="en" data-radice="{RADICE}"', s, count=1)
    s = s.replace("<head>", "<head>\n" + NOTA, 1)
    with open(os.path.join(EN, nome), "w", encoding="utf-8") as f:
        f.write(s)


def genera(escluse=(), testi=None):
    """Scrive tutte le pagine en/. Restituisce l'elenco dei nomi scritti."""
    testi = testi or leggi_testi()
    os.makedirs(EN, exist_ok=True)
    pagine = set(pagine_italiane(escluse))
    nomi_pagine = pagine | {p[:-5] for p in pagine}
    mancanti = set()
    for nome in sorted(pagine):
        scrivi_pagina(nome, testi, nomi_pagine, mancanti)
    for vecchia in glob.glob(os.path.join(EN, "*.html")):   # pagine italiane tolte: via anche da en/
        if os.path.basename(vecchia) not in pagine:
            os.remove(vecchia)
    for k in sorted(mancanti):
        print("ATTENZIONE: manca il testo EN di", k)
    return sorted(pagine)


class SoloTesto(HTMLParser):
    """Testi visibili fuori dagli elementi con data-t (per il controllo)."""

    def __init__(self):
        super().__init__()
        self.pila, self.testi, self.salta = [], [], 0

    def handle_starttag(self, tag, attrs):
        if tag in VUOTI:
            return
        a = dict(attrs)
        dentro = bool(a.get("data-t")) or tag in ("script", "style", "svg")
        self.pila.append((tag, dentro))
        self.salta += dentro

    def handle_endtag(self, tag):
        for i in range(len(self.pila) - 1, -1, -1):
            if self.pila[i][0] == tag:
                for _, d in self.pila[i:]:
                    self.salta -= d
                del self.pila[i:]
                return

    def handle_data(self, data):
        if not self.salta and data.strip():
            self.testi.append(" ".join(data.split()))


def controlla():
    """Elenca i testi delle pagine en/ che non vengono da testi.js (possibile italiano rimasto)."""
    for p in sorted(glob.glob(os.path.join(EN, "*.html"))):
        x = SoloTesto()
        with open(p, encoding="utf-8") as f:
            corpo = f.read().split("<body", 1)[-1]
        x.feed("<body" + corpo)
        if x.testi:
            print(os.path.basename(p), "·", " | ".join(x.testi))


if __name__ == "__main__":
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    if "--controlla" in sys.argv:
        controlla()
    else:
        import seo
        fatte = genera(escluse=tuple(seo.RINVII) + tuple(seo.SPECIALI))
        print(f"{len(fatte)} pagine scritte in en/ (il blocco SEO lo scrive seo.py)")
