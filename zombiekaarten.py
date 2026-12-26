"""De maps voor Zombies. Anders dan de gewone maps zijn ze niet gespiegeld.

Elke map heeft gebieden met een nummer. Je begint in gebied 0. De rest gaat open als iemand een deur koopt.
- deuren: tussen twee gebieden, met een prijs.
- ramen: hier klimmen zombies naar binnen. Spelers kunnen er niet doorheen.
- graven: hier kruipen zombies uit de grond (of uit een gat in de vloer).
- plekken: wat er aan de muur staat (perk, wapen of plek voor de mystery box).
"""
from kaarten import MATEN, PROPS, P, huis, wand

RAAM_BREED, DEUR_BREED = 1.6, 2.4
ALLE_PROPS = {pid: p for props in PROPS.values() for pid, p in props.items()}


def deur(richting, plek, midden, prijs, a, b):
    """Een deur in een muur langs de x- of z-as, tussen gebied a en b."""
    return {"richting": richting, "plek": plek, "midden": midden, "prijs": prijs, "gebieden": [a, b]}


def raam(richting, plek, midden, buiten, gebied):
    """buiten = 1 of -1: aan welke kant van de muur de zombies aankomen."""
    x, z = (midden, plek) if richting == "x" else (plek, midden)
    nx, nz = (0, buiten) if richting == "x" else (buiten, 0)
    return {"richting": richting, "plek": plek, "midden": midden, "p": [x, z], "n": [nx, nz], "gebied": gebied}


def plek(soort, x, z, nx, nz, wat=None, prijs=0):
    """Iets tegen een muur. (x, z) is de plek op de muur, (nx, nz) wijst de kamer in."""
    return {"soort": soort, "p": [x, z], "n": [nx, nz], "wat": wat, "prijs": prijs}


def muren(lijst, deuren, ramen):
    """Maak de muren (richting, plek, van, tot, hoogte, soort), met een gat voor elke deur en elk raam."""
    blokken = []
    for richting, lijn, van, tot, h, soort in lijst:
        gaten = [(g["midden"] - breed / 2, g["midden"] + breed / 2, wat)
                 for groep, breed, wat in ((deuren, DEUR_BREED, "deur"), (ramen, RAAM_BREED, "raam")) for g in groep
                 if g["richting"] == richting and g["plek"] == lijn and van < g["midden"] < tot]
        blokken += wand(richting, lijn, van, tot, gaten, h, soort)
    return blokken


def kasten(plekken):
    """De botsblokken van perk-automaten en de plekken voor de box. Ze worden in static/zombies.js getekend."""
    blokken = []
    for p in plekken:
        if p["soort"] == "wapen":
            continue
        breed, hoog, diep = (1.1, 2.1, 0.7) if p["soort"] == "perk" else (1.8, 0.8, 0.9)
        (x, z), (nx, nz) = p["p"], p["n"]
        blokken.append((x + nx * diep / 2, 0, z + nz * diep / 2, *((breed, hoog, diep) if nz else (diep, hoog, breed)), "onzichtbaar"))
    return blokken


