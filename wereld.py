"""De map: een lijst met blokken, plus rekenwerk voor botsingen en kogels.

Een blok is (x, y, z, breedte, hoogte, diepte, soort).
x, y, z is het midden van de ONDERKANT. 1 eenheid = 1 meter.
De map is eerlijk: elk blok krijgt een gespiegelde kopie aan de overkant.
"""
import heapq
import math

HALF_X, HALF_Z = 24.0, 16.0      # de map loopt van -24..24 en -16..16
STRAAL = 0.35                    # hoe dik een speler is
STAP = 0.55                      # hoogte die je vanzelf op stapt


def _bouw_map():
    helft = [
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
        (-16.5, 0, -5, 1.4, 1.4, 1.4, "krat"),
        (-17.9, 0, -5.2, 1.2, 1.2, 1.2, "krat"),
        (-17, 0, 8.2, 1.4, 1.4, 1.4, "krat"),
        (-3.2, 0, -8.8, 2.6, 1.1, 0.6, "beton"),
        (-2.6, 0, -13, 1.4, 1.4, 1.4, "krat"),
        (-2.6, 1.4, -13, 1.4, 1.4, 1.4, "krat"),
        (-5.2, 0, -7.2, 1.4, 2.2, 1.8, "pallet"),
        (-1.1, 0, -13.2, 1.2, 1.2, 1.2, "krat"),
        (-9.6, 0, -4.6, 0.6, 1.1, 2.6, "beton"),
        (-19, 0, 1.5, 0.7, 1.1, 0.7, "vat"),
        (-19.1, 0, 2.4, 0.7, 1.1, 0.7, "vat"),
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
    ]
    blokken = []
    for (x, y, z, b, h, d, soort) in helft:
        blokken.append((x, y, z, b, h, d, soort))
        if soort == "container_blauw":
            soort = "container_rood"
        blokken.append((-x, y, -z, b, h, d, soort))
    blokken += [
        (0, 0, 0, 2.2, 2.1, 1.3, "machine"),
        (0, 4, 0, 14.8, 0.3, 10.8, "dak"),
        # randmuren
        (0, 0, -HALF_Z - 0.25, 2 * HALF_X + 1, 5, 0.5, "rand"),
        (0, 0, HALF_Z + 0.25, 2 * HALF_X + 1, 5, 0.5, "rand"),
        (-HALF_X - 0.25, 0, 0, 0.5, 5, 2 * HALF_Z, "rand"),
        (HALF_X + 0.25, 0, 0, 0.5, 5, 2 * HALF_Z, "rand"),
    ]
    return blokken


BLOKKEN = _bouw_map()

# Zelfde blokken als (minx, miny, minz, maxx, maxy, maxz): makkelijker rekenen.
DOZEN = [(x - b / 2, y, z - d / 2, x + b / 2, y + h, z + d / 2)
         for (x, y, z, b, h, d, _) in BLOKKEN]

SPAWNS = {
    0: [(-22, -9), (-22, -4), (-21, 0), (-22, 5), (-22, 10), (-20, 13), (-20, -13.5)],
}
SPAWNS[1] = [(-x, -z) for (x, z) in SPAWNS[0]]


def straal_doos(o, d, doos):
    """Afstand waarop een straal (start o, richting d) een doos raakt, of None."""
    dichtbij, ver = 0.0, 1e9
    for i in range(3):
        if abs(d[i]) < 1e-9:
            if o[i] < doos[i] or o[i] > doos[i + 3]:
                return None
        else:
            a = (doos[i] - o[i]) / d[i]
            b = (doos[i + 3] - o[i]) / d[i]
            if a > b:
                a, b = b, a
            dichtbij = max(dichtbij, a)
            ver = min(ver, b)
            if dichtbij > ver:
                return None
    return dichtbij


def straal_wereld(o, d, maximaal=200.0):
    """Afstand tot het eerste blok (of de grond)."""
    beste = maximaal
    if d[1] < -1e-9:
        beste = min(beste, -o[1] / d[1])
    for doos in DOZEN:
        t = straal_doos(o, d, doos)
        if t is not None and t < beste:
            beste = t
    return beste


