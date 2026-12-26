"""Computerspelers: lopen naar vijanden toe en schieten als ze iemand zien."""
import math
import random

from wereld import STAP

NIVEAUS = {   # reactietijd (s), mikfout (radialen), draaisnelheid (rad/s)
    "makkelijk": (0.75, 0.085, 3.0),
    "normaal": (0.45, 0.05, 4.5),
    "moeilijk": (0.25, 0.026, 7.0),
}
NAMEN = ["Bot Henk", "Bot Sjaan", "Bot Kees", "Bot Truus", "Bot Bram", "Bot Fien", "Bot Joop", "Bot Miep"]


def hoekverschil(a, b):
    return (a - b + math.pi) % (2 * math.pi) - math.pi


def loop(bot, potje, vx, vz, dt, nu):
    """Zet een stap, tenzij er iets in de weg staat."""
    brein = bot.brein
    stap = STAP + 0.01                     # tot deze hoogte stapt een bot gewoon op iets
    w = potje.wereld
    if (vx or vz) and nu < brein.get("los", (0, 0, 0))[2]:
        vx, vz, _ = brein["los"]

    def past(x, z):
        """Is er plek, ook voor je hoofd als je daar een traptree omhoog gaat?"""
        return (not w.in_blok(x, bot.y + stap, z, 0.36, 1.2)
                and not w.in_blok(x, max(bot.y, w.bodem(x, z, bot.y)) + stap, z, 0.36, 1.2))
    if vx and past(bot.x + vx * dt, bot.z):
        bot.x += vx * dt
    if vz and past(bot.x, bot.z + vz * dt):
        bot.z += vz * dt
    vloer = w.bodem(bot.x, bot.z, bot.y)
    bot.y = max(vloer, bot.y - 7 * dt)            # trap op, of naar beneden vallen
    if (vx or vz) and nu > brein.get("vast", 0):
        # Al een tijdje nauwelijks vooruit gekomen? Zoek een nieuwe route.
        ox, oz = brein.get("plek", (99, 99))
        if math.hypot(bot.x - ox, bot.z - oz) < 0.5:
            brein["route"] = []
            hoek = random.uniform(0, 2 * math.pi)            # even een andere kant op, dan kom je los
            brein["los"] = (math.cos(hoek) * 3, math.sin(hoek) * 3, nu + 0.4)
        brein["plek"], brein["vast"] = (bot.x, bot.z), nu + 1
    route = brein.get("route")
    if route and route[0][2] - bot.y > 1.2:    # van de verdieping gevallen: de oude route klopt niet meer
        brein["route"] = []


def willekeurige_plek(potje):
    """Zomaar een plek op de map. Is er een verdieping, dan vaak daar: anders lopen bots bijna alleen beneden."""
    w = potje.wereld
    return random.choice(w.boven if w.boven and random.random() < 0.6 else w.knopen)


# ---------- Prophunt ----------
def valt_op(bot, v, nu):
    """Ziet een hunter-bot dat dit geen gewoon ding is? Een prop die stilstaat valt bijna niet op."""
    ver = math.hypot(v.x - bot.x, v.z - bot.z)
    if bot.brein.get("doel") is v or nu - v.laatste_schade < 2:
        return ver < 14
    if len(v.geschiedenis) > 10:
        _, x, _, z, _ = v.geschiedenis[-10]
        if math.hypot(v.x - x, v.z - z) > 0.4:
            return ver < 15
    return ver < 3.5 and random.random() < 0.01


def zoekplek(potje, props, nu):
    """Waar gaat een hunter-bot kijken? Bij een fluitje, bij een paar props of zomaar ergens."""
    if potje.gefloten and nu - potje.gefloten[3] < 10 and random.random() < 0.8:
        return potje.gefloten[:3]
    if props and random.random() < 0.12:
        v = random.choice(props)
        return (v.x + random.uniform(-7, 7), v.z + random.uniform(-7, 7), v.y)
    return random.choice(potje.wereld.prop_plekken)


