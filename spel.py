"""De spelregels: spelers, lobby's en de spelmodi (Team Deathmatch, Infected, Prophunt en Gun Game).

Zombies heeft zijn eigen regels in zombies.py."""
import functools
import json
import math
import random
import time
from collections import deque
from pathlib import Path

import bots
import wereld
import zombies

CONFIG = json.loads((Path(__file__).parent / "wapens.json").read_text(encoding="utf-8"))
WAPENS, WERPWAPENS, SKINS = CONFIG["wapens"], CONFIG["werpwapens"], CONFIG["skins"]
WAPEN_LIJST = list(WAPENS)
PERKS = CONFIG["perks"]            # je kiest er één in je class
VIZIEREN, OPZETSTUKKEN = CONFIG["vizieren"], CONFIG["opzetstukken"]
STREAKS = CONFIG["streaks"]       # beloningen voor kills achter elkaar, zonder dood te gaan
REEKS_RONDE = max(s["kills"] for s in STREAKS.values())      # na zoveel kills begint het tellen opnieuw
# Gun Game: alle wapens op volgorde van soort, met het mes als laatste.
GUNGAME = [w for groep in CONFIG["gungame_groepen"] for w in WAPENS if WAPENS[w]["groep"] == groep] + ["mes"]

# ---- Deze getallen kun je gerust aanpassen ----
MAX_SPELERS = 8          # 4 tegen 4
PER_TEAM = MAX_SPELERS // 2
LEVEN = 100
HERSTEL_NA = 5.0         # seconden zonder schade voordat je geneest
HERSTEL_SNELHEID = 35    # levenspunten per seconde
RESPAWN = 3.5            # seconden wachten na je dood
SPAWN_SCHILD = 1.5       # seconden onkwetsbaar na een spawn
AFTELLEN = 4
EINDSCHERM = 10
EERSTE_BESMETTING = 8     # Infected: zoveel seconden na de start wordt iemand besmet
RESPAWN_BESMET = 2.0
MODI = ("tdm", "gungame", "infected", "prophunt", "zombies")
STANDAARD_MINUTEN = {"tdm": 8, "gungame": 15, "infected": 8, "prophunt": 3, "zombies": 8}
VERSTOPTIJD = 45          # Prophunt: zoveel seconden mogen de props zich verstoppen
PROP_WISSELS = 3          # Prophunt: zo vaak mag je van prop veranderen
FLUIT_PAUZE = 4.0         # Prophunt: seconden tussen twee keer fluiten
RONDE_PAUZE = 7           # Prophunt: seconden tussen twee rondes
FLASH_STRAAL = 22.0
FLASH_DUUR = 4.2          # seconden blind als hij vlak voor je neus afgaat
GRANAAT_STRAAL = 6.0
GRANAAT_SCHADE = 130
ROOK_ZICHT = 1.8          # zo dichtbij zien bots je nog wel in de rook (straal en duur van de wolk: wapens.json)
CLAYMORE_BEREIK = 2.6      # zo dichtbij moet een vijand komen (staat ook in static/modellen.js, voor de lichtstralen)
CLAYMORE_HOEK = 60         # graden links en rechts van de voorkant
CLAYMORE_SCHERP = 1.0      # seconden na het neerzetten voordat hij werkt
CLAYMORE_KLIK = 0.25       # seconden tussen de klik en de knal
CLAYMORE_STRAAL = 6.0
CLAYMORE_SCHADE = 200
CLAYMORE_MAX = 2           # zoveel van jouw claymores mogen er tegelijk liggen
WERPER_SNELHEID = 32.0    # hoe hard een granaat uit de granaatwerper vliegt (meter per seconde)
DRONE_STRAAL = 6.0
DRONE_SCHADE = 170
DRONE_SNELHEID = 9.0      # staat ook in static/main.js
DRONE_HOOGTE = 12.0       # hoger mag een drone niet

BEWEEGT, HURKT, RICHT, LUCHT, SPRINT, NEER = 1, 2, 4, 8, 16, 32


# ---------- opzetstukken ----------
def geldige_opzet(wapen, keuze):
    """Houd alleen over wat echt op dit wapen past: één vizier (niet op een sniper) en maximaal 2 opzetstukken."""
    keuze = keuze if isinstance(keuze, dict) else {}
    vizier, extra = keuze.get("vizier"), keuze.get("extra")
    if WAPENS[wapen]["groep"] == "sniper":
        vizier = None
    elif vizier not in VIZIEREN:
        vizier = "1x"
    extra = extra if isinstance(extra, list) else []
    past = [o for o in OPZETSTUKKEN if o in extra and o not in WAPENS[wapen].get("niet", [])]
    return {"vizier": vizier, "extra": past[:CONFIG["max_opzet"]]}


@functools.cache
def met_opzet(wapen, extra):
    """De eigenschappen van een wapen met deze opzetstukken (zelfde regels als metOpzet in static/main.js).
    Zoom, terugslag en lopen tijdens het richten rekent de browser uit; de server heeft die niet nodig."""
    info = dict(WAPENS[wapen])
    for o in extra:
        info["magazijn"] = math.ceil(info["magazijn"] * OPZETSTUKKEN[o].get("magazijn", 1))
        info["gedempt"] = info.get("gedempt", False) or OPZETSTUKKEN[o].get("gedempt", False)
    return info


class Speler:
    def __init__(self, sid, naam, stuur=None):
        self.id = sid
        self.naam = naam
        self.stuur = stuur or (lambda bericht: None)    # bots krijgen geen berichten
        self.is_bot = stuur is None
        self.lobby = None
        self.team = 0             # team in het potje
        self.thuis = 0            # team in de lobby
        self.wordt_besmet = False
        self.uitrusting = {"wapen": "vk7", "pistool": "p9", "werp": "granaat", "skin": "jungle", "perk": "handen",
                           "opzet": {}}
        self.kills = self.deaths = 0
        self.trede = 0            # Gun Game: bij welk wapen je bent (0 = het eerste)
        self.leven_nr = 0
        self.streaks = dict.fromkeys(STREAKS, 0)      # verdiend en nog niet gebruikt; blijft als je doodgaat
        self.opzet = {}           # opzetstukken van dit leven: wapen -> vizier en extra
        self.reset()

    def reset(self):
        self.x = self.y = self.z = self.yaw = self.pitch = 0.0
        self.vlaggen = 0
        self.hp = LEVEN
        self.leeft = False
        self.respawn_om = 0
        self.laatste_schade = 0
        self.schild_tot = 0
        self.hand = 0
        self.wapens = ["vk7", "p9"]
        self.munitie = [[0, 0], [0, 0]]
        self.granaten = 0
        self.werp = "granaat"
        self.perk = None          # de perk van dit leven (bots hebben er geen)
        self.volgende_schot = 0
        self.herlaad_klaar = 0
        self.geschiedenis = deque(maxlen=24)
        self.brein = {}
        self.loop_budget = 3.0
        self.laatste_stap = 0
        self.prop = None          # Prophunt: welke prop je nu bent
        self.maat = None          # breedte, hoogte en diepte van die prop
        self.wissels = 0
        self.vast = False         # vastgezet? dan beweegt je prop niet meer
        self.prop_yaw = 0.0       # hoe de prop gedraaid staat
        self.volgende_fluit = 0
        self.reeks = 0            # kills in dit leven

    def kies(self, keuze):
        """Neem een nieuwe class over, maar alleen als alles echt bestaat."""
        nieuw = {k: keuze.get(k, nu) for k, nu in self.uitrusting.items()}
        if (nieuw["wapen"] in WAPENS and WAPENS[nieuw["wapen"]]["groep"] not in ("pistool", "mes", "streak")
                and nieuw["pistool"] in WAPENS and WAPENS[nieuw["pistool"]]["groep"] == "pistool"
                and nieuw["werp"] in WERPWAPENS and nieuw["skin"] in SKINS and nieuw["perk"] in PERKS):
            opzet = nieuw["opzet"] if isinstance(nieuw["opzet"], dict) else {}
            nieuw["opzet"] = {w: geldige_opzet(w, opzet.get(w)) for w in (nieuw["wapen"], nieuw["pistool"])}
            self.uitrusting = nieuw

    def perk_waarde(self, naam, anders):
        """Wat doet je perk met 'naam'? Heb je die perk niet, dan krijg je 'anders' terug."""
        if self.lobby and self.lobby.zombiepot:            # in Zombies koop je andere perks
            return self.lobby.zombiepot.perk(self, naam, anders)
        return PERKS.get(self.perk, {}).get(naam, anders)

    def wapen_info(self, wapen):
        return met_opzet(wapen, tuple(self.opzet.get(wapen, {}).get("extra", ())))

    def wapen(self):
        return self.wapen_info(self.wapens[self.hand])

    def hoogte(self):
        if self.prop:
            return self.maat[1]
        return 1.25 if self.vlaggen & HURKT else 1.8

    def oog(self):
        if self.prop:
            return (self.x, self.y + min(1.62, self.maat[1] + 0.2), self.z)
        return (self.x, self.y + (1.07 if self.vlaggen & HURKT else 1.62), self.z)

    def plek_op(self, tijd):
        """Waar stond deze speler op 'tijd'? Zo telt een raak schot ook bij vertraging."""
        beste = (tijd, self.x, self.y, self.z, self.hoogte())
        kleinste = 1e9
        for punt in self.geschiedenis:
            if abs(punt[0] - tijd) < kleinste:
                kleinste, beste = abs(punt[0] - tijd), punt
        return beste[1:]


