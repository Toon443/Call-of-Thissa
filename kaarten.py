"""De maps: elke map is een lijst met blokken en props.

Een blok is (x, y, z, breedte, hoogte, diepte, soort).
x, y, z is het midden van de ONDERKANT. 1 eenheid = 1 meter.
Je bouwt steeds de linkerhelft; de rechterhelft is een gespiegelde kopie. Zo is de map eerlijk.
De props (naam en maat) staan in props.json.
"""
import json
from pathlib import Path

PROPS = json.loads((Path(__file__).parent / "props.json").read_text(encoding="utf-8"))
MATEN = {pid: p["maat"] for props in PROPS.values() for pid, p in props.items()}


# ---------- Bouwhulpjes ----------
def P(prop, x, z, draai=0, y=0):
    """Zet een prop neer. draai = aantal kwartslagen."""
    b, h, d = MATEN[prop]
    if draai % 2:
        b, d = d, b
    return (x, y, z, b, h, d, prop, draai % 4)


def wand(richting, plek, van, tot, gaten=(), h=3.2, soort="muur", dik=0.3):
    """Een muur langs de x- of z-as. Een gat is (begin, eind, "deur" of "raam")."""
    stukken = []

    def stuk(a, b, y0, y1):
        if b - a > 0.01 and y1 - y0 > 0.01:
            m = (a + b) / 2
            stukken.append((m, y0, plek, b - a, y1 - y0, dik, soort) if richting == "x"
                           else (plek, y0, m, dik, y1 - y0, b - a, soort))
    nu = van
    for (a, b, wat) in sorted(gaten):
        stuk(nu, a, 0, h)
        stuk(a, b, min(2.4, h), h)              # boven de deur of het raam
        if wat == "raam":
            stuk(a, b, 0, 1.05)                 # onder het raam
        nu = b
    stuk(nu, tot, 0, h)
    return stukken


def trap(x, z, hoogte, treden, richting=1, breed=2.0, diep=0.6):
    """Trap langs de x-as. (x, z) is de bovenste rand; richting 1 = omhoog naar rechts."""
    return [(x - richting * diep * (i + 0.5), 0, z, diep, hoogte * (treden - i) / treden, breed, "trap")
            for i in range(treden)]


def huis(x, z, b, d, noord=(), zuid=(), west=(), oost=(), h=3.2, soort="huis", dak="dakpan"):
    """Vier muren en een dak. Gaten tel je vanaf het midden van de muur."""
    def schuif(gaten, m):
        return [(a + m, c + m, wat) for (a, c, wat) in gaten]
    return (wand("x", z - d / 2, x - b / 2, x + b / 2, schuif(noord, x), h, soort)
            + wand("x", z + d / 2, x - b / 2, x + b / 2, schuif(zuid, x), h, soort)
            + wand("z", x - b / 2, z - d / 2 + 0.15, z + d / 2 - 0.15, schuif(west, z), h, soort)
            + wand("z", x + b / 2, z - d / 2 + 0.15, z + d / 2 - 0.15, schuif(oost, z), h, soort)
            + ([(x, h, z, b + 0.8, 0.25, d + 0.8, dak)] if dak else []))


# ---------- Bouwhulpjes voor maps met een verdieping ----------
BOVEN = 3.5                      # zo hoog ligt de vloer van de verdieping; het plafond eronder zit op 3.2


def til(blokken, y=BOVEN):
    """Zet blokken hoger, bijvoorbeeld de muren van de verdieping."""
    return [(b[0], b[1] + y, *b[2:]) for b in blokken]


def trap_op(richting, x, z, kant, breed=2.3, soort="trap", hoogte=BOVEN):
    """Trap naar de verdieping, met lage treden. (x, z) is het begin onderaan, in het midden van de trap.

    richting = "x" of "z", kant = 1 of -1: welke kant je op loopt als je omhoog gaat.
    De trap is 5,85 meter lang. Vergeet het gat in de vloer erboven niet.
    """
    treden, diep = round(hoogte / 0.25), 0.45
    blokken = []
    for i in range(treden - 1):
        plek, h = kant * diep * (i + 0.5), hoogte * (i + 1) / treden
        blokken.append((x + plek, 0, z, diep, h, breed, soort) if richting == "x" else (x, 0, z + plek, breed, h, diep, soort))
    return blokken


def vloer(x0, z0, x1, z1, gaten=(), y=BOVEN - 0.3, dik=0.3, soort="vloer"):
    """Een vloer met gaten erin. Een gat is (x0, z0, x1, z1). De vloer wordt in rechthoeken geknipt."""
    randen = sorted({z0, z1} | {z for g in gaten for z in (g[1], g[3])})
    stroken = []
    for a, b in zip(randen, randen[1:]):
        stukken, nu = [], x0
        for g in sorted(g for g in gaten if g[1] <= a and g[3] >= b):
            if g[0] > nu:
                stukken.append((nu, g[0]))
            nu = max(nu, g[2])
        if nu < x1:
            stukken.append((nu, x1))
        if stroken and stroken[-1][2] == stukken:           # zelfde als de vorige strook: maak die langer
            stroken[-1][1] = b
        else:
            stroken.append([a, b, stukken])
    return [((c + d) / 2, y, (a + b) / 2, d - c, dik, b - a, soort) for a, b, stukken in stroken for c, d in stukken]


def draai_om(gaten):
    """De gaten plus hun gespiegelde kopie."""
    return [*gaten, *[(-x1, -z1, -x0, -z0) for (x0, z0, x1, z1) in gaten]]


def reling(richting, plek, van, tot, y=BOVEN, h=1.0, soort="reling", dik=0.12):
    """Een lage muur langs een rand. Je kunt eroverheen schieten."""
    m, lang = (van + tot) / 2, tot - van
    return (m, y, plek, lang, h, dik, soort) if richting == "x" else (plek, y, m, dik, h, lang, soort)