def denk_prop(bot, potje, dt, nu):
    """Een prop-bot zoekt een plek tussen andere spullen, zet zich vast en fluit af en toe."""
    brein = bot.brein
    if "fluit" not in brein:
        brein["fluit"] = potje.verstop_tot + random.uniform(10, 30)
    if nu - bot.laatste_schade < 0.5 and nu > brein.get("vlucht", 0):       # gevonden: rennen!
        brein["vlucht"] = nu + 4
        brein["plek_klaar"] = False
        brein["route"] = []
        potje.zet_vast(bot, False)
        if bot.granaten and random.random() < 0.6:
            potje.gooi(bot, {"d": [random.uniform(-0.3, 0.3), 0.2, random.uniform(-0.3, 0.3)]}, nu)
    if brein.get("plek_klaar"):
        if nu >= brein["fluit"]:
            brein["fluit"] = nu + random.uniform(20, 40)
            potje.fluit(bot, nu)
        return
    route = brein.get("route")
    if not route and potje.route_vrij and nu >= brein.get("route_na", 0):
        potje.route_vrij = False
        brein["route_na"] = nu + 1
        x, z, y = random.choice(potje.wereld.prop_plekken)
        route = brein["route"] = potje.wereld.zoek_route(
            (bot.x, bot.z, bot.y), (x + random.uniform(-1.5, 1.5), z + random.uniform(-1.5, 1.5), y))
    vx = vz = 0.0
    if route:
        dx, dz = route[0][0] - bot.x, route[0][1] - bot.z
        afstand = math.hypot(dx, dz)
        if afstand < 0.4:
            route.pop(0)
            if not route:
                brein["plek_klaar"] = True
                potje.zet_vast(bot, True)
                return
        else:
            vx, vz = dx / afstand * 4.4, dz / afstand * 4.4
            bot.yaw = bot.prop_yaw = math.atan2(-vx, -vz)
    loop(bot, potje, vx, vz, dt, nu)


