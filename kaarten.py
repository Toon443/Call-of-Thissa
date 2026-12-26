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


# ---------- Alle maps bij elkaar ----------
# half = halve breedte en diepte, spawns = startplekken van team blauw (oranje is gespiegeld)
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
}


def alle_blokken(kaart):
    """De linkerhelft, de gespiegelde kopie, het midden en de randmuren."""
    blokken = []
    for (x, y, z, b, h, d, soort, *draai) in kaart["helft"]:
        blokken.append((x, y, z, b, h, d, soort, *draai))
        if soort == "container_blauw":
            soort = "container_rood"
        blokken.append((-x, y, -z, b, h, d, soort, *[(k + 2) % 4 for k in draai]))
    hx, hz = kaart["half"]
    return [tuple(round(v, 3) if isinstance(v, float) else v for v in blok) for blok in blokken + kaart["midden"] + [
        (0, 0, -hz - 0.25, 2 * hx + 1, 5, 0.5, "rand"), (0, 0, hz + 0.25, 2 * hx + 1, 5, 0.5, "rand"),
        (-hx - 0.25, 0, 0, 0.5, 5, 2 * hz, "rand"), (hx + 0.25, 0, 0, 0.5, 5, 2 * hz, "rand")]]
