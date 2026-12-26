"""Zombies: samen zo lang mogelijk overleven. Dit bestand regelt één potje; de gewone regels staan in spel.py.

Zo werkt een zombie: hij komt van buiten naar een raam, trekt de planken los, klimt naar binnen en loopt
dan via de kortste weg naar de dichtstbijzijnde speler. Of hij kruipt uit een graf.
"""
import heapq
import math
import random
from collections import deque

import bots

# ---- Deze getallen kun je gerust aanpassen ----
MAX_TEGELIJK = 24         # meer zombies tegelijk lopen er niet rond; de rest wacht buiten
EERSTE_PAUZE = 5          # seconden voordat ronde 1 begint
PAUZE = 10                # seconden tussen twee rondes
KLAP = 50                 # schade van één klap: twee keer raak en je ligt, met Stierenbloed vier keer
HERSTEL_NA = 2.4          # zoveel seconden zonder klap en je geneest weer
HERSTEL_SNELHEID = 100    # levenspunten per seconde
PLANKEN = 6               # planken per raam
SLOOP_TIJD = 2.0          # seconden per plank die een zombie lostrekt
BOUW_TIJD = 0.8           # seconden per plank die jij terugzet
BOUW_MAX = 40             # zoveel planken per ronde leveren goud op
KLIM_TIJD = 1.4
NEER_TIJD = 35            # zo lang kun je op de grond liggen voordat je echt dood bent
HELP_TIJD = 4.0           # seconden F vasthouden om iemand te helpen
ZELF_TIJD = 4.0           # seconden F vasthouden om jezelf te helpen (alleen, met Tweede adem)
ZELF_MAX = 3              # zo vaak kun je Tweede adem kopen als je alleen speelt
KIST_DRAAIT = 4.0         # seconden dat de mystery box draait
KIST_WACHT = 12.0         # seconden om je wapen te pakken
BONUS_KANS = 0.04         # kans dat een zombie een bonus laat vallen
BONUS_PER_RONDE = 4
BONUS_LIGT = 25           # seconden dat een bonus blijft liggen
GRANATEN_MAX = 4
GOUD_RAAK, GOUD_KILL, GOUD_HOOFD, GOUD_MES, GOUD_PLANK = 10, 50, 90, 120, 10
MES_SCHADE = 150

BUITEN, SLOOPT, KLIMT, BINNEN, STAAT_OP = range(5)      # wat een zombie aan het doen is
SLENTEREN, RENNEN, SPRINTEN = (1.1, 1.7), (2.7, 3.3), (4.3, 4.9)     # meter per seconde; jij loopt 4,9 en rent 7

SLAAT = 8                                               # komt daar bij op als hij slaat


def zombie_levens(ronde):
    """Ronde 1: 150. Daarna 100 erbij per ronde, en vanaf ronde 10 steeds 10% meer."""
    return 50 + 100 * ronde if ronde < 10 else 950 * 1.1 ** (ronde - 9)


def aantal_zombies(ronde, spelers):
    """Hoeveel zombies er in deze ronde komen. Alleen: 6, 8, 13, 18, 24, ... en 33 in ronde 10."""
    keer = max(1, ronde / 5) * (ronde * 0.15 if ronde >= 10 else 1)
    vol = 24 + int((0.5 if spelers == 1 else spelers - 1) * 6 * keer)
    return int(vol * (0.25, 0.3, 0.5, 0.7, 0.9)[ronde - 1]) if ronde <= 5 else vol


def zombie_snelheid(ronde):
    """Ronde 1 slentert alles, vanaf ronde 2 gaan er steeds meer rennen, vanaf 6 sprinten, en vanaf 10 sprint alles."""
    worp = (ronde - 1) * 8 + random.randrange(1, 36)
    return random.uniform(*(SLENTEREN if worp <= 35 else RENNEN if worp <= 70 else SPRINTEN))


def wachttijd(ronde):
    """Seconden tussen twee zombies: 2 in ronde 1, en elke ronde 5% korter."""
    return max(0.08, 2 * 0.95 ** (ronde - 1))


class Zombie:
    """Heeft dezelfde eigenschappen als een Speler, zodat kogels en granaten in spel.py gewoon werken."""
    team, is_bot, prop, perk, vlaggen, schild_tot, laatste_schade = 1, True, None, None, 0, 0, 0

    def __init__(self, zid, x, z, hp, snelheid):
        self.id = zid
        self.x, self.y, self.z = x, 0.0, z
        self.yaw = self.pitch = 0.0
        self.hp, self.snelheid = hp, snelheid
        self.leeft = True
        self.staat = BUITEN
        self.raam = None
        self.zij = 0.0            # zo staan ze niet allemaal op dezelfde plek voor het raam
        self.tot = 0              # wanneer hij klaar is met wat hij nu doet
        self.klap_om = 0          # wanneer zijn klap raak kan zijn (0 = hij slaat niet)
        self.klap_weer = 0
        self.brein = {}
        self.geschiedenis = deque(maxlen=12)
        self.plek_oud, self.vast_om = (x, z), 0

    def hoogte(self):
        return 1.8

    def oog(self):
        return (self.x, self.y + 1.6, self.z)

    def perk_waarde(self, naam, anders):
        return anders

    def stuur(self, bericht):
        pass

    def plek_op(self, tijd):
        if not self.geschiedenis:
            return (self.x, self.y, self.z, 1.8)
        return min(self.geschiedenis, key=lambda p: abs(p[0] - tijd))[1:]


