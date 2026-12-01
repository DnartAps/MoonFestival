#!/usr/bin/env python3
"""Moon Festival · rigenera js/moduli-dati.js dal foglio «Domande dei moduli del sito» (Cabina C84).

Il foglio è la fonte delle domande dei 10 moduli: una scheda per modulo, righe viola = pagine,
righe bianche = domande (colonne: Sezione, ID, Tipo, Obbligatoria, Domanda, Spiegazione,
Opzioni, Altro libero, Compare solo se, Note). Le righe con TOGLIERE nelle Note si saltano.
La sezione «Prima di iniziare» non è una pagina: le sue righe vanno in cima alla pagina dopo (Chi sei).
I campi con «fonte» (laboratori, turni) prendono le opzioni dal Programma: le opzioni del foglio sono segnaposto.

Cosa NON sta nel foglio e si prende dal js/moduli-dati.js attuale (per id di modulo, pagina e campo):
  - titolo, breve, lead e info di ogni modulo; intro delle pagine;
  - dettagli tecnici dei campi: auto, max, min, multipli, accetta, link, righe, fonte, maxlen, maiuscolo.
L'inglese: se il testo italiano non è cambiato si tiene l'inglese che c'è; per i testi nuovi si cerca
in strumenti/moduli-inglese.json (italiano → inglese). Se manca, lo script si ferma e li elenca.

Uso, dalla cartella del sito:
    python3 strumenti/moduli-dal-foglio.py foglio.json            # controlla e mostra le differenze
    python3 strumenti/moduli-dal-foglio.py foglio.json --scrivi   # scrive js/moduli-dati.js
foglio.json: {"Artisti": [[cella, ...], ...], ...} con le righe delle schede (prima riga = intestazioni),
scaricato dal foglio con il connettore Google Sheets.
Dopo: python3 strumenti/regole-moduli.py .claude/apps-script/moduli-moon.gs e nuova versione dello script.
"""
import datetime
import json
import os
import re
import sys

CARTELLA = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FILE_JS = os.path.join(CARTELLA, "js", "moduli-dati.js")
FILE_EN = os.path.join(CARTELLA, "strumenti", "moduli-inglese.json")

SCHEDE = [
    ("artisti", "Artisti"), ("installazioni", "Installazioni"), ("laboratori", "Laboratori"),
    ("moon-lab", "Moon Lab"), ("volontari", "Volontari"), ("cantina", "Apri la tua cantina"),
    ("adotta", "Adotta un artista"), ("moon-walk", "Moon Walk"), ("registrazione", "Registrazione"),
    ("iscrizione-laboratori", "Iscrizione lab"),
]
TIPI = {"testo", "area", "email", "tel", "data", "numero", "link", "cap", "comune",
        "scelta", "scelte", "file", "consenso", "info"}
TECNICI = ["auto", "max", "min", "multipli", "accetta", "link", "righe", "fonte", "maxlen", "maiuscolo"]
# Dettagli tecnici dei campi nuovi (non sono nel foglio)
NUOVI_TECNICI = {"pausa_cura": {"max": 2000}}


def slug(t):
    return re.sub(r"[^a-z0-9]+", "-", t.lower()).strip("-")


def leggi_js():
    s = open(FILE_JS, encoding="utf-8").read()
    i = s.index("window.MOON_MODULI")
    return s[:i], json.loads(s[s.index("=", i) + 1:].strip().rstrip(";"))


def condizione(testo):
    """«durata = 30–45 minuti oppure Oltre 45 minuti», «materiali ≠ No», «persone > 1»."""
    m = re.match(r"\s*(\w+)\s*(=|≠|>)\s*(.+?)\s*$", testo)
    if not m:
        raise ValueError("condizione non capita: " + testo)
    campo, op, val = m.groups()
    if op == ">":
        return {"campo": campo, "piuDi": int(val)}
    valori = [v.strip() for v in re.split(r"\s+oppure\s+", val)]
    v = valori[0] if len(valori) == 1 else valori
    return {"campo": campo, ("vale" if op == "=" else "non"): v}