# ---------- 1. Haven ----------
HAVEN = [
    # container aan de noordkant, met trap
    (-11, 0, -11.6, 6.1, 2.6, 2.4, "container_blauw"),
    (-14.4, 0, -11.6, 0.7, 2.08, 2.0, "trap"),
    (-15.1, 0, -11.6, 0.7, 1.56, 2.0, "trap"),
    (-15.8, 0, -11.6, 0.7, 1.04, 2.0, "trap"),
    (-16.5, 0, -11.6, 0.7, 0.52, 2.0, "trap"),
    # container die het zicht op de spawn blokkeert
    (-13, 0, 1.6, 2.4, 2.6, 6.1, "container_oranje"),
    # zuidkant
    (-10, 0, 10.4, 6.1, 2.6, 2.4, "container_groen"),
    (-10.6, 2.6, 10.4, 6.1, 2.6, 2.4, "container_wit"),
    # losse dekking
    P("krat", -16.5, -5),
    (-17.9, 0, -5.2, 1.2, 1.2, 1.2, "krat"),
    P("krat", -17, 8.2),
    (-3.2, 0, -8.8, 2.6, 1.1, 0.6, "beton"),
    P("krat", -2.6, -13), P("krat", -2.6, -13, y=1.4),
    (-5.2, 0, -7.2, 1.4, 2.2, 1.8, "pallet"),
    (-1.1, 0, -13.2, 1.2, 1.2, 1.2, "krat"),
    (-9.6, 0, -4.6, 0.6, 1.1, 2.6, "beton"),
    P("vat", -19, 1.5), P("vat", -19.1, 2.4),
    # loods: westmuur met deur
    (-7, 0, -3.35, 0.4, 4, 3.7, "muur"),
    (-7, 0, 3.35, 0.4, 4, 3.7, "muur"),
    (-7, 2.7, 0, 0.4, 1.3, 3.0, "muur"),
    # loods: noordmuur met raam en deur
    (-6.1, 0, -5, 1.4, 4, 0.4, "muur"),
    (-3.6, 0, -5, 3.6, 1.05, 0.4, "muur"),
    (-3.6, 2.4, -5, 3.6, 1.6, 0.4, "muur"),
    (0.1, 0, -5, 3.8, 4, 0.4, "muur"),
    (3.4, 2.7, -5, 2.8, 1.3, 0.4, "muur"),
    (6.0, 0, -5, 2.4, 4, 0.4, "muur"),
    # in de loods
    (-3.6, 0, -2.2, 1.5, 1.25, 1.5, "krat"),
    (-4, 0, 2.6, 2.4, 1.1, 0.8, "pallet"),
    # props
    P("haspel", -8.6, 14.6), P("haspel", -19.6, -13.4, 1),
    P("bolder", -14, 14.9), P("bolder", -5.5, 14.9), P("bolder", -7.5, -15.2),
    P("viskist", -12.6, 6.6), P("viskist", -12.6, 6.6, y=0.5), P("viskist", -5.4, 0.9, 1),
    P("anker", -20.5, 7.6, 1), P("anker", -4.2, 14.8),
    P("boei", -17.6, 11.8), P("boei", -8.8, -8.8),
    P("gasfles", -6.4, 4.4), P("gasfles", -6.4, 3.9), P("gasfles", -15.2, -8.9),
    P("touw", -15.6, 5.4), P("touw", -1.6, -7), P("vat", -11.4, -7.4),
    P("steekwagen", -10.4, 6.8, 1), P("steekwagen", -2.4, 4.3),
]
HAVEN_MIDDEN = [
    (0, 0, 0, 2.2, 2.1, 1.3, "machine"),
    (0, 4, 0, 14.8, 0.3, 10.8, "dak"),
]

# ---------- 2. Bouwplaats ----------
BOUWPLAATS = [
    # pilaren en trap van het gebouw in aanbouw
    (-7.5, 0, -4.6, 0.5, 3, 0.5, "betonmuur"), (-7.5, 0, 4.6, 0.5, 3, 0.5, "betonmuur"),
    (0, 0, -4.6, 0.5, 3, 0.5, "betonmuur"),
    *trap(-8, -2.6, 3.3, 7),
    # beneden: halve muren
    *wand("z", -3.6, -1, 4.8, [(1.4, 3.4, "raam")], 3, "snelbouw"),
    (-1.9, 0, -1.6, 0.3, 1.2, 3, "snelbouw"),
    # boven: borstwering met openingen
    (-4.6, 3.3, 4.8, 6, 1.0, 0.3, "snelbouw"), (-1.5, 3.3, -4.8, 7, 1.0, 0.3, "snelbouw"),
    (-3.4, 3.3, 0.6, 0.3, 1.9, 3.4, "snelbouw"), (-7.8, 3.3, 2.2, 0.3, 1.0, 4.6, "snelbouw"),
    P("stenen", -5.4, 2.6, y=3.3), P("emmer", -1.2, 3.4, y=3.3), P("gereedschap", -2.6, -3.9, y=3.3),
    # bouwkeet met trap
    (-14.5, 0, -12.4, 6.1, 2.6, 2.5, "keet"), *trap(-17.55, -12.4, 2.6, 5),
    # huis zonder dak
    *wand("x", 6.2, -18, -10, [(-15.2, -13.2, "deur")], 2.8, "snelbouw"),
    *wand("x", 13.4, -18, -10, [(-16, -12.4, "raam")], 2.8, "snelbouw"),
    *wand("z", -10, 6.35, 13.25, [(8.6, 11, "deur")], 2.8, "snelbouw"),
    *wand("z", -18, 6.35, 13.25, [(8.6, 10.6, "deur")], 2.8, "snelbouw"),
    # steiger tegen het huis
    (-13.4, 2.0, 5.2, 8, 0.12, 1.5, "steiger"), *trap(-17.4, 5.2, 2.1, 4, breed=1.4),
    # losse dekking
    (-4.4, 0, -11.6, 5, 1.2, 1.5, "buizen"), (-5.4, 0, 12.6, 3.2, 1.3, 1.5, "planken"),
    (-16, 0, -3.4, 2.4, 1.9, 5, "zand"), (-11.4, 0, -7.6, 3.2, 1.3, 1.2, "planken"),
    (0, 0, -14.8, 1.7, 15, 1.7, "kraan"),
    (-11.6, 0, 2, 0.5, 1.1, 3, "betonmuur"),
    # props
    P("kruiwagen", -13.6, -5.4, 1), P("kruiwagen", -8.4, 9), P("kruiwagen", -4.8, 7.2, 2),
    P("molen", -13.4, -1.6), P("molen", -12, 12.4, 1), P("molen", -2.4, -8.6),
    P("pylon", -18.6, -7), P("pylon", -18.6, 1.6), P("pylon", -9.6, -4.9), P("pylon", -6.8, 16.4),
    P("bigbag", -16.6, 0.2), P("bigbag", -8.6, 14.8), P("bigbag", -6.4, -14.8), P("bigbag", -5.2, -15.6),
    P("stenen", -11, -15.6), P("stenen", -17, 12.3, 1), P("stenen", -5.8, 2.4), P("stenen", -13, 15.6),
    P("gereedschap", -13, 7), P("gereedschap", -4.4, -3.6), P("gereedschap", -10.6, -10.6, 1),
    P("toilet", -10.4, -13.2), P("toilet", -19.6, 15.6), P("toilet", -4, 16.4),
    P("afzethek", -19, -9.4, 1), P("afzethek", -9, 7.2), P("afzethek", -2.6, 10.6),
    P("bouwlamp", -9.6, -0.6), P("bouwlamp", -15, 16), P("bouwlamp", -6.4, -8.6),
    P("emmer", -11, 7.4), P("emmer", -11.6, 7.2), P("emmer", -6.7, 3.9), P("emmer", -9.4, -7.4),
]
BOUWPLAATS_MIDDEN = [(0, 3, 0, 16, 0.3, 10, "vloer")]