class Overlever:
    """Wat we in Zombies van een speler bijhouden, bovenop het gewone Speler-object."""
    def __init__(self, goud):
        self.goud = goud
        self.perks = []
        self.neer_tot = 0         # 0 = je staat gewoon
        self.vorige_wapens = None # wat je had toen je neerging
        self.dood = False         # echt dood: je komt volgende ronde terug
        self.keer_neer = 0
        self.zelf_gekocht = 0
        self.gebouwd = 0          # planken deze ronde
        self.houdt = False        # houdt F vast
        self.bezig = None         # (wat, seconden bezig)
        self.aanbod = None        # laatste tekst die de browser kreeg


class Zombiepot:
    def __init__(self, lobby, config):
        self.lobby, self.config = lobby, config
        self.z = config["zombies"]
        self.kaart = lobby.wereld.zombies
        self.wereld = lobby.wereld = lobby.wereld.kopie()
        self.deuren = [d["blok"] for d in self.kaart["deuren"]]
        self.dozen = [(x - b / 2, y, z - d / 2, x + b / 2, y + h, z + d / 2) for x, y, z, b, h, d, _ in self.deuren]
        for doos in self.dozen:
            self.wereld.zet_doos(doos)
        self.open = set()                     # nummers van open deuren
        self.gebieden = {0}
        self.ramen = [{"planken": PLANKEN, "bezet": 0} for _ in self.kaart["ramen"]]
        self.wie = {s.id: Overlever(self.z["goud"]) for s in lobby.spelers.values()}
        self.zombies = {}
        self.ronde = 0
        self.wachten = 0                      # zombies die deze ronde nog moeten komen
        self.volgende_ronde = 0
        self.volgende_zombie = 0
        plekken = [i for i, p in enumerate(self.kaart["plekken"]) if p["soort"] == "kist"]
        self.kist = {"plek": random.choice(plekken), "staat": "dicht", "wapen": None, "van": None, "tot": 0, "keer": 0}
        self.kist_plekken = plekken
        self.bonussen = {}                    # nummer -> soort, plek, tot
        self.bonus_over = BONUS_PER_RONDE
        self.actief = {"klap": 0, "goud": 0}  # tot wanneer een bonus werkt
        self.tik = 0
        self.veld_om = 0
        self.volgende = {}                    # per knoop: de volgende knoop op weg naar een speler
        self.stand_oud = None
        self.klaar = False
        w = self.wereld
        self.terug = [[] for _ in w.knopen]   # de wegen in het rooster, maar dan achterstevoren
        for a, buren in enumerate(w.buren):
            for b, kosten in buren:
                self.terug[b].append((a, kosten))
        self.bij_deur = [{k for k, (x, z, _) in enumerate(w.knopen)
                          if d[0] - 0.42 < x < d[3] + 0.42 and d[2] - 0.42 < z < d[5] + 0.42} for d in self.dozen]

    # ---------- wie doet er mee ----------
    def erbij(self, s):
        self.wie.setdefault(s.id, Overlever(self.z["goud"]))
        s.stuur(self.staat_bericht())

    def eruit(self, s):
        self.wie.pop(s.id, None)
        if self.kist["van"] == s.id and self.kist["staat"] != "dicht":
            self.kist_dicht()

    def alleen(self):
        return len(self.wie) == 1

    def ligt(self, s):
        o = self.wie.get(s.id)
        return bool(o and o.neer_tot)

    def mag_spawnen(self, s):
        o = self.wie.get(s.id)
        return o is None or not o.dood

    def staande(self):
        return [s for s in self.lobby.spelers.values() if s.leeft and not self.ligt(s)]

    def perk(self, s, naam, anders):
        """Wat doen de gekochte perks van deze speler met 'naam'?"""
        o = self.wie.get(s.id)
        for p in o.perks if o else ():
            if naam in self.z["perks"][p]:
                return self.z["perks"][p][naam]
        return anders

    def levens(self, s):
        return 100 * self.perk(s, "levens", 1)

    def begin_wapens(self, s):
        """Je begint met alleen een pistool. Het mes zit er altijd bij, als laatste wapen."""
        s.wapens = [self.z["pistool"], "mes"]

    def verdien(self, s, goud, nu):
        o = self.wie.get(s.id)
        if o:
            o.goud += goud * (2 if nu < self.actief["goud"] else 1)

    # ---------- berichten ----------
    def staat_bericht(self):
        """Alles wat niet vanzelf beweegt. Gaat alleen rond als er iets verandert."""
        k = self.kist
        return {"t": "zstaat", "open": sorted(self.open), "ramen": [r["planken"] for r in self.ramen],
                "kist": [k["plek"], k["staat"], k["wapen"], k["van"]],
                "bonus": [[i, b["soort"], round(b["p"][0], 2), round(b["p"][1], 2)] for i, b in self.bonussen.items()]}

    def stuur_staat(self):
        self.lobby.stuur(self.staat_bericht())

    def meld(self, soort, **rest):
        self.lobby.stuur({"t": "zmeld", "soort": soort, **rest})

    def stuur_wapens(self, s):
        s.stuur({"t": "zwapens", "wapens": s.wapens, "munitie": s.munitie, "hand": s.hand, "granaten": s.granaten})

    def stuur_stand(self, nu):
        """Goud, perks en wie er neer ligt, voor iedereen. Hooguit een paar keer per seconde."""
        kills = {s.id: s.kills for s in self.lobby.spelers.values()}
        stand = [[sid, o.goud, "neer" if o.neer_tot else "dood" if o.dood else "", o.perks, o.keer_neer, kills.get(sid, 0)]
                 for sid, o in self.wie.items()]
        rest = self.wachten + len(self.zombies)
        actief = [max(0, math.ceil(self.actief[b] - nu)) for b in ("klap", "goud")]
        bericht = {"t": "zstand", "s": stand, "ronde": self.ronde, "rest": rest, "actief": actief}
        if bericht != self.stand_oud:
            self.stand_oud = bericht
            self.lobby.stuur(bericht)

    def snap(self):
        """De zombies voor in het 'snap'-bericht."""
        return [[z.id, round(z.x, 2), round(z.y, 2), round(z.z, 2), round(z.yaw, 2),
                 z.staat + (SLAAT if z.klap_om else 0)] for z in self.zombies.values()]

    # ---------- elke 1/30 seconde ----------
    def stap(self, dt, nu):
        self.tik += 1
        if not self.staande() and not self.kan_nog_opstaan():
            self.klaar = True
            self.lobby.einde(nu)
            return
        self.ronde_stap(nu)
        if nu >= self.veld_om:
            self.veld_om = nu + 0.5
            self.maak_veld()
        if self.tik % 2 == 0:                 # zombies denken 15 keer per seconde: dat scheelt rekenwerk
            for z in list(self.zombies.values()):
                self.zombie_stap(z, dt * 2, nu)
            self.uit_elkaar()
        for s in list(self.lobby.spelers.values()):
            if s.id in self.wie:
                self.speler_stap(s, dt, nu)
        self.kist_stap(nu)
        self.bonus_stap(nu)
        if self.tik % 6 == 0:
            self.stuur_stand(nu)

    # ---------- rondes ----------
    def ronde_stap(self, nu):
        if not self.volgende_ronde and not self.wachten and not self.zombies:
            self.volgende_ronde = nu + (PAUZE if self.ronde else EERSTE_PAUZE)
            if self.ronde:
                self.meld("ronde_klaar", ronde=self.ronde)
        if self.volgende_ronde and nu >= self.volgende_ronde:
            self.volgende_ronde = 0
            self.ronde += 1
            self.wachten = aantal_zombies(self.ronde, len(self.wie))
            self.bonus_over = BONUS_PER_RONDE
            self.lobby.score = [self.ronde, 0]
            self.meld("ronde", ronde=self.ronde)
            for s in self.lobby.spelers.values():
                o = self.wie.get(s.id)
                if not o:
                    continue
                o.gebouwd = 0
                if o.dood:                    # wie dood was, doet weer mee
                    o.dood = False
                elif self.ronde > 1 and s.leeft:
                    s.granaten = min(GRANATEN_MAX, s.granaten + self.config["werpwapens"][s.werp]["aantal"])
                    s.stuur({"t": "zgranaten", "aantal": s.granaten})
        if self.wachten and nu >= self.volgende_zombie and len(self.zombies) < MAX_TEGELIJK:
            self.volgende_zombie = nu + wachttijd(self.ronde)
            self.nieuwe_zombie(nu)
        if self.ronde > 3 and not self.wachten and len(self.zombies) == 1:      # de laatste zombie gaat sprinten
            for z in self.zombies.values():
                z.snelheid = max(z.snelheid, SPRINTEN[0])

    def ingangen(self):
        """Ramen en graven in de gebieden die open zijn, het liefst dicht bij een speler."""
        lijst = [("raam", i, r["p"]) for i, r in enumerate(self.kaart["ramen"]) if r["gebied"] in self.gebieden]
        lijst += [("graf", i, g["p"]) for i, g in enumerate(self.kaart["graven"]) if g["gebied"] in self.gebieden]
        spelers = self.staande()
        if not spelers:
            return lijst
        lijst.sort(key=lambda p: min(math.hypot(s.x - p[2][0], s.z - p[2][1]) for s in spelers))
        return lijst[:7]

    def zet_neer(self, z, nu):
        """Zet een zombie buiten voor een raam of onder een graf."""
        soort, nr, (x, zz) = random.choice(self.ingangen())
        z.raam, z.brein, z.klap_om = None, {}, 0
        if soort == "graf":
            z.x, z.y, z.z, z.staat, z.tot = x, 0.0, zz, STAAT_OP, nu + 1.8
            z.yaw = random.uniform(-3, 3)
        else:
            nx, nz = self.kaart["ramen"][nr]["n"]
            z.raam, z.zij, z.staat = nr, random.uniform(-0.7, 0.7), BUITEN
            z.x, z.z, z.y = x + nx * 4.4 + nz * z.zij * 3, zz + nz * 4.4 + nx * z.zij * 3, 0.0
        z.plek_oud, z.vast_om = (z.x, z.z), nu + 8
        z.geschiedenis.clear()

    def nieuwe_zombie(self, nu):
        self.wachten -= 1
        self.lobby.volgnummer += 1
        zid = f"z{self.lobby.volgnummer}"
        z = Zombie(zid, 0, 0, zombie_levens(self.ronde), zombie_snelheid(self.ronde))
        self.zet_neer(z, nu)
        self.zombies[zid] = z

    # ---------- zombies: de weg zoeken ----------
    def maak_veld(self):
        """Reken één keer uit hoe je vanaf elke plek het snelst bij een speler komt. Alle zombies gebruiken dat."""
        w = self.wereld
        doelen = [(s.x, s.z, s.y) for s in self.staande()]
        if not doelen:                        # niemand staat nog: dan slenteren ze weg
            doelen = [w.knopen[random.randrange(len(w.knopen))]] if not self.volgende or random.random() < 0.15 else []
            if not doelen:
                return
        dicht = set().union(*(self.bij_deur[i] for i in range(len(self.dozen)) if i not in self.open))
        kosten, volgende, rij = {}, {}, []
        for x, z, y in doelen:
            k = w._knoop_bij(x, z, y)
            if k is not None:
                kosten[k] = 0
                rij.append((0, k))
        heapq.heapify(rij)
        while rij:
            tot, nu = heapq.heappop(rij)
            if tot > kosten[nu]:
                continue
            for ander, k in self.terug[nu]:
                nieuw = tot + k
                if ander not in dicht and nieuw < kosten.get(ander, 1e9):
                    kosten[ander], volgende[ander] = nieuw, nu
                    heapq.heappush(rij, (nieuw, ander))
        self.volgende = volgende

    def zombie_stap(self, z, dt, nu):
        if nu < z.brein.get("blind", 0):      # flashbang: even versuft
            z.klap_om = 0
        elif z.staat == STAAT_OP:
            if nu >= z.tot:
                z.staat = BINNEN
        elif z.staat == BUITEN:
            self.naar_raam(z, dt, nu)
        elif z.staat == SLOOPT:
            self.sloop(z, nu)
        elif z.staat == KLIMT:
            self.klim(z, nu)
        elif not self.sla(z, nu):
            self.jaag(z, dt, nu)
        z.geschiedenis.append((nu, z.x, z.y, z.z, 1.8))

    def naar_raam(self, z, dt, nu):
        r = self.kaart["ramen"][z.raam]
        (x, zz), (nx, nz) = r["p"], r["n"]
        dx, dz = x + nx * 0.75 + nz * z.zij - z.x, zz + nz * 0.75 + nx * z.zij - z.z
        afstand = math.hypot(dx, dz)
        z.yaw = math.atan2(nx, nz)            # kijkt naar het raam
        if afstand < 0.25:
            z.staat, z.tot = SLOOPT, nu + SLOOP_TIJD
            return
        stap = min(afstand, max(2.0, z.snelheid) * dt)
        z.x, z.z = z.x + dx / afstand * stap, z.z + dz / afstand * stap

    def sloop(self, z, nu):
        staat = self.ramen[z.raam]
        if self.sla(z, nu, 1.75):             # staat er iemand vlak achter het raam? Eerst slaan
            z.tot = max(z.tot, nu + 0.5)
        elif staat["planken"] > 0:
            if nu >= z.tot:
                staat["planken"] -= 1
                z.tot = nu + SLOOP_TIJD * random.uniform(0.8, 1.3)
                self.meld("sloop", raam=z.raam)
                self.stuur_staat()
        elif nu >= staat["bezet"]:            # één tegelijk door het raam
            staat["bezet"] = nu + KLIM_TIJD * 0.7
            z.staat, z.tot, z.brein["van"] = KLIMT, nu + KLIM_TIJD, (z.x, z.z)

    def klim(self, z, nu):
        r = self.kaart["ramen"][z.raam]
        (x, zz), (nx, nz) = r["p"], r["n"]
        k = min(1, max(0, 1 - (z.tot - nu) / KLIM_TIJD))
        vx, vz = z.brein["van"]
        midden = (x + nx * 0.2, zz + nz * 0.2)
        eind = (x - nx * 0.75, zz - nz * 0.75)
        a, b, t = ((vx, vz), midden, k * 2) if k < 0.5 else (midden, eind, k * 2 - 1)
        z.x, z.z = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t
        z.y = 1.05 * math.sin(math.pi * k) ** 0.7 if 0 < k < 1 else 0.0
        z.yaw = math.atan2(nx, nz)
        if k >= 1:
            z.y, z.staat, z.raam = 0.0, BINNEN, None
            z.plek_oud, z.vast_om = (z.x, z.z), nu + 8

    def slachtoffer(self, z, bereik):
        """De dichtstbijzijnde speler die hij kan slaan, of None."""
        beste, minst = None, bereik
        for s in self.staande():
            ver = math.hypot(s.x - z.x, s.z - z.z)
            if ver < minst and abs(s.y - z.y) < 1.7 and self.wereld.vrij_zicht((z.x, z.y + 1.3, z.z), (s.x, s.y + 1.1, s.z)):
                beste, minst = s, ver
        return beste

    def sla(self, z, nu, bereik=1.35):
        """Geeft True als hij aan het slaan is. Na 0,45 seconde is de klap raak, als je dan nog dichtbij bent."""
        if z.klap_om:
            if nu >= z.klap_om:
                z.klap_om = 0
                z.klap_weer = nu + 0.55
                s = self.slachtoffer(z, bereik + 0.45)
                if s:
                    self.lobby.doe_schade(s, KLAP, z, "klauw", False, nu)
            return True
        s = self.slachtoffer(z, bereik)
        if not s:
            return False
        z.plek_oud, z.vast_om = (z.x, z.z), nu + 8
        z.yaw = math.atan2(-(s.x - z.x), -(s.z - z.z))
        if nu >= z.klap_weer:
            z.klap_om = nu + 0.45
        return True

    def jaag(self, z, dt, nu):
        """Loop naar de dichtstbijzijnde speler."""
        w = self.wereld
        doel = None
        dichtbij = min(self.staande(), key=lambda s: math.hypot(s.x - z.x, s.z - z.z), default=None)
        if (dichtbij and math.hypot(dichtbij.x - z.x, dichtbij.z - z.z) < 2.5
                and w.vrij_zicht((z.x, z.y + 0.5, z.z), (dichtbij.x, dichtbij.y + 0.5, dichtbij.z))):
            doel = (dichtbij.x, dichtbij.z)
        else:
            k = w._knoop_bij(z.x, z.z, z.y)
            for _ in range(2):                # kijk twee stappen vooruit, dan loopt hij minder hoekig
                k = self.volgende.get(k, k)
            if k is not None:
                doel = w.knopen[k][:2]
        vx = vz = 0.0
        if doel:
            dx, dz = doel[0] - z.x, doel[1] - z.z
            afstand = math.hypot(dx, dz)
            if afstand > 0.1:
                vx, vz = dx / afstand * z.snelheid, dz / afstand * z.snelheid
                z.yaw = math.atan2(-vx, -vz)
        bots.loop(z, self.lobby, vx, vz, dt, nu)
        if nu >= z.vast_om:                   # 8 seconden nergens gekomen? Dan zit hij klem: opnieuw beginnen
            if math.hypot(z.x - z.plek_oud[0], z.z - z.plek_oud[1]) < 1 and self.staande():
                self.zet_neer(z, nu)
            z.plek_oud, z.vast_om = (z.x, z.z), nu + 8

    def uit_elkaar(self):
        """Duw zombies die in elkaar staan een stukje uit elkaar."""
        lijst = [z for z in self.zombies.values() if z.staat == BINNEN]
        for i, a in enumerate(lijst):
            for b in lijst[i + 1:]:
                dx, dz = b.x - a.x, b.z - a.z
                if abs(dx) > 0.7 or abs(dz) > 0.7:
                    continue
                afstand = math.hypot(dx, dz) or 0.01
                if afstand < 0.7:
                    duw = (0.7 - afstand) * 0.25 / afstand
                    for z, kant in ((a, -1), (b, 1)):
                        x, zz = z.x + dx * duw * kant, z.z + dz * duw * kant
                        if not self.wereld.in_blok(x, z.y + bots.STAP + 0.01, zz, 0.36, 1.2):
                            z.x, z.z = x, zz

    # ---------- schade ----------
    def kopfactor(self, wapen):
        """Zoveel keer meer schade doet een hoofdschot; tegen zombies veel meer dan tegen spelers."""
        return self.z["hoofd"].get(wapen["groep"], wapen["hoofd"])

    def schade(self, v, punten, dader, wapen, hoofd, nu):
        if isinstance(v, Zombie):
            self.raak_zombie(v, punten, dader, wapen, hoofd, nu)
        else:
            self.raak_speler(v, punten, dader, nu)

    def raak_zombie(self, z, punten, dader, wapen, hoofd, nu):
        if not z.leeft:
            return
        groep = self.config["wapens"].get(wapen, {}).get("groep")
        if groep == "mes":
            punten = MES_SCHADE
        elif groep:
            punten *= self.z["schade"].get(wapen, self.z["schade"].get(groep, 1)) * self.perk(dader, "kogels", 1)
        else:                                 # granaten worden elke ronde iets sterker
            punten *= 2 + self.ronde * 0.15
        if nu < self.actief["klap"]:
            punten = z.hp
        z.hp -= punten
        dood = z.hp <= 0
        goud = GOUD_RAAK
        if dood:
            goud += GOUD_HOOFD if hoofd else GOUD_MES if groep == "mes" else GOUD_KILL
        self.verdien(dader, goud, nu)
        dader.stuur({"t": "raak", "s": round(punten), "hoofd": hoofd, "dood": dood,
                     "goud": goud * (2 if nu < self.actief["goud"] else 1)})
        if dood:
            dader.kills += 1
            self.zombie_dood(z, hoofd, nu)

    def zombie_dood(self, z, hoofd, nu, bonus=True):
        z.leeft = False
        self.zombies.pop(z.id, None)
        self.lobby.stuur({"t": "zdood", "id": z.id, "hoofd": hoofd})
        if bonus and z.staat == BINNEN and self.bonus_over and random.random() < BONUS_KANS:
            self.bonus_over -= 1
            self.lobby.volgnummer += 1
            soort = random.choice(list(self.z["bonussen"]))
            self.bonussen[self.lobby.volgnummer] = {"soort": soort, "p": (z.x, z.z), "tot": nu + BONUS_LIGT}
            self.stuur_staat()

    def raak_speler(self, s, punten, dader, nu):
        if not s.leeft or nu < s.schild_tot or self.ligt(s):
            return
        s.hp -= punten
        s.laatste_schade = nu
        s.stuur({"t": "au", "hp": max(0, round(s.hp)), "van": [round(dader.x, 1), round(dader.z, 1)]})
        if s.hp <= 0:
            self.ga_neer(s, nu)

    # ---------- neergaan en opstaan ----------
    def ga_neer(self, s, nu):
        """Je hebt nog een pistool, maar je kunt alleen kruipen tot iemand je helpt."""
        o = self.wie[s.id]
        o.keer_neer += 1
        s.deaths += 1
        s.hp, s.herlaad_klaar = 1, 0
        o.neer_tot = nu + NEER_TIJD
        o.vorige_wapens = (s.wapens, s.munitie)
        zelf = self.alleen() and "adem" in o.perks
        o.perks = ["adem"] if zelf else []    # neergaan kost je perks, net als in elke goede zombie-modus
        o.bezig = None
        pistool = next((w for w in s.wapens if self.config["wapens"][w]["groep"] == "pistool"), self.z["pistool"])
        info = self.config["wapens"][pistool]
        s.wapens, s.munitie, s.hand = [pistool], [[info["magazijn"], info["magazijn"] * 2]], 0
        self.stuur_wapens(s)
        s.stuur({"t": "zneer", "duur": NEER_TIJD, "zelf": zelf})
        self.meld("neer", id=s.id)

    def sta_op(self, s, nu, zelf=False):
        o = self.wie[s.id]
        s.wapens, s.munitie = o.vorige_wapens
        s.hand, s.herlaad_klaar, s.hp = 0, 0, 100
        s.schild_tot, s.laatste_schade = nu + 2.5, nu
        o.neer_tot, o.vorige_wapens, o.bezig = 0, None, None
        if zelf:
            o.perks = []
        self.veld_om = 0
        self.stuur_wapens(s)
        s.stuur({"t": "zop"})
        self.meld("op", id=s.id)

    def ga_dood(self, s):
        o = self.wie[s.id]
        o.neer_tot, o.vorige_wapens, o.dood, o.perks = 0, None, True, []
        s.leeft = False
        s.respawn_om = 0
        s.stuur({"t": "zdoodjij"})
        self.meld("dood", id=s.id)

    def kan_nog_opstaan(self):
        """Ligt iedereen op de grond? Dan is het klaar, behalve als je alleen bent en jezelf kunt helpen."""
        return self.alleen() and any(o.neer_tot and "adem" in o.perks for o in self.wie.values())

    # ---------- F: kopen, bouwen en helpen ----------
    def dichtbij(self, s, x, z, bereik):
        """Zo ver ben je van deze plek, of None als het te ver is of er een muur tussen zit."""
        ver = math.hypot(s.x - x, s.z - z)
        if ver > bereik or not self.wereld.vrij_zicht((s.x, s.y + 1.2, s.z), (x, 1.2, z)):
            return None
        return ver

    def zoek_aanbod(self, s):
        """Wat kun je hier doen? Geeft (soort, nummer, tekst, prijs, vasthouden) van het dichtstbijzijnde, of None."""
        o = self.wie[s.id]
        if o.neer_tot:
            if self.alleen() and "adem" in o.perks:
                return ("zelf", 0, "Opstaan", 0, 1)
            return None
        kan = []
        for ander in self.lobby.spelers.values():
            if ander is not s and ander.leeft and self.ligt(ander) and math.hypot(ander.x - s.x, ander.z - s.z) < 2:
                kan.append((-1, ("help", ander.id, f"{ander.naam} helpen", 0, 1)))
        for i, d in enumerate(self.kaart["deuren"]):
            ver = math.hypot(s.x - d["p"][0], s.z - d["p"][1])
            if i not in self.open and ver < 2.2:
                kan.append((ver, ("deur", i, "Deur openen", d["prijs"], 0)))
        for i, p in enumerate(self.kaart["plekken"]):
            (x, z), (nx, nz) = p["p"], p["n"]
            if abs(s.x - x) > 3 or abs(s.z - z) > 3:
                continue
            ver = self.dichtbij(s, x + nx * 1.05, z + nz * 1.05, 1.5)
            aanbod = self.plek_aanbod(s, o, i, p) if ver is not None else None
            if aanbod:
                kan.append((ver, aanbod))
        for i, r in enumerate(self.kaart["ramen"]):
            if self.ramen[i]["planken"] < PLANKEN:
                (x, z), (nx, nz) = r["p"], r["n"]
                ver = self.dichtbij(s, x - nx * 0.7, z - nz * 0.7, 1.3)
                if ver is not None:
                    kan.append((ver, ("raam", i, "Raam dichttimmeren", 0, 1)))
        return min(kan, key=lambda k: k[0])[1] if kan else None

    def plek_aanbod(self, s, o, i, p):
        wapens = self.config["wapens"]
        if p["soort"] == "wapen":
            naam = wapens[p["wat"]]["naam"]
            if p["wat"] in s.wapens:
                return ("wapen", i, f"Kogels voor de {naam}", p["prijs"] // 2, 0)
            return ("wapen", i, naam, p["prijs"], 0)
        if p["soort"] == "perk":
            perk = self.z["perks"][p["wat"]]
            if p["wat"] in o.perks or (p["wat"] == "adem" and self.alleen() and o.zelf_gekocht >= ZELF_MAX):
                return None
            prijs = perk.get("prijs_alleen", perk["prijs"]) if self.alleen() else perk["prijs"]
            return ("perk", i, f"{perk['naam']}: {perk['tekst'].lower()}", prijs, 0)
        k = self.kist
        if k["plek"] != i:
            return None
        if k["staat"] == "dicht":
            return ("kist", i, "Mystery box", self.z["kist"], 0)
        if k["staat"] == "klaar" and k["van"] == s.id:
            return ("pak", i, f"{wapens[k['wapen']]['naam']} pakken", 0, 0)
        return None

    def gebruik(self, s, aan, nu):
        """De speler drukt F in of laat hem los."""
        o = self.wie.get(s.id)
        if not o or not s.leeft or self.lobby.fase != "bezig":
            return
        o.houdt, o.bezig = bool(aan), None
        aanbod = self.zoek_aanbod(s) if aan else None
        if not aanbod or aanbod[4]:
            return
        soort, nr, _, prijs, _ = aanbod
        if o.goud < prijs:
            s.stuur({"t": "zfout", "tekst": f"Je hebt nog {prijs - o.goud} goud te weinig"})
            return
        o.goud -= prijs
        if soort == "deur":
            self.open.add(nr)
            self.wereld.haal_doos(self.dozen[nr])
            self.gebieden.update(self.kaart["deuren"][nr]["gebieden"])
            self.veld_om = 0
            self.stuur_staat()
        elif soort == "perk":
            perk = self.kaart["plekken"][nr]["wat"]
            o.perks.append(perk)
            if perk == "adem" and self.alleen():
                o.zelf_gekocht += 1
            s.hp = max(s.hp, self.levens(s)) if perk == "stier" else s.hp
        elif soort == "wapen":
            self.geef_wapen(s, self.kaart["plekken"][nr]["wat"])
        elif soort == "kist":
            self.kist.update(staat="draait", van=s.id, tot=nu + KIST_DRAAIT, wapen=None, keer=self.kist["keer"] + 1)
            self.stuur_staat()
        elif soort == "pak":
            self.geef_wapen(s, self.kist["wapen"])
            self.kist_dicht()
        self.meld("koop", wat=soort, id=s.id)

    def geef_wapen(self, s, wapen):
        """Twee wapens tegelijk, plus je mes. Heb je er al twee, dan ruil je wat je vasthebt."""
        info = self.config["wapens"][wapen]
        vol = [info["magazijn"], info["reserve"]]
        if wapen in s.wapens:
            s.hand = s.wapens.index(wapen)
            s.munitie[s.hand] = vol
        elif len(s.wapens) < 3:
            s.hand = len(s.wapens) - 1        # vóór het mes
            s.wapens.insert(s.hand, wapen)
            s.munitie.insert(s.hand, vol)
        else:
            s.hand = min(s.hand, 1)
            s.wapens[s.hand], s.munitie[s.hand] = wapen, vol
        s.herlaad_klaar = 0
        self.stuur_wapens(s)

    def speler_stap(self, s, dt, nu):
        o = self.wie[s.id]
        if o.neer_tot and nu >= o.neer_tot:
            self.ga_dood(s)
        if not s.leeft:
            o.houdt, o.bezig = False, None
            return
        if self.tik % 5 and not o.houdt:
            return
        aanbod = self.zoek_aanbod(s)
        kort = aanbod and [aanbod[0], *aanbod[2:]]
        if kort != o.aanbod:
            o.aanbod = kort
            s.stuur({"t": "zaanbod", "a": kort})
        if not o.houdt or not aanbod or not aanbod[4]:
            if o.bezig:
                o.bezig = None
                s.stuur({"t": "zbezig", "k": 0})
            return
        soort, nr = aanbod[:2]
        if not o.bezig or o.bezig[0] != (soort, nr):
            o.bezig = ((soort, nr), 0.0)
        tijd = o.bezig[1] + dt
        klaar = {"raam": BOUW_TIJD, "zelf": ZELF_TIJD}.get(soort, HELP_TIJD * self.perk(s, "helpen", 1))
        if tijd < klaar:
            o.bezig = ((soort, nr), tijd)
            if self.tik % 4 == 0:
                s.stuur({"t": "zbezig", "k": round(tijd / klaar, 2)})
            return
        o.bezig = None
        s.stuur({"t": "zbezig", "k": 0})
        if soort == "raam":
            self.ramen[nr]["planken"] += 1
            o.gebouwd += 1
            if o.gebouwd <= BOUW_MAX:
                self.verdien(s, GOUD_PLANK, nu)
            self.meld("bouw", raam=nr)
            self.stuur_staat()
        elif soort == "zelf":
            self.sta_op(s, nu, zelf=True)
        else:
            self.sta_op(self.lobby.spelers[nr], nu)

    # ---------- mystery box ----------
    def kist_stap(self, nu):
        k = self.kist
        if k["staat"] == "dicht" or nu < k["tot"]:
            return
        if k["staat"] == "draait":
            s = self.lobby.spelers.get(k["van"])
            if k["keer"] >= 4 and random.random() < 0.3:      # de kabouter: de box verhuist en je krijgt je goud terug
                k.update(staat="weg", tot=nu + 3.5)
                if s and s.id in self.wie:
                    self.wie[s.id].goud += self.z["kist"]
                self.meld("kabouter")
            else:
                heeft = s.wapens if s else []
                keuze = [w for w, i in self.config["wapens"].items()
                         if i["groep"] in self.z["schade"] and w not in heeft and w != self.z["pistool"]]
                k.update(staat="klaar", wapen=random.choice(keuze), tot=nu + KIST_WACHT)
            self.stuur_staat()
        elif k["staat"] == "weg":
            k["plek"] = random.choice([p for p in self.kist_plekken if p != k["plek"]])
            k["keer"] = 0
            self.kist_dicht()
        else:
            self.kist_dicht()

    def kist_dicht(self):
        self.kist.update(staat="dicht", wapen=None, van=None, tot=0)
        self.stuur_staat()

    # ---------- bonussen ----------
    def bonus_stap(self, nu):
        for nr, b in list(self.bonussen.items()):
            pakker = next((s for s in self.staande() if math.hypot(s.x - b["p"][0], s.z - b["p"][1]) < 1.2), None)
            if pakker or nu >= b["tot"]:
                del self.bonussen[nr]
                self.stuur_staat()
            if pakker:
                self.pak_bonus(b["soort"], nu)

    def pak_bonus(self, soort, nu):
        self.meld("bonus", wat=soort)
        if soort in self.actief:
            self.actief[soort] = nu + self.z["bonussen"][soort]["duur"]
        elif soort == "kogels":
            for s in self.staande():
                s.munitie = [[self.config["wapens"][w]["magazijn"], self.config["wapens"][w]["reserve"]] for w in s.wapens]
                s.herlaad_klaar = 0
                s.granaten = GRANATEN_MAX
                self.stuur_wapens(s)
        else:
            for z in list(self.zombies.values()):
                self.zombie_dood(z, False, nu, bonus=False)
            for s in self.staande():
                self.verdien(s, 400, nu)
