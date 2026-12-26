"""Call of Schiet - start dit bestand en open de link in je browser.

    python server.py            alleen op je eigen netwerk (wifi)
    python server.py --online   maakt ook een link voor vrienden op afstand
"""
import argparse
import asyncio
import contextlib
import json
import os
import random
import re
import shutil
import socket
import time
from pathlib import Path

from aiohttp import WSMsgType, web

import spel
import wereld

MAP = Path(__file__).parent
TIK = 1 / 30
MAX_LOBBYS = 20
lobbys = {}
verbindingen = {}
publieke_link = ""


def schone_tekst(tekst, lengte, anders):
    tekst = "".join(c for c in str(tekst) if c.isprintable()).strip()[:lengte]
    return tekst or anders


def nieuwe_code():
    while True:
        code = "".join(random.choices("ABCDEFGHJKLMNPQRSTUVWXYZ", k=4))
        if code not in lobbys:
            return code


def lobby_lijst():
    return {"t": "lobbys", "lijst": [
        {"code": l.code, "naam": l.naam, "spelers": len(l.mensen()), "max": spel.MAX_SPELERS, "fase": l.fase,
         "modus": l.modus, "kaart": l.wereld.id}
        for l in lobbys.values() if not l.prive]}


def lijst_rondsturen():
    for s in verbindingen.values():
        if s.lobby is None:
            s.stuur(lobby_lijst())


def verlaat(speler):
    lobby = speler.lobby
    if lobby:
        lobby.eruit(speler)
        if not lobby.mensen():
            lobbys.pop(lobby.code, None)


def verwerk(s, m):
    """Verwerk één bericht van een speler."""
    soort, lobby, nu = m.get("t"), s.lobby, time.perf_counter()

    # In het menu
    if soort == "ping":
        s.stuur({"t": "pong", "c": m.get("c"), "n": round(nu, 4)})
    elif soort == "naam":
        s.naam = schone_tekst(m.get("naam", ""), 14, "Speler")
    elif soort == "uitrusting":
        s.kies(m)
        if lobby:
            lobby.stuur_lobby()
    elif soort == "maak" and not lobby:
        if len(lobbys) >= MAX_LOBBYS:
            s.stuur({"t": "fout", "tekst": "Er zijn al te veel lobby's open."})
            return
        nieuw = spel.Lobby(nieuwe_code(), schone_tekst(m.get("naam", ""), 24, f"Lobby van {s.naam}"),
                           bool(m.get("prive")))
        lobbys[nieuw.code] = nieuw
        nieuw.erbij(s)
        lijst_rondsturen()
    elif soort == "join" and not lobby:
        doel = lobbys.get(str(m.get("code", "")).strip().upper())
        if doel is None:
            s.stuur({"t": "fout", "tekst": "Deze lobby bestaat niet (meer). Klopt de code?"})
        elif len(doel.mensen()) >= spel.MAX_SPELERS:
            s.stuur({"t": "fout", "tekst": "Deze lobby is vol."})
        else:
            doel.erbij(s)
            lijst_rondsturen()
    elif not lobby:
        return

    # In een lobby
    elif soort == "weg":
        verlaat(s)
        s.stuur({"t": "menu"})
        lijst_rondsturen()
    elif soort == "team" and lobby.fase == "lobby":
        ander = 1 - s.team
        if len(lobby.in_team(ander, True)) < spel.PER_TEAM:
            s.team = s.thuis = ander
            lobby.bots_bijwerken()
            lobby.stuur_lobby()
        else:
            s.stuur({"t": "fout", "tekst": "Dat team is vol."})
    elif soort == "opties" and s.id == lobby.host and lobby.fase == "lobby":
        lobby.doel = max(5, min(100, int(m.get("doel", lobby.doel))))
        lobby.minuten = max(1, min(20, int(m.get("minuten", lobby.minuten))))
        if m.get("modus") in spel.MODI and m["modus"] != lobby.modus:
            lobby.modus = m["modus"]
            lobby.minuten = spel.STANDAARD_MINUTEN[lobby.modus]
            if bool(lobby.wereld.zombies) != (lobby.modus == "zombies"):       # Zombies heeft eigen maps
                lobby.wereld = wereld.WERELDEN["ziekenhuis" if lobby.modus == "zombies" else "haven"]
        if (m.get("kaart") in wereld.WERELDEN
                and bool(wereld.WERELDEN[m["kaart"]].zombies) == (lobby.modus == "zombies")):
            lobby.wereld = wereld.WERELDEN[m["kaart"]]
        if m.get("rondes") in (2, 4, 6):
            lobby.rondes = m["rondes"]
        if m.get("niveau") in spel.bots.NIVEAUS:
            lobby.niveau = m["niveau"]
        lobby.bots_bijwerken()
        lobby.stuur_lobby()
        lijst_rondsturen()
    elif soort == "bots" and s.id == lobby.host and lobby.fase == "lobby":
        if m.get("team") in (0, 1) and m.get("erbij") in (1, -1):
            lobby.kies_bots(m["team"], m["erbij"])
    elif soort == "start" and s.id == lobby.host:
        fout = lobby.start()
        if fout:
            s.stuur({"t": "fout", "tekst": fout})
        lijst_rondsturen()

    # Tijdens het potje
    elif soort == "s":
        lobby.beweeg(s, m, nu)
    elif soort == "f":
        lobby.schiet_bericht(s, m, nu)
    elif soort == "r":
        lobby.herlaad(s, nu)
    elif soort == "w":
        lobby.wissel(s, m.get("h"))
    elif soort == "g":
        lobby.gooi(s, m, nu)
    elif soort == "streak":
        lobby.gebruik_streak(s, m.get("s"), nu)
    elif soort == "d":
        lobby.vlieg(s, m, nu)

    # Alleen in Zombies: kopen, dichttimmeren en helpen
    elif soort == "gebruik" and lobby.zombiepot:
        lobby.zombiepot.gebruik(s, m.get("aan"), nu)

    # Alleen voor props in Prophunt
    elif soort == "prop":
        lobby.verander_prop(s, m.get("prop"))
    elif soort == "vast":
        lobby.zet_vast(s, m.get("aan"))
    elif soort == "fluit":
        lobby.fluit(s, nu)


