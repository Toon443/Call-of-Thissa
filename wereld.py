"""Rekenwerk voor een map: botsingen, kogels en routes. De maps zelf staan in kaarten.py."""
import copy
import heapq
import math

import kaarten
import zombiekaarten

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
        self.props = kaart.get("props") or kaarten.PROPS[sleutel]
        self.prop_lijst = list(self.props)
        # Zelfde blokken als (minx, miny, minz, maxx, maxy, maxz): makkelijker rekenen.
        self.dozen = [(x - b / 2, y, z - d / 2, x + b / 2, y + h, z + d / 2)
                      for (x, y, z, b, h, d, *_) in self.blokken]
        self.zombies = kaart if kaart.get("zombies") else None      # deuren, ramen en plekken van een zombie-map
        self.spawns = [kaart["spawns"], kaart["spawns"] if self.zombies else [(-x, -z) for (x, z) in kaart["spawns"]]]
        # Plekken waar props staan: daar verstoppen de bots zich.
        self.prop_plekken = [(b[0], b[2], b[1]) for b in self.blokken
                             if b[6] in self.props and b[1] in (0, kaart.get("verdieping", 0))]
        self.hokken = {}
        for doos in self.dozen:
            for hok in self._hokken_van(doos):
                self.hokken.setdefault(hok, []).append(doos)
        # Rooster voor de routes van bots. Elk vak heeft één of meer vloeren (begane grond, verdieping).
        self.vak = kaart.get("vak", 0.5)
        self.verdieping = kaart.get("verdieping", 0)       # hoogte van de bovenste vloer, 0 = geen verdieping
        self.hoogste = max(2.7, self.verdieping + 0.1)     # hoger lopen bots niet
        self.nx, self.nz = int(2 * self.half_x / self.vak), int(2 * self.half_z / self.vak)
        self._maak_rooster()
        self.boven = [k for k in self.knopen if self.verdieping and k[2] == self.verdieping]
        self.vrije_plekken = self._vrije_plekken()

    @staticmethod
    def _hokken_van(doos):
        return [(i, j) for i in range(math.floor((doos[0] - 0.8) / HOK), math.floor((doos[3] + 0.8) / HOK) + 1)
                for j in range(math.floor((doos[2] - 0.8) / HOK), math.floor((doos[5] + 0.8) / HOK) + 1)]

    # ---------- deuren die open en dicht kunnen (Zombies) ----------
    def kopie(self):
        """Een eigen versie van deze map voor één potje, zodat een open deur niet in elke lobby open is."""
        nieuw = copy.copy(self)
        nieuw.dozen = list(self.dozen)
        nieuw.hokken = {hok: list(dozen) for hok, dozen in self.hokken.items()}
        return nieuw

    def zet_doos(self, doos):
        self.dozen.append(doos)
        for hok in self._hokken_van(doos):
            self.hokken.setdefault(hok, []).append(doos)

    def haal_doos(self, doos):
        self.dozen.remove(doos)
        for hok in self._hokken_van(doos):
            self.hokken[hok].remove(doos)

    # ---------- het rooster: plekken waar je kunt staan en hoe je van de ene naar de andere loopt ----------
    def _maak_rooster(self):
        """Begin bij een spawn en loop alle kanten op. Zo komen alleen plekken in het rooster waar je echt kunt komen."""
        self.knopen = []             # (x, z, hoogte)
        self.buren = []              # per knoop: [(andere knoop, afstand), ...]
        self.in_vak = {}             # vak -> knopen in dat vak
        vloeren, nummers = {}, {}

        def vloeren_in(vak):
            if vak not in vloeren:
                vloeren[vak] = self._vloeren(*self._midden(vak)) if 0 <= vak[0] < self.nx and 0 <= vak[1] < self.nz else []
            return vloeren[vak]

        def nummer(vak, hoogte):
            if (vak, hoogte) not in nummers:
                nummers[vak, hoogte] = len(self.knopen)
                self.in_vak.setdefault(vak, []).append(len(self.knopen))
                self.knopen.append((*self._midden(vak), hoogte))
                rij.append((vak, hoogte))
            return nummers[vak, hoogte]

        def stap_naar(vak, hoogte):
            """Op welke vloer kom je als je vanaf 'hoogte' dit vak in loopt? None = dat kan niet."""
            onder = [h for h in vloeren_in(vak) if h <= hoogte + STAP]
            if not onder:
                return None
            nieuw = max(onder)
            if hoogte - nieuw > STAP:           # een val: is er niets wat in de weg zit?
                x, z = self._midden(vak)
                if self.in_blok(x, nieuw + STAP + 0.01, z, 0.3, hoogte - nieuw + 1.2):
                    return None
            return nieuw

        rij = []
        for plek in self.spawns[0] + self.spawns[1]:
            vak = self._vak(*plek)
            if 0 in vloeren_in(vak):
                nummer(vak, 0)
        for vak, hoogte in rij:                 # de rij groeit terwijl we hem aflopen
            i, j = vak
            recht = {(di, dj): stap_naar((i + di, j + dj), hoogte) for di, dj in ((1, 0), (-1, 0), (0, 1), (0, -1))}
            uit = [(nummer((i + di, j + dj), h), 1) for (di, dj), h in recht.items() if h is not None]
            vlak = {k for k, h in recht.items() if h is not None and abs(h - hoogte) <= STAP}
            for di, dj in ((1, 1), (1, -1), (-1, 1), (-1, -1)):
                if (di, 0) in vlak and (0, dj) in vlak:         # schuin mag alleen als je geen hoek afsnijdt
                    h = stap_naar((i + di, j + dj), hoogte)
                    if h is not None and abs(h - hoogte) <= STAP:
                        uit.append((nummer((i + di, j + dj), h), 1.42))
            self.buren.append(uit)

    def _vloeren(self, x, z):
        """Alle hoogtes in dit vak waarop een speler kan staan."""
        hoogtes = sorted({0} | {doos[4] for doos in self.buurt(x, z)
                                if doos[0] <= x <= doos[3] and doos[2] <= z <= doos[5] and doos[4] <= self.hoogste})
        return [h for h in hoogtes
                if not any(h < ander <= h + STAP + 0.01 for ander in hoogtes)
                and not self.in_blok(x, h + STAP + 0.01, z, 0.42, 1.2)]

    def _vrije_plekken(self):
        """Plekken (x, z, hoogte) op een vloer. In Gun Game kom je daar binnen."""
        return [(x, z, h) for (x, z, h) in self.knopen
                if h in (0, self.verdieping) and not self.in_blok(x, h + 0.06, z, 0.4, 1.8)]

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

    def _knoop_bij(self, x, z, y=0.0):
        """De dichtstbijzijnde knoop, het liefst op dezelfde verdieping."""
        i, j = self._vak(x, z)
        beste, minst = None, 1e9
        for r in range(14):
            if r > minst:
                break
            for a in range(i - r, i + r + 1):
                for b in range(j - r, j + r + 1) if abs(a - i) == r else (j - r, j + r):
                    for knoop in self.in_vak.get((a, b), ()):
                        punten = r + 4 * abs(self.knopen[knoop][2] - y)
                        if punten < minst:
                            beste, minst = knoop, punten
        return beste

    def zoek_route(self, van, naar):
        """Lijst met (x, z, hoogte)-punten. 'van' en 'naar' zijn (x, z, hoogte)."""
        start, doel = self._knoop_bij(*van), self._knoop_bij(*naar)
        if start is None or doel is None:
            return []
        knopen, buren = self.knopen, self.buren
        dx, dz, _ = knopen[doel]
        kosten, vorige, klaar = {start: 0}, {}, set()
        open_lijst = [(0, start)]
        while open_lijst:
            _, nu = heapq.heappop(open_lijst)
            if nu == doel:
                break
            if nu in klaar:
                continue
            klaar.add(nu)
            for ander, k in buren[nu]:
                nieuw = kosten[nu] + k
                if nieuw < kosten.get(ander, 1e9):
                    kosten[ander] = nieuw
                    vorige[ander] = nu
                    x, z, _ = knopen[ander]
                    heapq.heappush(open_lijst, (nieuw + math.hypot(x - dx, z - dz) / self.vak, ander))
        if doel not in kosten:
            return []
        route = [doel]
        while route[-1] in vorige:
            route.append(vorige[route[-1]])
        route.reverse()
        return [knopen[k] for k in route[1::2]] + [knopen[doel]]


ALLE_KAARTEN = {**kaarten.KAARTEN, **zombiekaarten.KAARTEN}
WERELDEN = {sleutel: Wereld(sleutel, kaart) for sleutel, kaart in ALLE_KAARTEN.items()}

# Dit krijgt de browser om de maps te tekenen.
VOOR_BROWSER = {sleutel: {"naam": ALLE_KAARTEN[sleutel]["naam"], "tekst": ALLE_KAARTEN[sleutel]["tekst"],
                          "half": [w.half_x, w.half_z], "blokken": w.blokken, "props": w.props,
                          "verdieping": w.verdieping,
                          "zombies": w.zombies and {k: w.zombies[k] for k in ("deuren", "ramen", "graven", "plekken")}}
                for sleutel, w in WERELDEN.items()}