# ---------- 3. Boerderij ----------
BOERDERIJ = [
    # grote schuur in het midden
    *wand("x", -4.8, -7, 7, [(-5, -2.4, "deur"), (1.6, 4, "raam")], 4.2, "schuur"),
    *wand("z", -7, -4.65, 4.65, [(-1.4, 1.4, "deur")], 4.2, "schuur"),
    (-4.6, 0, 3.2, 2.6, 1.2, 1.3, "hooi"), (-4.6, 1.2, 3.4, 2.6, 1.2, 1.3, "hooi"),
    (-1.6, 0, -1.9, 0.3, 1.3, 3, "schuur"),
    # stal
    *huis(-15, 11, 8, 6, noord=[(-2.6, -0.6, "deur"), (1, 3, "raam")], oost=[(-1.2, 1.2, "deur")],
          west=[(-1, 1, "raam")], h=2.9, soort="schuur", dak="dakpan"),
    # silo, hooistapels en tractor
    (-13, 0, -13, 2.9, 9, 2.9, "silo"),
    (-17, 0, -5, 1.3, 1.2, 2.6, "hooi"), (-17, 0, -2.4, 1.3, 1.2, 2.6, "hooi"), (-17, 1.2, -3.7, 1.3, 1.2, 2.6, "hooi"),
    (-6.6, 0, -11.4, 2.6, 1.2, 1.3, "hooi"), (-6.6, 1.2, -11.4, 2.6, 1.2, 1.3, "hooi"),
    (-7.9 - 0.7, 0, -11.4, 1.3, 0.6, 1.3, "hooi"),
    (-11.6, 0, 3.4, 3.4, 1.9, 1.9, "tractor"),
    (-2, 0, 9.4, 1.4, 2.2, 5, "mais"), (-5, 0, 11.4, 1.4, 2.2, 5, "mais"),
    # hekken
    (-11.8, 0, -3.6, 5, 1.1, 0.16, "hek"), (-9.4, 0, -7.4, 0.16, 1.1, 4, "hek"), (-17.6, 0, 4.4, 4, 1.1, 0.16, "hek"),
    (-3.4, 0, -14.6, 0.16, 1.1, 4, "hek"),
    # props
    P("hooibaal", -5.6, -3.6, 1), P("hooibaal", -13, 9), P("hooibaal", -9.4, 15.8), P("hooibaal", -15.6, -7.4),
    P("melkbus", -11.6, 12.8), P("melkbus", -12.2, 13.2), P("melkbus", -6.3, 2), P("melkbus", -11, -5),
    P("pompoen", -7.6, 8), P("pompoen", -8.4, 9.4), P("pompoen", -3.5, 13.8), P("pompoen", -16.6, -10),
    P("verschrikker", -3.4, 7.6), P("verschrikker", -7.6, 13.2, 1), P("verschrikker", -9.8, -14.6),
    P("regenton", -10.4, 13.4), P("regenton", -8, -5.4), P("regenton", -18, -14.4),
    P("kippenhok", -14.6, -9.4), P("kippenhok", -19.4, 15.4, 1), P("kippenhok", -5.4, -15.8),
    P("voerbak", -16.6, 13.1), P("voerbak", -12, -2.4), P("voerbak", -2.3, 3.9),
    P("appelmand", -18.1, 9), P("appelmand", -8.2, 5.4), P("appelmand", -2.4, -5.8), P("appelmand", -0.4, -3.9),
    P("hakblok", -9.8, 0.2), P("hakblok", -15, 6.4), P("hakblok", -5, -8.6),
    P("voerzak", -13.6, 13.4), P("voerzak", -18.3, 11.7, 1), P("voerzak", -5.8, -1.8, 1), P("voerzak", -10.8, -12),
]
BOERDERIJ_MIDDEN = [(0, 4.2, 0, 14.8, 0.3, 10.4, "schuurdak")]

# ---------- 4. Supermarkt ----------
SUPERMARKT = [
    # schappen
    (-17.6, 0, -7, 0.9, 2.1, 8, "schap"), (-17.6, 0, 7, 0.9, 2.1, 8, "schap"),
    (-10.6, 0, -11, 7, 2.1, 0.9, "schap"), (-10.6, 0, -7, 7, 2.1, 0.9, "schap"), (-10.6, 0, -3, 7, 2.1, 0.9, "schap"),
    (-3.4, 0, -9, 0.9, 2.1, 7, "schap"),
    # koeling en groente
    (-11.6, 0, 4, 5, 1.0, 1.3, "koeling"), (-11.6, 0, 8, 5, 1.0, 1.3, "koeling"),
    (-10, 0, 14.9, 9, 2.2, 1.0, "koelwand"),
    (-5.4, 0, 6.6, 1.5, 0.95, 3, "groente"), (-5.4, 0, 11.4, 1.5, 0.95, 3, "groente"),
    # kassa's
    (-1.6, 0, 1.6, 0.8, 1.1, 2.4, "kassa"), (-4.4, 0, 1.6, 0.8, 1.1, 2.4, "kassa"),
    # pilaren
    (-6.4, 0, -5, 0.6, 4.4, 0.6, "pilaar"), (-6.4, 0, 0, 0.6, 4.4, 0.6, "pilaar"), (-15, 0, 0.6, 0.6, 4.4, 0.6, "pilaar"),
    # props
    P("winkelwagen", -3, 2.6), P("winkelwagen", -9.4, 0.8, 1), P("winkelwagen", -14.6, -12.6), P("winkelwagen", -8, 9.8),
    P("winkelwagen", -19.6, 0.6, 1), P("mandjes", -5.6, 3.4), P("mandjes", -15.3, 2), P("mandjes", -0.6, 6.2),
    P("doos", -14.9, -5.2), P("doos", -14.9, -5.2, y=0.6), P("doos", -8, -14.8), P("doos", -1.4, -12, 1), P("doos", -18.8, 12.4, 1),
    P("flessenkrat", -11.6, -5.2), P("flessenkrat", -11.6, -5.2, y=0.42), P("flessenkrat", -16.6, 12), P("flessenkrat", -5.8, -13.6),
    P("chipsrek", -10.4, -9.1), P("chipsrek", -15, 6, 1), P("chipsrek", -1.8, 9.4, 1),
    P("koeler", -14.95, 15.2), P("koeler", -6.3, -1.1), P("koeler", -2.4, -15.3), P("koeler", -0.6, 15.3),
    P("prullenbak", -6.3, 0.7), P("prullenbak", -15, -15.2), P("prullenbak", -17.4, 2.2),
    P("reclamebord", -8.4, 6), P("reclamebord", -12.6, -1.2), P("reclamebord", -5, -3.4, 1),
    P("wcpapier", -16.2, -9.4, 1), P("wcpapier", -12, 11.6), P("wcpapier", -4.6, -14.8),
    P("fruitkist", -5.4, 9), P("fruitkist", -5.4, 13.4), P("fruitkist", -3.2, 7.4, 1), P("fruitkist", -8.4, -5.2),
]
SUPERMARKT_MIDDEN = [(0, 4.4, 0, 48, 0.3, 32, "plafond")]