# ---------- 1. Ziekenhuis ----------
#   x:  -32      -18         0     4        18      32
#   +------------------------+----------------------+  z = -20
#   |      8 binnentuin      |      7 garage        |
#   +---------+--------------+-+-----------+--------+  z = -6
#   |         | 3 ziekenzaal   | 4 mortuar.|        |
#   |5 kantine+-----+----------+-+---------+ 6 lab  |  z = 7
#   |         | 1   |   0 hal    | 2 oper. |        |
#   +---------+-----+------------+---------+--------+  z = 20
ZH_DEUREN = [
    deur("z", -7, 13.2, 750, 0, 1), deur("z", 7, 13.2, 1000, 0, 2), deur("x", 7, -12.8, 1000, 1, 3),
    deur("x", 7, 12.8, 1000, 2, 4), deur("z", 4, 0.2, 1250, 3, 4),
    deur("z", -18, 13, 1000, 1, 5), deur("z", -18, -1.6, 1250, 3, 5), deur("z", 18, 13, 1000, 2, 6), deur("z", 18, 1.6, 1250, 4, 6),
    deur("x", -6, -6, 1250, 3, 8), deur("x", -6, 11, 1250, 4, 7), deur("x", -6, -25, 1250, 5, 8), deur("x", -6, 25, 1250, 6, 7),
    deur("z", 0, -13, 1500, 7, 8),
]
ZH_RAMEN = [
    raam("x", 20, -4.6, 1, 0), raam("x", 20, 0, 1, 0), raam("x", 20, 4.6, 1, 0),
    raam("x", 20, -10, 1, 1), raam("x", 20, -15, 1, 1), raam("x", 20, 10, 1, 2), raam("x", 20, 15, 1, 2),
    raam("z", -32, 14, -1, 5), raam("z", -32, 1, -1, 5), raam("x", 20, -25, 1, 5),
    raam("z", 32, 14, 1, 6), raam("z", 32, 1, 1, 6), raam("x", 20, 25, 1, 6),
    raam("x", -20, 8, -1, 7), raam("x", -20, 20, -1, 7), raam("z", 32, -13, 1, 7),
    raam("x", -20, -8, -1, 8), raam("x", -20, -20, -1, 8), raam("z", -32, -13, -1, 8),
]
# Gaten in de vloer van de zalen zonder ramen: (x, z, gebied)
ZH_GATEN = [(-15.6, -3.4, 3), (-3.4, 2.6, 3), (1.6, -3.6, 3), (7, -2, 4), (15.6, 4.6, 4)]
ZH_PLEKKEN = [
    plek("wapen", -3.6, 7.15, 0, 1, "havik", 500), plek("wapen", 3.6, 7.15, 0, 1, "dubbel", 500),
    plek("perk", -6.85, 17.4, 1, 0, "adem"),
    plek("kist", -17.85, 17, 1, 0), plek("perk", -9.4, 7.15, 0, 1, "vlug"), plek("wapen", -7.15, 17.6, -1, 0, "wesp", 1000),
    plek("wapen", 9.6, 7.15, 0, 1, "ram", 1200), plek("kist", 17.85, 17, -1, 0),
    plek("perk", -17.85, 4.4, 1, 0, "dubbel"), plek("kist", -8, 6.85, 0, -1), plek("wapen", 3.85, -3.8, -1, 0, "vk7", 1400),
    plek("wapen", 7.4, 6.85, 0, -1, "otter", 1300), plek("kist", 15.6, -5.85, 0, 1),
    plek("kist", -31.85, 8, 1, 0), plek("wapen", -18.15, 6, -1, 0, "fret", 1200),
    plek("kist", 31.85, 8, -1, 0), plek("wapen", 18.15, 7, 1, 0, "wolf", 1500),
    plek("perk", 14, -19.85, 0, 1, "stier"), plek("wapen", 18, -6.15, 0, -1, "beer", 2500), plek("kist", 5, -6.15, 0, -1),
    plek("wapen", -14, -6.15, 0, -1, "kraker", 1600), plek("kist", -14, -19.85, 0, 1),
]
ZH_MUREN = [
    ("x", -20, -32.15, 32.15, 3.2, "ziekmuur"), ("x", 20, -32.15, 32.15, 3.2, "ziekmuur"),
    ("z", -32, -19.85, 19.85, 3.2, "ziekmuur"), ("z", 32, -19.85, 19.85, 3.2, "ziekmuur"),
    ("x", -6, -31.85, 31.85, 3.2, "ziekmuur"), ("x", 7, -17.85, 17.85, 3.2, "ziekmuur"),
    ("z", -18, -5.85, 19.85, 3.2, "ziekmuur"), ("z", 18, -5.85, 19.85, 3.2, "ziekmuur"),
    ("z", -7, 7.15, 19.85, 3.2, "ziekmuur"), ("z", 7, 7.15, 19.85, 3.2, "ziekmuur"),
    ("z", 4, -5.85, 6.85, 3.2, "ziekmuur"), ("z", 0, -19.85, -6.15, 3.2, "ziekmuur"),
]
ZIEKENHUIS = [
    *muren(ZH_MUREN, ZH_DEUREN, ZH_RAMEN), *kasten(ZH_PLEKKEN),
    (0, 3.2, 7, 64.6, 0.25, 26.6, "nachtplafond"), (16.15, 3.2, -13.3, 32.3, 0.25, 14, "nachtplafond"),       # de binnentuin heeft geen dak
    # 0 hal
    (0, 0, 13.4, 3.2, 1.1, 0.8, "balie"), P("wachtbank", -5.9, 10, 1), P("wachtbank", 5.9, 10, 1), P("kamerplant", 6.3, 18.8), P("brandblusser", -1.2, 7.5),
    # 1 wachtkamer
    P("wachtbank", -13.2, 12), P("wachtbank", -13.2, 15.4), P("prullenbak", -7.6, 8.2), P("kamerplant", -17.3, 19.2), P("infobord", -10.4, 15, 1),
    # 2 operatiekamer
    (12.6, 0, 13.2, 2.1, 0.95, 0.8, "operatietafel"), (7.7, 0, 18, 0.8, 1.9, 1.6, "medicijnkast"), P("brandblusser", 7.5, 10.6), (15.4, 0, 9.6, 2.0, 0.7, 1.0, "ziekenbed"),
    # 3 ziekenzaal
    *[(x, 0, z, 2.0, 0.7, 1.0, "ziekenbed") for x, z in ((-12.4, -3.2), (-9.4, 1.4), (-13.4, 1.6), (-3.8, -0.8), (0.4, 1.8), (-1, -4.6))],
    (-6.6, 0, 1.4, 0.4, 1.8, 2.4, "kamerscherm"), P("vuilniszak", 3.3, 6), P("prullenbak", -17.4, -5.3),
    # 4 mortuarium
    (17.3, 0, -3.4, 1.0, 2.2, 1.6, "lijkenkast"), (4.8, 0, -4.4, 1.2, 2.2, 1.7, "lijkenkast"),
    (11.4, 0, 0.4, 2.1, 0.95, 0.8, "operatietafel"), (14.6, 0, 3, 0.8, 0.95, 2.1, "operatietafel"), P("emmer", 9, 3),
    # 5 kantine
    *[(x, 0, z, 1.8, 0.76, 1.0, "eettafel") for x, z in ((-27.6, 5), (-22.4, 9.4), (-27.6, 12), (-22.6, 16.6))],
    P("koffieautomaat", -31.4, -4.6, 1), P("eetstoel", -25.8, 5), P("eetstoel", -24, 16.6), P("prullenbak", -18.7, 18), (-25, 0, 0.8, 3.2, 1.1, 0.8, "balie"),
    # 6 laboratorium
    (25, 0, 5, 3.2, 1.1, 0.8, "balie"), (25, 0, 11, 3.2, 1.1, 0.8, "balie"), (22, 0, 16.6, 2.1, 0.95, 0.8, "operatietafel"),
    (31.4, 0, -4, 0.8, 1.9, 1.6, "medicijnkast"), (18.7, 0, 18, 0.8, 1.9, 1.6, "medicijnkast"), P("gasfles", 28.6, 17), P("gasfles", 29.2, 17), P("wasmachine", 29.4, 5),
    # 7 garage met ambulances
    (8, 0, -13, 4.6, 2.2, 2.0, "busje"), (21, 0, -12.6, 4.6, 2.2, 2.0, "busje"), P("vat", 31, -18.6), P("vat", 30.2, -18.9), P("gereedschap", 1, -18.8), P("steekwagen", 27.6, -9),
    # 8 binnentuin
    (-16, 0, -12.8, 3.4, 0.7, 3.4, "fontein"), (-16, 0, -12.8, 0.8, 2.4, 0.8, "fonteinpaal"), (-26, 0, -16, 0.6, 5, 0.6, "dodeboom"), (-5, 0, -15.6, 0.6, 5, 0.6, "dodeboom"),
    P("bank", -21, -9), P("bank", -10, -16.6), P("bloembak", -30.6, -8), P("bloembak", -3, -9),
]