class Lobby:
    def __init__(self, code, naam, prive):
        self.code = code
        self.naam = naam
        self.prive = prive
        self.host = None
        self.spelers = {}
        self.modus = "tdm"
        self.zombiepot = None        # het potje Zombies dat nu bezig is
        self.wereld = wereld.WERELDEN["haven"]
        self.rondes = 2              # Prophunt: aantal rondes, na elke ronde wisselen de teams
        self.ronde = 0
        self.prop_team = 0
        self.verstop_tot = 0
        self.gefloten = None         # (x, z, hoogte, tijd) van de laatste fluit, voor de bots
        self.besmet_om = 0
        self.doel = 40
        self.minuten = 8
        self.bots = [2, 3]           # aantal bots in team blauw en team oranje
        self.niveau = "normaal"
        self.fase = "lobby"          # lobby -> aftellen -> bezig -> einde -> lobby
        self.fase_tot = 0
        self.score = [0, 0]
        self.granaten = {}
        self.claymores = {}
        self.rook = {}               # rookwolken die er nu hangen
        self.drones = {}             # id van de bestuurder -> drone
        self.volgnummer = 0
        self.route_vrij = True
        self.lobby = self            # bots kijken via potje.lobby

    # ---------- wie zit er in de lobby ----------
    def mensen(self):
        return [s for s in self.spelers.values() if not s.is_bot]

    def in_team(self, team, mens=None):
        return [s for s in self.spelers.values()
                if s.team == team and (mens is None or s.is_bot != mens)]

    def erbij(self, speler):
        speler.lobby = self
        speler.kills = speler.deaths = 0
        speler.streaks = dict.fromkeys(STREAKS, 0)
        # Later binnenkomen bij Gun Game? Dan begin je gelijk met wie achteraan staat.
        speler.trede = self.laagste_trede()
        speler.reset()
        thuis = [s.thuis for s in self.mensen()]
        speler.team = speler.thuis = 0 if thuis.count(0) <= thuis.count(1) else 1
        speler.wordt_besmet = False
        if self.infected_bezig():
            # Later binnenkomen bij Infected? Dan begin je besmet (als er al een besmetting is).
            speler.team = 1 if self.fase == "bezig" and self.besmetten() else 0
        if self.zombiepot:
            speler.team = 0
        props_over = len(self.levende_props())
        self.spelers[speler.id] = speler
        if self.host is None:
            self.host = speler.id
        self.bots_bijwerken()
        self.stuur_lobby()
        if self.fase in ("aftellen", "bezig"):
            speler.stuur({"t": "start"})
            speler.stuur(self.claymore_bericht())
            speler.stuur(self.rook_bericht(time.perf_counter()))
            if self.zombiepot:
                self.zombiepot.erbij(speler)
            # Nam je de plek van een levende prop-bot over? Dan leef jij verder.
            if self.mag_spawnen(speler, time.perf_counter()) or len(self.levende_props()) < props_over:
                self.spawn(speler, time.perf_counter())

    def eruit(self, speler):
        self.spelers.pop(speler.id, None)
        self.drones.pop(speler.id, None)
        self.claymores_weg(speler)
        if self.zombiepot:
            self.zombiepot.eruit(speler)
        speler.lobby = None
        speler.leeft = False
        mensen = self.mensen()
        if speler.id == self.host:
            self.host = mensen[0].id if mensen else None
        if mensen:
            self.bots_bijwerken()
            self.stuur_lobby()

    def bots_in(self, team):
        """Hoeveel bots passen er echt in dit team? Per team is er plek voor PER_TEAM spelers."""
        if self.modus == "zombies":            # daar speel je alleen met echte mensen
            return 0
        return max(0, min(self.bots[team], PER_TEAM - len(self.in_team(team, True))))

    def kies_bots(self, team, erbij):
        """De host drukt op + of - bij de bots."""
        if self.modus == "zombies":
            return
        if self.modus in ("infected", "gungame"):          # geen teams: verdeel de bots zelf eerlijk
            vol = [len(self.in_team(t)) for t in (0, 1)]
            if erbij > 0:
                team = 0 if vol[0] < vol[1] else 1
            else:
                team = max((0, 1), key=lambda t: (self.bots_in(t) > 0, vol[t]))
        self.bots[team] = max(0, min(PER_TEAM, self.bots_in(team) + (1 if erbij > 0 else -1)))
        self.bots_bijwerken()
        self.stuur_lobby()

    def bots_bijwerken(self):
        """Zorg dat elk team het gekozen aantal bots heeft. Een echte speler gaat altijd voor."""
        if self.infected_bezig():
            # Tijdens Infected komen er geen bots bij; er gaat er alleen een weg als het te vol is.
            robots = sorted((s for s in self.spelers.values() if s.is_bot), key=lambda s: -s.team)
            while len(self.spelers) > MAX_SPELERS and robots:
                del self.spelers[robots.pop(0).id]
            return
        for team in (0, 1):
            nodig = self.bots_in(team)
            robots = sorted(self.in_team(team, False), key=lambda b: not b.leeft)     # dode bots gaan als eerste weg
            for bot in robots[nodig:]:
                del self.spelers[bot.id]
            for _ in range(nodig - len(robots)):
                self.volgnummer += 1
                gebruikt = {s.naam for s in self.spelers.values()}
                naam = next((n for n in bots.NAMEN if n not in gebruikt), "Bot")
                bot = Speler(f"b{self.volgnummer}", naam)
                bot.team = bot.thuis = team
                bot.trede = self.laagste_trede()
                bot.lobby = self
                groep = random.choice(["assault", "assault", "smg", "lmg", "shotgun", "sniper"])
                bot.uitrusting = {
                    "wapen": random.choice([w for w in WAPENS if WAPENS[w]["groep"] == groep]),
                    "pistool": "p9", "werp": "granaat", "skin": random.choice(list(SKINS)),
                    "perk": None, "opzet": {}}
                self.spelers[bot.id] = bot
                if self.fase in ("aftellen", "bezig") and self.mag_spawnen(bot, time.perf_counter()):
                    self.spawn(bot, time.perf_counter())

    def stuur(self, bericht, behalve=None):
        tekst = json.dumps(bericht, separators=(",", ":"))
        for s in self.mensen():
            if s is not behalve:
                s.stuur(tekst)

    def stuur_lobby(self):
        self.stuur({
            "t": "lobby", "code": self.code, "naam": self.naam, "prive": self.prive,
            "host": self.host, "fase": self.fase, "modus": self.modus, "doel": self.doel, "minuten": self.minuten,
            "niveau": self.niveau, "score": self.score, "kaart": self.wereld.id,
            "rondes": self.rondes, "ronde": self.ronde, "prop_team": self.prop_team,
            "spelers": [{"id": s.id, "naam": s.naam, "team": s.team, "uit": s.uitrusting, "opzet": s.opzet,
                         "bot": s.is_bot, "k": s.kills, "d": s.deaths, "n": s.trede}
                        for s in self.spelers.values()],
        })

    # ---------- potje ----------
    def start(self):
        if self.fase != "lobby":
            return None
        infected = self.modus == "infected"
        if infected and len(self.spelers) < 2:
            return "Voor Infected heb je minstens 2 spelers nodig. Zet bots aan of wacht op een vriend."
        if self.modus == "gungame":
            if len(self.spelers) < 2:
                return "Voor Gun Game heb je minstens 2 spelers nodig. Zet bots aan of wacht op een vriend."
        elif not infected and self.modus != "zombies" and (not self.in_team(0) or not self.in_team(1)):
            return "Beide teams hebben minstens één speler nodig. Zet bots aan of wacht op een vriend."
        nu = time.perf_counter()
        self.score = [0, 0]
        self.granaten, self.drones, self.claymores, self.rook = {}, {}, {}, {}
        self.fase, self.fase_tot = "aftellen", nu + AFTELLEN
        self.ronde, self.prop_team, self.verstop_tot, self.gefloten = 1, 0, 0, None
        for s in self.spelers.values():
            s.kills = s.deaths = s.trede = 0
            s.streaks = dict.fromkeys(STREAKS, 0)
            s.wordt_besmet = False
            if infected or self.modus == "zombies":
                s.team = 0                    # iedereen begint als overlever
            s.reset()
        self.besmet_om = 0
        if infected:
            self.score = [len(self.spelers), 0]
        if self.modus == "zombies":
            self.zombiepot = zombies.Zombiepot(self, CONFIG)
        self.stuur_lobby()
        self.stuur({"t": "start"})
        if self.zombiepot:
            self.zombiepot.stuur_staat()
        for s in self.spelers.values():
            self.spawn(s, nu)
        return None

    # ---------- Prophunt ----------
    def prophunt_bezig(self):
        return self.modus == "prophunt" and self.fase != "lobby"

    def is_prop(self, s):
        return self.prophunt_bezig() and s.team == self.prop_team

    def levende_props(self):
        return [s for s in self.spelers.values() if s.leeft and s.prop]

    def verstoppen(self, nu):
        """Zijn de props zich nog aan het verstoppen? Dan staan de hunters stil."""
        return self.modus == "prophunt" and self.fase == "bezig" and nu < self.verstop_tot

    def mag_spawnen(self, s, nu):
        """Een gevonden prop komt pas in de volgende ronde terug."""
        if self.zombiepot:
            return self.zombiepot.mag_spawnen(s)
        return not self.is_prop(s) or self.fase == "aftellen" or self.verstoppen(nu)

    def prophunt_stap(self, nu):
        """Is de ronde voorbij? Alle props gevonden: hunters winnen. Tijd om: props winnen."""
        hunters = self.in_team(1 - self.prop_team)
        if not hunters or not self.in_team(self.prop_team):
            self.einde(nu)
        elif not self.levende_props():
            self.ronde_klaar(1 - self.prop_team, nu)

    def ronde_klaar(self, winnaar, nu):
        self.score[winnaar] += 1
        self.granaten = {}
        if self.ronde >= self.rondes:
            self.einde(nu)
            return
        self.fase, self.fase_tot = "wissel", nu + RONDE_PAUZE
        self.stuur_lobby()
        self.stuur({"t": "ronde", "winnaar": winnaar, "props": winnaar == self.prop_team})

    def nieuwe_ronde(self, nu):
        if not self.in_team(0) or not self.in_team(1):
            self.fase = "bezig"
            self.einde(nu)
            return
        self.ronde += 1
        self.prop_team = 1 - self.prop_team
        self.verstop_tot, self.gefloten = 0, None
        self.fase, self.fase_tot = "aftellen", nu + AFTELLEN
        for s in self.spelers.values():
            s.reset()
        self.stuur_lobby()
        self.stuur({"t": "start"})
        for s in self.spelers.values():
            self.spawn(s, nu)

    def word_prop(self, s, prop):
        s.prop, s.maat = prop, self.wereld.props[prop]["maat"]

    def verander_prop(self, s, prop):
        if (not s.leeft or not s.prop or s.wissels <= 0 or prop == s.prop
                or prop not in self.wereld.props or self.fase != "bezig"):
            return
        b, h, d = self.wereld.props[prop]["maat"]
        if self.wereld.in_blok(s.x, s.y + 0.06, s.z, max(0.2, min(0.6, max(b, d) / 2)), h - 0.06):
            s.stuur({"t": "fout", "tekst": "Die prop past hier niet. Loop een stukje verder."})
            return
        self.word_prop(s, prop)
        s.wissels -= 1
        s.stuur({"t": "prop", "prop": prop, "wissels": s.wissels})

    def zet_vast(self, s, aan):
        """Vastgezet staat je prop netjes recht en blijft hij staan, ook als je rondkijkt."""
        if not s.leeft or not s.prop:
            return
        s.vast = bool(aan)
        if s.vast:
            s.prop_yaw = round(s.yaw / (math.pi / 2)) * math.pi / 2

    def fluit(self, s, nu):
        if not s.leeft or not s.prop or self.fase != "bezig" or nu < s.volgende_fluit:
            return
        s.volgende_fluit = nu + FLUIT_PAUZE
        # Spelers horen alleen het geluid. Bots krijgen een plek in de buurt, niet precies de goede.
        x, z = s.x + random.uniform(-3, 3), s.z + random.uniform(-3, 3)
        self.gefloten = (x, z, s.y, nu)
        self.stuur({"t": "fluit", "p": [round(s.x, 1), round(s.y + 0.5, 1), round(s.z, 1)]})

    # ---------- Gun Game ----------
    def trede_omhoog(self, s, nu):
        """Een kill met je huidige wapen: door naar het volgende. Een kill met het mes: gewonnen."""
        if s.trede >= len(GUNGAME):
            self.einde(nu)
            return
        if s.leeft:
            self.geef_wapens(s)
            s.hand = s.herlaad_klaar = 0
            s.volgende_schot = nu + 0.3       # kogels van het vorige wapen die nog onderweg zijn, tellen niet
        s.stuur({"t": "trede", "wapens": s.wapens, "leeft": s.leeft})

    def laagste_trede(self):
        return min((s.trede for s in self.spelers.values()), default=0)

    def beste_speler(self):
        """Wie staat voor? Bij gelijke stand telt wie het minst dood ging. Echt gelijk: niemand."""
        lijst = sorted(((s.trede, s.kills, -s.deaths, s.id) for s in self.spelers.values()), reverse=True)
        if len(lijst) > 1 and lijst[0][:3] == lijst[1][:3]:
            return None
        return lijst[0][3] if lijst else None

    # ---------- Infected ----------
    def infected_bezig(self):
        return self.modus == "infected" and self.fase != "lobby"

    def besmetten(self):
        return [s for s in self.spelers.values() if s.team == 1 or s.wordt_besmet]

    def infected_stap(self, nu):
        """Wijs de eerste besmette aan en kijk of er nog overlevers zijn."""
        besmet = self.besmetten()
        over = [s for s in self.spelers.values() if s not in besmet]
        if not besmet:
            if not self.besmet_om:            # de enige besmette is weggegaan
                self.besmet_om = nu + 3
            levend = [s for s in over if s.leeft]
            if nu >= self.besmet_om and levend:
                s = random.choice(levend)
                s.team = 1
                s.hp = LEVEN
                s.herlaad_klaar = s.hand = 0
                s.brein = {}
                self.geef_wapens(s)
                s.stuur({"t": "wapens", "wapens": s.wapens, "granaten": s.granaten, "werp": s.werp,
                         "opzet": s.opzet})
                self.stuur({"t": "besmet", "id": s.id})
                besmet = [s]
        else:
            self.besmet_om = 0
        score = [len(self.spelers) - len(besmet), len(besmet)]
        if score != self.score:
            self.score = score
            self.stuur_lobby()
        if score[0] == 0:
            self.einde(nu)
        elif len(self.spelers) < 2:
            self.einde(nu)

    def geef_wapens(self, s):
        """De eigen class, behalve voor besmetten (Infected) en in Prophunt."""
        s.wapens = [s.uitrusting["wapen"], s.uitrusting["pistool"]]
        s.werp = s.uitrusting["werp"]
        s.granaten = WERPWAPENS[s.werp]["aantal"] + s.perk_waarde("granaten", 0)
        if self.modus == "infected" and s.team == 1:
            # De eerste besmette houdt zijn pistool zolang hij alleen is.
            s.wapens = ["mes", s.uitrusting["pistool"] if len(self.besmetten()) == 1 else "mes"]
            s.granaten = 0
            self.claymores_weg(s)             # anders werkt je oude claymore ineens tegen de overlevers
        elif self.is_prop(s):                 # props hebben geen wapen, wel flashbangs
            s.wapens, s.werp = ["mes", "mes"], "flash"
            s.granaten = WERPWAPENS["flash"]["aantal"]
        elif self.modus == "prophunt":        # hunters: alleen een shotgun en een pistool
            if WAPENS[s.wapens[0]]["groep"] != "shotgun":
                s.wapens[0] = "ram"
            s.granaten = 0
        elif self.modus == "gungame":         # één wapen tegelijk, voor iedereen dezelfde volgorde
            s.wapens, s.granaten = [GUNGAME[min(s.trede, len(GUNGAME) - 1)]], 0
        elif self.zombiepot:                  # je begint met een pistool, de rest koop je
            self.zombiepot.begin_wapens(s)
        opzet = {}
        if self.modus in CONFIG["opzet_modi"]:
            opzet = {w: s.uitrusting["opzet"][w] for w in s.wapens if w in s.uitrusting["opzet"]}
        if opzet != s.opzet:                  # iedereen moet zien wat er op je wapen zit
            s.opzet = opzet
            self.stuur({"t": "opzet", "id": s.id, "opzet": opzet})
        s.munitie = [[s.wapen_info(w)["magazijn"], WAPENS[w]["reserve"]] for w in s.wapens]

    def vijand_van(self, a, b):
        """In Gun Game is iedereen je vijand, anders alleen het andere team."""
        return a is not b and (self.modus == "gungame" or a.team != b.team)

    def vijanden(self, speler):
        if self.zombiepot:
            return list(self.zombiepot.zombies.values())
        return [s for s in self.spelers.values() if s.leeft and self.vijand_van(s, speler)]

    def losse_plek(self, vijanden):
        """Gun Game: een plek ergens op de map, ver van iedereen en liefst uit het zicht."""
        def punten(plek):
            x, z, y = plek
            som = min([math.dist((v.x, v.y, v.z), (x, y, z)) for v in vijanden] + [30])
            if any(self.wereld.vrij_zicht((x, y + 1.6, z), v.oog()) for v in vijanden):
                som -= 12
            return som
        return max(random.sample(self.wereld.vrije_plekken, 25), key=punten)

    def spawn(self, s, nu):
        nieuw_besmet = s.wordt_besmet
        if nieuw_besmet:
            s.wordt_besmet, s.team = False, 1
        # Kies een plek ver van vijanden, het liefst aan je eigen kant.
        vijanden = self.vijanden(s)
        vrienden = [v for v in self.spelers.values() if v.leeft and v is not s and v not in vijanden]
        beste, beste_punten = None, -1e9
        for kant in (0, 1):
            for (x, z) in self.wereld.spawns[kant]:
                punten = min([math.hypot(v.x - x, v.z - z) for v in vijanden] + [40])
                if kant == s.team and self.modus != "infected":
                    punten += 16
                if any(math.hypot(v.x - x, v.z - z) < 1.5 for v in vrienden):
                    punten -= 30
                punten += random.random() * 3
                if punten > beste_punten:
                    beste, beste_punten = (x, z, 0.0), punten
        if self.modus == "gungame":
            beste = self.losse_plek(vijanden)
        # Had je de granaatwerper al gepakt? Dan houd je de granaten die er nog in zaten.
        werper = s.munitie[s.wapens.index("werper")][0] if "werper" in s.wapens else 0
        s.reset()
        s.x, s.z, s.y = beste
        s.yaw = -math.pi / 2 if s.x < 0 else math.pi / 2      # kijk naar het midden
        if self.zombiepot:
            s.yaw = 0.0                                        # kijk de zaal in, weg van de ramen
        if self.modus == "gungame":                           # kijk de kant op waar je het verst kunt kijken
            s.yaw = max((i * math.pi / 4 for i in range(8)), key=lambda y: self.wereld.straal_wereld(
                (s.x, s.y + 1.6, s.z), (-math.sin(y), 0, -math.cos(y)), 40))
        s.leeft = True
        s.leven_nr += 1
        s.schild_tot = nu + SPAWN_SCHILD
        s.laatste_stap = nu
        if self.modus in CONFIG["perk_modi"]:
            s.perk = s.uitrusting["perk"]
        self.geef_wapens(s)
        if self.is_prop(s):
            self.word_prop(s, random.choice(self.wereld.prop_lijst))
            s.wissels, s.prop_yaw = PROP_WISSELS, s.yaw
        if nieuw_besmet:
            self.stuur_lobby()
        s.stuur({"t": "spawn", "x": s.x, "y": s.y, "z": s.z, "yaw": s.yaw, "leven": s.leven_nr,
                 "wapens": s.wapens, "granaten": s.granaten, "werp": s.werp, "perk": s.perk,
                 "opzet": s.opzet,
                 "prop": s.prop, "wissels": s.wissels})
        if self.modus in CONFIG["streak_modi"]:
            if werper:
                self.wapen_erbij(s, "werper", kogels=werper)
            self.stuur_streaks(s)

    def beweeg(self, s, m, nu):
        """Een speler zegt waar hij staat. We controleren of dat kan (tegen valsspelen)."""
        if not s.leeft or m.get("l") != s.leven_nr:
            return
        x, y, z = (float(v) for v in m["p"])
        yaw, pitch = float(m["y"]), float(m["h"])
        if not all(math.isfinite(v) for v in (x, y, z, yaw, pitch)):
            return
        if s.vast:                               # vastgezet: alleen rondkijken
            s.yaw, s.pitch, s.vlaggen, s.laatste_stap = yaw, max(-1.55, min(1.55, pitch)), 0, nu
            return
        straal, hoog = (0.17, min(0.9, s.maat[1] * 0.8)) if s.prop else (0.3, 0.9)
        stil = self.fase == "aftellen" or (self.verstoppen(nu) and not s.prop)
        s.loop_budget = min(5.0, s.loop_budget + (nu - s.laatste_stap) * 9.5)
        s.laatste_stap = nu
        afstand = math.hypot(x - s.x, z - s.z)
        fout = (afstand > s.loop_budget or y < -0.05 or y > 7
                or y - s.y > 2.2 or self.wereld.in_blok(x, y + 0.06, z, straal, hoog)
                or abs(x) > self.wereld.half_x or abs(z) > self.wereld.half_z
                or (stil and afstand > 0.2))
        if fout:
            s.stuur({"t": "terug", "x": s.x, "y": s.y, "z": s.z})
            return
        s.loop_budget -= afstand
        s.x, s.y, s.z = x, y, z
        s.yaw, s.pitch = yaw, max(-1.55, min(1.55, pitch))
        s.vlaggen = int(m.get("f", 0)) & 31
        s.prop_yaw = yaw

    def ligt(self, s):
        """Zombies: ligt deze speler op de grond te wachten op hulp?"""
        return bool(self.zombiepot and self.zombiepot.ligt(s))

    def wissel(self, s, hand):
        if s.leeft and hand in range(len(s.wapens)):
            s.hand = hand
            s.herlaad_klaar = 0

    def herlaad(self, s, nu):
        wapen = s.wapen()
        mag, reserve = s.munitie[s.hand]
        if s.leeft and not s.herlaad_klaar and mag < wapen["magazijn"] and reserve > 0:
            s.herlaad_klaar = nu + wapen["herladen"] * s.perk_waarde("herladen", 1)

    def herladen_af(self, s, nu, speling=0.0):
        if s.herlaad_klaar and nu >= s.herlaad_klaar - speling:
            munitie, wapen = s.munitie[s.hand], s.wapen()
            erbij = min(wapen["magazijn"] - munitie[0], munitie[1])
            munitie[0] += erbij
            if self.modus not in ("prophunt", "gungame"):      # daar raak je nooit door je kogels heen
                munitie[1] -= erbij
            s.herlaad_klaar = 0

    def schiet_bericht(self, s, m, nu):
        """Schot van een echte speler: eerst controleren, dan uitvoeren."""
        wapen = s.wapen()
        o = tuple(float(v) for v in m["o"])
        richtingen = []
        for d in m["d"][:wapen["kogels"]]:
            d = tuple(float(v) for v in d)
            lengte = math.sqrt(sum(v * v for v in d))
            if len(d) != 3 or not math.isfinite(lengte) or lengte < 0.01:
                return
            richtingen.append(tuple(v / lengte for v in d))
        tijd = float(m.get("n", nu))
        if len(o) != 3 or not all(math.isfinite(v) for v in o + (tijd,)) or not richtingen:
            return
        oog = s.oog()
        if math.dist(o, oog) > 1.6 or not self.wereld.vrij_zicht(oog, o):
            o = oog
        self.herladen_af(s, nu, speling=0.25)
        self.schiet(s, o, richtingen, max(nu - 0.45, min(nu, tijd)), nu)

    def schiet(self, s, o, richtingen, tijd, nu):
        wapen = s.wapen()
        munitie = s.munitie[s.hand]
        if self.fase != "bezig" or not s.leeft or s.herlaad_klaar or s.prop or self.verstoppen(nu) or s.id in self.drones:
            return
        mes, wapen_id = "bereik" in wapen, s.wapens[s.hand]
        if munitie[0] <= 0 and not mes:
            s.stuur({"t": "munitie", "m": s.munitie})
            return
        if nu < s.volgende_schot - 0.12:         # sneller dan het wapen kan
            return
        s.volgende_schot = max(s.volgende_schot, nu - 0.05) + 60 / wapen["rpm"]
        if not mes:
            munitie[0] -= 1
        s.schild_tot = 0
        if s.wapens[s.hand] == "werper":
            self.schiet_granaat(s, o, richtingen[0], nu)
            self.stuur({"t": "schot", "id": s.id, "w": "werper", "o": [round(v, 2) for v in o], "e": []}, behalve=s)
            self.kogels_op(s)
            return
        einden, schade, drones, mijnen = [], {}, set(), []
        plekken = [(v, v.plek_op(tijd)) for v in self.vijanden(s)]
        wie = {v.id: v for v, _ in plekken}
        for d in richtingen:
            afstand = self.wereld.straal_wereld(o, d, wapen.get("bereik", 120))
            geraakt, hoofd = None, False
            for v, (x, y, z, h) in plekken:
                if v.prop:
                    t = self.raak_prop(o, d, v, x, y, z)
                    if t is not None and t < afstand:
                        afstand, geraakt, hoofd = t, v, False
                    continue
                lijf = wereld.straal_doos(o, d, (x - 0.36, y, z - 0.36, x + 0.36, y + h - 0.32, z + 0.36))
                kop = wereld.straal_doos(o, d, (x - 0.19, y + h - 0.32, z - 0.19, x + 0.19, y + h + 0.03, z + 0.19))
                for t, is_kop in ((lijf, False), (kop, True)):
                    if t is not None and t < afstand:
                        afstand, geraakt, hoofd = t, v, is_kop and not mes
            for drone in self.drones.values():
                x, y, z = drone["p"]
                t = wereld.straal_doos(o, d, (x - 0.35, y - 0.2, z - 0.35, x + 0.35, y + 0.2, z + 0.35))
                if t is not None and t < afstand and drone["van"].team != s.team:
                    afstand, geraakt = t, None
                    drones.add(drone["van"].id)
            mijn = None
            for c in self.claymores.values():
                x, y, z = c["p"]
                t = wereld.straal_doos(o, d, (x - 0.18, y, z - 0.18, x + 0.18, y + 0.32, z + 0.18))
                if t is not None and t < afstand and self.vijand_van(c["van"], s):
                    afstand, geraakt, mijn = t, None, c
            if mijn:
                mijnen.append(mijn)
            if not mes:
                einden.append([round(o[i] + d[i] * afstand, 2) for i in range(3)])
            if geraakt:
                ver = max(0, afstand - wapen["vol_tot"]) / 25
                factor = max(wapen["min_schade"], 1 - ver * (1 - wapen["min_schade"]))
                kop = self.zombiepot.kopfactor(wapen) if self.zombiepot else wapen["hoofd"]
                punten = wapen["schade"] * factor * (kop if hoofd else 1)
                oud = schade.get(geraakt.id, (0, False))
                schade[geraakt.id] = (oud[0] + punten, oud[1] or hoofd)
        self.stuur({"t": "schot", "id": s.id, "w": wapen_id, "stil": int(wapen.get("gedempt", False)),
                    "o": [round(v, 2) for v in o], "e": einden}, behalve=s)
        for vid, (punten, hoofd) in schade.items():
            self.doe_schade(wie[vid], punten, s, wapen_id, hoofd, nu)
        for vid in drones:
            self.drone_weg(vid)
        for c in mijnen:                         # kapotgeschoten: hij knalt meteen
            c["om"] = nu
        self.kogels_op(s)

    @staticmethod
    def raak_prop(o, d, v, x, y, z):
        """Draai de kogel mee met de prop, dan is de prop gewoon een rechte doos."""
        c, n = math.cos(v.prop_yaw), math.sin(v.prop_yaw)
        b, h, diep = v.maat
        px, pz = o[0] - x, o[2] - z
        return wereld.straal_doos((px * c - pz * n, o[1] - y, px * n + pz * c),
                                  (d[0] * c - d[2] * n, d[1], d[0] * n + d[2] * c),
                                  (-b / 2, 0, -diep / 2, b / 2, h, diep / 2))

    def doe_schade(self, v, punten, dader, wapen, hoofd, nu):
        if not v.leeft or nu < v.schild_tot or self.fase != "bezig":
            return
        if self.zombiepot:
            self.zombiepot.schade(v, punten, dader, wapen, hoofd, nu)
            return
        v.hp -= punten
        v.laatste_schade = nu
        dood = v.hp <= 0
        if dader is not v:
            dader.stuur({"t": "raak", "s": round(punten), "hoofd": hoofd, "dood": dood})
        v.stuur({"t": "au", "hp": max(0, round(v.hp)), "van": [round(dader.x, 1), round(dader.z, 1)]})
        if v.is_bot and not v.prop and dader is not v and not v.brein.get("doel"):
            v.brein["kijk"] = 0
            v.yaw = math.atan2(-(dader.x - v.x), -(dader.z - v.z))
        if not dood:
            return
        v.leeft = False
        self.drone_weg(v.id)
        v.deaths += 1
        wacht = RESPAWN
        if self.modus == "infected":
            v.wordt_besmet = v.team == 0      # bij de volgende spawn ben je besmet
            wacht = RESPAWN_BESMET
        elif self.modus == "prophunt":
            wacht = 0                         # je kijkt mee tot de volgende ronde
        v.respawn_om = nu + wacht
        klaar = self.modus == "gungame" and dader is not v and wapen == GUNGAME[dader.trede]
        if klaar:
            dader.trede += 1
        if dader is not v:
            dader.kills += 1
            if self.modus == "tdm":
                self.score[dader.team] += 1
        self.stuur({"t": "kill", "dader": dader.id, "dood": v.id, "w": wapen, "hoofd": hoofd,
                    "score": self.score, "wacht": wacht,
                    "stand": {s.id: [s.kills, s.deaths, s.trede] for s in self.spelers.values()}})
        if dader is not v:
            self.streak(dader)
        if klaar:
            self.trede_omhoog(dader, nu)
        if self.modus == "tdm" and self.score[dader.team] >= self.doel:
            self.einde(nu)

    # ---------- wapens erbij of eraf tijdens je leven ----------
    def wapen_erbij(self, s, wapen, pakken=False, kogels=None):
        s.wapens.append(wapen)
        s.munitie.append([WAPENS[wapen]["magazijn"] if kogels is None else kogels, WAPENS[wapen]["reserve"]])
        if pakken:
            s.hand, s.herlaad_klaar = len(s.wapens) - 1, 0
        s.stuur({"t": "wapen_erbij", "w": wapen, "m": s.munitie[-1], "pak": pakken})

    def kogels_op(self, s):
        """Lege granaatwerper? Die gaat weg. Zijn al je wapens leeg? Dan krijg je een mes."""
        if s.is_bot or sum(s.munitie[s.hand]) > 0:         # bots krijgen steeds nieuwe kogels
            return
        if s.wapens[s.hand] == "werper":                   # de werper is altijd het laatste wapen in de lijst
            s.wapens.pop()
            s.munitie.pop()
            s.hand = next((i for i, m in enumerate(s.munitie) if sum(m) > 0), 0)
            s.stuur({"t": "wapen_weg", "hand": s.hand})
        if "mes" not in s.wapens and not any(sum(m) for m in s.munitie):
            self.wapen_erbij(s, "mes", pakken=True)

    # ---------- kill streaks ----------
    def streak(self, s):
        """Weer een kill zonder dood te gaan: heb je een beloning verdiend? (Bots krijgen niets.)"""
        if self.modus not in CONFIG["streak_modi"] or s.is_bot or not s.leeft:
            return
        s.reeks = s.reeks % REEKS_RONDE + 1                # 1, 2, 3, 4, 5 en dan weer 1
        nieuw = [soort for soort, info in STREAKS.items() if info["kills"] == s.reeks]
        for soort in nieuw:
            s.streaks[soort] += 1
        self.stuur_streaks(s, nieuw)

    def stuur_streaks(self, s, nieuw=()):
        s.stuur({"t": "streaks", "reeks": s.reeks, "heb": s.streaks, "nieuw": list(nieuw)})

    def gebruik_streak(self, s, soort, nu):
        if self.fase != "bezig" or not s.leeft or s.streaks.get(soort, 0) < 1 or s.id in self.drones:
            return
        if soort == "werper" and "werper" in s.wapens:     # eerst de granaten opmaken die je al hebt
            return
        s.streaks[soort] -= 1
        if soort == "uav":
            s.stuur({"t": "uav", "duur": STREAKS["uav"]["duur"]})      # de browser tekent hem op de minimap
        elif soort == "drone":
            self.start_drone(s, nu)
        elif soort == "werper":
            self.wapen_erbij(s, "werper", pakken=True)
        self.stuur_streaks(s)

    def start_drone(self, s, nu):
        s.schild_tot = s.herlaad_klaar = 0
        x, y, z = s.oog()
        y += max(0, min(1.0, self.wereld.straal_wereld((x, y, z), (0, 1, 0), 2) - 0.4))      # niet door het plafond
        duur = STREAKS["drone"]["duur"]
        self.drones[s.id] = {"van": s, "p": (x, y, z), "yaw": s.yaw, "tot": nu + duur, "budget": 1.5, "laatst": nu}
        s.stuur({"t": "drone", "p": [round(x, 3), round(y, 3), round(z, 3)], "duur": duur})

    def vlieg(self, s, m, nu):
        """De bestuurder zegt waar zijn drone is. Net als bij lopen controleren we dat."""
        drone = self.drones.get(s.id)
        if not drone:
            return
        p, yaw = tuple(float(v) for v in m["p"]), float(m["y"])
        if len(p) != 3 or not all(math.isfinite(v) for v in p + (yaw,)):
            return
        drone["budget"] = min(4.0, drone["budget"] + (nu - drone["laatst"]) * DRONE_SNELHEID * 1.15)
        drone["laatst"] = nu
        afstand = math.dist(p, drone["p"])
        if (afstand > drone["budget"] or not 0 < p[1] <= DRONE_HOOGTE + 0.1
                or abs(p[0]) > self.wereld.half_x or abs(p[2]) > self.wereld.half_z):
            s.stuur({"t": "drone_terug", "p": drone["p"]})
            return
        drone["budget"] -= afstand
        door_muur = not self.wereld.vrij_zicht(drone["p"], p)
        if not door_muur:
            drone["p"], drone["yaw"] = p, yaw
        if door_muur or m.get("b"):                        # ergens tegenaan, of de bestuurder drukte op vuur
            self.drone_ontploft(s, nu)

    def drone_weg(self, sid):
        """De drone is stuk (neergeschoten of bestuurder dood): wel een knal, geen schade."""
        drone = self.drones.pop(sid, None)
        if drone:
            drone["van"].stuur({"t": "drone_weg"})
            self.stuur({"t": "boem", "soort": "drone", "p": [round(c, 2) for c in drone["p"]]})
        return drone

    def drone_ontploft(self, s, nu):
        drone = self.drone_weg(s.id)
        if drone:
            self.ontplof(drone["p"], s, nu, "drone", DRONE_STRAAL, DRONE_SCHADE)

    def drones_stap(self, nu):
        for drone in list(self.drones.values()):
            x, y, z = drone["p"]
            raakt = any(math.hypot(v.x - x, v.z - z) < 0.75 and v.y - 0.2 < y < v.y + v.hoogte() + 0.25
                        for v in self.vijanden(drone["van"]))
            if raakt or nu >= drone["tot"]:
                self.drone_ontploft(drone["van"], nu)

    # ---------- granaten ----------
    def schiet_granaat(self, s, o, d, nu):
        """Uit de granaatwerper: vliegt snel en ontploft zodra hij iets raakt."""
        self.volgnummer += 1
        self.granaten[self.volgnummer] = {"p": list(o), "v": [c * WERPER_SNELHEID for c in d],
                                          "om": nu + 4, "van": s, "soort": "werper"}

    def werper_stap(self, g, dt):
        """Eén stap van zo'n granaat. Geeft True als hij iets raakt."""
        g["v"][1] -= 9 * dt
        snelheid = math.hypot(*g["v"])
        d, stap = [c / snelheid for c in g["v"]], snelheid * dt
        afstand = self.wereld.straal_wereld(g["p"], d, stap)
        raak = afstand < stap
        for v in self.vijanden(g["van"]):
            t = wereld.straal_doos(g["p"], d, (v.x - 0.4, v.y, v.z - 0.4, v.x + 0.4, v.y + v.hoogte(), v.z + 0.4))
            if t is not None and t < afstand:
                afstand, raak = t, True
        if raak:
            afstand = max(0, afstand - 0.1)                # net vóór de muur, anders zit de knal erin
        g["p"] = [g["p"][i] + d[i] * afstand for i in range(3)]
        return raak

    def gooi(self, s, m, nu):
        d = tuple(float(v) for v in m["d"])
        if (self.fase != "bezig" or not s.leeft or self.ligt(s) or s.granaten <= 0 or s.id in self.drones or len(d) != 3
                or not all(math.isfinite(v) for v in d)):
            return
        if s.werp == "claymore":
            self.zet_claymore(s, nu)
            return
        lengte = math.sqrt(sum(v * v for v in d)) or 1
        s.granaten -= 1
        s.schild_tot = 0
        self.volgnummer += 1
        x, y, z = s.oog()
        self.granaten[self.volgnummer] = {
            "p": [x, y, z], "v": [d[0] / lengte * 15, d[1] / lengte * 15 + 3, d[2] / lengte * 15],
            "om": nu + WERPWAPENS[s.werp]["tijd"], "van": s, "soort": s.werp}

    def granaten_stap(self, dt, nu):
        for gid, g in list(self.granaten.items()):
            if g["soort"] == "werper" and self.werper_stap(g, dt):
                g["om"] = nu
            p, v = g["p"], g["v"]
            if g["soort"] != "werper":
                v[1] -= 16 * dt
            for as_ in range(3) if g["soort"] != "werper" else ():
                nieuw = p[:]
                nieuw[as_] += v[as_] * dt
                bots_tegen = nieuw[1] < 0.1 or any(
                    a[0] - 0.1 < nieuw[0] < a[3] + 0.1 and a[1] - 0.1 < nieuw[1] < a[4] + 0.1
                    and a[2] - 0.1 < nieuw[2] < a[5] + 0.1 for a in self.wereld.buurt(nieuw[0], nieuw[2]))
                if bots_tegen:
                    v[as_] *= -0.4
                    if as_ == 1:
                        v[0] *= 0.75
                        v[2] *= 0.75
                else:
                    p[as_] = nieuw[as_]
            if nu < g["om"]:
                continue
            del self.granaten[gid]
            if g["soort"] == "rook":
                self.maak_rook(gid, p, nu)
                continue
            self.stuur({"t": "boem", "soort": g["soort"], "p": [round(c, 2) for c in p]})
            if g["van"].lobby is not self:         # de gooier is al weg
                continue
            if g["soort"] == "flash":
                self.flash(p, g["van"], nu)
            else:
                self.ontplof(p, g["van"], nu, g["soort"])

    # ---------- rook ----------
    def maak_rook(self, gid, p, nu):
        """Een wolk op de vloer onder de granaat. De browser tekent hem, de bots houden er rekening mee."""
        vloer = self.wereld.bodem(p[0], p[2], p[1], 0.05) + 0.1
        hoog = min(1.1, self.wereld.straal_wereld((p[0], vloer, p[2]), (0, 1, 0), 2) - 0.1)      # niet door een laag plafond
        self.rook[gid] = {"p": (p[0], vloer + max(0, hoog), p[2]), "vanaf": nu}
        self.stuur(self.rook_bericht(nu))

    def rook_bericht(self, nu):
        return {"t": "rook", "r": [[rid] + [round(v, 2) for v in r["p"]] + [round(nu - r["vanaf"], 2)]
                                   for rid, r in self.rook.items()]}

    def rook_stap(self, nu):
        weg = [rid for rid, r in self.rook.items() if nu - r["vanaf"] >= WERPWAPENS["rook"]["duur"]]
        for rid in weg:
            del self.rook[rid]
        if weg:
            self.stuur(self.rook_bericht(nu))

    def rook_ertussen(self, a, b, nu):
        """Hangt er rook tussen a en b? Zelfde regels als rookTussen in static/main.js."""
        if not self.rook or math.dist(a, b) < ROOK_ZICHT:
            return False
        info = WERPWAPENS["rook"]
        for r in self.rook.values():
            tijd = nu - r["vanaf"]
            if tijd > info["duur"] - 1.5:                  # bijna opgetrokken
                continue
            # Het punt op de kijklijn dat het dichtst bij het midden van de wolk ligt. De wolk is platter dan een bol.
            m, plat = r["p"], (1, 1.5, 1)
            lijn = [(b[i] - a[i]) * plat[i] for i in range(3)]
            naar = [(m[i] - a[i]) * plat[i] for i in range(3)]
            k = max(0, min(1, sum(lijn[i] * naar[i] for i in range(3)) / sum(v * v for v in lijn)))
            punt = [a[i] + (b[i] - a[i]) * k for i in range(3)]
            if (math.dist(naar, [v * k for v in lijn]) < info["straal"] * 0.8 * min(1, tijd)
                    and self.wereld.vrij_zicht(m, punt)):    # de wolk gaat niet door muren
                return True
        return False

    # ---------- claymores ----------
    def claymore_plek(self, s):
        """Een vrije plek op de grond vlak voor je voeten, of None als het niet past."""
        w = self.wereld
        for ver in (0.8, 0.5, 0.25):
            x, z = s.x - math.sin(s.yaw) * ver, s.z - math.cos(s.yaw) * ver
            y = w.bodem(x, z, s.y, 0.1)
            if (abs(y - s.y) < 0.6 and abs(x) < w.half_x and abs(z) < w.half_z
                    and not w.in_blok(x, y + 0.02, z, 0.15, 0.3) and w.vrij_zicht(s.oog(), (x, y + 0.2, z))):
                return (x, y, z)
        return None

    def zet_claymore(self, s, nu):
        plek = self.claymore_plek(s)
        if plek is None:
            s.stuur({"t": "fout", "tekst": "Hier past je claymore niet. Ga op een vrij stuk grond staan."})
            return
        s.granaten -= 1
        s.schild_tot = 0
        eigen = [cid for cid, c in self.claymores.items() if c["van"] is s]
        if len(eigen) >= CLAYMORE_MAX:                     # te veel? Dan verdwijnt je oudste
            del self.claymores[eigen[0]]
        self.volgnummer += 1
        self.claymores[self.volgnummer] = {"p": plek, "yaw": s.yaw, "van": s, "scherp": nu + CLAYMORE_SCHERP, "om": None}
        s.stuur({"t": "granaten", "aantal": s.granaten})
        self.stuur(self.claymore_bericht())

    def claymore_bericht(self):
        """Claymores liggen stil, dus de lijst gaat alleen rond als er iets verandert."""
        return {"t": "claymores", "c": [[cid] + [round(v, 2) for v in c["p"]] + [round(c["yaw"], 2), c["van"].id]
                                        for cid, c in self.claymores.items()]}

    def claymores_weg(self, s):
        """Haal alle claymores van deze speler weg, zonder knal."""
        over = {cid: c for cid, c in self.claymores.items() if c["van"] is not s}
        if len(over) < len(self.claymores):
            self.claymores = over
            self.stuur(self.claymore_bericht())

    def voor_claymore(self, c, s, hoek):
        """Staat deze speler aan de voorkant, binnen 'hoek' graden?"""
        dx, dz = s.x - c["p"][0], s.z - c["p"][2]
        recht = -math.sin(c["yaw"]) * dx - math.cos(c["yaw"]) * dz
        return recht >= math.cos(math.radians(hoek)) * math.hypot(dx, dz)

    def claymores_stap(self, nu):
        for cid, c in list(self.claymores.items()):
            if cid not in self.claymores:                  # net weggehaald door een andere knal
                continue
            x, y, z = c["p"]
            midden = (x, y + 0.2, z)
            if c["om"] is None and nu >= c["scherp"]:
                for v in self.vijanden(c["van"]):
                    if (math.hypot(v.x - x, v.z - z) < CLAYMORE_BEREIK and abs(v.y - y) < 1.2 and nu >= v.schild_tot
                            and self.voor_claymore(c, v, CLAYMORE_HOEK)
                            and self.wereld.vrij_zicht(midden, (v.x, v.y + v.hoogte() * 0.6, v.z))):
                        c["om"] = nu + CLAYMORE_KLIK
                        self.stuur({"t": "claymore_klik", "p": [round(p, 2) for p in midden]})
                        break
            if c["om"] is None or nu < c["om"]:
                continue
            del self.claymores[cid]
            self.stuur(self.claymore_bericht())
            self.stuur({"t": "boem", "soort": "claymore", "p": [round(p, 2) for p in midden]})
            self.ontplof(midden, c["van"], nu, "claymore", CLAYMORE_STRAAL, CLAYMORE_SCHADE, c)

    def doelen(self, dader):
        """Vijanden én de gooier zelf, maar geen teamgenoten."""
        if self.zombiepot:
            return self.vijanden(dader) + ([dader] if dader.leeft else [])
        return [s for s in self.spelers.values() if s.leeft and (s is dader or self.vijand_van(s, dader))]

    def ontplof(self, p, dader, nu, wapen="granaat", straal=GRANAAT_STRAAL, schade=GRANAAT_SCHADE, claymore=None):
        """Een knal op plek p. Een claymore doet alleen schade aan de voorkant."""
        for c in self.claymores.values():                  # een knal vlakbij laat een claymore van de vijand ook afgaan
            if self.vijand_van(c["van"], dader) and math.dist(p, c["p"]) < straal / 2:
                c["om"] = nu
        for s in self.doelen(dader):
            if claymore and not self.voor_claymore(claymore, s, CLAYMORE_HOEK + 15):
                continue
            borst = (s.x, s.y + s.hoogte() * 0.6, s.z)
            afstand = math.dist(p, borst)
            if afstand < straal and self.wereld.vrij_zicht((p[0], p[1] + 0.15, p[2]), borst):
                punten = schade * (1 - afstand / straal) * s.perk_waarde("explosie", 1)
                self.doe_schade(s, punten, dader, wapen, False, nu)

    def flash(self, p, dader, nu):
        geraakt = 0
        for s in self.doelen(dader):
            if s.perk_waarde("flash_vrij", False):
                continue
            oog = s.oog()
            afstand = math.dist(p, oog)
            if afstand > FLASH_STRAAL or nu < s.schild_tot or not self.wereld.vrij_zicht((p[0], p[1] + 0.15, p[2]), oog):
                continue
            # Kijk je ernaartoe, dan ben je langer blind dan met je rug ernaartoe.
            kijk = (-math.sin(s.yaw) * math.cos(s.pitch), math.sin(s.pitch), -math.cos(s.yaw) * math.cos(s.pitch))
            recht = sum(kijk[i] * (p[i] - oog[i]) for i in range(3)) / max(afstand, 0.1)
            duur = FLASH_DUUR * (1 - afstand / FLASH_STRAAL * 0.7) * (0.25 + 0.75 * max(0, recht))
            if duur < 0.5:
                continue
            s.stuur({"t": "blind", "duur": round(duur, 2)})
            if s.is_bot:
                s.brein["blind"] = nu + duur
            if s is not dader:
                geraakt += 1
        if geraakt:
            dader.stuur({"t": "verblind", "aantal": geraakt})

    # ---------- elke 1/30 seconde ----------
    def stap(self, dt, nu):
        if self.fase == "lobby":
            return
        if self.fase == "aftellen" and nu >= self.fase_tot:
            self.fase, self.fase_tot = "bezig", nu + self.minuten * 60
            self.besmet_om = nu + EERSTE_BESMETTING
            if self.modus == "prophunt":
                self.verstop_tot = nu + VERSTOPTIJD
                self.fase_tot += VERSTOPTIJD
            if self.zombiepot:                # geen tijdslimiet: je speelt tot iedereen neer is
                self.fase_tot = nu + 1e6
        elif self.fase == "wissel" and nu >= self.fase_tot:
            self.nieuwe_ronde(nu)
        elif self.fase == "bezig" and nu >= self.fase_tot and self.modus == "prophunt":
            self.ronde_klaar(self.prop_team, nu)
        elif self.fase == "bezig" and nu >= self.fase_tot:
            self.einde(nu)
        elif self.fase == "einde" and nu >= self.fase_tot:
            self.fase = "lobby"
            self.zombiepot, self.wereld = None, wereld.WERELDEN[self.wereld.id]      # alle deuren weer dicht
            for s in self.spelers.values():
                s.reset()
                s.team, s.wordt_besmet = s.thuis, False
            self.bots_bijwerken()
            self.stuur_lobby()
            return
        self.route_vrij = True
        for s in list(self.spelers.values()):
            if not s.leeft:
                if self.fase == "bezig" and nu >= s.respawn_om and self.mag_spawnen(s, nu):
                    self.spawn(s, nu)
                continue
            self.herladen_af(s, nu)
            vol = self.zombiepot.levens(s) if self.zombiepot else LEVEN
            na, snelheid = (zombies.HERSTEL_NA, zombies.HERSTEL_SNELHEID) if self.zombiepot else (HERSTEL_NA, HERSTEL_SNELHEID)
            if s.hp < vol and not s.prop and not self.ligt(s) and nu - s.laatste_schade > na:
                s.hp = min(vol, s.hp + snelheid * dt)
            if s.is_bot and self.fase == "bezig":
                bots.denk(s, self, dt, nu)
            s.geschiedenis.append((nu, s.x, s.y, s.z, s.hoogte()))
        if self.fase == "bezig":
            self.rook_stap(nu)
            self.granaten_stap(dt, nu)
            self.drones_stap(nu)
            self.claymores_stap(nu)
        if self.fase == "bezig" and self.modus == "infected":
            self.infected_stap(nu)
        if self.fase == "bezig" and self.modus == "prophunt":
            self.prophunt_stap(nu)
        if self.fase == "bezig" and self.zombiepot:
            self.zombiepot.stap(dt, nu)
        verstop = round(max(0, self.verstop_tot - nu), 1) if self.verstoppen(nu) else 0
        bericht = {
            "t": "snap", "n": round(nu, 3), "fase": self.fase, "over": round(max(0, self.fase_tot - nu), 1),
            "verstop": verstop, "props": len(self.levende_props()),
            "p": [[s.id, round(s.x, 2), round(s.y, 2), round(s.z, 2), round(s.prop_yaw if s.prop else s.yaw, 3), round(s.pitch, 2),
                   s.vlaggen | (NEER if self.ligt(s) else 0), round(s.hp), int(s.leeft), WAPEN_LIJST.index(s.wapens[s.hand]),
                   int(nu < s.schild_tot),
                   self.wereld.prop_lijst.index(s.prop) if s.prop else -1] for s in self.spelers.values()],
            "g": [[gid] + [round(c, 2) for c in g["p"]] + [g["soort"]] for gid, g in self.granaten.items()],
            "d": [[sid] + [round(c, 2) for c in d["p"]] + [round(d["yaw"], 2)] for sid, d in self.drones.items()],
        }
        if self.zombiepot and self.zombiepot.tik % 2 == 0:       # 15 keer per seconde is genoeg
            bericht["z"] = self.zombiepot.snap()
        self.stuur(bericht)

    def einde(self, nu):
        if self.fase != "bezig":
            return
        self.fase, self.fase_tot = "einde", nu + EINDSCHERM
        self.granaten, self.drones, self.claymores, self.rook = {}, {}, {}, {}
        self.stuur(self.claymore_bericht())
        self.stuur(self.rook_bericht(nu))
        a, b = self.score
        winnaar = -1 if a == b else (0 if a > b else 1)
        if self.modus == "infected":
            winnaar = 0 if a else 1           # nog iemand over? Dan winnen de overlevers.
            for s in self.besmetten():
                s.team, s.wordt_besmet = 1, False
        self.stuur_lobby()
        if self.zombiepot:
            self.zombiepot.stand_oud = None
            self.zombiepot.stuur_stand(nu)
        self.stuur({"t": "einde", "winnaar": winnaar, "score": self.score,
                    "wie": self.beste_speler() if self.modus == "gungame" else None})