async def websocket(request):
    ws = web.WebSocketResponse(heartbeat=20, max_msg_size=4096)
    await ws.prepare(request)
    rij = asyncio.Queue()

    def stuur(bericht):
        if rij.qsize() > 300:          # veel te trage verbinding: verbreken
            asyncio.ensure_future(ws.close())
            return
        tekst = bericht if isinstance(bericht, str) else json.dumps(bericht, separators=(",", ":"))
        # Loopt iemand achter? Sla dan standen over, maar nooit belangrijke berichten.
        if rij.qsize() > 10 and tekst.startswith('{"t":"snap"'):
            return
        rij.put_nowait(tekst)

    async def schrijver():
        with contextlib.suppress(ConnectionError, RuntimeError):
            while True:
                await ws.send_str(await rij.get())

    sid = f"s{random.randrange(16 ** 8):08x}"
    speler = spel.Speler(sid, "Speler", stuur)
    verbindingen[sid] = speler
    taak = asyncio.create_task(schrijver())
    stuur({"t": "welkom", "id": sid, "config": spel.CONFIG, "kaarten": wereld.VOOR_BROWSER,
           "link": publieke_link, "max": spel.MAX_SPELERS})
    stuur(lobby_lijst())
    budget, laatst = 200.0, time.perf_counter()
    try:
        async for bericht in ws:
            if bericht.type != WSMsgType.TEXT:
                continue
            nu = time.perf_counter()
            budget = min(200.0, budget + (nu - laatst) * 120)      # max. 120 berichten per seconde
            laatst = nu
            if budget < 1:
                continue
            budget -= 1
            try:
                data = json.loads(bericht.data)
                if isinstance(data, dict):
                    verwerk(speler, data)
            except (ValueError, TypeError, KeyError, OverflowError, RecursionError):
                pass                                               # onzin-bericht: negeren
    finally:
        taak.cancel()
        verbindingen.pop(sid, None)
        verlaat(speler)
        lijst_rondsturen()
    return ws