# ---------- 2. Kerkhof ----------
#   x: -34       -20     -8       8      20       34
#   +----------------------------------------------+  z = -21
#   |                  6 ruïne                     |
#   +---------+------------------------+-----------+  z = -8
#   |         |      3 grafveld        |           |
#   | 4 bos   +-------+--------+-------+  5 erf    |  z = 5
#   |         | 1 oud | 0 kapel| 2 tuin|           |
#   +---------+-------+--------+-------+-----------+  z = 21
KH_DEUREN = [
    deur("z", -8, 15.2, 750, 0, 1), deur("z", 8, 15.2, 750, 0, 2), deur("x", 10, 0, 1250, 0, 3),
    deur("x", 5, -13.8, 1000, 1, 3), deur("x", 5, 13.8, 1000, 2, 3),
    deur("z", -20, 14, 1000, 1, 4), deur("z", 20, 14, 1000, 2, 5), deur("z", -20, -1, 1250, 3, 4), deur("z", 20, -1, 1250, 3, 5),
    deur("x", -8, -27, 1250, 4, 6), deur("x", -8, 27, 1250, 5, 6), deur("x", -8, -8, 1500, 3, 6), deur("x", -8, 8, 1500, 3, 6),
]
KH_RAMEN = [
    raam("x", 21, -5, 1, 0), raam("x", 21, 0, 1, 0), raam("x", 21, 5, 1, 0),
    raam("x", 21, -14, 1, 1), raam("x", 21, 14, 1, 2),
    raam("z", -34, 13, -1, 4), raam("z", -34, 0, -1, 4), raam("x", 21, -27, 1, 4),
    raam("z", 34, 13, 1, 5), raam("z", 34, 0, 1, 5), raam("x", 21, 27, 1, 5),
    raam("x", -21, -22, -1, 6), raam("x", -21, -8, -1, 6), raam("x", -21, 8, -1, 6), raam("x", -21, 22, -1, 6),
    raam("z", -34, -14, -1, 6), raam("z", 34, -14, 1, 6),
]
# (x, z, gebied) van de steen; de zombie komt er vlak voor omhoog
KH_GRAVEN = [(-16.6, 11.4, 1), (-12.4, 11.4, 1), (-11, 17, 1), (16.6, 11.4, 2), (12.6, 9.4, 2),
             (-14.6, -4.4, 3), (-8.4, -5, 3), (-5, 1.4, 3), (5, 1.4, 3), (8.4, -5, 3), (14.6, -4.4, 3), (-11, 0, 3), (11, 0, 3),
             (-29, 6, 4), (-24, 8, 4), (-29.4, 17.6, 4), (29, 17.4, 5), (24, -4.4, 5),
             (-28, -17, 6), (-17, -12, 6), (-13, -17.4, 6), (13, -17.4, 6), (17, -12, 6), (28, -17, 6), (0, -17.6, 6)]