def vrij_zicht(a, b):
    v = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
    lengte = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
    if lengte < 0.01:
        return True
    d = (v[0] / lengte, v[1] / lengte, v[2] / lengte)
    return straal_wereld(a, d, lengte) >= lengte - 0.02


def in_blok(x, y, z, straal=STRAAL, hoogte=1.1):
    """Zit een speler op deze plek vast in een blok?"""
    for (x0, y0, z0, x1, y1, z1) in DOZEN:
        if (x + straal > x0 and x - straal < x1 and z + straal > z0
                and z - straal < z1 and y + hoogte > y0 and y < y1):
            return True
    return False


# ---------- Routes zoeken voor bots (A* op een rooster) ----------
VAK = 0.5
NX, NZ = int(2 * HALF_X / VAK), int(2 * HALF_Z / VAK)


def _vak(x, z):
    return (min(NX - 1, max(0, int((x + HALF_X) / VAK))),
            min(NZ - 1, max(0, int((z + HALF_Z) / VAK))))


def _midden(vak):
    return ((vak[0] + 0.5) * VAK - HALF_X, (vak[1] + 0.5) * VAK - HALF_Z)


def _hoogte(x, z):
    """Hoe hoog is de vloer hier? (bijvoorbeeld bovenop een container)"""
    hoogte = 0.0
    for (x0, y0, z0, x1, y1, z1) in sorted(DOZEN, key=lambda d: d[1]):
        if x0 <= x <= x1 and z0 <= z <= z1 and y0 <= hoogte + 0.01:
            hoogte = max(hoogte, y1)
    return hoogte


HOOGTE = [[_hoogte(*_midden((i, j))) for j in range(NZ)] for i in range(NX)]
VRIJ = [[HOOGTE[i][j] <= 2.7 and not in_blok(_midden((i, j))[0], HOOGTE[i][j] + STAP + 0.01,
                                            _midden((i, j))[1], 0.42, 1.2)
         for j in range(NZ)] for i in range(NX)]


def bodem(x, z, y, straal=0.36):
    """Hoogste vloer onder iemand die op hoogte y staat (een traptree hoger mag ook)."""
    beste = 0.0
    for (x0, y0, z0, x1, y1, z1) in DOZEN:
        if x + straal > x0 and x - straal < x1 and z + straal > z0 and z - straal < z1 and y1 <= y + STAP:
            beste = max(beste, y1)
    return beste


def _dichtstbij_vrij(vak):
    if VRIJ[vak[0]][vak[1]]:
        return vak
    for r in range(1, 14):
        for i in range(vak[0] - r, vak[0] + r + 1):
            for j in range(vak[1] - r, vak[1] + r + 1):
                if 0 <= i < NX and 0 <= j < NZ and VRIJ[i][j]:
                    return (i, j)
    return vak


def zoek_route(van, naar):
    """Lijst met (x, z)-punten van 'van' naar 'naar'."""
    start, doel = _dichtstbij_vrij(_vak(*van)), _dichtstbij_vrij(_vak(*naar))
    open_lijst = [(0, start)]
    kosten, vorige = {start: 0}, {}
    while open_lijst:
        _, nu = heapq.heappop(open_lijst)
        if nu == doel:
            break
        for di, dj, k in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1),
                          (1, 1, 1.42), (1, -1, 1.42), (-1, 1, 1.42), (-1, -1, 1.42)):
            i, j = nu[0] + di, nu[1] + dj
            if not (0 <= i < NX and 0 <= j < NZ and VRIJ[i][j]):
                continue
            if di and dj and not (VRIJ[nu[0]][j] and VRIJ[i][nu[1]]):
                continue
            if HOOGTE[i][j] - HOOGTE[nu[0]][nu[1]] > STAP:      # te hoog om op te stappen
                continue
            nieuw = kosten[nu] + k
            if nieuw < kosten.get((i, j), 1e9):
                kosten[(i, j)] = nieuw
                vorige[(i, j)] = nu
                schatting = math.hypot(i - doel[0], j - doel[1])
                heapq.heappush(open_lijst, (nieuw + schatting, (i, j)))
    if doel not in kosten:
        return []
    route = [doel]
    while route[-1] in vorige:
        route.append(vorige[route[-1]])
    route.reverse()
    return [_midden(v) for v in route[1::2]] + [_midden(doel)]