# ---------- 5. Dorp (de grote map) ----------
DORP = [
    # vier huizen per kant
    *huis(-29, -18, 11, 9, noord=[(-3, -1, "raam")], zuid=[(-1.2, 1.2, "deur"), (2.4, 4.4, "raam")], oost=[(-1.2, 1.2, "deur")],
          west=[(-1.5, 0.5, "raam")]),
    *huis(-28, 17, 10, 9, noord=[(-3.4, -1.4, "raam"), (0.4, 2.6, "deur")], west=[(-1.2, 1.2, "deur")], oost=[(0, 2, "raam")],
          soort="muur"),
    *huis(-12, -20, 10, 9, zuid=[(-3.6, -1.4, "deur"), (1, 3.4, "raam")], west=[(-1.2, 1.2, "deur")], oost=[(-3, -0.6, "deur")],
          soort="muur"),
    *huis(-12, 19, 9, 9, noord=[(-1.2, 1.2, "deur")], oost=[(-1, 1.4, "deur")], west=[(-2, 0, "raam")], soort="huis"),
    # tussenmuren in de huizen
    *wand("z", -29, -22.35, -13.65, [(-19, -16.8, "deur")], 3.2, "huis"),
    *wand("x", 18, -32.85, -27, [(-31, -29, "deur")], 3.2, "muur"),
    # marktkramen op het plein
    (-8, 0, -5, 3, 1.0, 1.3, "kraam"), (-8, 2.4, -5, 3.4, 0.12, 2.2, "luifel"),
    (-9, 0, 5, 3, 1.0, 1.3, "kraam"), (-9, 2.4, 5, 3.4, 0.12, 2.2, "luifel"),
    (-2, 0, -9.4, 3, 1.0, 1.3, "kraam"), (-2, 2.4, -9.4, 3.4, 0.12, 2.2, "luifel"),
    # auto's en busje
    (-20, 0, -9, 4.3, 1.45, 1.9, "auto"), (-18.4, 0, 9.6, 4.3, 1.45, 1.9, "auto"), (-34, 0, 3, 1.9, 1.45, 4.3, "auto"),
    (-17.6, 0, -0.4, 2.2, 2.3, 5.2, "busje"),
    # heggen, tuinmuren en bomen
    (-36.6, 0, -11, 0.8, 1.6, 8, "heg"), (-36.6, 0, 13, 0.8, 1.6, 9, "heg"), (-20.6, 0, -19, 0.8, 1.6, 7, "heg"),
    (-19.6, 0, 19, 0.8, 1.6, 8, "heg"), (-26, 0, -4, 6, 1.1, 0.4, "tuinmuur"), (-27, 0, 7.6, 5, 1.1, 0.4, "tuinmuur"),
    (-12, 0, -11, 5, 1.1, 0.4, "tuinmuur"), (-4.6, 0, 14, 0.4, 1.1, 5, "tuinmuur"),
    (-23.4, 0, 1.4, 0.8, 6, 0.8, "boom"), (-3.4, 0, -20, 0.8, 6, 0.8, "boom"), (-37.6, 0, -23, 0.8, 6, 0.8, "boom"),
    (-6, 0, 24, 0.8, 6, 0.8, "boom"),
    # props
    P("brievenbus", -24.6, -12.4), P("brievenbus", -21.8, 12), P("brievenbus", -13.6, -7.4, 1), P("brievenbus", -4, 6.4),
    P("bank", -23.4, -1), P("bank", -5.2, -2.2, 1), P("bank", -5.2, 2.4, 1), P("bank", -14, 11.8), P("bank", -39.4, 20, 1), P("bank", -5, -23.4),
    P("bloembak", -31.6, -12.9), P("bloembak", -13, 6), P("bloembak", -8.4, 13.6), P("bloembak", -30, 12), P("bloembak", -15.8, -14.6),
    P("kliko", -22.8, -20.6, 1), P("kliko", -22.8, -19.6, 1), P("kliko", -34, 20), P("kliko", -17.4, 21.6), P("kliko", -6.4, -17), P("kliko", -21.6, 3.6),
    P("brandkraan", -22.6, -6), P("brandkraan", -31, 0.6), P("brandkraan", -12, 2), P("brandkraan", -3.4, 10.6),
    P("telefooncel", -14.4, -3.6), P("telefooncel", -24.4, 10), P("telefooncel", -35.4, -5), P("telefooncel", -1.6, -14),
    P("kabouter", -35.4, -14), P("kabouter", -34.6, 12), P("kabouter", -33.8, 13.2), P("kabouter", -21.6, -16), P("kabouter", -15, 13), P("kabouter", -8.8, 25),
    P("terrastafel", -26.4, -20), P("terrastafel", -11, 0.4), P("terrastafel", -14.4, -21.6), P("terrastafel", -4.6, -5), P("terrastafel", -12, 20.6),
    P("hondenhok", -36, -20), P("hondenhok", -34.6, 23.4, 1), P("hondenhok", -19, 24.6), P("hondenhok", -9, -13.8),
    P("verkeersbord", -29, -7.4), P("verkeersbord", -20.4, 6.4), P("verkeersbord", -16.8, -6.4), P("verkeersbord", -7, 8.4), P("verkeersbord", -37, 1),
]
DORP_MIDDEN = [(0, 0, 0, 4.4, 0.8, 4.4, "fontein"), (0, 0.8, 0, 0.9, 2.2, 0.9, "fonteinpaal")]