def denk(bot, potje, dt, nu):
    """Eén stap van een bot. Wordt 30 keer per seconde aangeroepen."""
    reactie, fout, draai = NIVEAUS[potje.lobby.niveau]
    wapen = bot.wapen()
    if potje.modus == "infected" and "bereik" not in wapen:
        reactie, fout = reactie + 0.25, fout * 2.2     # paniek! anders winnen overlevers te vaak
    oog = (bot.x, bot.y + 1.62, bot.z)
    brein = bot.brein

    # 0. Verblind door een flashbang? Dan staat de bot even te suffen.
    if nu < brein.get("blind", 0):
        bot.vlaggen, brein["doel"], brein["route"] = 0, None, []
        bot.yaw += math.sin(nu * 5) * 2 * dt
        return

    if bot.prop:
        denk_prop(bot, potje, dt, nu)
        return
    if potje.verstoppen(nu):                      # de props verstoppen zich nog: netjes wachten
        bot.vlaggen = 0
        return

    # 1. Af en toe rondkijken: wie is de dichtstbijzijnde zichtbare vijand?
    if nu >= brein.get("kijk", 0):
        brein["kijk"] = nu + random.uniform(0.15, 0.3)
        doel = None
        for v in sorted(potje.vijanden(bot), key=lambda v: math.hypot(v.x - bot.x, v.z - bot.z)):
            if v.prop and not valt_op(bot, v, nu):
                continue
            naar = (v.x, v.y + v.hoogte() * 0.75, v.z)
            if potje.wereld.vrij_zicht(oog, naar) and not potje.rook_ertussen(oog, naar, nu):
                doel = v
                break
        if doel is not brein.get("doel"):
            brein["doel"] = doel
            brein["gezien"] = nu
    doel = brein.get("doel")
    if doel is not None and not doel.leeft:
        doel = brein["doel"] = None

    # 2. Bewegen
    snelheid = 4.4 * wapen["snelheid"]
    vx = vz = 0.0
    mes = "bereik" in wapen                       # besmetten, en het laatste wapen in Gun Game
    ver = math.dist((doel.x, doel.y, doel.z), (bot.x, bot.y, bot.z)) if doel else 0
    if doel and not (mes and ver > 1.8):
        dx, dz, afstand = doel.x - bot.x, doel.z - bot.z, ver or 1
        if nu >= brein.get("zij_tot", 0):
            brein["zij_tot"] = nu + random.uniform(0.5, 1.3)
            brein["zij"] = random.choice((-1, 0, 1))
        vooruit = 0.7 if afstand > wapen["vol_tot"] * 0.8 else (-0.4 if afstand < 3 else 0)
        if mes:
            vooruit = 0
        elif potje.modus == "infected":           # overlevers lopen juist achteruit
            vooruit = -0.8 if afstand < 9 else 0
        zij = brein.get("zij", 0) * 0.6
        vx = (dx * vooruit - dz * zij) / afstand * snelheid
        vz = (dz * vooruit + dx * zij) / afstand * snelheid
        brein["route"] = []
    else:
        route = brein.get("route")
        if (not route or doel) and nu >= brein.get("route_na", 0) and potje.route_vrij:
            potje.route_vrij = False        # maximaal 1 route per stap (rekenwerk)
            brein["route_na"] = nu + (0.5 if doel else 1)
            vijanden = potje.vijanden(bot)
            zoeklust = 0.2 if potje.modus == "infected" and not mes else 0.5 if potje.wereld.boven and not mes else 0.75
            if doel:
                naar = (doel.x, doel.z, doel.y)
            elif potje.modus == "prophunt":
                naar = zoekplek(potje, vijanden, nu)
            elif vijanden and random.random() < zoeklust:
                v = random.choice(vijanden)
                naar = (v.x, v.z, v.y)
            else:
                naar = willekeurige_plek(potje)
            route = brein["route"] = potje.wereld.zoek_route((bot.x, bot.z, bot.y), naar)
        if route:
            dx, dz = route[0][0] - bot.x, route[0][1] - bot.z
            afstand = math.hypot(dx, dz)
            if afstand < 0.4:
                route.pop(0)
            else:
                vx, vz = dx / afstand * snelheid, dz / afstand * snelheid

    loop(bot, potje, vx, vz, dt, nu)

    # 3. Draaien (kijkrichting 0 = richting -z, net als in three.js)
    if doel:
        doelhoogte = doel.y + doel.hoogte() * 0.72
        wil = math.atan2(-(doel.x - bot.x), -(doel.z - bot.z))
        wil_p = math.atan2(doelhoogte - oog[1], math.hypot(doel.x - bot.x, doel.z - bot.z))
    elif vx or vz:
        wil, wil_p = math.atan2(-vx, -vz), 0
    else:
        wil, wil_p = bot.yaw, 0
    verschil = hoekverschil(wil, bot.yaw)
    bot.yaw += max(-draai * dt, min(draai * dt, verschil))
    bot.pitch += max(-draai * dt, min(draai * dt, wil_p - bot.pitch))
    bot.vlaggen = 1 if (vx or vz) else 0

    # 4. Schieten, in korte salvo's
    munitie = bot.munitie[bot.hand]
    if munitie[0] <= 0:
        potje.herlaad(bot, nu)
        munitie[1] = max(munitie[1], wapen["magazijn"])    # bots raken nooit door hun kogels heen
    if (doel and nu - brein.get("gezien", nu) > reactie and abs(verschil) < (0.5 if mes else 0.12)
            and (not mes or ver < 2.1) and nu >= bot.volgende_schot and not bot.herlaad_klaar and munitie[0] > 0):
        if nu >= brein.get("salvo_tot", 0) and not mes:
            if nu < brein.get("salvo_tot", 0) + brein.get("pauze", 0):
                return
            brein["salvo_tot"] = nu + random.uniform(0.25, 0.7)
            brein["pauze"] = random.uniform(0.25, 0.6)
        richtingen = []
        yaw = bot.yaw + random.gauss(0, fout)
        pitch = bot.pitch + random.gauss(0, fout * 0.7)
        for _ in range(wapen["kogels"]):
            s = wapen["richten"] if wapen["kogels"] > 1 else 0
            y, p = yaw + random.gauss(0, s), pitch + random.gauss(0, s)
            richtingen.append((-math.sin(y) * math.cos(p), math.sin(p), -math.cos(y) * math.cos(p)))
        # niet-automatische wapens schieten bij bots iets langzamer
        extra = 0 if wapen["auto"] else random.uniform(0.1, 0.35)
        potje.schiet(bot, oog, richtingen, nu, nu)
        bot.volgende_schot += extra