async def spel_lus(app):
    """Het hart van het spel: 30 keer per seconde alle potjes een stap verder."""
    laatst = time.perf_counter()
    volgende = laatst
    while True:
        nu = time.perf_counter()
        dt, laatst = min(0.1, nu - laatst), nu
        for lobby in list(lobbys.values()):
            fase = lobby.fase
            try:
                lobby.stap(dt, nu)
            except Exception as fout:                 # één kapot potje mag de rest niet stoppen
                print("Fout in lobby", lobby.code, repr(fout))
            if lobby.fase != fase:
                lijst_rondsturen()
        volgende = max(volgende + TIK, time.perf_counter() - TIK)
        await asyncio.sleep(max(0, volgende - time.perf_counter()))


def zoek_cloudflared():
    kandidaten = [shutil.which("cloudflared"), MAP / "cloudflared.exe"]
    for sleutel in ("ProgramFiles(x86)", "ProgramFiles"):
        if os.environ.get(sleutel):
            kandidaten.append(Path(os.environ[sleutel]) / "cloudflared" / "cloudflared.exe")
    if os.environ.get("LOCALAPPDATA"):
        kandidaten.append(Path(os.environ["LOCALAPPDATA"]) / "Microsoft/WinGet/Links/cloudflared.exe")
    return next((str(k) for k in kandidaten if k and Path(k).exists()), None)


async def tunnel(poort):
    """Start cloudflared: die geeft een tijdelijke link die overal ter wereld werkt."""
    global publieke_link
    programma = zoek_cloudflared()
    if not programma:
        print("\n  cloudflared is niet gevonden, dus er is geen online link.")
        print("  Installeer het met:  winget install --id Cloudflare.cloudflared\n")
        return
    print("  Online link maken, even geduld...")
    proces = await asyncio.create_subprocess_exec(
        programma, "tunnel", "--no-autoupdate", "--url", f"http://localhost:{poort}",
        stdout=asyncio.subprocess.DEVNULL, stderr=asyncio.subprocess.PIPE)
    try:
        async for regel in proces.stderr:
            gevonden = re.search(r"https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com", regel.decode(errors="ignore"))
            if gevonden and not publieke_link:
                publieke_link = gevonden.group()
                print("\n  ==========================================================")
                print("   STUUR DEZE LINK NAAR JE VRIENDEN:")
                print("  ", publieke_link)
                print("  ==========================================================\n")
                for s in verbindingen.values():
                    s.stuur({"t": "link", "link": publieke_link})
        print("  De online link is gestopt. Start het spel opnieuw voor een nieuwe link.")
        publieke_link = ""
    finally:
        if proces.returncode is None:
            proces.terminate()


def eigen_ip():
    with contextlib.suppress(OSError), socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        s.connect(("192.0.2.1", 9))        # verstuurt niets, zoekt alleen het juiste adres op
        return s.getsockname()[0]
    return "127.0.0.1"


@web.middleware
async def geen_cache(request, handler):
    antwoord = await handler(request)
    if not isinstance(antwoord, web.WebSocketResponse):
        antwoord.headers["Cache-Control"] = "no-cache"
        if request.path.endswith(".js"):       # sommige Windows-pc's geven .js een verkeerd type
            antwoord.content_type = "text/javascript"
    return antwoord


def main():
    opties = argparse.ArgumentParser()
    opties.add_argument("--online", action="store_true", help="maak een link voor vrienden op afstand")
    opties.add_argument("--poort", type=int, default=int(os.environ.get("PORT", 8080)))
    opties = opties.parse_args()

    app = web.Application(middlewares=[geen_cache])

    async def index(_):
        return web.FileResponse(MAP / "static" / "index.html")

    async def achtergrond(app):
        taken = [asyncio.create_task(spel_lus(app))]
        if opties.online:
            taken.append(asyncio.create_task(tunnel(opties.poort)))
        yield
        for taak in taken:
            taak.cancel()
        await asyncio.gather(*taken, return_exceptions=True)

    app.router.add_get("/", index)
    app.router.add_get("/ws", websocket)
    app.router.add_static("/static", MAP / "static")
    app.cleanup_ctx.append(achtergrond)
    print("\n  CALL OF SCHIET draait!")
    print(f"  Jij speelt op:            http://localhost:{opties.poort}")
    print(f"  Vrienden op jouw wifi:    http://{eigen_ip()}:{opties.poort}")
    print("  Stoppen: druk op Ctrl+C of sluit dit venster.\n")
    web.run_app(app, port=opties.poort, print=None, shutdown_timeout=1)


if __name__ == "__main__":
    main()