# ---------- 6. Flatgebouw (twee verdiepingen, helemaal binnen) ----------
# Links en rechts zijn woningen aan een gang. In het midden is de hal met de lift, trappen en open gaten naar beneden.
FLAT_GATEN = draai_om([(-5.85, -8.85, -3.55, -3), (-1.8, -7.6, 1.8, -3), (-19.9, 4, -17.6, 9.85)])
FLAT = [
    # beneden: muren van de gang en tussen de woningen
    *wand("x", -1.75, -20, -6.15, [(-17.6, -15.8, "deur"), (-9.6, -7.8, "deur")], soort="behang"),
    *wand("x", 1.75, -20, -6.15, [(-16.2, -14.4, "deur"), (-11, -9.2, "deur")], soort="behang"),
    *wand("z", -13, -13, -1.9, [(-6.6, -4.8, "deur")], soort="behang"),
    *wand("z", -13, 1.9, 13, [(10, 11.8, "deur")], soort="behang"),
    *wand("z", -6, -13, -1.6, [(-12, -10.2, "deur")], soort="behang"),
    *wand("z", -6, 1.6, 13, [(6, 8, "deur")], soort="behang"),
    # boven: dezelfde woningen, met de deuren op andere plekken
    *til(wand("x", -1.75, -20, -6.15, [(-19, -17.2, "deur"), (-12.4, -10.6, "deur")], 3, "behang")),
    *til(wand("x", 1.75, -20, -6.15, [(-16.8, -15, "deur"), (-8.6, -6.8, "deur")], 3, "behang")),
    *til(wand("z", -13, -13, -1.9, [(-12, -10.2, "deur")], 3, "behang")),
    *til(wand("z", -13, 1.9, 13, [(5.6, 7.4, "deur")], 3, "behang")),
    *til(wand("z", -6, -13, -1.6, [(-12.2, -10.4, "deur")], 3, "behang")),
    *til(wand("z", -6, 1.6, 13, [(3.6, 5.6, "raam"), (9, 10.8, "deur")], 3, "behang")),
    # trappen: één in de hal en één in een woning
    *trap_op("z", -4.7, -3, -1, soort="traphout"), *trap_op("z", -18.75, 4, 1, soort="traphout"),
    # relingen rond de gaten
    reling("z", -3.49, -8.85, -2.94), reling("x", -2.94, -5.85, -3.55),
    reling("z", -1.86, -7.72, -2.88), reling("z", 1.86, -7.72, -2.88), reling("x", -7.66, -1.8, 1.8), reling("x", -2.94, -1.8, 1.8),
    reling("z", -17.54, 3.88, 9.85), reling("x", 3.94, -19.9, -17.6),
    # meubels beneden
    (-18.9, 0, -8, 0.95, 0.85, 2.3, "bankstel"), (-14.6, 0, -12.6, 2.6, 0.95, 0.65, "keukenblok"),
    (-9.4, 0, -12.6, 3.2, 0.95, 0.65, "keukenblok"), (-10.4, 0, -6.4, 1.8, 0.76, 1.0, "eettafel"),
    (-14.4, 0, 8, 2.0, 0.65, 1.6, "bed"), (-11.9, 0, 5, 0.65, 2.1, 1.8, "kledingkast"), (-8.6, 0, 11.8, 1.6, 0.65, 2.0, "bed"),
    (-10.6, 0, 7.4, 2.3, 0.85, 0.95, "bankstel"),
    # meubels boven
    (-16.4, BOVEN, -7.6, 2.3, 0.85, 0.95, "bankstel"), (-19.2, BOVEN, -11.8, 1.6, 0.65, 2.0, "bed"),
    (-9.6, BOVEN, -5.6, 1.8, 0.76, 1.0, "eettafel"), (-8, BOVEN, -12.6, 2.6, 0.95, 0.65, "keukenblok"),
    (-10, BOVEN, 9, 0.95, 0.85, 2.3, "bankstel"), (-12.5, BOVEN, 11.6, 0.65, 2.1, 1.8, "kledingkast"),
    (-14.2, BOVEN, 11.8, 1.6, 0.65, 2.0, "bed"),
    # props beneden
    P("wasmachine", -12.5, -12.5), P("wasmachine", -19.5, 12.5), P("tv", -16.2, -8, 1), P("tv", -8, 7.4, 3),
    P("eetstoel", -11.6, -6.4, 1), P("eetstoel", -9.2, -6.4, 3), P("schemerlamp", -19.4, -5.8), P("schemerlamp", -6.6, 12.5),
    P("kamerplant", -19.4, -2.5), P("kamerplant", -6.9, 2.6), P("kamerplant", -2.6, 9), P("kinderwagen", -3, -11.6, 1),
    P("kinderwagen", -5, 3), P("wasmand", -11.6, -10.8), P("wasmand", -16.2, 10.6), P("verhuisdoos", -7, -3.2),
    P("verhuisdoos", -7, -3.2, y=0.5), P("verhuisdoos", -12.2, 2.8), P("vuilniszak", -13.8, -3), P("vuilniszak", -1.6, -12.2),
    P("vuilniszak", -10.6, 1.1), P("gitaar", -12.2, 12.6), P("gitaar", -19.5, -12.6),
    # props boven
    P("wasmachine", -10.4, -12.5, y=BOVEN), P("tv", -16.4, -4.6, 2, y=BOVEN), P("tv", -7, 8, 3, y=BOVEN),
    P("eetstoel", -9.6, -4.5, 2, y=BOVEN), P("eetstoel", -9.6, -6.8, y=BOVEN), P("schemerlamp", -13.7, -2.5, y=BOVEN),
    P("kamerplant", -6.7, -2.6, y=BOVEN), P("kamerplant", -16.8, 12.4, y=BOVEN), P("kinderwagen", -4.6, 5.4, y=BOVEN),
    P("wasmand", -17, -12.4, y=BOVEN), P("wasmand", -11.8, 2.6, y=BOVEN), P("verhuisdoos", -2.8, 10.6, 1, y=BOVEN),
    P("verhuisdoos", -14.2, -5, y=BOVEN), P("vuilniszak", -19.4, 1.1, y=BOVEN), P("gitaar", -7, 12.6, y=BOVEN),
]
FLAT_MIDDEN = [
    *vloer(-20, -13, 20, 13, FLAT_GATEN, soort="flatvloer"),
    (0, 0, 0, 2.6, 6.5, 2.6, "lift"),
    (0, 6.5, 0, 41, 0.3, 27, "systeemplafond"),
]