class Inglese:
    def __init__(self, vecchio):
        self.mappa, self.mancanti = {}, []

        def raccogli(x):
            if isinstance(x, dict):
                if set(x) == {"it", "en"} and isinstance(x["it"], str):
                    self.mappa.setdefault(x["it"], x["en"])
                for v in x.values():
                    raccogli(v)
            elif isinstance(x, list):
                for v in x:
                    raccogli(v)
        raccogli(vecchio)
        if os.path.exists(FILE_EN):
            self.mappa.update(json.load(open(FILE_EN, encoding="utf-8")))

    def __call__(self, it, dove):
        if it in self.mappa:
            return {"it": it, "en": self.mappa[it]}
        self.mancanti.append((dove, it))
        return {"it": it, "en": "[EN MANCANTE]"}


def costruisci(righe, vecchio_modulo, en, nome):
    vecchi_blocchi = {b["id"]: b for b in vecchio_modulo.get("blocchi", [])}
    vecchi_campi = {q["id"]: q for b in vecchio_modulo.get("blocchi", []) for q in b["campi"]}
    blocchi, problemi, in_attesa = [], [], None
    for n, r in enumerate(righe[1:], start=2):
        r = (list(r) + [""] * 11)[:11]
        sez, cid, tipo, obbl, dom, spieg, opz, altro, se, note = [c.strip() for c in r[:10]]
        if "TOGLIERE" in note.upper():
            continue
        if sez == "Prima di iniziare":
            in_attesa = {"campi": []}
            blocchi.append(in_attesa)
            continue
        if sez:
            bid = slug(sez)
            b = {"id": bid, "titolo": None}
            vb = vecchi_blocchi.get(bid)
            b["titolo"] = vb["titolo"] if vb and vb["titolo"]["it"] == sez else en(sez, f"{nome} · pagina")
            if vb and "intro" in vb:
                b["intro"] = vb["intro"]
            if se:
                b["se"] = condizione(se)
            b["campi"] = []
            if in_attesa is not None:
                b["campi"], in_attesa = in_attesa["campi"], None
                blocchi.pop()
            blocchi.append(b)
            continue
        if not (cid or tipo or dom):
            continue
        if not blocchi:
            problemi.append(f"{nome} riga {n}: domanda prima di ogni pagina")
            continue
        if not cid:
            problemi.append(f"{nome} riga {n}: domanda senza ID («{dom[:50]}»)")
            continue
        if tipo not in TIPI:
            problemi.append(f"{nome} riga {n}: tipo sconosciuto «{tipo}»")
            continue
        vq = vecchi_campi.get(cid, {})

        def testo(it, chiave, dove):
            # stesso campo, stesso italiano: si tiene l'inglese di prima (anche se lo stesso testo altrove è tradotto diverso)
            v = vq.get(chiave)
            if isinstance(v, dict) and v.get("it") == it:
                return v
            return en(it, dove)

        q = {"id": cid, "tipo": tipo}
        if obbl.lower() == "sì":
            q["obbl"] = True
        q["et"] = testo(dom, "et", f"{nome} · {cid}")
        if spieg:
            q["aiuto"] = testo(spieg, "aiuto", f"{nome} · {cid} · spiegazione")
        if opz and "fonte" not in vq:
            vecchie = {o["it"]: o for o in vq.get("opz", [])}
            q["opz"] = [vecchie.get(o.strip()) or en(o.strip(), f"{nome} · {cid} · opzione")
                        for o in opz.split("\n") if o.strip()]
        if altro.lower() == "sì":
            q["altro"] = True
        if se:
            q["se"] = condizione(se)
        tec = vq if vq else NUOVI_TECNICI.get(cid, {})
        for k in TECNICI:
            if k in tec:
                q[k] = tec[k]
        blocchi[-1]["campi"].append(q)
    # stesso ordine delle chiavi del file di prima: intro dopo campi
    blocchi = [dict([(k, v) for k, v in b.items() if k != "intro"] + ([("intro", b["intro"])] if "intro" in b else []))
               for b in blocchi if b["campi"]]
    return blocchi, problemi


