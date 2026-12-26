"""Rekenwerk voor een map: botsingen, kogels en routes. De maps zelf staan in kaarten.py."""
import heapq
import math

import kaarten

STRAAL = 0.35                    # hoe dik een speler is
STAP = 0.55                      # hoogte die je vanzelf op stapt
HOK = 4.0                        # de map is verdeeld in hokken: zo hoeven we alleen blokken in de buurt te bekijken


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


class Wereld:
    def __init__(self, sleutel, kaart):
        self.id = sleutel
        self.half_x, self.half_z = kaart["half"]
        self.blokken = kaarten.alle_blokken(kaart)
        self.props = kaarten.PROPS[sleutel]
        self.prop_lijst = list(self.props)
        # Zelfde blokken als (minx, miny, minz, maxx, maxy, maxz): makkelijker rekenen.
        self.dozen = [(x - b / 2, y, z - d / 2, x + b / 2, y + h, z + d / 2)
                      for (x, y, z, b, h, d, *_) in self.blokken]
        self.spawns = [kaart["spawns"], [(-x, -z) for (x, z) in kaart["spawns"]]]
        # Plekken waar props staan: daar verstoppen de bots zich.
        self.prop_plekken = [(b[0], b[2]) for b in self.blokken if b[6] in self.props and b[1] == 0]
        self.hokken = {}
        for doos in self.dozen:
            for i in range(math.floor((doos[0] - 0.8) / HOK), math.floor((doos[3] + 0.8) / HOK) + 1):
                for j in range(math.floor((doos[2] - 0.8) / HOK), math.floor((doos[5] + 0.8) / HOK) + 1):
                    self.hokken.setdefault((i, j), []).append(doos)
        # Rooster voor de routes van bots
        self.vak = kaart.get("vak", 0.5)
        self.nx, self.nz = int(2 * self.half_x / self.vak), int(2 * self.half_z / self.vak)
        self.hoogtes = [[self._hoogte(*self._midden((i, j))) for j in range(self.nz)] for i in range(self.nx)]
        self.vrij = [[self._is_vrij(i, j) for j in range(self.nz)] for i in range(self.nx)]

        self.vrije_plekken = self._vrije_plekken()

    def _vrije_plekken(self):
        """Plekken op de grond waar je vanaf een spawn naartoe kunt lopen. In Gun Game kom je daar binnen."""
        begin = self._dichtstbij_vrij(self._vak(*self.spawns[0][0]))
        gezien, rij = {begin}, [begin]
        for i, j in rij:                      # de rij groeit terwijl we hem aflopen
            for buur in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                if (buur not in gezien and 0 <= buur[0] < self.nx and 0 <= buur[1] < self.nz
                        and self.vrij[buur[0]][buur[1]] and self.hoogtes[buur[0]][buur[1]] == 0):
                    gezien.add(buur)
                    rij.append(buur)
        plekken = [self._midden(vak) for vak in rij]
        return [(x, z) for (x, z) in plekken if not self.in_blok(x, 0.06, z, 0.4, 1.8)]

    def buurt(self, x, z):
        """De blokken in de buurt van deze plek."""
        return self.hokken.get((math.floor(x / HOK), math.floor(z / HOK)), ())

    def straal_wereld(self, o, d, maximaal=200.0):
        """Afstand tot het eerste blok (of de grond)."""
        beste = maximaal
        if d[1] < -1e-9:
            beste = min(beste, -o[1] / d[1])
        ox, oz, ex, ez = o[0], o[2], o[0] + d[0] * beste, o[2] + d[2] * beste
        x0, x1, z0, z1 = min(ox, ex), max(ox, ex), min(oz, ez), max(oz, ez)
        for doos in self.dozen:
            if doos[3] < x0 or doos[0] > x1 or doos[5] < z0 or doos[2] > z1:      # ligt er helemaal naast
                continue
            t = straal_doos(o, d, doos)
            if t is not None and t < beste:
                beste = t
        return beste

    def vrij_zicht(self, a, b):
        v = (b[0] - a[0], b[1] - a[1], b[2] - a[2])
        lengte = math.sqrt(v[0] ** 2 + v[1] ** 2 + v[2] ** 2)
        if lengte < 0.01:
            return True
        d = (v[0] / lengte, v[1] / lengte, v[2] / lengte)
        return self.straal_wereld(a, d, lengte) >= lengte - 0.02

    def in_blok(self, x, y, z, straal=STRAAL, hoogte=1.1):
        """Zit een speler op deze plek vast in een blok?"""
        for (x0, y0, z0, x1, y1, z1) in self.buurt(x, z):
            if (x + straal > x0 and x - straal < x1 and z + straal > z0
                    and z - straal < z1 and y + hoogte > y0 and y < y1):
                return True
        return False

    def bodem(self, x, z, y, straal=0.36):
        """Hoogste vloer onder iemand die op hoogte y staat (een traptree hoger mag ook)."""
        beste = 0.0
        for (x0, y0, z0, x1, y1, z1) in self.buurt(x, z):
            if x + straal > x0 and x - straal < x1 and z + straal > z0 and z - straal < z1 and y1 <= y + STAP:
                beste = max(beste, y1)
        return beste

    # ---------- Routes zoeken voor bots (A* op een rooster) ----------
    def _vak(self, x, z):
        return (min(self.nx - 1, max(0, int((x + self.half_x) / self.vak))),
                min(self.nz - 1, max(0, int((z + self.half_z) / self.vak))))

    def _midden(self, vak):
        return ((vak[0] + 0.5) * self.vak - self.half_x, (vak[1] + 0.5) * self.vak - self.half_z)

    def _hoogte(self, x, z):
        """Hoe hoog is de vloer hier? (bijvoorbeeld bovenop een container)"""
        hoogte = 0.0
        for (x0, y0, z0, x1, y1, z1) in sorted(self.buurt(x, z), key=lambda d: d[1]):
            if x0 <= x <= x1 and z0 <= z <= z1 and y0 <= hoogte + 0.01:
                hoogte = max(hoogte, y1)
        return hoogte

    def _is_vrij(self, i, j):
        x, z = self._midden((i, j))
        hoogte = self.hoogtes[i][j]
        return hoogte <= 2.7 and not self.in_blok(x, hoogte + STAP + 0.01, z, 0.42, 1.2)

    def _dichtstbij_vrij(self, vak):
        if self.vrij[vak[0]][vak[1]]:
            return vak
        for r in range(1, 14):
            for i in range(vak[0] - r, vak[0] + r + 1):
                for j in range(vak[1] - r, vak[1] + r + 1):
                    if 0 <= i < self.nx and 0 <= j < self.nz and self.vrij[i][j]:
                        return (i, j)
        return vak

    def zoek_route(self, van, naar):
        """Lijst met (x, z)-punten van 'van' naar 'naar'."""
        vrij, hoogtes = self.vrij, self.hoogtes
        start, doel = self._dichtstbij_vrij(self._vak(*van)), self._dichtstbij_vrij(self._vak(*naar))
        open_lijst = [(0, start)]
        kosten, vorige = {start: 0}, {}
        while open_lijst:
            _, nu = heapq.heappop(open_lijst)
            if nu == doel:
                break
            for di, dj, k in ((1, 0, 1), (-1, 0, 1), (0, 1, 1), (0, -1, 1),
                              (1, 1, 1.42), (1, -1, 1.42), (-1, 1, 1.42), (-1, -1, 1.42)):
                i, j = nu[0] + di, nu[1] + dj
                if not (0 <= i < self.nx and 0 <= j < self.nz and vrij[i][j]):
                    continue
                if di and dj and not (vrij[nu[0]][j] and vrij[i][nu[1]]):
                    continue
                if hoogtes[i][j] - hoogtes[nu[0]][nu[1]] > STAP:      # te hoog om op te stappen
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
        return [self._midden(v) for v in route[1::2]] + [self._midden(doel)]


WERELDEN = {sleutel: Wereld(sleutel, kaart) for sleutel, kaart in kaarten.KAARTEN.items()}

# Dit krijgt de browser om de maps te tekenen.
VOOR_BROWSER = {sleutel: {"naam": kaarten.KAARTEN[sleutel]["naam"], "tekst": kaarten.KAARTEN[sleutel]["tekst"],
                          "half": [w.half_x, w.half_z], "blokken": w.blokken, "props": w.props}
                for sleutel, w in WERELDEN.items()}