# ---------- 7. Vliegveld (groot, met een verdieping) ----------
# De terminal ligt in het midden, met aan twee kanten een platform met een vliegtuig. Slurven verbinden boven met buiten.
VLIEGVELD_GATEN = draai_om([(-13, -6, -2, 6), (-32, -11.8, -26.15, -9.2), (-21.35, 8.2, -15.5, 10.8)])
VLIEGVELD = [
    # gevel (de gespiegelde kopie is de gevel aan de andere kant)
    *wand("x", -14, -42, 42, [(-38.4, -35.8, "deur"), (-33, -28, "raam"), (-16.4, -13.8, "deur"), (-9, -4, "raam"), (0, 4, "raam"),
                              (9, 11.6, "deur"), (17, 22, "raam"), (29, 31.6, "deur"), (35, 39, "raam")], soort="gevel"),
    *til(wand("x", -14, -42, 42, [(-38, -33, "raam"), (-21.2, -18.8, "deur"), (-14, -9, "raam"), (-5, 0, "raam"), (5, 10, "raam"),
                                  (15, 20, "raam"), (26, 31, "raam"), (35, 39, "raam")], 4, "gevel")),
    (-41.85, 0, 0, 0.3, 7.5, 27.7, "gevel"),
    # beneden: winkel en tussenmuur
    *wand("x", 4, -35, -23, [(-33.4, -31, "deur"), (-28.4, -25, "raam")], soort="wit"),
    *wand("z", -35, 4.15, 13.85, [(9, 11.4, "deur")], soort="wit"),
    *wand("z", -23, 4.15, 13.85, [(5.4, 7.6, "deur")], soort="wit"),
    *wand("z", -23, -13.85, -2.4, [(-7.8, -5.4, "deur")], soort="wit"),
    (-31, 0, 9.4, 0.9, 2.1, 5, "schap"), (-27, 0, 9.4, 0.9, 2.1, 5, "schap"),
    # beneden: bagageband, balies en pilaren
    (-19, 0, 1.6, 6.5, 0.6, 2.2, "bagageband"), (-32, 0, -4.6, 6.5, 0.6, 2.2, "bagageband"),
    (-10.6, 0, -9.6, 2, 1.15, 0.9, "balie"), (-7.4, 0, -9.6, 2, 1.15, 0.9, "balie"), (-4.2, 0, -9.6, 2, 1.15, 0.9, "balie"),
    (-9, 0, 9.4, 2, 1.15, 0.9, "balie"), (-5, 0, 9.4, 2, 1.15, 0.9, "balie"),
    (-13.6, 0, -6.6, 0.7, 3.2, 0.7, "pilaar"), (-13.6, 0, 6.6, 0.7, 3.2, 0.7, "pilaar"), (-1.4, 0, -6.6, 0.7, 3.2, 0.7, "pilaar"),
    (-28, 0, 0.4, 0.7, 3.2, 0.7, "pilaar"), (-37.4, 0, 4, 0.7, 3.2, 0.7, "pilaar"),
    # trappen en relingen
    *trap_op("x", -32, -10.5, 1, 2.6), *trap_op("x", -15.5, 9.5, -1, 2.6),
    reling("x", -6.06, -13.12, -1.88), reling("x", 6.06, -13.12, -1.88), reling("z", -13.06, -6, 6), reling("z", -1.94, -6, 6),
    reling("x", -11.86, -32.12, -26.15), reling("x", -9.14, -32.12, -26.15), reling("z", -32.06, -11.8, -9.2),
    reling("x", 8.14, -21.35, -15.38), reling("x", 10.86, -21.35, -15.38), reling("z", -15.44, 8.2, 10.8),
    # boven: restaurant, muur bij de gates
    *til(wand("x", 4, -38, -26, [(-36.4, -34, "deur"), (-31.6, -28, "raam")], 4, "wit")),
    *til(wand("z", -26, 4.15, 13.85, [(6.4, 8.8, "deur")], 4, "wit")),
    *til(wand("z", -23, -13.85, -3.4, [(-8.6, -6.2, "deur")], 4, "wit")),
    (-31, BOVEN, 12.6, 5, 1.15, 0.9, "balie"), (-33.4, BOVEN, 8.4, 1.8, 0.76, 1.0, "eettafel"), (-29, BOVEN, 8.4, 1.8, 0.76, 1.0, "eettafel"),
    (-16.4, BOVEN, -12, 2, 1.15, 0.9, "balie"), (-6.6, BOVEN, 10.4, 0.9, 2.1, 4, "schap"), (-37.6, BOVEN, -6, 0.7, 4, 0.7, "pilaar"),
    (-18, BOVEN, 2, 0.7, 4, 0.7, "pilaar"),
    # slurf van de verdieping naar het vliegtuig, met een trap naar het platform
    (-20, BOVEN - 0.3, -17.275, 3, 0.3, 6.25, "slurf"), (-20, 5.9, -17.275, 3.2, 0.2, 6.25, "slurf"),
    *til(wand("z", -21.4, -20.4, -14.15, [(-19.8, -17.4, "deur")], 2.4, "slurf", 0.2)),
    *til(wand("z", -18.6, -20.4, -14.15, [(-17.6, -15.6, "raam")], 2.4, "slurf", 0.2)),
    *trap_op("x", -27.35, -18.6, 1, 2.2),
    # vliegtuig: romp, vleugels en motor
    (-21, 1.1, -22.2, 26, 3.5, 3.6, "vliegtuig"), (-11.5, 2.1, -18, 4.6, 0.3, 4.8, "vleugel"), (-11.5, 2.1, -25, 4.6, 0.3, 2, "vleugel"),
    (-11.9, 0.7, -18, 3, 1.4, 1.4, "motor"),
    # op het platform aan de andere helft
    (15, 0, -20.4, 5.2, 2.3, 2.2, "busje"), (25, 0, -22.6, 6.1, 2.6, 2.4, "container_blauw"), (34, 0, -18, 2.4, 2.6, 6.1, "container_wit"),
    (4, 0, -19, 2.6, 1.1, 0.6, "beton"), (20.6, 0, -16.8, 0.6, 1.1, 2.6, "beton"), (8.6, 0, -23.4, 1.4, 2.2, 1.8, "pallet"),
    (28.4, 0, -17.6, 1.4, 1.4, 1.4, "pallet"), (-36.6, 0, -19.4, 4.3, 1.45, 1.9, "auto"),
    # props beneden
    P("koffer", -18, 2.0, y=0.6), P("koffer", -20.6, 1.2, 1, y=0.6), P("koffer", -31, -4.4, y=0.6), P("koffer", -37, -8), P("koffer", -12, -11.4),
    P("bagagekar", -25.4, -5, 1), P("bagagekar", -15.4, -3), P("bagagekar", 6, -16.4, 1), P("bagagekar", -30.6, -16.4), P("bagagekar", -39.6, -24, 1),
    P("incheckzuil", -10.6, -4.6), P("incheckzuil", -8, -4.6), P("incheckzuil", -5.4, -4.6), P("incheckzuil", -36.6, 0),
    P("wachtbank", -8, 1.6), P("wachtbank", -8, 2.5, 2), P("wachtbank", -26.4, -1.6, 1), P("wachtbank", -39.6, 5.8, 1),
    P("koffieautomaat", -22.4, 12.8, 1), P("koffieautomaat", -24.4, -13.3), P("koffieautomaat", -2.4, 13.4, 2),
    P("infobord", -11.6, 0.4, 1), P("infobord", -20.4, 5.4), P("infobord", -26, 2.4),
    P("afzetpaal", -9.4, -7.6), P("afzetpaal", -7.8, -7.6), P("afzetpaal", -6.2, -7.6), P("afzetpaal", -4.6, -7.6),
    P("plantenbak", -4, 5.2), P("plantenbak", -20, -13.2), P("plantenbak", -36.6, 13.2), P("plantenbak", -14.6, 12.6),
    P("brandblusser", -22.6, -3), P("brandblusser", -34.4, 13.4), P("brandblusser", -14.2, 13.4), P("souvenirrek", -24.2, 12.6, 1), P("souvenirrek", -34, 6.4, 1),
    P("souvenirrek", -29, 12.6), P("koffer", 12.6, -23.6), P("koffer", 30.6, -23.4, 1), P("afzetpaal", 0.6, -22.4), P("afzetpaal", 1.8, -20),
    # props boven
    P("wachtbank", -10, -8, y=BOVEN), P("wachtbank", -10, -9.6, 2, y=BOVEN), P("wachtbank", -30.6, 1.2, y=BOVEN), P("wachtbank", -16.6, -5, 1, y=BOVEN),
    P("wachtbank", -10.6, 8.6, y=BOVEN), P("koffer", -11.6, -9.4, y=BOVEN), P("koffer", -39.6, 9, y=BOVEN), P("koffer", -20.6, -16, 1, y=BOVEN),
    P("incheckzuil", -14.4, -10.4, y=BOVEN), P("koffieautomaat", -27, 13.3, 2, y=BOVEN), P("koffieautomaat", -41.2, -2, 1, y=BOVEN),
    P("infobord", -24.4, 1.8, y=BOVEN), P("infobord", -0.4, 9.4, 1, y=BOVEN), P("afzetpaal", -17.8, -9.6, y=BOVEN), P("afzetpaal", -21.8, -12.6, y=BOVEN),
    P("plantenbak", -24.6, -13.2, y=BOVEN), P("plantenbak", -40.6, 13.2, y=BOVEN), P("plantenbak", -15, 13.2, y=BOVEN), P("plantenbak", -4.4, -13.2, y=BOVEN),
    P("brandblusser", -25.4, 13.4, y=BOVEN), P("brandblusser", -22.4, -13.4, y=BOVEN), P("souvenirrek", -8.4, 13, y=BOVEN), P("souvenirrek", -4.6, 11.6, 1, y=BOVEN),
]
VLIEGVELD_MIDDEN = [
    *vloer(-42, -14.15, 42, 14.15, VLIEGVELD_GATEN, soort="tegelvloer"),
    (0, 7.5, 0, 84.4, 0.3, 29.2, "systeemplafond"),
    (0, 0, 0, 2.6, 1.15, 2.6, "balie"),
]