def differenze(vecchio, nuovo):
    out = []
    for m in nuovo:
        vb = {b["id"]: b for b in vecchio[m]["blocchi"]}
        nb = {b["id"]: b for b in nuovo[m]["blocchi"]}
        for b in nb:
            if b not in vb:
                out.append(f"{m}: pagina nuova «{nb[b]['titolo']['it']}» ({len(nb[b]['campi'])} campi)")
            elif {k: v for k, v in vb[b].items() if k != "campi"} != {k: v for k, v in nb[b].items() if k != "campi"}:
                out.append(f"{m}: pagina {b} cambia titolo, intro o condizione")
        for b in vb:
            if b not in nb:
                out.append(f"{m}: pagina tolta «{vb[b]['titolo']['it']}»")
        vc = {q["id"]: (b["id"], q) for b in vecchio[m]["blocchi"] for q in b["campi"]}
        nc = {q["id"]: (b["id"], q) for b in nuovo[m]["blocchi"] for q in b["campi"]}
        for c in nc:
            if c not in vc:
                out.append(f"{m}: campo nuovo {c} (pagina {nc[c][0]})")
                continue
            if vc[c][0] != nc[c][0]:
                out.append(f"{m}: campo {c} spostato da {vc[c][0]} a {nc[c][0]}")
            for k in sorted(set(vc[c][1]) | set(nc[c][1])):
                if vc[c][1].get(k) != nc[c][1].get(k):
                    out.append(f"{m}: {c}.{k}: {json.dumps(vc[c][1].get(k), ensure_ascii=False)[:150]} → "
                               f"{json.dumps(nc[c][1].get(k), ensure_ascii=False)[:150]}")
        for c in vc:
            if c not in nc:
                out.append(f"{m}: campo tolto {c} (era in {vc[c][0]})")
        vo = [q["id"] for b in vecchio[m]["blocchi"] for q in b["campi"] if q["id"] in nc]
        no = [q["id"] for b in nuovo[m]["blocchi"] for q in b["campi"] if q["id"] in vc]
        if vo != no:
            out.append(f"{m}: cambia l'ordine dei campi")
    return out


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    foglio = json.load(open(sys.argv[1], encoding="utf-8"))
    testa, vecchio = leggi_js()
    en = Inglese(vecchio)
    nuovo, problemi = {}, []
    for mid, scheda in SCHEDE:
        if scheda not in foglio:
            problemi.append(f"manca la scheda {scheda}")
            continue
        vm = vecchio.get(mid, {})
        blocchi, p = costruisci(foglio[scheda], vm, en, scheda)
        problemi += p
        nuovo[mid] = {k: v for k, v in vm.items() if k != "blocchi"}
        nuovo[mid]["blocchi"] = blocchi
    for p in problemi:
        print("PROBLEMA:", p)
    for dove, it in en.mancanti:
        print(f"INGLESE MANCANTE ({dove}): {it}")
    if problemi or en.mancanti:
        sys.exit(1)
    diff = differenze(vecchio, nuovo)
    print("\n".join(diff) if diff else "Nessuna differenza dal js/moduli-dati.js attuale.")
    if "--scrivi" in sys.argv:
        oggi = datetime.date.today().strftime("%d/%m/%Y")
        testa = re.sub(r"Aggiornato dal foglio del [0-9/]+\.", f"Aggiornato dal foglio del {oggi}.", testa)
        with open(FILE_JS, "w", encoding="utf-8") as f:
            f.write(testa + "window.MOON_MODULI = " + json.dumps(nuovo, ensure_ascii=False, indent=1) + ";\n")
        print("Scritto", FILE_JS)


if __name__ == "__main__":
    main()