KH_PLEKKEN = [
    plek("wapen", -4.6, 10.15, 0, 1, "havik", 500), plek("wapen", 4.6, 10.15, 0, 1, "dubbel", 500),
    plek("perk", -7.85, 18.8, 1, 0, "adem"),
    plek("kist", -19.85, 18, 1, 0), plek("perk", -10.4, 5.15, 0, 1, "vlug"), plek("wapen", -8.15, 18.8, -1, 0, "wesp", 1000),
    plek("kist", 19.85, 18, -1, 0), plek("perk", 10.4, 5.15, 0, 1, "dubbel"), plek("wapen", 8.15, 18.8, 1, 0, "ram", 1200),
    plek("kist", 0, -7.85, 0, 1), plek("wapen", -10, 4.85, 0, -1, "vk7", 1400), plek("wapen", 10, 4.85, 0, -1, "otter", 1300),
    plek("kist", -33.85, 7, 1, 0), plek("wapen", -20.15, 7, -1, 0, "fret", 1200),
    plek("kist", 33.85, 7, -1, 0), plek("wapen", 20.15, 7, 1, 0, "wolf", 1500),
    plek("perk", 0, -8.15, 0, -1, "stier"), plek("kist", -30, -20.85, 0, 1), plek("kist", 30, -20.85, 0, 1),
    plek("wapen", -15, -8.15, 0, -1, "beer", 2500), plek("wapen", 15, -8.15, 0, -1, "kraker", 1600),
]
KH_MUREN = [
    ("x", 10, -8.15, 8.15, 3.8, "kasteelmuur"), ("x", 21, -8.15, 8.15, 3.8, "kasteelmuur"),
    ("z", -8, 10.15, 20.85, 3.8, "kasteelmuur"), ("z", 8, 10.15, 20.85, 3.8, "kasteelmuur"),
    ("z", -8, 4.85, 9.85, 2.9, "tuinmuur"), ("z", 8, 4.85, 9.85, 2.9, "tuinmuur"),
    ("x", 5, -19.85, -8.15, 2.9, "tuinmuur"), ("x", 5, 8.15, 19.85, 2.9, "tuinmuur"),
    ("z", -20, -7.85, 20.85, 2.9, "tuinmuur"), ("z", 20, -7.85, 20.85, 2.9, "tuinmuur"), ("x", -8, -33.85, 33.85, 2.9, "tuinmuur"),
    ("x", 21, -34.15, -8.15, 2.9, "tuinmuur"), ("x", 21, 8.15, 34.15, 2.9, "tuinmuur"), ("x", -21, -34.15, 34.15, 2.9, "tuinmuur"),
    ("z", -34, -20.85, 20.85, 2.9, "tuinmuur"), ("z", 34, -20.85, 20.85, 2.9, "tuinmuur"),
]
KERKHOF = [
    *muren(KH_MUREN, KH_DEUREN, KH_RAMEN), *kasten(KH_PLEKKEN),
    (0, 3.8, 15.5, 17, 0.25, 11.8, "dakpan"), (0, 3.72, 15.5, 15.7, 0.07, 10.7, "houtvloer"),
    *[(x, 0, z, 0.9, 1.1, 0.25, "grafsteen") for x, z, _ in KH_GRAVEN],
    # 0 kapel: banken met een gangpad
    *[(x, 0, z, 2.8, 0.9, 0.55, "kerkbank") for x in (-3.4, 3.4) for z in (13.6, 16)],
    P("vuurkorf", -7.3, 10.8), P("vuurkorf", 7.3, 10.8), P("schatkist", 7.2, 19.8, 1),
    # 1 oud kerkhof en 2 tuin
    (-17.6, 0, 8, 0.6, 5, 0.6, "dodeboom"), P("kruiwagen", -9, 12), P("vuurkorf", -9, 7.4),
    (17.2, 0, 8, 0.6, 5, 0.6, "dodeboom"), (13, 0, 14.6, 3, 1.0, 1.3, "kraam"), P("regenton", 9, 12), P("bank", 12.6, 18), P("vuurkorf", 9, 7.4),
    # 3 grafveld met een grafkelder in het midden
    (0, 0, -2, 3.6, 2.7, 2.8, "kasteelmuur"), (0, 2.7, -2, 4.2, 0.3, 3.4, "kasteelvloer"),
    (-17, 0, -5.6, 0.6, 5, 0.6, "dodeboom"), (17, 0, -5.6, 0.6, 5, 0.6, "dodeboom"), P("vuurkorf", -6.6, 6), P("vuurkorf", 6.6, 6), P("vuurkorf", -4, -7), P("vuurkorf", 4, -7),
    # 4 dodenbos
    *[(x, 0, z, 0.6, 5, 0.6, "dodeboom") for x, z in ((-31, 10), (-26, 12.6), (-23, 18), (-31, -5), (-24, -4.6), (-27, 2.6), (-22.6, 3))], P("vuurkorf", -26.4, 17), P("vuurkorf", -31.6, -1.8),
    # 5 erf van de doodgraver, met een schuur waar je doorheen kunt
    *huis(27, 5.6, 6, 5, noord=[(-1.2, 1.2, "deur")], zuid=[(-1.2, 1.2, "deur")], h=2.6, soort="schuur", dak="schuurdak"),
    (24, 0, 12, 3, 1.3, 1.5, "planken"), (30.4, 0, -4.6, 2.6, 1.2, 1.3, "hooi"), P("kruiwagen", 31.6, 10), P("vuurkorf", 22, 17.6), P("vuurkorf", 30.6, -1.6), P("vuurkorf", 25, 4.2),
    # 6 ruïne: losse stukken muur van een oude kerk
    (-6, 0, -14.4, 5, 2.4, 0.6, "kasteelmuur"), (6, 0, -14.4, 5, 2.4, 0.6, "kasteelmuur"), (-22, 0, -15, 0.6, 1.8, 5, "kasteelmuur"), (22, 0, -15, 0.6, 1.8, 5, "kasteelmuur"),
    *[(x, 0, -11.4, 0.8, 3.4, 0.8, "kasteelmuur") for x in (-4.6, 4.6)], P("vuurkorf", -3, -18.6), P("vuurkorf", 3, -18.6), P("vuurkorf", -24, -10), P("vuurkorf", 24, -10), P("kanon", 11, -12),
]