# ---------- 8. Kasteel (groot, met een verdieping) ----------
# Rondom loopt een weergang over de muur. Bruggen verbinden die met de burcht in het midden en met de kazerne.
BURCHT_GATEN = draai_om([(-9.6, -7.5, -3.75, -5.3)])
KASTEEL = [
    # weergang op de muur, met een borstwering met openingen
    (0, 0, -25.5, 84, BOVEN, 3, "kasteelmuur"), (-40.5, 0, 0, 3, BOVEN, 48, "kasteelmuur"),
    *[reling("x", -24.12, a, b, h=0.95, soort="kasteelmuur", dik=0.24) for a, b in
      [(-39, -34), (-32.6, -30.15), (-28, -20), (-18.4, -9), (-7.6, 5.5), (8.1, 14), (15.6, 25.85), (30.5, 39)]],
    *[reling("z", -39.12, a, b, h=0.95, soort="kasteelmuur", dik=0.24) for a, b in
      [(-24, -17), (-15.4, -6), (-4.4, 4.4), (6, 15.4), (17, 24)]],
    # trappen naar de weergang
    *trap_op("x", -36, -22.8, 1, 2.2, "kasteelmuur"), (-29.075, 0, -22.85, 2.15, BOVEN, 2.3, "kasteelmuur"),
    *trap_op("x", 20, -22.8, 1, 2.2, "kasteelmuur"), (26.925, 0, -22.85, 2.15, BOVEN, 2.3, "kasteelmuur"),
    # burcht: beneden en boven
    *wand("x", -8, -11.25, 11.25, [(-2.8, -0.2, "deur"), (5, 8, "raam")], 3.2, "kasteelmuur", 0.5),
    *wand("z", -11, -7.75, 7.75, [(-1.4, 1.4, "deur"), (3.6, 5.8, "raam")], 3.2, "kasteelmuur", 0.5),
    *til(wand("x", -8, -11.25, 11.25, [(-9.4, -7, "raam"), (-2, 1, "raam"), (5.6, 8, "deur")], 3, "kasteelmuur", 0.5)),
    *til(wand("z", -11, -7.75, 7.75, [(-4.6, -2.6, "raam"), (-1, 1, "raam"), (2.6, 4.6, "raam")], 3, "kasteelmuur", 0.5)),
    *trap_op("x", -9.6, -6.4, 1, 2.2, "traphout"),
    reling("x", -5.24, -9.72, -3.75, soort="balustrade"), reling("z", -9.66, -7.5, -5.3, soort="balustrade"),
    (-5, 0, 2.6, 0.8, 3.2, 0.8, "kasteelmuur"), (-5, BOVEN, 2.6, 0.8, 3, 0.8, "kasteelmuur"),
    (-2.6, BOVEN, -2, 0.4, 3, 4.4, "kasteelmuur"), (-7.4, BOVEN, 5.4, 1.8, 0.76, 1.0, "eettafel"),
    # houten brug van de burcht naar de weergang
    (6.8, BOVEN - 0.3, -16.125, 2.6, 0.3, 15.75, "brug"),
    reling("z", 5.56, -24, -8.25, h=0.9, soort="balustrade"), reling("z", 8.04, -24, -8.25, h=0.9, soort="balustrade"),
    (6.8, 0, -13.4, 0.6, 3.2, 0.6, "balk"), (6.8, 0, -19, 0.6, 3.2, 0.6, "balk"),
    # kazerne met verdieping
    *wand("x", 8, -31, -20, [(-27, -24.6, "deur"), (-23.4, -21.4, "raam")], 3.2, "huis"),
    *wand("x", 17, -31, -20, [(-30.4, -28.2, "deur")], 3.2, "huis"),
    *wand("z", -31, 8.15, 16.85, [(11, 13, "raam")], 3.2, "huis"), *wand("z", -20, 8.15, 16.85, [(10, 12.4, "deur")], 3.2, "huis"),
    *til(wand("x", 8, -31, -20, [(-29.6, -27.4, "raam"), (-24, -21.6, "raam")], 3, "huis")),
    *til(wand("x", 17, -31, -20, [(-30.4, -28.2, "deur"), (-25, -22.6, "raam")], 3, "huis")),
    *til(wand("z", -31, 8.15, 16.85, [(11, 13, "raam")], 3, "huis")), *til(wand("z", -20, 8.15, 16.85, [(10.4, 12.8, "raam")], 3, "huis")),
    *vloer(-31.15, 7.85, -19.85, 17.15, [(-27.85, 14.5, -22, 16.7)], soort="houtvloer"),
    *trap_op("x", -22, 15.6, -1, 2.2, "traphout"),
    reling("x", 14.44, -27.85, -21.88, soort="balustrade"), reling("z", -21.94, 14.5, 16.7, soort="balustrade"),
    (-25.5, 6.5, 12.5, 11.9, 0.25, 9.9, "dakpan"),
    (-29.3, BOVEN - 0.3, 20.575, 2.4, 0.3, 6.85, "brug"),
    reling("z", -30.44, 17.15, 24, h=0.9, soort="balustrade"), reling("z", -28.16, 17.15, 21.6, h=0.9, soort="balustrade"),
    (-22.4, 0, 9.4, 2.0, 0.65, 1.6, "bed"), (-29.8, 0, 9.4, 1.6, 0.65, 2.0, "bed"), (-24.6, BOVEN, 9.2, 2.0, 0.65, 1.6, "bed"), (-28.8, BOVEN, 11.4, 1.8, 0.76, 1.0, "eettafel"),
    # stal
    *huis(-24, -14, 8, 6, noord=[(-1.2, 1.2, "deur")], zuid=[(-3, -0.8, "deur"), (1, 3, "raam")], oost=[(-1.2, 1.2, "deur")],
          west=[(-1, 1, "raam")], soort="schuur"),
    (-26.4, 0, -12.6, 2.6, 1.2, 1.3, "hooi"), (-21.6, 0, -15.8, 2.6, 1.2, 1.3, "hooi"),
    # binnenplaats
    (-16.4, 0, 1.4, 2.4, 1.0, 2.4, "waterput"), (-15.4, 0, -11.6, 3, 1.0, 1.3, "kraam"), (-15.4, 2.4, -11.6, 3.4, 0.12, 2.2, "luifel"),
    (-13.6, 0, 13, 3, 1.0, 1.3, "kraam"), (-13.6, 2.4, 13, 3.4, 0.12, 2.2, "luifel"),
    (-31, 0, -6, 6, 1.1, 0.4, "tuinmuur"), (-32, 0, 3, 0.4, 1.1, 4, "tuinmuur"), (-20.4, 0, -5, 0.8, 1.6, 5, "heg"), (-6, 0, 12, 5, 1.6, 0.8, "heg"),
    (-24, 0, 1.6, 0.8, 6, 0.8, "boom"), (-3.4, 0, -14, 0.8, 6, 0.8, "boom"), (-16.6, 0, 19, 0.8, 6, 0.8, "boom"),
    (-10, 0, -19.4, 1.3, 1.2, 2.6, "hooi"), (-34.4, 0, -10.6, 2.4, 1.3, 1.5, "planken"), (-2.6, 0, 19.6, 3.2, 1.3, 1.5, "planken"),
    # props beneden
    P("wijnvat", -10.2, -2.6), P("wijnvat", -21, 9), P("wijnvat", -18.4, -17.6), P("wijnvat", -19.4, -17.6), P("wijnvat", -34.8, 20.6), P("wijnvat", -12.4, 11.2),
    P("harnas", -10, 6.6, 1), P("harnas", -3.4, 7.1, 2), P("harnas", -30.4, 16.2), P("harnas", -20.8, 13.2, 1),
    P("schatkist", -7.6, 3.6), P("schatkist", -29.8, 14.2, 1), P("schatkist", -12.6, -21, 1), P("schatkist", -37.8, 21.4, 1),
    P("kanon", -19, 5.4, 1), P("kanon", -33.4, -18, 1), P("kanon", -8.6, 22, 1), P("kanon", -13, -5),
    P("vuurkorf", -12.4, 2.8), P("vuurkorf", -20.6, 0), P("vuurkorf", -28, -9.4), P("vuurkorf", -7.4, -11), P("vuurkorf", -33.6, 13),
    P("wapenrek", -10.3, -4, 1), P("wapenrek", -24.4, 13.4), P("wapenrek", -20.6, -12, 1), P("wapenrek", -17.4, 9.6, 1),
    P("kogels", -18, 6.8), P("kogels", -14.4, -4), P("kogels", -32.6, -19.6), P("kogels", -9.6, 20.4),
    P("troon", -2.2, 0.6, 1), P("troon", -14.6, -14), P("troon", -36.4, 6, 1),
    P("vaandel", -12.2, -7), P("vaandel", -19, 17.6), P("vaandel", -32.6, 7.6), P("vaandel", -4.4, -11), P("vaandel", -28.8, -17.8),
    P("aambeeld", -22.4, -13), P("aambeeld", -28.8, -12.2), P("aambeeld", -25, 6.4), P("aambeeld", -13.4, 16.6),
    # props boven
    P("wijnvat", -30.2, 9, y=BOVEN), P("wijnvat", -38, -26.2, y=BOVEN), P("harnas", -10.1, 7.1, 1, y=BOVEN), P("harnas", -20.8, 9, 3, y=BOVEN),
    P("schatkist", -4.4, -0.6, 1, y=BOVEN), P("schatkist", -41, 25.6, y=BOVEN), P("kanon", -15, -25.6, 2, y=BOVEN), P("kanon", -41.3, -10.6, y=BOVEN),
    P("kanon", 21, -25.6, 2, y=BOVEN), P("kogels", -13.4, -26.3, y=BOVEN), P("kogels", -41.2, -8.6, y=BOVEN), P("vuurkorf", -41.4, 10.8, y=BOVEN),
    P("vuurkorf", 1, -26.2, y=BOVEN), P("wapenrek", -24.2, 13.9, y=BOVEN), P("wapenrek", -10.3, -3.6, 1, y=BOVEN), P("troon", -4, 6.4, 2, y=BOVEN),
    P("vaandel", -41.4, 0, 1, y=BOVEN), P("vaandel", 10.4, -26.4, y=BOVEN), P("aambeeld", -23, 12, y=BOVEN),
]
KASTEEL_MIDDEN = [
    *vloer(-11.25, -8.25, 11.25, 8.25, BURCHT_GATEN, soort="houtvloer"),
    (0, 6.5, 0, 23.1, 0.4, 17.1, "kasteelvloer"),
    (0, 0, 0, 1.6, 3.2, 1.0, "kasteelmuur"),
]


# ---------- Alle maps bij elkaar ----------
# half = halve breedte en diepte, spawns = startplekken van team blauw (oranje is gespiegeld)
# vak = hoe grof bots hun route plannen, verdieping = hoogte van de bovenste vloer, rand = hoogte van de buitenmuur
KAARTEN = {
    "haven": {
        "naam": "Haven", "tekst": "Containers met een loods in het midden", "half": (24, 16), "helft": HAVEN, "midden": HAVEN_MIDDEN,
        "spawns": [(-22, -9), (-22, -4), (-21, 0), (-22, 5), (-22, 10), (-20, 13), (-20, -11)]},
    "bouwplaats": {
        "naam": "Bouwplaats", "tekst": "Gebouw in aanbouw met een open verdieping", "half": (26, 18), "helft": BOUWPLAATS, "midden": BOUWPLAATS_MIDDEN,
        "spawns": [(-24, -14), (-24, -9), (-23, -5), (-24, 0), (-24, 5), (-23, 9), (-24, 13)]},
    "boerderij": {
        "naam": "Boerderij", "tekst": "Grote schuur, stal en maisveld", "half": (26, 18), "helft": BOERDERIJ, "midden": BOERDERIJ_MIDDEN,
        "spawns": [(-24, -14), (-24, -9), (-23, -5), (-24, 0), (-24, 5), (-23, 9), (-24, 13)]},
    "supermarkt": {
        "naam": "Supermarkt", "tekst": "Binnen, met smalle gangpaden", "half": (24, 16), "helft": SUPERMARKT, "midden": SUPERMARKT_MIDDEN,
        "spawns": [(-22, -13), (-22, -9), (-21, -5), (-22, -1), (-21, 4), (-22, 8), (-22, 13)]},
    "dorp": {
        "naam": "Dorp (groot)", "tekst": "Drie keer zo groot, met huizen en een marktplein", "half": (44, 28), "vak": 0.75,
        "helft": DORP, "midden": DORP_MIDDEN,
        "spawns": [(-41, -20), (-41, -13), (-40, -7), (-41, 0), (-40, 7), (-41, 13), (-42, 24)]},
    "flat": {
        "naam": "Flatgebouw", "tekst": "Woningen op twee verdiepingen, met trappen en een open hal", "half": (20, 13), "helft": FLAT, "midden": FLAT_MIDDEN,
        "verdieping": BOVEN, "rand": 6.6,
        "spawns": [(-18, -11), (-15.4, -10), (-16, -5), (-19, 0), (-16.4, 0), (-15.6, 4.6), (-16.4, 12)]},
    "vliegveld": {
        "naam": "Vliegveld (groot)", "tekst": "Terminal met twee verdiepingen en buiten twee vliegtuigen", "half": (42, 26), "vak": 0.75,
        "helft": VLIEGVELD, "midden": VLIEGVELD_MIDDEN, "verdieping": BOVEN,
        "spawns": [(-40, -11), (-39.4, -7), (-40, -2.4), (-38.6, 2), (-39, 8.4), (-38, 11.4), (-40, -18)]},
    "kasteel": {
        "naam": "Kasteel (groot)", "tekst": "Burcht met twee verdiepingen, bruggen en een weergang op de muur", "half": (42, 27), "vak": 0.75,
        "helft": KASTEEL, "midden": KASTEEL_MIDDEN, "verdieping": BOVEN,
        "spawns": [(-37, -17), (-37, -12.6), (-36, -6.6), (-37, -1), (-37, 4), (-37, 10), (-37, 16)]},
}


def alle_blokken(kaart):
    """De linkerhelft, de gespiegelde kopie, het midden en de randmuren. Zombie-maps hebben gewoon één lijst."""
    blokken = list(kaart.get("blokken", ()))
    for (x, y, z, b, h, d, soort, *draai) in kaart.get("helft", ()):
        blokken.append((x, y, z, b, h, d, soort, *draai))
        if soort == "container_blauw":
            soort = "container_rood"
        blokken.append((-x, y, -z, b, h, d, soort, *[(k + 2) % 4 for k in draai]))
    hx, hz = kaart["half"]
    rand = kaart.get("rand", 5)
    return [tuple(round(v, 3) if isinstance(v, float) else v for v in blok) for blok in blokken + kaart.get("midden", []) + [
        (0, 0, -hz - 0.25, 2 * hx + 1, rand, 0.5, "rand"), (0, 0, hz + 0.25, 2 * hx + 1, rand, 0.5, "rand"),
        (-hx - 0.25, 0, 0, 0.5, rand, 2 * hz, "rand"), (hx + 0.25, 0, 0, 0.5, rand, 2 * hz, "rand")]]