# half = halve breedte en diepte (met een strook buiten de muren, waar de zombies vandaan komen)
KAARTEN = {
    "ziekenhuis": {
        "naam": "Ziekenhuis (groot)", "tekst": "Negen zalen, van de operatiekamer tot het mortuarium", "half": (37.5, 25.5), "blokken": ZIEKENHUIS,
        "spawns": [(-2, 16.4), (0, 16.4), (2, 16.4), (-4, 15), (4, 15), (-2, 10.4), (0, 10.4), (2, 10.4)],
        "deuren": ZH_DEUREN, "ramen": ZH_RAMEN,
        "graven": [{"p": [x, z], "gebied": g} for x, z, g in ZH_GATEN], "plekken": ZH_PLEKKEN},
    "kerkhof": {
        "naam": "Kerkhof (groot)", "tekst": "Een kapel in de mist, met graven waar ze uit kruipen", "half": (39.5, 26.5), "blokken": KERKHOF,
        "spawns": [(0, 18), (-1, 16.6), (1, 16.6), (0, 15), (-1, 13.4), (1, 13.4), (0, 12), (3, 18.4)],
        "deuren": KH_DEUREN, "ramen": KH_RAMEN,
        "graven": [{"p": [x, z + 1.1], "gebied": g} for x, z, g in KH_GRAVEN], "plekken": KH_PLEKKEN},
}
for kaart in KAARTEN.values():
    kaart["zombies"], kaart["vak"], kaart["rand"] = True, 0.8, 2.6
    kaart["props"] = {b[6]: ALLE_PROPS[b[6]] for b in kaart["blokken"] if b[6] in MATEN}
    for d in kaart["deuren"]:
        x, z = (d["midden"], d["plek"]) if d["richting"] == "x" else (d["plek"], d["midden"])
        d["p"] = [x, z]
        d["blok"] = [x, 0, z, *((DEUR_BREED, 2.4, 0.24) if d["richting"] == "x" else (0.24, 2.4, DEUR_BREED)), "deur"]
