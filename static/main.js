// Call of Schiet: menu, besturing en tekenen. De server (spel.py) bepaalt wie wie raakt.
import * as THREE from "./lib/three.module.js";
import { bouwWereld, maakLucht, maakWapen, maakDrone, maakClaymore, maakPoppetje, camoMateriaal, naamplaat, TEAMKLEUR } from "./modellen.js";
import { maakProp } from "./props.js";
import { maakZombies } from "./zombies.js";
import * as geluid from "./geluid.js";

const $ = (id) => document.getElementById(id);
const el = (soort, tekst = "", klas = "") => { const e = document.createElement(soort); e.textContent = tekst; if (klas) e.className = klas; return e; };
const bewaar = (k, v) => { try { localStorage.setItem("cos_" + k, v); } catch {} };
const lees = (k, anders) => { try { return localStorage.getItem("cos_" + k) ?? anders; } catch { return anders; } };
const klem = (v, a, b) => Math.max(a, Math.min(b, v));

let ws, ikId, config, kaarten = null, kaartId = "", blokken = [], dozen = [], wapenLijst = [], lobby = null, deelLink = "", maxSpelers = 8;
const mijn = { wapen: lees("wapen", "vk7"), pistool: lees("pistool", "p9"), werp: lees("werp", "granaat"), skin: lees("skin", "jungle"), perk: lees("perk", "handen") };
let opzetKeuze = {};                 // per wapen: { vizier, extra: [...] }, zo onthoudt elk wapen zijn eigen opzetstukken
try { opzetKeuze = JSON.parse(lees("opzet", "{}")) || {}; } catch {}
let inPotje = false;

// ==================== 3D-beeld ====================
await Promise.allSettled([document.fonts.load("800 40px Stencil"), document.fonts.load("700 30px Barlow")]);
const renderer = new THREE.WebGLRenderer({ canvas: $("beeld"), antialias: true, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true;
renderer.autoClear = false;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(80, 1, 0.05, 900);
camera.rotation.order = "YXZ";
const lucht = maakLucht(scene);
const hemel = new THREE.HemisphereLight(0xcfe6ea, 0x8a7a5e, 1.7); scene.add(hemel);
const zon = new THREE.DirectionalLight(0xffe0ae, 3.1);
zon.position.set(-22, 34, 18); zon.castShadow = true; zon.shadow.mapSize.set(2048, 2048);
Object.assign(zon.shadow.camera, { left: -31, right: 31, top: 25, bottom: -25, near: 5, far: 85 });
zon.shadow.bias = -0.0004; zon.shadow.normalBias = 0.03; scene.add(zon);
// Je eigen wapen heeft een eigen scène, zodat het nooit door een muur steekt.
const handScene = new THREE.Scene(), handCam = new THREE.PerspectiveCamera(55, 1, 0.01, 10);
handScene.add(new THREE.HemisphereLight(0xe2f0f0, 0x7a6b52, 2.3));
const handZon = new THREE.DirectionalLight(0xffe6bd, 2.6); handZon.position.set(-2, 3, 1.5); handScene.add(handZon);
const hand = new THREE.Group(); handScene.add(hand);
const flitsLamp = new THREE.PointLight(0xffb45a, 0, 9); scene.add(flitsLamp);

// Telefoon of tablet? Dan verschijnen er knoppen op het scherm. Bij een laptop met
// aanraakscherm telt wat je het laatst gebruikte: je vinger of je muis.
let wereld = null;                  // de map die nu in beeld is
let aanraak = matchMedia("(pointer: coarse)").matches;
let pad = false;                    // speel je nu met een controller?
const inst = { gevoelig: +lees("gevoelig", 1), padgevoel: +lees("padgevoel", 1), volume: +lees("volume", 0.6), fov: +lees("fov", 80), mooi: lees("mooi", aanraak ? "0" : "1") === "1" };
// Op een breed telefoonscherm zou het beeld te ver uitrekken; daarom begrenzen we de kijkhoek.
const basisFov = () => (camera.aspect > 1.78 ? 2 * Math.atan(Math.tan(inst.fov * Math.PI / 360) * 1.78 / camera.aspect) * 180 / Math.PI : inst.fov);
function maat() {
  const b = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio, inst.mooi ? 1.5 : aanraak ? 1.25 : 1));
  renderer.setSize(b, h, false);
  camera.aspect = handCam.aspect = b / h; camera.updateProjectionMatrix(); handCam.updateProjectionMatrix();
}
addEventListener("resize", maat);
function pasInstToe() {
  geluid.zetVolume(inst.volume);
  zon.castShadow = inst.mooi && !wereld?.userData.binnen;
  maat();
}
for (const id of ["gevoelig", "padgevoel", "volume", "fov"]) { $(id).value = inst[id]; $(id).oninput = () => { inst[id] = +$(id).value; bewaar(id, inst[id]); pasInstToe(); }; }
$("mooi").checked = inst.mooi; $("mooi").onchange = () => { inst.mooi = $("mooi").checked; bewaar("mooi", inst.mooi ? "1" : "0"); pasInstToe(); };
pasInstToe();

// ---------- opzetstukken (zelfde regels als geldige_opzet en met_opzet in spel.py) ----------
const opzetSleutel = (o) => (o ? `${o.vizier}+${o.extra}` : "");
const pastOp = (id, o) => !config.wapens[id].niet?.includes(o);
function opzetVan(id) {             // wat jij voor dit wapen koos
  const k = opzetKeuze[id] ?? {}, extra = Array.isArray(k.extra) ? k.extra : [];
  return { vizier: config.wapens[id].groep === "sniper" ? null : config.vizieren[k.vizier] ? k.vizier : "1x", extra: Object.keys(config.opzetstukken).filter((o) => extra.includes(o) && pastOp(id, o)).slice(0, config.max_opzet) };
}
const wapenMet = {};
function metOpzet(id, opzet) {      // de eigenschappen van een wapen met zijn opzetstukken
  return (wapenMet[id + opzetSleutel(opzet)] ??= (() => {
    const w = { richt_traag: 0.4, ...config.wapens[id] }, z = config.vizieren[opzet?.vizier]?.zoom ?? 1;
    w.zoom = z > 1 ? w.zoom * z : 1 + (w.zoom - 1) * z;        // 1x is de gewone zoom van het wapen, 0,5x de helft daarvan
    for (const o of opzet?.extra ?? []) {
      const s = config.opzetstukken[o];
      w.magazijn = Math.ceil(w.magazijn * (s.magazijn ?? 1)); w.terugslag *= s.terugslag ?? 1; w.richt_traag = s.richt_traag ?? w.richt_traag;
      if (s.gedempt) w.gedempt = w.demper = true;             // demper: opgezet, dus het geluid moet zachter
    }
    return w;
  })());
}

const wapenModel = {}, wapenPlaatje = {}, skinPlaatje = {};
let foto = null;
function wapenFoto(id, opzet) {     // plaatje van een wapen met zijn opzetstukken, voor het menu
  const sleutel = id + opzetSleutel(opzet); if (wapenPlaatje[sleutel]) return wapenPlaatje[sleutel];
  if (!foto) {
    const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), s = new THREE.Scene(); r.setSize(420, 170);
    s.add(new THREE.HemisphereLight(0xffffff, 0x99aaaa, 3.4)); const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(3, 4, 1); s.add(l);
    foto = { r, s, c: new THREE.PerspectiveCamera(20, 420 / 170, 0.1, 20) };
  }
  const { r, s, c } = foto, w = maakWapen(id, opzet); s.add(w);
  const doos = new THREE.Box3().setFromObject(w), m = doos.getCenter(new THREE.Vector3()), g = doos.getSize(new THREE.Vector3());
  const ver = Math.max(g.z / 2 / Math.tan(0.41), g.y / 2 / Math.tan(0.16)) * 1.08;
  c.position.set(m.x + ver, m.y + ver * 0.12, m.z + ver * 0.12); c.lookAt(m); r.render(s, c); s.remove(w);
  w.traverse((o) => o.geometry?.dispose());
  return (wapenPlaatje[sleutel] = r.domElement.toDataURL());
}
function maakPlaatjes() {
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setSize(200, 220);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(20, 200 / 220, 0.1, 20);
  s.add(new THREE.HemisphereLight(0xffffff, 0x99aaaa, 3.4)); const l = new THREE.DirectionalLight(0xffffff, 3); l.position.set(3, 4, 1); s.add(l);
  for (const [id, skin] of Object.entries(config.skins)) {
    const p = maakPoppetje(0, id, skin); p.userData.greep.add(maakWapen("vk7")); s.add(p);
    c.position.set(-1.9, 1.75, -3.6); c.lookAt(0, 1.22, -0.05); r.render(s, c); skinPlaatje[id] = r.domElement.toDataURL(); s.remove(p);
  }
  r.dispose(); r.forceContextLoss();
}

// ---------- maps ----------
const werelden = {}, propPlaatje = {};
let kaartBasis = null;
const alsDoos = ([x, y, z, b, h, d]) => [x - b / 2, y, z - d / 2, x + b / 2, y + h, z + d / 2];
function zetDozen() { dozen = [...blokken, ...zombie.dichteDeuren()].map(alsDoos); }      // alles waar je tegenaan botst, ook dichte deuren
function kiesKaart(id) {
  if (id === kaartId || !kaarten[id]) return;
  kaartId = id; const k = kaarten[id]; blokken = k.blokken;
  zetDozen();
  if (wereld) scene.remove(wereld);
  wereld = werelden[id] ??= bouwWereld(id, k); scene.add(wereld);
  const u = wereld.userData, [hx, hz] = k.half; hemel.intensity = u.lucht; zon.intensity = u.zon; scene.fog.color.set(u.mist); [scene.fog.near, scene.fog.far] = u.zicht ?? [45, 230];
  lucht.material.color.set(u.nacht ? 0x18242f : 0xffffff); hemel.color.set(u.nacht ? 0x8fb0c8 : 0xcfe6ea); hemel.groundColor.set(u.nacht ? 0x3c4448 : 0x8a7a5e); zon.color.set(u.nacht ? 0x9fc0e0 : 0xffe0ae);
  Object.assign(zon.shadow.camera, { left: -hx - 7, right: hx + 7, top: hz + 9, bottom: -hz - 9, near: 1, far: 60 + hx * 2 }); zon.shadow.camera.updateProjectionMatrix();
  zon.position.set(-22, 34, 18).multiplyScalar(hx > 30 ? 1.6 : 1);
  pasInstToe(); tekenKaart(); propBalk = "";
}
function maakPropPlaatjes(id) {     // kleine foto's van de 10 props, voor de keuzebalk
  if (propPlaatje[id]) return propPlaatje[id];
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }), uit = {}; r.setSize(128, 128);
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(24, 1, 0.1, 30);
  s.add(new THREE.HemisphereLight(0xffffff, 0x99aaaa, 3)); const l = new THREE.DirectionalLight(0xffffff, 2.6); l.position.set(-2, 4, -3); s.add(l);
  for (const [p, { maat: [b, h, d] }] of Object.entries(kaarten[id].props)) {
    const m = maakProp(p), ver = Math.hypot(b, h, d) / 2 / Math.sin(0.2); s.add(m); c.position.set(-ver * 0.5, h / 2 + ver * 0.35, -ver * 0.8); c.lookAt(0, h / 2, 0); r.render(s, c); uit[p] = r.domElement.toDataURL(); s.remove(m);
  }
  r.dispose(); r.forceContextLoss(); return (propPlaatje[id] = uit);
}

// ==================== verbinding ====================
const stuur = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
let klokVerschil = null;            // servertijd - eigen tijd
const nu = () => performance.now() / 1000;
const serverNu = () => nu() + (klokVerschil ?? 0);

function verbind() {
  $("weg").hidden = true;
  klokVerschil = null;
  ws = new WebSocket(`${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws`);
  ws.onmessage = (e) => { const m = JSON.parse(e.data); ontvang[m.t]?.(m); };
  ws.onclose = () => { stopPotje(); lobby = null; document.exitPointerLock?.(); toon("menu"); $("weg").hidden = false; };
}
$("opnieuw").onclick = verbind;
setInterval(() => stuur({ t: "ping", c: nu() }), 2000);

const ontvang = {
  welkom(m) {
    ikId = m.id; config = m.config; maxSpelers = m.max; deelLink = m.link;
    if (!kaarten) {
      kaarten = m.kaarten; wapenLijst = Object.keys(config.wapens); kiesKaart("haven"); maakPlaatjes();
    }
    if (!config.wapens[mijn.wapen] || isPistool(mijn.wapen)) mijn.wapen = "vk7";
    if (!isPistool(mijn.pistool)) mijn.pistool = "p9";
    if (!config.werpwapens[mijn.werp]) mijn.werp = "granaat";
    if (!config.skins[mijn.skin]) mijn.skin = "jungle";
    if (!config.perks[mijn.perk]) mijn.perk = "handen";
    bouwKeuzes(); kiesUitrusting(); stuur({ t: "naam", naam: mijnNaam() }); stuur({ t: "ping", c: nu() });
    const code = new URLSearchParams(location.search).get("lobby");
    if (code) {
      $("code").value = code.slice(0, 4).toUpperCase();
      if (lees("naam", "")) doeMee(code); else { meld("Typ je naam en klik op Meedoen."); $("naam").focus(); }
      history.replaceState(null, "", "/");
    }
  },
  pong(m) {
    const reis = nu() - m.c, v = m.n + reis / 2 - nu();
    if (klokVerschil === null || Math.abs(v - klokVerschil) > 0.5) klokVerschil = v; else klokVerschil += (v - klokVerschil) * 0.15;
  },
  link(m) { deelLink = m.link; if (lobby) tekenLobby(); },
  fout: (m) => meld(m.tekst),
  menu() { stopPotje(); lobby = null; toon("menu"); },
  lobbys(m) {
    $("lijst").replaceChildren(...m.lijst.map((l) => {
      const b = el("button"); b.append(el("span", l.naam), el("span", `${MODUSNAAM[l.modus]}, ${kaarten[l.kaart].naam}, ${l.spelers}/${l.max}${l.fase === "lobby" ? "" : ", bezig"}`));
      b.disabled = l.spelers >= l.max; b.onclick = () => doeMee(l.code); return b;
    }));
    if (!m.lijst.length) $("lijst").append(el("p", "Nog geen open lobby's. Maak er zelf een!"));
  },
  lobby(m) {
    const vorig = lobby, wasTeam = mijnTeam(); lobby = m; document.body.classList.toggle("ffa", eenBord()); kiesKaart(m.kaart); if (m.modus === "prophunt") maakPropPlaatjes(m.kaart);
    document.body.classList.toggle("infected", m.modus === "infected"); $("lobby").classList.toggle("infected", m.modus === "infected"); $("lobby").classList.toggle("ffa", eenBord());
    if (inPotje && infected() && m.fase === "bezig" && vorig) {
      if (m.score[0] === 1 && vorig.score[0] > 1) kortTekst("Laatste overlever!", m.spelers.find((s) => s.team === 0)?.id === ikId ? "Dat ben jij. Houd vol!" : "");
      else if (mijnTeam() === 1 && wasTeam === 0 && ik.wapens[0] !== "mes") kortTekst("Je bent nu besmet", "Maak de overlevers ook besmet met je mes.");
    }
    if (m.fase === "lobby") { if (inPotje) stopPotje(); toon("lobby"); }
    tekenLobby(); if (inPotje) { tekenStand(); poppetjesBijwerken(); }
  },
  start() { startPotje(); },
  spawn(m) {
    Object.assign(ik, { x: m.x, y: m.y, z: m.z, yaw: m.yaw, pitch: 0, vx: 0, vy: 0, vz: 0, leeft: true, hp: 100, levenNr: m.leven, hand: 0, herlaad: 0, wapens: m.wapens, granaten: m.granaten, werp: m.werp, perk: m.perk, opzet: m.opzet, blindTot: 0, wissel: nu(), bukt: false, stapY: 0, volgende: 0, terug: 0, hitte: 0, zoom: 1, zoomNu: 1, neer: 0 });
    ik.munitie = volleMunitie();
    stopDrone(); ik.reeks = 0; if (!metStreaks()) tekenStreaks();      // anders stuurt de server zo je streaks
    zetProp(m.prop, m.wissels); ik.vastgezet = false; ik.fluitTot = 0;
    pakWapen(); $("midden").replaceChildren(); tekenMunitie();
  },
  // ---------- Zombies ----------
  zstaat(m) { if (!inPotje || !zombies()) return; zombie.zetStaat(m, config); zetDozen(); },
  zstand(m) {
    if (!zombies()) return; ik.zstand = m; for (const [id, , , , neer, kills] of m.s) { const s = speler(id); if (s) { s.k = kills; s.d = neer; } }
    ik.zperks = m.s.find(([id]) => id === ikId)?.[3] ?? []; lobby.score = [m.ronde, m.rest]; tekenStand();
  },
  zaanbod(m) { ik.aanbod = m.a; tekenAanbod(); },
  zbezig(m) { $("zbalk").hidden = !m.k; $("zbalk").firstChild.style.width = m.k * 100 + "%"; },
  zfout(m) { geluid.mis(); meld(m.tekst); },
  zgranaten(m) { ik.granaten = m.aantal; tekenMunitie(); },
  zwapens(m) { ik.wapens = m.wapens; ik.munitie = m.munitie; ik.granaten = m.granaten; ik.hand = m.hand; ik.herlaad = 0; ik.wissel = nu(); pakWapen(); tekenMunitie(); geluid.wissel(); },
  zneer(m) { ik.neer = nu() + m.duur; ik.zelf = m.zelf; ik.hp = 0; ik.richt = 0; ik.bukt = false; geluid.besmet(); },
  zop() { ik.neer = 0; ik.hp = 100; kortTekst("Je staat weer!"); },
  zdoodjij() { ik.neer = 0; ik.leeft = false; laatLos(); kortTekst("Je bent dood", "Je kijkt mee en doet volgende ronde weer mee."); },
  zdood(m) { if (inPotje) zombie.dood(m.id, m.hoofd); },
  zmeld(m) {
    if (!inPotje || !zombies()) return; const naam = speler(m.id)?.naam ?? "Iemand", mij = m.id === ikId;
    if (m.soort === "ronde") { geluid.ronde(); if (ik.leeft && !ik.neer) kortTekst(`Ronde ${m.ronde}`, m.ronde === 1 ? "Versla ze, verdien goud en houd de ramen dicht." : ""); }
    if (m.soort === "ronde_klaar") geluid.rondeKlaar();
    if (m.soort === "sloop" || m.soort === "bouw") { const [x, z] = zombie.raam(m.raam); geluid.plank(...waar([x, 1.5, z]), m.soort === "sloop"); }
    if (m.soort === "koop" && mij) geluid.koop();
    if (m.soort === "neer" && !mij) { kortTekst(`${naam} ligt neer!`, "Ga ernaartoe en help."); geluid.besmet(); }
    if (m.soort === "dood" && !mij) kortTekst(`${naam} is dood`, "Volgende ronde doet die weer mee.");
    if (m.soort === "kabouter") kortTekst("De kabouter!", "De mystery box is verhuisd. Het goud is teruggegeven.");
    if (m.soort === "bonus") { geluid.bonus(); if (m.wat === "knal") { ik.schud = 1; geluid.boem(4, 0); flitsKracht = 9; } if (ik.leeft && !ik.neer) kortTekst(config.zombies.bonussen[m.wat].naam + "!", { kogels: "Al je wapens zijn weer vol.", klap: "30 seconden is elke treffer raak genoeg.", goud: "30 seconden twee keer zoveel goud.", knal: "Alle zombies zijn weg. 400 goud erbij." }[m.wat]); }
  },
  trede(m) {        // Gun Game: kill gemaakt, dus een nieuw wapen
    if (!m.leeft) return;      // dood? dan krijg je het bij je volgende leven
    ik.wapens = m.wapens; ik.munitie = volleMunitie(); neemWapen(0); geluid.wissel(); tekenStand();
    const n = mijnTrede(); kortTekst(wapen().naam, n === gunLijst().length - 1 ? "Je laatste wapen. Eén kill met het mes en je wint!" : `Wapen ${n + 1} van ${gunLijst().length}`);
  },
  opzet(m) { const s = speler(m.id); if (s) s.opzet = m.opzet; },      // wat er op het wapen van een andere speler zit
  prop(m) { zetProp(m.prop, m.wissels); tekenMunitie(); geluid.wissel(); },
  fluit(m) {
    if (!inPotje) return; const [a, pan] = waar(m.p); geluid.fluitje(a, pan);      // alleen te horen, niet op de minimap
  },
  ronde(m) {
    fase = "wissel"; laatLos(); clearTimeout(kortTimer);
    middenTekst(m.props ? "De props winnen deze ronde!" : "Alle props zijn gevonden!", "Zo wisselen de teams van rol."); geluid.kill(); tekenStand();
  },
  terug(m) { ik.x = m.x; ik.y = m.y; ik.z = m.z; ik.vy = 0; },
  munitie(m) { ik.munitie = m.m; tekenMunitie(); },
  wapen_erbij(m) {
    ik.wapens.push(m.w); ik.munitie.push(m.m);
    if (m.pak) { neemWapen(ik.wapens.length - 1); if (m.w === "mes") kortTekst("Je kogels zijn op", "Je hebt nu een mes. Ga dichtbij staan en steek."); }
    tekenStreaks();
  },
  wapen_weg(m) { ik.wapens.pop(); ik.munitie.pop(); neemWapen(m.hand); tekenStreaks(); },
  streaks(m) {      // wat je verdiend hebt, en hoe ver je bent
    ik.reeks = m.reeks; ik.streaks = m.heb;
    for (const id of m.nieuw) {
      const s = config.streaks[id]; geluid.streak(); if (!ik.drone) kortTekst(`${s.kills} kills: ${s.naam}!`, streakTip(id));
    }
    tekenStreaks();
  },
  uav(m) { ik.uavTot = Math.max(nu(), ik.uavTot || 0) + m.duur; geluid.wissel(); tekenStreaks(); },      // twee achter elkaar? Dan duurt hij langer
  granaten(m) { ik.granaten = m.aantal; ik.wissel = nu() + 0.25; geluid.klik(); tekenMunitie(); },      // je claymore staat
  claymores(m) { zetClaymores(m.c); },
  rook(m) { zetRook(m.r); },
  claymore_klik(m) { if (inPotje) geluid.claymore(...waar(m.p)); },
  drone(m) { beginDrone(m); },
  drone_terug(m) { if (ik.drone) [ik.drone.x, ik.drone.y, ik.drone.z] = m.p; },
  drone_weg() { stopDrone(); },
  snap(m) {
    if (!inPotje) return;
    if (klokVerschil === null) klokVerschil = m.n - nu();
    if (m.z) zombie.snap(m.n, m.z);
    snaps.push(m); if (snaps.length > 40) snaps.shift();
    const zelf = m.p.find((p) => p[0] === ikId);
    if (zelf) { ik.hp = zelf[7]; ik.schild = zelf[10]; }
    if (fase === "aftellen" || m.fase === "aftellen") {
      const s = Math.ceil(m.over);
      if (m.fase === "aftellen" && s !== vorigeTel) { vorigeTel = s; middenTekst(String(s), !lobby ? "" : infected() ? "Zo wordt één van jullie besmet..." : prophunt() ? (isProp(speler(ikId)) ? "Jij bent een prop. Verstop je zo!" : "Jij bent een hunter. Zoek straks de props!") : zombies() ? "Overleef samen zo veel mogelijk rondes." : gungame() ? `Iedereen tegen iedereen. ${gunLijst().length} wapens, met elk één kill.` : `${teamNaam(mijnTeam())}, versla ${teamNaam(1 - mijnTeam()).toLowerCase()}!`); geluid.tel(false); }
      if (m.fase === "bezig") { middenTekst(zombies() ? "Ze komen eraan..." : infected() ? "Overleef!" : prophunt() ? (ik.prop ? "Verstop je!" : "") : "Vechten!"); geluid.tel(true); setTimeout(() => { if (ik.leeft && fase === "bezig") $("midden").replaceChildren(); }, 900); }
    }
    if (ik.verstop > 0 && !m.verstop && m.fase === "bezig" && fase === "bezig") { kortTekst(ik.prop ? "De hunters komen!" : "Zoek de props!", ik.prop ? "Blijf stil staan, of lok ze met een fluitje." : "Schiet op alles wat verdacht is."); geluid.tel(true); }
    ik.verstop = m.verstop; if (prophunt() && ik.propsOver !== m.props) { ik.propsOver = m.props; tekenStand(); }
    fase = m.fase;
    const t = Math.ceil(m.verstop || m.over); $("klok").textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, "0")}`;
  },
  schot(m) {
    if (!inPotje) return;
    const p = poppen[m.id];
    const a = new THREE.Vector3(...m.o);
    if (p) { if (!m.stil) p.laatsteSchot = nu(); const w = p.groep.userData.wapen; if (w) w.localToWorld(a.set(0, 0.02, w.userData.mond)); }
    const verborgen = m.stil && !(p?.vriend);        // met een demper zien vijanden je kogels niet vliegen, alleen waar ze inslaan
    for (const e of m.e) spoor(a, new THREE.Vector3(...e), verborgen);
    if (m.e.length && !m.stil) flits(a);
    const [afstand, pan] = waar(m.o); geluid.schot(m.w, afstand, pan, m.stil && !config.wapens[m.w].gedempt);      // de Fret en de Uil klinken van zichzelf al zacht
  },
  raak(m) {
    const k = $("raakkruis"); k.className = m.dood ? "dood" : ""; k.getAnimations().forEach((a) => a.cancel());
    k.animate([{ opacity: 1, scale: m.dood ? 1.5 : 1.1 }, { opacity: 0, scale: 1 }], { duration: m.dood ? 480 : 240 });
    m.dood ? geluid.kill() : geluid.raak(m.hoofd);
    if (m.goud) { $("zplus").textContent = `+${m.goud}`; $("zplus").animate([{ opacity: 1, translate: "0 0" }, { opacity: 0, translate: "0 -26px" }], 700); if (!m.dood) return; }
    if (m.goud) { $("punten").textContent = `${m.hoofd ? "Headshot! " : ""}+${m.goud} goud`; $("punten").animate([{ opacity: 1 }, { opacity: 1, offset: 0.6 }, { opacity: 0 }], 900); return; }
    if (m.dood) { $("punten").textContent = m.hoofd ? "Headshot! +1" : "Uitgeschakeld +1"; $("punten").animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 1500); }
  },
  au(m) {
    ik.hp = m.hp; ik.pijn = 1; geluid.au();
    const hoek = Math.atan2(-(m.van[0] - ik.x), -(m.van[1] - ik.z));
    if (Math.hypot(m.van[0] - ik.x, m.van[1] - ik.z) > 0.5) { ik.vanHoek = hoek; ik.vanTijd = nu(); }
  },
  kill(m) {
    if (!lobby) return;
    lobby.score = m.score;
    for (const s of lobby.spelers) if (m.stand[s.id]) [s.k, s.d, s.n] = m.stand[s.id];
    const dader = speler(m.dader), dood = speler(m.dood);
    if (dader && dood) {
      const r = el("div"), w = eigenNaam(m.w) ?? config.wapens[m.w].naam;
      if (dader.id === ikId || dood.id === ikId) r.className = "mij";
      if (dader !== dood) r.append(el("b", dader.naam, "t" + kleurTeam(dader)));
      r.append(el("span", `[${w}${m.hoofd ? ", headshot" : ""}]`), el("b", dood.naam, "t" + kleurTeam(dood)));
      $("feed").append(r); if ($("feed").children.length > 5) $("feed").firstChild.remove(); setTimeout(() => r.remove(), 5500);
    }
    if (m.dood === ikId) { stopDrone(); ik.reeks = 0; tekenStreaks(); }
    if (m.dood === ikId && prophunt()) { ik.leeft = false; laatLos(); kortTekst("Gevonden!", "Je kijkt mee tot de volgende ronde."); }
    else if (m.dood === ikId) {
      ik.leeft = false; ik.doodTot = nu() + m.wacht; ik.doodDoor = dader && dader.id !== ikId ? `${dader.naam} schakelde je uit` : `Dat was je eigen ${eigenNaam(m.w) ?? "granaat"}`; ik.richt = 0; toetsen.muis = toetsen.richt = false;
    }
    tekenStand();
  },
  blind(m) { ik.blindTot = nu() + m.duur; geluid.fluit(m.duur); },
  verblind(m) { $("punten").textContent = m.aantal > 1 ? `${m.aantal} vijanden verblind` : "Vijand verblind"; $("punten").animate([{ opacity: 1 }, { opacity: 1, offset: 0.7 }, { opacity: 0 }], 1500); },
  wapens(m) {      // midden in je leven andere wapens: je bent de eerste besmette
    Object.assign(ik, { wapens: m.wapens, opzet: m.opzet, granaten: m.granaten, werp: m.werp, hand: 0, herlaad: 0, wissel: nu(), hp: 100 });
    ik.munitie = volleMunitie(); pakWapen(); tekenMunitie();
  },
  besmet(m) {
    geluid.besmet(); const mij = m.id === ikId;
    kortTekst(mij ? "Jij bent besmet!" : `${speler(m.id)?.naam ?? "Iemand"} is besmet!`, mij ? "Je hebt een mes. Maak alle overlevers besmet." : "Blijf uit de buurt en blijf leven.");
  },
  boem(m) {
    if (!inPotje) return;
    if (m.soort === "flash") {
      const p = new THREE.Vector3(...m.p), s = new THREE.Sprite(flitsMat); s.position.copy(p); effect(s, 0.18, (k) => s.scale.setScalar(5 - k * 3));
      flitsLamp.position.copy(p); flitsKracht = 9; const [a, pan] = waar(m.p); geluid.flash(a, pan); return;
    }
    const p = new THREE.Vector3(...m.p); ontploffing(p);
    const [a, pan] = waar(m.p); geluid.boem(a, pan); ik.schud = Math.max(ik.schud, klem(1 - a / 16, 0, 1));
  },
  einde(m) {
    fase = "einde"; stopDrone(); laatLos(); $("midden").replaceChildren(); $("classkeuze").close();
    $("bordtitel").textContent = zombies() ? `${lobby.spelers.length > 1 ? "Jullie haalden" : "Je haalde"} ronde ${m.score[0]}` : gungame() ? (m.wie === ikId ? "Gewonnen!" : m.wie ? `${speler(m.wie)?.naam ?? "Iemand"} wint!` : "Gelijkspel!") : infected() ? (m.winnaar ? "Iedereen is besmet!" : "De overlevers winnen!") : m.winnaar < 0 ? "Gelijkspel!" : m.winnaar === mijnTeam() ? "Gewonnen!" : "Verloren...";
    tekenBord(); $("scorebord").hidden = false; $("pauze").hidden = true;
  },
};
const eigenNaam = (w) => (w === "drone" ? "drone" : config.werpwapens[w]?.naam.toLowerCase());      // knallen die geen wapen in je hand zijn
const werpNaam = (meer) => ({ flash: ["Flash", "Flashbangs"], claymore: ["Claymore", "Claymores"], rook: ["Rook", "Rookgranaten"] }[ik.werp] ?? ["Granaat", "Granaten"])[meer ? 1 : 0];
const MODUSNAAM = { tdm: "Team Deathmatch", gungame: "Gun Game", infected: "Infected", prophunt: "Prophunt", zombies: "Zombies" };
const infected = () => lobby?.modus === "infected", prophunt = () => lobby?.modus === "prophunt", gungame = () => lobby?.modus === "gungame", zombies = () => lobby?.modus === "zombies";
const oneindig = () => prophunt() || gungame();               // hier raak je nooit door je kogels heen
const eenBord = () => gungame() || zombies();                 // één tabel op het scorebord
const eenLijst = () => infected() || eenBord();               // geen teams in de lobby
// Gun Game: alle wapens op volgorde (net als GUNGAME in spel.py) en hoe ver iemand is
const gunLijst = () => [...config.gungame_groepen.flatMap((g) => wapenLijst.filter((id) => config.wapens[id].groep === g)), "mes"];
const mijnTrede = () => speler(ikId)?.n ?? 0;
const isVriend = (s) => !gungame() && s.team === mijnTeam();
const kleurTeam = (s) => (gungame() ? (s.id === ikId ? 0 : 1) : s.team);      // in Gun Game is iedereen behalve jij oranje
const isProp = (s) => prophunt() && lobby.fase !== "lobby" && s?.team === lobby.prop_team;
const teamNaam = (t) => (infected() ? ["Overlevers", "Besmet"] : ["Team Blauw", "Team Oranje"])[t];
const teamKleur = (t) => (infected() && t === 1 ? 2 : t);     // besmetten zijn groen
const speler = (id) => lobby?.spelers.find((s) => s.id === id);
const mijnTeam = () => speler(ikId)?.team ?? 0;

// ==================== menu ====================
let meldTimer;
function meld(tekst) { $("melding").textContent = tekst; $("melding").style.opacity = 1; clearTimeout(meldTimer); meldTimer = setTimeout(() => ($("melding").style.opacity = 0), 3500); }
function toon(welk) { $("menu").hidden = welk !== "menu"; $("lobby").hidden = welk !== "lobby"; }
const mijnNaam = () => $("naam").value.trim() || "Speler";
$("naam").value = lees("naam", "");
$("naam").onchange = () => { bewaar("naam", $("naam").value.trim()); stuur({ t: "naam", naam: mijnNaam() }); };
function doeMee(code) { geluid.start(); $("naam").onchange(); stuur({ t: "join", code }); }
$("maak").onclick = () => { geluid.start(); $("naam").onchange(); stuur({ t: "maak", naam: `Lobby van ${mijnNaam()}`, prive: $("prive").checked }); };
$("joinform").onsubmit = (e) => { e.preventDefault(); if ($("code").value.trim()) doeMee($("code").value); };
$("start").onclick = () => { geluid.start(); stuur({ t: "start" }); };
$("anderteam").onclick = () => stuur({ t: "team" });
for (const b of document.querySelectorAll(".verlaat")) b.onclick = () => stuur({ t: "weg" });
const OPTIES = ["modus", "kaart", "rondes", "doel", "minuten", "niveau"];
for (const k of OPTIES) $("o_" + k).onchange = () => { const v = $("o_" + k).value; stuur({ t: "opties", [k]: isNaN(v) ? v : +v }); };
for (const b of document.querySelectorAll(".bots button")) b.onclick = () => stuur({ t: "bots", team: +b.dataset.team, erbij: +b.dataset.erbij });
$("kopieer").onclick = async () => {
  try { await navigator.clipboard.writeText($("link").value); }
  catch { $("link").select(); document.execCommand("copy"); }
  meld("Link gekopieerd. Stuur hem naar je vrienden!");
};
$("andereclass").onclick = $("pauzeclass").onclick = () => { $("classtip").textContent = zombies() ? "In Zombies begin je met een pistool en koop je de rest. Je werpwapen en skin tellen wel." : gungame() ? "In Gun Game krijg je vaste wapens. Alleen je skin telt." : prophunt() ? "In Prophunt doen perks niet mee." : inPotje ? "Je nieuwe class krijg je vanaf je volgende leven." : ""; $("classkeuze").showModal(); };
$("classklaar").onclick = () => $("classkeuze").close();
const isPistool = (id) => config.wapens[id]?.groep === "pistool";
function kiesUitrusting() {
  for (const k in mijn) bewaar(k, mijn[k]);
  bewaar("opzet", JSON.stringify(opzetKeuze));
  stuur({ t: "uitrusting", ...mijn, opzet: { [mijn.wapen]: opzetVan(mijn.wapen), [mijn.pistool]: opzetVan(mijn.pistool) } });
  for (const v of document.querySelectorAll(".opzet")) tekenOpzet(v);
  for (const k of document.querySelectorAll(".kaart:not(.stuk)")) k.setAttribute("aria-pressed", mijn[k.dataset.soort] === k.dataset.id);
  for (const id of [mijn.wapen, mijn.pistool]) for (const p of document.querySelectorAll(`.wapens [data-id="${id}"] img`)) p.src = wapenFoto(id, opzetVan(id));
  for (const t of document.querySelectorAll(".tabs button")) {
    const w = [mijn.wapen, mijn.pistool].find((id) => config.wapens[id].groep === t.dataset.groep);
    t.querySelector("small").textContent = w ? config.wapens[w].naam : "";
  }
}
function keuzeKaart(soort, id, klas, ...inhoud) {
  const b = el("button", "", "kaart " + klas); b.dataset.soort = soort; b.dataset.id = id; b.append(...inhoud);
  b.onclick = () => { mijn[soort] = id; kiesUitrusting(); }; return b;
}
function plaatje(bron, alt) { const i = el("img"); i.src = bron; i.alt = alt; return i; }
function wapenKaart(id) {
  const w = config.wapens[id], balken = el("div", "", "balken");
  for (const [naam, v] of [["Schade", Math.sqrt(w.schade * w.kogels / 176)], ["Tempo", w.rpm / 1050], ["Bereik", Math.sqrt(w.vol_tot / 90)], ["Snelheid", (w.snelheid - 0.75) / 0.37]]) {
    const r = el("div", "", "balk"), s = el("i"); s.style.width = klem(v * 100, 6, 100) + "%"; r.append(el("span", naam), s); balken.append(r);
  }
  return keuzeKaart(isPistool(id) ? "pistool" : "wapen", id, "", plaatje(wapenFoto(id, opzetVan(id)), ""), el("b", w.naam), el("span", w.tekst), balken);
}
// Opzetstukken voor het wapen dat je koos: één vizier en daarnaast maximaal twee stukken.
function tekenOpzet(vak) {
  const id = vak.dataset.groep === "pistool" ? mijn.pistool : mijn.wapen, w = config.wapens[id], nuOp = opzetVan(id);
  if (vak.dataset.wapen !== id) {
    vak.dataset.wapen = id;
    const kies = (o) => { opzetKeuze[id] = { ...opzetVan(id), ...o }; kiesUitrusting(); };
    const stuk = (soort, s, info, klik) => { const b = el("button", "", "kaart werp stuk"); b.dataset.soort = soort; b.dataset.id = s; b.append(el("b", info.naam), el("span", info.tekst)); b.onclick = klik; return b; };
    const viz = el("div"), ext = el("div");
    if (w.groep === "sniper") viz.append(el("p", "Een sniper heeft al een kijker met 1x en 2x."));
    else viz.append(...Object.entries(config.vizieren).map(([v, info]) => stuk("vizier", v, info, () => kies({ vizier: v }))));
    ext.append(...Object.entries(config.opzetstukken).filter(([o]) => pastOp(id, o)).map(([o, info]) => stuk("extra", o, info, () => {
      const { extra } = opzetVan(id);
      if (extra.includes(o)) kies({ extra: extra.filter((e) => e !== o) });
      else if (extra.length >= config.max_opzet) meld(`Je kunt er ${config.max_opzet} kiezen. Zet er eerst een uit.`);
      else kies({ extra: [...extra, o] });
    })));
    const links = el("div"), rechts = el("div"); links.append(el("h3", `Vizier voor de ${w.naam}`), viz); rechts.append(el("h3"), ext); vak.replaceChildren(links, rechts);
  }
  vak.lastChild.firstChild.textContent = `Opzetstukken voor de ${w.naam} (${nuOp.extra.length} van ${config.max_opzet})`;
  for (const k of vak.querySelectorAll(".stuk")) k.setAttribute("aria-pressed", k.dataset.soort === "vizier" ? nuOp.vizier === k.dataset.id : nuOp.extra.includes(k.dataset.id));
}
// Het classmenu staat op twee plekken: in het hoofdmenu en in het venster tijdens een potje.
function bouwKeuzes() {
  for (const plek of document.querySelectorAll(".bouwer")) {
    const tabs = el("div", "", "tabs"), wapens = el("div", "", "wapens"), extra = el("div", "", "extra"), opzet = el("div", "", "opzet");
    const open = (groep) => {
      for (const t of tabs.children) t.setAttribute("aria-selected", t.dataset.groep === groep);
      const ids = wapenLijst.filter((id) => config.wapens[id].groep === groep); wapens.style.setProperty("--n", ids.length);
      wapens.replaceChildren(...ids.map(wapenKaart)); opzet.dataset.groep = groep; kiesUitrusting();
    };
    tabs.setAttribute("role", "tablist");
    for (const [groep, naam] of Object.entries(config.groepen)) { const t = el("button", naam); t.setAttribute("role", "tab"); t.dataset.groep = groep; t.append(el("small")); t.onclick = () => open(groep); tabs.append(t); }
    const vak = (titel, kaarten) => { const v = el("div"), r = el("div"); r.append(...kaarten); v.append(el("h3", titel), r); extra.append(v); };
    vak("Werpwapen", Object.entries(config.werpwapens).map(([id, w]) => keuzeKaart("werp", id, "werp", el("b", w.naam), el("span", `${w.tekst} (${w.aantal}x)`))));
    vak("Perk", Object.entries(config.perks).map(([id, p]) => keuzeKaart("perk", id, "werp", el("b", p.naam), el("span", p.tekst))));
    vak("Skin", Object.entries(config.skins).map(([id, k]) => keuzeKaart("skin", id, "skin", plaatje(skinPlaatje[id], ""), el("span", k.naam))));
    plek.replaceChildren(tabs, wapens, opzet, extra); open(config.wapens[mijn.wapen].groep);
  }
}
let kaartLijst = null;
function tekenLobby() {
  const l = lobby, host = l.host === ikId, lokaal = /^(localhost|127\.|192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(location.hostname);
  $("lobbynaam").textContent = l.naam; $("lobbycode").textContent = l.code;
  $("link").value = `${lokaal && deelLink ? deelLink : location.origin}/?lobby=${l.code}`;
  $("linkuitleg").textContent = !lokaal || deelLink ? "Deze link werkt overal, ook als jullie niet bij elkaar zijn." : "Deze link werkt nu alleen op deze computer. Start het spel met start_online.bat voor vrienden op afstand.";
  for (const t of [0, 1]) {
    const rijen = l.spelers.filter((s) => eenLijst() ? t === 0 : s.team === t).map((s) => {
      const r = el("li", "", s.id === ikId ? "ik" : ""); r.append(el("b", s.naam + (s.id === l.host ? " (host)" : "")), el("span", s.bot ? "bot" : `${eenBord() ? "" : config.wapens[s.uit.wapen].naam + ", "}${config.skins[s.uit.skin].naam}`)); return r;
    });
    while (rijen.length < (eenLijst() ? maxSpelers : maxSpelers / 2)) rijen.push(el("li", "Vrije plek", "leeg"));
    $("team" + t).replaceChildren(...rijen);
  }
  if (kaartLijst !== zombies()) {     // Zombies heeft eigen maps
    kaartLijst = zombies(); $("o_kaart").replaceChildren(...Object.entries(kaarten).filter(([, k]) => !!k.zombies === kaartLijst).map(([id, k]) => { const o = el("option", k.naam); o.value = id; return o; }));
  }
  $("l_minuten").hidden = $("l_niveau").hidden = zombies(); for (const b of document.querySelectorAll(".bots")) b.hidden = zombies();
  for (const k of OPTIES) { $("o_" + k).value = l[k]; $("o_" + k).disabled = !host; }
  $("wiemag").textContent = host ? "jij bent de host, dus jij kiest" : "alleen de host kan dit aanpassen";
  $("l_doel").hidden = l.modus !== "tdm"; $("anderteam").hidden = eenLijst();
  for (const t of [0, 1]) {         // bots per team; zonder teams telt links het totaal
    const hier = l.spelers.filter((s) => eenLijst() || s.team === t), n = hier.filter((s) => s.bot).length, [min, plus] = document.querySelectorAll(`.bots button[data-team="${t}"]`);
    $("bots" + t).textContent = n; min.hidden = plus.hidden = !host; min.disabled = !n; plus.disabled = hier.length >= (eenLijst() ? maxSpelers : maxSpelers / 2);
  }
  $("l_rondes").hidden = !prophunt();
  $("t_minuten").textContent = prophunt() ? "Zoektijd per ronde" : "Speeltijd"; $("kaartuitleg").textContent = `${kaarten[l.kaart].naam}: ${kaarten[l.kaart].tekst.toLowerCase()}.`;
  $("modusuitleg").textContent = zombies() ? `Speel alleen of samen tegen zombies die elke ronde sterker worden. Je begint met een pistool en ${config.zombies.goud} goud. Met goud van zombies koop je deuren, wapens, perks en de mystery box. Ga je neer, dan kan een teamgenoot je helpen. Ligt iedereen neer, dan is het voorbij. Er doen geen bots mee.` : prophunt() ? "Eén team verandert in voorwerpen uit de map en krijgt 45 seconden om zich te verstoppen. De hunters zoeken met een shotgun en een pistool. Vinden ze alle props, dan winnen ze de ronde. Daarna wisselen de teams. Team Blauw begint als props." : gungame() ? `Iedereen tegen iedereen, zonder teams. Je begint met de ${config.wapens[gunLijst()[0]].naam} en krijgt na elke kill het volgende wapen. Na ${gunLijst().length - 1} wapens krijg je een mes. Wie daarmee een kill maakt, wint. Is de tijd om, dan wint wie het verst is. Je eigen class telt hier niet, je skin wel.` : infected() ? "Iedereen begint als overlever. Na een paar seconden wordt één speler besmet. Word je uitgeschakeld, dan ben je ook besmet en heb je alleen een mes. Overleeft er iemand tot de tijd om is, dan winnen de overlevers." : `Het team dat als eerste ${l.doel} kills heeft, wint. Is de tijd om, dan wint het team met de meeste kills. Kills achter elkaar zonder dood te gaan geven een beloning: ${Object.values(config.streaks).map((s) => `${s.kills} kills: ${s.naam}`).join(", ")}.`;
  $("kop0").textContent = eenLijst() ? "Spelers" : "Team Blauw";
  $("start").hidden = !host; $("wachttekst").textContent = host ? "" : "Wachten tot de host het potje start...";
}

// ==================== potje ====================
let fase = "", vorigeTel = -1, snaps = [], poppen = {}, granaatBollen = {}, claymoreModel = {}, wolken = {};
const ik = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, leeft: false, wapens: ["vk7", "p9"], munitie: [[0, 0], [0, 0]], hand: 0, richt: 0, pijn: 0, schud: 0, terug: 0, hitte: 0, stapY: 0, loop: 0, volgende: 0, herlaad: 0, wissel: 0, granaten: 0, kantel: 0, zwaaiX: 0, zwaaiY: 0, zoom: 1, zoomNu: 1 };
const toetsen = { muis: false, richt: false };

function startPotje() {
  inPotje = true; document.body.classList.add("potje"); zetClaymores([]); zetRook([]); snaps = []; vorigeTel = -1; fase = "aftellen"; $("feed").replaceChildren(); ik.verstop = ik.uavTot = 0; ik.streaks = {}; ik.streakKeuze = "";
  ik.aanbod = null; ik.neer = 0; ik.zperks = []; ik.zstand = null; toetsen.gebruik = false; document.body.classList.toggle("zombies", zombies()); $("zhud").hidden = !zombies();
  zombie.stop(); if (zombies()) zombie.bouw(kaartId, kaarten[kaartId], config); zetDozen(); tekenAanbod();
  toon(""); $("hud").hidden = false; $("scorebord").hidden = true; $("classkeuze").close();
  tekenStand(); poppetjesBijwerken(); pakMuis(); blijfWakker();
}
function stopPotje() {
  inPotje = duimSpel = false; document.body.classList.remove("potje"); laatLos(); ik.leeft = false; fase = ""; document.exitPointerLock?.();
  $("hud").hidden = $("pauze").hidden = $("scorebord").hidden = true;
  for (const id in poppen) { scene.remove(poppen[id].groep); } poppen = {};
  for (const id in granaatBollen) scene.remove(granaatBollen[id]); granaatBollen = {}; zetClaymores([]); zetRook([]);
  zombie.stop(); zetDozen(); $("zhud").hidden = true; document.body.classList.remove("zombies");
  stopDrone(); for (const id in droneModel) scene.remove(droneModel[id]); droneModel = {};
  zetProp(null, 0); document.body.classList.remove("prop", "kijkmee");
}
let duimSpel = false;      // speel je nu met aanraking of controller (en staat het menu dus dicht)?
const vast = () => (aanraak || pad ? duimSpel : document.pointerLockElement === $("beeld"));
function pakMuis() {
  geluid.start();
  if (aanraak || pad) { duimSpel = true; $("pauze").hidden = true; return; }
  Promise.resolve($("beeld").requestPointerLock()).catch(() => {});
  setTimeout(() => { if (inPotje && !vast() && fase !== "einde") $("pauze").hidden = false; }, 300);
}
$("verder").onclick = () => { if (inPotje && !vast()) { volScherm(); pakMuis(); } };
$("beeld").onclick = () => { if (inPotje && !vast() && !aanraak) pakMuis(); };
document.addEventListener("pointerlockchange", () => {
  if (aanraak || pad) return;
  for (const k in toetsen) toetsen[k] = false;
  $("pauze").hidden = vast() || !inPotje || fase === "einde"; $("verder").textContent = "Verder spelen";
});
addEventListener("mousemove", (e) => {
  if (aanraak || pad || !vast() || !(ik.leeft || kijktMee()) || Math.abs(e.movementX) > 500) return;
  const g = 0.0021 * inst.gevoelig * (camera.fov / basisFov());
  ik.yaw -= e.movementX * g; ik.pitch = klem(ik.pitch - e.movementY * g, -1.5, 1.5);
  ik.zwaaiX = klem(ik.zwaaiX + e.movementX * 0.00022, -0.04, 0.04); ik.zwaaiY = klem(ik.zwaaiY + e.movementY * 0.00022, -0.04, 0.04);
});
addEventListener("mousedown", (e) => { if (aanraak || pad || !vast()) return; if (e.button === 0) { toetsen.muis = true; toetsen.klik = nu(); } if (e.button === 2) { if (ik.prop) zetVast(); else toetsen.richt = true; } });
addEventListener("mouseup", (e) => { if (aanraak) return; if (e.button === 0) toetsen.muis = false; if (e.button === 2) toetsen.richt = false; });
addEventListener("contextmenu", (e) => { if (inPotje) e.preventDefault(); });
addEventListener("wheel", (e) => { if (!vast()) return; if (ik.prop) schuifKeuze(e.deltaY > 0 ? 1 : -1); else if (vizierAan()) zetZoom(e.deltaY < 0 ? 2 : 1); else volgendWapen(e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener("keydown", (e) => {
  if (!inPotje) return;
  if (e.code === "Tab") { e.preventDefault(); toonStand(); }
  if (!vast()) return;
  e.preventDefault(); toetsen[e.code] = true;
  if (e.repeat) return;
  if (ik.prop) {
    if (/^Digit\d$/.test(e.code)) kiesProp(propIds()[(+e.code[5] + 9) % 10]);
    if (e.code === "KeyE") verander();
    if (e.code === "KeyQ") zetVast();
    if (e.code === "KeyF") fluit();
    if (e.code === "KeyG") gooi();
    return;
  }
  if (e.code === "KeyR") herlaad();
  if (e.code === "KeyE") wisselZoom();
  if (e.code === "Digit1") wissel(0);
  if (e.code === "Digit2") wissel(1);
  if (e.code === "Digit3") { if (ik.streaks?.uav) gebruikStreak("uav"); else wissel(ik.wapens.indexOf("mes")); }
  if (e.code === "Digit4") gebruikStreak("drone");
  if (e.code === "Digit5") gebruikStreak("werper");
  if (e.code === "ArrowLeft") schuifStreak();
  if (e.code === "ArrowRight") gebruikStreak(ik.streakKeuze);
  if (e.code === "KeyC" && !ik.drone) ik.bukt = !ik.bukt;
  if (e.code === "KeyG") gooi();
  if (e.code === "KeyF") zetGebruik(true);
});
// ---------- Prophunt: jij bent een prop ----------
let eigenProp = null, propKeuze = "", propBalk = "";
const propIds = () => Object.keys(kaarten[kaartId].props);
function zetProp(id, wissels) {
  if (eigenProp) { scene.remove(eigenProp); eigenProp = null; }
  ik.prop = id ?? null; ik.wissels = wissels ?? 0; document.body.classList.toggle("prop", !!id); $("props").hidden = !id;
  if (!id) return;
  const [b, h, d] = (ik.maat = kaarten[kaartId].props[id].maat); ik.straal = klem(Math.max(b, d) / 2, 0.2, 0.6); ik.hoog = h; ik.propYaw = ik.yaw;
  eigenProp = maakProp(id); scene.add(eigenProp); propKeuze = id; ik.bukt = ik.laag = false;
  if (propBalk !== kaartId) {
    propBalk = kaartId; const foto = maakPropPlaatjes(kaartId);
    $("propkeuze").replaceChildren(...propIds().map((p, i) => { const k = el("button"); k.dataset.id = p; k.append(el("i", String((i + 1) % 10)), plaatje(foto[p], kaarten[kaartId].props[p].naam)); k.addEventListener("pointerdown", (e) => { e.preventDefault(); kiesProp(p); }); return k; }));
  }
  kiesProp(id);
}
function kiesProp(id) {
  if (!ik.prop || !id) return; propKeuze = id;
  for (const k of $("propkeuze").children) { k.classList.toggle("gekozen", k.dataset.id === id); k.classList.toggle("nu", k.dataset.id === ik.prop); }
  const knop = aanraak && !pad ? "de knop Verander" : pad ? "Driehoek" : "E", naam = (p) => kaarten[kaartId].props[p].naam;
  $("propnaam").textContent = id === ik.prop ? `Je bent nu: ${naam(id)}` : ik.wissels ? `Druk op ${knop} om te veranderen in: ${naam(id)}` : "Je hebt al 3 keer gewisseld";
}
function schuifKeuze(n) { const p = propIds(); kiesProp(p[(p.indexOf(propKeuze) + n + p.length) % p.length]); }
function verander() {
  if (!ik.prop || !ik.leeft || fase !== "bezig") return;
  if (propKeuze === ik.prop) meld("Kies eerst een andere prop."); else if (!ik.wissels) meld("Je hebt al 3 keer gewisseld."); else { stuurStaat(); stuur({ t: "prop", prop: propKeuze }); }
}
function zetVast() {
  if (!ik.prop || !ik.leeft || fase !== "bezig") return;
  if (!ik.vastgezet && !ik.opGrond) return;
  stuurStaat(); ik.vastgezet = !ik.vastgezet; ik.vx = ik.vz = 0; stuur({ t: "vast", aan: ik.vastgezet });
  if (ik.vastgezet) ik.propYaw = Math.round(ik.yaw / (Math.PI / 2)) * Math.PI / 2;
  geluid.klik(); tekenMunitie();
}
function fluit() { if (!ik.prop || !ik.leeft || fase !== "bezig" || nu() < (ik.fluitTot || 0)) return; ik.fluitTot = nu() + 4.1; stuur({ t: "fluit" }); }
// Ben je gevonden, dan kijk je mee met iemand van je eigen team.
const kijktMee = () => inPotje && (prophunt() || zombies()) && !ik.leeft && fase !== "einde";
function meekijkPop() {
  const lijst = Object.entries(poppen).filter(([, P]) => P.groep.visible && P.x !== undefined && !P.val);
  return lijst.find(([, P]) => P.vriend) ?? lijst[0];
}
function volgCamera(x, y, z, h) {   // camera achter een prop, zonder door muren te kijken
  const onder = y + Math.max(0.3, h * 0.6), top = Math.min(y + Math.max(h, 0.5) + 0.4, onder + straal([x, onder, z], [0, 1, 0]) - 0.15);
  const k = kijk(ik.yaw, ik.pitch), weg = k.map((v) => -v), ver = Math.max(0.2, Math.min(zombies() ? 2.2 : 3.4, straal([x, top, z], weg) - 0.25));
  camera.position.set(x + weg[0] * ver, Math.max(0.12, top + weg[1] * ver), z + weg[2] * ver); camera.rotation.set(ik.pitch, ik.yaw, 0);
}
function toonStand() { if (fase !== "einde") { $("bordtitel").textContent = "Tussenstand"; tekenBord(); $("scorebord").hidden = false; } }
function openPauze() { laatLos(); duimSpel = false; $("verder").textContent = "Verder spelen"; $("pauze").hidden = false; }
function gooi() {
  if (ik.granaten <= 0 || ik.neer || ik.drone || !ik.leeft || fase !== "bezig") return;
  if (ik.werp === "claymore") {      // de server kijkt of hij hier past en zegt dan pas dat hij op is
    if (ik.opGrond) { stuurStaat(); stuur({ t: "g", d: kijk(ik.yaw, 0) }); } return;
  }
  ik.granaten--; stuurStaat(); stuur({ t: "g", d: kijk(ik.yaw, ik.pitch + 0.08) }); ik.wissel = nu() + 0.25; tekenMunitie();
}
addEventListener("keyup", (e) => { toetsen[e.code] = false; if (e.code === "KeyF") zetGebruik(false); if (e.code === "Tab" && fase !== "einde") $("scorebord").hidden = true; });
addEventListener("blur", () => { for (const k in toetsen) toetsen[k] = false; laatLos(); });

// ---------- spelen met je duimen ----------
const stick = { id: null, x: 0, z: 0, ren: false };       // linkerduim: -1..1 per richting
function laatLos() { zetGebruik(false); stick.id = null; stick.x = stick.z = 0; stick.ren = false; $("stick").classList.remove("aan", "ren"); toetsen.muis = toetsen.richt = toetsen.Space = toetsen.KeyC = false; for (const k of document.querySelectorAll("#duim button")) k.classList.remove("aan"); }
function zetAanraak(v) {
  if (v === aanraak && document.body.classList.contains("aanraak") === v) return;
  aanraak = v; document.body.classList.toggle("aanraak", v); laatLos(); maat();
  if (inPotje) { duimSpel = false; $("pauze").hidden = fase === "einde"; }
}
addEventListener("pointerdown", (e) => { zetPad(false); if (e.pointerType === "touch") zetAanraak(true); else if (e.pointerType === "mouse") zetAanraak(false); if (aanraak && inPotje) geluid.start(); }, true);
zetAanraak(aanraak);
async function volScherm() {        // op iPhone bestaat dit niet; dan speel je gewoon in de browser
  if (!aanraak || document.fullscreenElement) return;
  try { await document.documentElement.requestFullscreen({ navigationUI: "hide" }); await screen.orientation.lock("landscape"); } catch {}
}
$("duim").addEventListener("pointerup", () => { if (!volScherm.klaar) { volScherm.klaar = true; volScherm(); } });
for (const s of ["touchstart", "touchmove"]) $("duim").addEventListener(s, (e) => e.preventDefault(), { passive: false });
document.addEventListener("gesturestart", (e) => e.preventDefault());

// Volgt één vinger op een vlak of knop, ook als hij er vanaf glijdt.
function vinger(id, neer, schuif, op) {
  const v = $(id); let wie = null, x = 0, y = 0;
  v.addEventListener("pointerdown", (e) => { if (wie !== null || !vast()) return; wie = e.pointerId; x = e.clientX; y = e.clientY; try { v.setPointerCapture(wie); } catch {} neer?.(e); });
  v.addEventListener("pointermove", (e) => { if (e.pointerId !== wie) return; schuif?.(e.clientX - x, e.clientY - y, e); x = e.clientX; y = e.clientY; });
  for (const s of ["pointerup", "pointercancel", "lostpointercapture"]) v.addEventListener(s, (e) => { if (e.pointerId === wie) { wie = null; op?.(e); } });
}
function veeg(dx, dy) {
  if (!ik.leeft && !kijktMee()) return;
  const g = 0.0056 * inst.gevoelig * (camera.fov / basisFov()) * (ik.hulp ? 0.5 : 1);
  ik.yaw -= dx * g; ik.pitch = klem(ik.pitch - dy * g, -1.5, 1.5);
}
const STICK_R = 52;
vinger("zone_loop", (e) => { stick.x0 = e.clientX; stick.y0 = e.clientY; const s = $("stick"); s.style.left = e.clientX + "px"; s.style.top = e.clientY + "px"; s.classList.add("aan"); s.firstChild.style.transform = ""; },
  (dx, dy, e) => {
    const x = (e.clientX - stick.x0) / STICK_R, z = (e.clientY - stick.y0) / STICK_R, l = Math.hypot(x, z), d = Math.max(1, l);
    stick.x = l < 0.15 ? 0 : x / d; stick.z = l < 0.15 ? 0 : z / d; stick.ren = l > 1.15 && z / l < -0.7;
    $("stick").firstChild.style.transform = `translate(${x / d * STICK_R}px,${z / d * STICK_R}px)`; $("stick").classList.toggle("ren", stick.ren);
  },
  () => { stick.x = stick.z = 0; stick.ren = false; $("stick").classList.remove("aan", "ren"); });
vinger("zone_kijk", null, veeg);
for (const id of ["k_vuur", "k_vuur2"]) vinger(id, () => { toetsen.muis = true; toetsen.klik = nu(); $(id).classList.add("aan"); }, veeg, () => { toetsen.muis = false; $(id).classList.remove("aan"); });
vinger("k_richt", () => { toetsen.richt = !toetsen.richt; }, veeg);
vinger("k_spring", () => { toetsen.Space = true; }, veeg, () => setTimeout(() => { toetsen.Space = false; }, 60));     // ook een heel kort tikje telt
vinger("k_buk", () => { if (ik.drone) toetsen.KeyC = true; else ik.bukt = !ik.bukt; }, veeg, () => { toetsen.KeyC = false; });
vinger("k_zoom", () => wisselZoom(), veeg);
vinger("k_herlaad", () => herlaad());
vinger("k_gebruik", () => zetGebruik(true), veeg, () => zetGebruik(false));
vinger("k_wissel", () => volgendWapen());
for (const id of ["uav", "drone", "werper"]) vinger("k_" + id, () => gebruikStreak(id));
vinger("k_werp", () => gooi(), veeg);
vinger("k_vast", () => zetVast(), veeg);
vinger("k_fluit", () => fluit(), veeg);
vinger("k_verander", () => verander());
vinger("k_menu", null, null, () => openPauze());
vinger("k_stand", () => toonStand(), null, () => { if (fase !== "einde") $("scorebord").hidden = true; });
// Mikhulp voor duimen: het beeld draait iets langzamer als je bijna op een zichtbare vijand mikt.
function mikHulp() {
  const o = [ik.x, ik.y + oogHoogte(), ik.z], k = kijk(ik.yaw, ik.pitch);
  const doelen = zombies() ? zombie.levend() : Object.values(poppen).filter((P) => !(P.isProp || P.vriend || P.val || !P.groep.visible)).map((P) => ({ x: P.x, y: P.groep.position.y, z: P.z }));
  for (const P of doelen) {
    const v = [P.x - o[0], P.y + 1.1 - o[1], P.z - o[2]], a = Math.hypot(...v), d = v.map((q) => q / a);
    if (k[0] * d[0] + k[1] * d[1] + k[2] * d[2] > Math.cos(0.03 + 0.75 / Math.max(1, a)) && straal(o, d) >= a - 0.4 && !rookTussen(o, o.map((q, i) => q + v[i]))) return true;
  }
  return false;
}
function tekenDuim() {
  $("k_vuur").textContent = ik.drone ? "Ontplof" : "Vuur"; $("k_spring").textContent = ik.drone ? "Omhoog" : "Spring"; $("k_buk").textContent = ik.drone ? "Omlaag" : "Buk";
  for (const id of ["uav", "drone", "werper"]) $("k_" + id).hidden = !metStreaks() || !streakHeb(id) || (id === "werper" && wapen().groep === "streak");
  $("k_vast").classList.toggle("aan", !!ik.vastgezet); $("k_vast").textContent = ik.vastgezet ? "Los" : "Zet vast"; $("k_verander").textContent = `Verander ${ik.wissels || 0}`;
  $("k_richt").classList.toggle("aan", toetsen.richt); $("k_buk").classList.toggle("aan", !!ik.bukt);
  $("k_zoom").hidden = !vizierAan(); $("k_richt").hidden = !!wapen().bereik; $("k_herlaad").hidden = !!wapen().bereik; $("k_wissel").hidden = vizierAan() || ik.wapens.length < 2 || ik.wapens[0] === ik.wapens[1];
  $("k_werp").hidden = ik.granaten <= 0; $("k_werp").textContent = `${werpNaam()} ${ik.granaten}`;
}

// ---------- spelen met een controller (PlayStation, en andere die de browser herkent) ----------
// Knopnummers van de Gamepad API: https://w3c.github.io/gamepad/#remapping
const KNOP = { kruis: 0, rondje: 1, vierkant: 2, driehoek: 3, l1: 4, r1: 5, l2: 6, r2: 7, share: 8, options: 9, l3: 10, op: 12, neer: 13, links: 14, rechts: 15, touchpad: 17 };
const DODE_ZONE = 0.15;             // zo ver mag een stick scheef staan zonder dat er iets gebeurt
let padVorig = {}, padStand = false, padVierkant = 0;
function zetPad(v) {
  if (v === pad) return;
  const speelde = vast();
  pad = v; document.body.classList.toggle("pad", v); laatLos(); kiesPad(null);
  if (padStand) { padStand = false; if (fase !== "einde") $("scorebord").hidden = true; }
  if (!inPotje) return;
  if (!aanraak) {                   // op een computer wissel je tussen muis en controller
    duimSpel = v && speelde;
    if (v) document.exitPointerLock?.(); else if (fase !== "einde") $("pauze").hidden = false;
  }
  tekenMunitie(); tekenStreaks();
}
function padStick(x, y) {           // haalt de dode zone eraf: geeft richting en kracht (0..1)
  const l = Math.hypot(x, y); if (l < DODE_ZONE) return [0, 0, 0];
  return [x / l, y / l, Math.min(1, (l - DODE_ZONE) / (0.95 - DODE_ZONE))];
}
const knopIn = (g, nr) => { const k = g.buttons[nr]; return !!k && (nr === KNOP.l2 || nr === KNOP.r2 ? k.value > 0.3 : k.pressed); };
const padActief = (g) => Object.values(KNOP).some((nr) => knopIn(g, nr)) || g.axes.slice(0, 4).some((a) => Math.abs(a) > 0.4);
function leesPad(dt) {
  const pads = [...(navigator.getGamepads?.() ?? [])].filter((g) => g?.connected && g.mapping === "standard");
  const g = pads.find(padActief) ?? pads[0];
  if (!g) { padVorig = {}; return; }
  if (!pad && padActief(g)) zetPad(true);
  const nuIn = {}, druk = {};       // druk = in dit beeldje voor het eerst ingedrukt
  for (const k in KNOP) { nuIn[k] = knopIn(g, KNOP[k]); druk[k] = nuIn[k] && !padVorig[k]; }
  padVorig = nuIn;
  if (!pad) return;
  if (inPotje && vast()) padSpel(g, nuIn, druk, dt); else padMenu(g, nuIn, druk, dt);
}
function padSpel(g, nuIn, druk, dt) {
  const [lx, ly, l] = padStick(g.axes[0], g.axes[1]), [rx, ry, r] = padStick(g.axes[2], g.axes[3]);
  stick.x = lx * l; stick.z = ly * l;
  if (ik.prop) {
    if (druk.l2) zetVast();
    if (druk.r2 || druk.vierkant) fluit();
    if (druk.driehoek) verander();
    if (druk.links) schuifKeuze(-1);
    if (druk.rechts) schuifKeuze(1);
  }
  if (ik.drone) toetsen.KeyC = nuIn.rondje;
  const wapens = !ik.prop && !ik.drone;
  if (wapens && druk.links) schuifStreak();
  if (wapens && druk.rechts) gebruikStreak(ik.streakKeuze);
  toetsen.richt = wapens && nuIn.l2; toetsen.muis = wapens && nuIn.r2;
  if (druk.r2) toetsen.klik = nu();
  if (druk.l3) { if (vizierAan()) wisselZoom(); else { stick.ren = true; ik.bukt = false; } }
  if (stick.z > -0.5 || toetsen.richt || toetsen.muis || ik.bukt) stick.ren = false;      // één keer L3, daarna ren je tot je stopt
  if (druk.kruis) toetsen.Space = true; else if (!nuIn.kruis) toetsen.Space = false;
  if (wapens && druk.rondje) ik.bukt = !ik.bukt;
  if (wapens && zombies()) {        // vierkant tikken is herladen, vasthouden is kopen of helpen
    if (druk.vierkant) padVierkant = nu();
    if (nuIn.vierkant && padVierkant && nu() - padVierkant > 0.25) { padVierkant = 0; zetGebruik(true); }
    if (!nuIn.vierkant) { if (padVierkant) herlaad(); padVierkant = 0; zetGebruik(false); }
  } else if (wapens && druk.vierkant) herlaad();
  if (wapens && druk.driehoek) volgendWapen();
  if (druk.r1 || druk.l1) gooi();
  if (r && (ik.leeft || kijktMee())) {              // een beetje duwen is precies mikken, helemaal duwen is snel draaien
    const v = r ** 1.8 * inst.padgevoel * (camera.fov / basisFov()) * (ik.hulp ? 0.55 : 1) * dt;
    ik.yaw -= rx * v * 3.6; ik.pitch = klem(ik.pitch - ry * v * 2.4, -1.5, 1.5);
  }
  const stand = nuIn.op || nuIn.share || nuIn.touchpad;
  if (stand !== padStand) { padStand = stand; if (stand) toonStand(); else if (fase !== "einde") $("scorebord").hidden = true; }
  if (druk.options && fase !== "einde") openPauze();
}

// Menu's met de controller: een wit kader springt van knop naar knop.
let padKeuze = null, padLaag = null, padPlek = null, padHerhaal = 0, padRichting = "";
function kiesPad(e) {
  padKeuze?.classList.remove("padkeuze"); padKeuze = e; if (!e) return;
  e.classList.add("padkeuze"); e.scrollIntoView({ block: "center", inline: "nearest" }); padPlek = e.getBoundingClientRect();
}
const midden = (r) => [(r.left + r.right) / 2, (r.top + r.bottom) / 2];
function volgendeKnop(knoppen, richting) {
  const a = padKeuze.getBoundingClientRect(); let beste = null, minst = Infinity;
  for (const k of knoppen) {
    if (k === padKeuze) continue;
    const b = k.getBoundingClientRect();
    const ver = { links: a.left - b.right, rechts: b.left - a.right, op: a.top - b.bottom, neer: b.top - a.bottom }[richting];
    if (ver < -4) continue;
    const opzij = richting === "op" || richting === "neer" ? Math.max(0, b.left - a.right, a.left - b.right) : Math.max(0, b.top - a.bottom, a.top - b.bottom);
    const [ax, ay] = midden(a), [bx, by] = midden(b), score = ver + opzij * 3 + Math.hypot(bx - ax, by - ay) * 0.2;
    if (score < minst) { minst = score; beste = k; }
  }
  return beste;
}
function padMenu(g, nuIn, druk, dt) {
  const laag = $("classkeuze").open ? $("classkeuze") : ["weg", "pauze", "lobby", "menu"].map($).find((e) => !e.hidden);
  if (!laag) { kiesPad(null); padLaag = null; return; }
  const knoppen = [...laag.querySelectorAll("button,input,select")].filter((k) => !k.disabled && !k.readOnly && k.getClientRects().length);
  if (!knoppen.length) return;
  if (laag !== padLaag) { padLaag = laag; kiesPad([...laag.querySelectorAll("#start,#maak,#verder,#opnieuw,[aria-pressed=true]")].find((k) => knoppen.includes(k)) ?? knoppen[0]); }
  else if (!knoppen.includes(padKeuze)) {      // de knop is weg of vernieuwd: pak wat er het dichtst bij staat
    const [x, y] = padPlek ? midden(padPlek) : [0, 0], ver = (k) => { const [a, b] = midden(k.getBoundingClientRect()); return Math.hypot(a - x, b - y); };
    kiesPad(knoppen.reduce((a, b) => (ver(b) < ver(a) ? b : a)));
  }
  const [x, y] = [g.axes[0], g.axes[1]], schuin = Math.abs(x) > Math.abs(y);
  const richting = nuIn.op || (!schuin && y < -0.55) ? "op" : nuIn.neer || (!schuin && y > 0.55) ? "neer" : nuIn.links || (schuin && x < -0.55) ? "links" : nuIn.rechts || (schuin && x > 0.55) ? "rechts" : "";
  if (richting && (richting !== padRichting || nu() > padHerhaal)) {
    padHerhaal = nu() + (richting === padRichting ? 0.12 : 0.38);
    if (padKeuze.type === "range" && (richting === "links" || richting === "rechts")) {
      const stap = (padKeuze.max - padKeuze.min) / 20 * (richting === "links" ? -1 : 1);
      padKeuze.value = +padKeuze.value + stap; padKeuze.dispatchEvent(new Event("input"));
    } else { const k = volgendeKnop(knoppen, richting); if (k) kiesPad(k); }
  }
  padRichting = richting;
  const [, ry, r] = padStick(g.axes[2], g.axes[3]); if (r) laag.scrollTop += ry * r * 900 * dt;
  if (druk.l1 || druk.r1) {         // L1 en R1 bladeren door de wapensoorten
    const tabs = [...laag.querySelectorAll(".tabs button")], i = tabs.findIndex((t) => t.getAttribute("aria-selected") === "true");
    if (tabs.length) tabs[(i + (druk.r1 ? 1 : tabs.length - 1)) % tabs.length].click();
  }
  if (druk.kruis) {
    const k = padKeuze;
    if (k.tagName === "SELECT") { k.selectedIndex = (k.selectedIndex + 1) % k.options.length; k.dispatchEvent(new Event("change")); }
    else if (k.id === "naam" || k.id === "code") meld("Tik op het vak om te typen.");
    else if (k.type !== "range") k.click();
  } else if (druk.rondje && laag === $("classkeuze")) laag.close();
  else if ((druk.rondje || druk.options) && laag === $("pauze")) $("verder").click();
}
addEventListener("gamepadconnected", (e) => meld(e.gamepad.mapping === "standard" ? "Controller verbonden" : "Deze browser herkent je controller niet goed. Probeer Safari of Chrome."));
addEventListener("gamepaddisconnected", () => { zetPad(false); meld("Controller losgekoppeld"); });

// Met een controller raak je het scherm niet aan. Zonder dit gaat je telefoon dan vanzelf op slot.
let wakker = null;
async function blijfWakker() {
  if (wakker || !aanraak || document.hidden || !navigator.wakeLock) return;
  try { wakker = await navigator.wakeLock.request("screen"); wakker.addEventListener("release", () => { wakker = null; }); } catch {}
}
addEventListener("click", (e) => { if (e.isTrusted) { geluid.start(); blijfWakker(); } });      // geluid mag pas na een echte tik
document.addEventListener("visibilitychange", blijfWakker);

const wapenInfo = (id) => metOpzet(id, ik.opzet?.[id]), wapen = () => wapenInfo(ik.wapens[ik.hand]);
const volleMunitie = () => ik.wapens.map((id) => [wapenInfo(id).magazijn, wapenInfo(id).reserve]);
function wissel(h) { if (!ik.leeft || ik.prop || ik.drone || !ik.wapens[h] || h === ik.hand || ik.wapens[h] === ik.wapens[ik.hand]) return; ik.hand = h; ik.herlaad = 0; ik.wissel = nu(); stuur({ t: "w", h }); pakWapen(); tekenMunitie(); geluid.klik(); }
function volgendWapen(n = 1) {        // sla een wapen over dat je al vast hebt (besmetten hebben twee keer een mes)
  const l = ik.wapens.length; for (let i = 1; i < l; i++) { const h = (ik.hand + n * i + l * i) % l; if (ik.wapens[h] !== ik.wapens[ik.hand]) { wissel(h); return; } }
}
function neemWapen(h) { ik.hand = h; ik.herlaad = 0; ik.wissel = nu(); stuur({ t: "w", h }); pakWapen(); tekenMunitie(); geluid.klik(); }     // de server gaf of pakte een wapen
const herlaadTijd = () => wapen().herladen * (config.perks[ik.perk]?.herladen ?? 1) * zperk("herladen");
function herlaad() {
  const m = ik.munitie[ik.hand], w = wapen();
  if (!ik.leeft || ik.prop || ik.drone || ik.herlaad || m[0] >= w.magazijn || m[1] <= 0) return;
  ik.herlaad = nu() + herlaadTijd(); stuur({ t: "r" }); geluid.herlaad(herlaadTijd());
}
// ---------- sniper: in het vizier wisselen tussen 1x en 2x ----------
const vizierAan = () => ik.leeft && !ik.prop && !ik.drone && toetsen.richt && !ik.herlaad && wapen().groep === "sniper";
function zetZoom(z) { if (!vizierAan() || z === ik.zoom) return; ik.zoom = z; geluid.klik(); tekenZoom(); }
const wisselZoom = () => zetZoom(ik.zoom === 2 ? 1 : 2);
function tekenZoom() {
  $("zoom1").classList.toggle("aan", ik.zoom !== 2); $("zoom2").classList.toggle("aan", ik.zoom === 2);
  $("zoomknop").textContent = pad ? "L3" : aanraak ? "" : "Muiswiel of E"; $("k_zoom").textContent = ik.zoom === 2 ? "1x" : "2x";
}
const kijk = (y, p) => [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];

// ---------- lopen en botsen (zelfde regels als wereld.py) ----------
let S = 0.35;                       // hoe dik je bent; een grote prop is dikker
function botst(x, y, z, h) {
  let top = null;
  for (const d of dozen) if (x + S > d[0] && x - S < d[3] && z + S > d[2] && z - S < d[5] && y + h > d[1] && y < d[4] - 0.001) top = Math.max(top ?? 0, d[4]);
  return top;
}
function beweeg(dt) {
  if (ik.prop && ik.vastgezet) { ik.vx = ik.vy = ik.vz = ik.snelheid = 0; ik.rent = false; return; }
  const bevroren = fase !== "bezig" || !!ik.drone || (ik.verstop > 0 && !ik.prop);
  S = 0.35; if (ik.prop) { S = ik.straal; if (botst(ik.x, ik.y + 0.01, ik.z, ik.hoog) !== null) S = 0.2; }     // zit je klem, dan maak je je even dun
  let vx = (toetsen.KeyD ? 1 : 0) - (toetsen.KeyA ? 1 : 0), vz = (toetsen.KeyS ? 1 : 0) - (toetsen.KeyW ? 1 : 0);
  const analoog = aanraak || pad;
  if (analoog) { vx = stick.x; vz = stick.z; }
  const duw = analoog ? Math.min(1, Math.hypot(vx, vz)) : 1;      // zachtjes duwen is langzaam lopen
  const l = Math.hypot(vx, vz) || 1, grond = ik.opGrond;
  const h0 = ik.laag ? 1.25 : 1.8;
  ik.laag = ik.bukt || (ik.laag && botst(ik.x, ik.y + 0.01, ik.z, 1.8) !== null);
  if (ik.prop) ik.laag = false;
  if (ik.neer) ik.laag = true;
  const h = ik.prop ? ik.hoog : ik.laag ? 1.25 : 1.8; if (!ik.prop && h !== h0) ik.stapY += h > h0 ? -0.55 : 0.55;
  ik.rent = !!((analoog ? stick.ren : toetsen.ShiftLeft && toetsen.KeyW) && !ik.laag && !toetsen.richt && !toetsen.muis && !ik.herlaad && !bevroren);
  let s = 4.9 * (ik.prop ? 1 : wapen().snelheid) * (ik.laag ? 0.5 : ik.rent ? 1.42 : 1) * (ik.prop ? 1 : 1 - wapen().richt_traag * ik.richt) * duw; if (ik.neer) s = 0.9; if (bevroren) s = 0;
  const c = Math.cos(ik.yaw), n = Math.sin(ik.yaw), wx = (vx * c + vz * n) / l * s, wz = (-vx * n + vz * c) / l * s, f = 1 - Math.exp(-(grond ? 13 : 3) * dt);
  ik.vx += (wx - ik.vx) * f; ik.vz += (wz - ik.vz) * f;
  if (toetsen.Space && grond && !bevroren && !ik.neer) { ik.vy = 5.6; ik.opGrond = false; ik.bukt = false; }
  for (const as of ["x", "z"]) {
    const v = ik["v" + as] * dt, nx = ik.x + (as === "x" ? v : 0), nz = ik.z + (as === "z" ? v : 0), top = botst(nx, ik.y, nz, h);
    if (top === null) { ik.x = nx; ik.z = nz; }
    else if (grond && top - ik.y <= 0.55 && botst(nx, top, nz, h) === null) { ik.stapY += ik.y - top; ik.x = nx; ik.z = nz; ik.y = top; }
    else ik["v" + as] = 0;
  }
  ik.vy -= 16 * dt; const ny = ik.y + ik.vy * dt, top = ny < 0 ? 0 : botst(ik.x, ny, ik.z, h);
  if (top === null) { ik.y = ny; ik.opGrond = false; }
  else if (ik.vy <= 0) { if (ik.vy < -5) geluid.stap(0.2); ik.y = Math.max(0, Math.min(top, ik.y)); ik.vy = 0; ik.opGrond = true; }
  else ik.vy = 0;
  const v = Math.hypot(ik.vx, ik.vz); ik.snelheid = v;
  if (ik.opGrond && v > 0.5) { const oud = Math.floor(ik.loop); ik.loop += v * dt * 0.46; if (Math.floor(ik.loop) !== oud) geluid.stap(ik.laag ? 0.02 : 0.06); }
}
const oogHoogte = () => (ik.neer ? 0.6 : ik.prop ? Math.min(1.62, ik.hoog + 0.2) : ik.laag ? 1.07 : 1.62);
let staatTijd = 0;
function stuurStaat() {
  staatTijd = nu(); const r = (v) => Math.round(v * 1000) / 1000;
  stuur({ t: "s", l: ik.levenNr, p: [r(ik.x), r(ik.y), r(ik.z)], y: r(ik.drone ? ik.drone.lijfYaw : ik.yaw + 0), h: r(ik.drone ? 0 : ik.pitch), f: (ik.snelheid > 0.5 ? 1 : 0) | (ik.laag ? 2 : 0) | (ik.richt > 0.5 ? 4 : 0) | (ik.opGrond ? 0 : 8) | (ik.rent ? 16 : 0) });
}

// ---------- kill streaks: UAV, drone en granaatwerper ----------
const DRONE_SNELHEID = 9, DRONE_HOOGTE = 12;       // staan ook in spel.py
let droneModel = {}, zoemTijd = 0;
const metStreaks = () => !!lobby && config.streak_modi.includes(lobby.modus);
const uavAan = () => nu() < (ik.uavTot || 0);
const streakHeb = (id) => (ik.streaks?.[id] || 0) + (id === "werper" && ik.wapens.includes("werper") ? 1 : 0);      // een gepakte werper telt mee tot hij leeg is
function streakTip(id) {
  if (pad) return ik.streakKeuze && ik.streakKeuze !== id && streakHeb(ik.streakKeuze) ? "Kies hem met pijl links en gebruik hem met pijl rechts." : "Gebruik hem met pijl rechts.";
  return aanraak ? `Tik op ${$("k_" + id).textContent} om hem te gebruiken.` : `Druk op ${{ uav: 3, drone: 4, werper: 5 }[id]} om hem te gebruiken.`;
}
function tekenStreaks() {
  $("streaks").hidden = !metStreaks(); if (!metStreaks()) return;
  const ids = Object.keys(config.streaks); if (!streakHeb(ik.streakKeuze)) ik.streakKeuze = ids.find(streakHeb) ?? "";
  $("streaks").replaceChildren(...ids.map((id) => {
    const s = config.streaks[id], n = streakHeb(id), kies = pad && id === ik.streakKeuze, r = el("div", "", (n ? "klaar" : "") + (kies ? " keuze" : ""));
    const toets = n && !ik.drone ? (pad ? (kies ? " (\u2192)" : "") : aanraak ? "" : ` (${{ uav: 3, drone: 4, werper: 5 }[id]})`) : "";
    r.append(el("b", `${Math.min(ik.reeks || 0, s.kills)}/${s.kills}`), el("span", s.naam + (n > 1 ? ` x${n}` : "") + toets)); return r;
  }));
}
function schuifStreak() {           // naar beneden in de lijst, langs alles wat je hebt; onderaan begin je weer bovenaan
  const heb = Object.keys(config.streaks).filter(streakHeb); if (!metStreaks() || !heb.length) return;
  ik.streakKeuze = heb[(heb.indexOf(ik.streakKeuze) + 1) % heb.length]; geluid.klik(); tekenStreaks();
}
function gebruikStreak(id) {
  if (!metStreaks() || !streakHeb(id) || !ik.leeft || ik.drone || fase !== "bezig") return;
  if (id === "werper" && ik.wapens.includes("werper")) { wissel(ik.wapens.indexOf("werper")); return; }
  stuurStaat(); stuur({ t: "streak", s: id });
}
function beginDrone(m) {
  if (!ik.leeft) return;
  const lijf = maakPoppetje(teamKleur(mijnTeam()), mijn.skin, config.skins[mijn.skin]); lijf.userData.greep.add(maakWapen(ik.wapens[ik.hand], ik.opzet?.[ik.wapens[ik.hand]])); scene.add(lijf);
  ik.drone = { x: m.p[0], y: m.p[1], z: m.p[2], vx: 0, vy: 0, vz: 0, tot: nu() + m.duur, start: nu(), stuurTijd: 0, lijfYaw: ik.yaw, lijfPitch: ik.pitch, lijf };
  ik.herlaad = 0; laatLos(); document.body.classList.add("drone"); clearTimeout(kortTimer); $("midden").replaceChildren(); tekenStreaks();
}
function stopDrone() {
  const D = ik.drone; if (!D) return;
  scene.remove(D.lijf); ik.drone = null; ik.yaw = D.lijfYaw; ik.pitch = D.lijfPitch; ik.wissel = nu(); laatLos();
  document.body.classList.remove("drone"); $("dronetekst").textContent = ""; tekenStreaks();
}
function droneBotst(x, y, z) {
  const r = 0.25, h = 0.12; if (y - h < 0) return true;
  return dozen.some((d) => x + r > d[0] && x - r < d[3] && z + r > d[2] && z - r < d[5] && y + h > d[1] && y - h < d[4]);
}
function vliegDrone(dt) {
  const D = ik.drone, t = nu(); if (D.klaar) return;
  let zij = (toetsen.KeyD ? 1 : 0) - (toetsen.KeyA ? 1 : 0), voor = (toetsen.KeyW ? 1 : 0) - (toetsen.KeyS ? 1 : 0);
  if (aanraak || pad) { zij = stick.x; voor = -stick.z; }
  const k = kijk(ik.yaw, ik.pitch), wil = [k[0] * voor + Math.cos(ik.yaw) * zij, k[1] * voor + (toetsen.Space ? 1 : 0) - (toetsen.KeyC ? 1 : 0), k[2] * voor - Math.sin(ik.yaw) * zij];
  const l = Math.max(1, Math.hypot(...wil)), f = 1 - Math.exp(-5 * dt); let boem = !!toetsen.klik && t - toetsen.klik < 0.18 && t > D.start + 0.4;
  ["vx", "vy", "vz"].forEach((v, i) => { D[v] += (wil[i] / l * DRONE_SNELHEID - D[v]) * f; });
  const [hx, hz] = kaarten[kaartId].half, x = klem(D.x + D.vx * dt, 0.3 - hx, hx - 0.3), y = Math.min(D.y + D.vy * dt, DRONE_HOOGTE), z = klem(D.z + D.vz * dt, 0.3 - hz, hz - 0.3);
  if (droneBotst(x, y, z)) boem = true; else { D.x = x; D.y = y; D.z = z; }
  if (boem || t - D.stuurTijd > 1 / 31) {
    D.stuurTijd = t; D.klaar = boem;       // na de knal wachten we op de server
    const r = (v) => Math.round(v * 1000) / 1000; stuur({ t: "d", p: [r(D.x), r(D.y), r(D.z)], y: r(ik.yaw), b: boem ? 1 : 0 });
  }
  $("dronetekst").textContent = `Drone: nog ${Math.max(0, Math.ceil(D.tot - t))} s`;
}
function tekenDrones(dt) {
  const gezien = new Set(), t = nu(), zoemt = t > zoemTijd; if (zoemt) zoemTijd = t + 0.13;
  for (const [id, x, y, z, yaw] of snaps.at(-1)?.d ?? []) {
    if (zoemt) { const [a, pan] = id === ikId ? [3, 0] : waar([x, y, z]); if (a < 25) geluid.zoem(a, pan); }
    if (id === ikId) continue;            // door je eigen drone kijk je zelf
    gezien.add(id); let g = droneModel[id];
    if (!g) { g = droneModel[id] = maakDrone(teamKleur(speler(id)?.team ?? 0)); g.position.set(x, y, z); scene.add(g); }
    g.position.lerp(new THREE.Vector3(x, y, z), Math.min(1, dt * 16)); g.rotation.y = yaw; for (const r of g.userData.rotors) r.rotation.y += dt * 45;
  }
  for (const id in droneModel) if (!gezien.has(id)) { scene.remove(droneModel[id]); delete droneModel[id]; }
}

// ---------- claymores ----------
function zetClaymores(lijst) {
  const gezien = new Set(lijst.map(([id]) => String(id)));
  for (const id in claymoreModel) if (!gezien.has(id)) { scene.remove(claymoreModel[id]); delete claymoreModel[id]; }
  for (const [id, x, y, z, yaw, van] of lijst) if (!claymoreModel[id]) {
    const s = speler(van), g = claymoreModel[id] = maakClaymore(teamKleur(s ? kleurTeam(s) : 0)); g.position.set(x, y, z); g.rotation.y = yaw; scene.add(g);
    if (van !== ikId) { const [a, pan] = waar([x, y, z]); if (a < 12) geluid.stap(0.2 * (1 - a / 12), pan); }
  }
}

// ---------- rook ----------
// Een wolk is een stapel plaatjes die altijd naar je toe draaien. Sta je er zelf in, dan zie je alles in een dichte grijze mist.
const ROOK_PLAT = 1.5, rookPlaatjes = [0, 1, 2].map(() => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  for (let i = 0; i < 46; i++) {
    const h = Math.random() * 6.283, a = Math.sqrt(Math.random()) * 34, r = 16 + Math.random() * 14, x = 64 + Math.cos(h) * a, y = 64 + Math.sin(h) * a;
    const l = Math.round(klem(214 - y * 0.55 + Math.random() * 26, 0, 255)), v = g.createRadialGradient(x, y, 0, x, y, r);
    v.addColorStop(0, `rgba(${l},${l + 2},${l + 3},.5)`); v.addColorStop(1, `rgba(${l},${l + 2},${l + 3},0)`); g.fillStyle = v; g.fillRect(0, 0, 128, 128);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
});
const waasScene = new THREE.Scene(), waas = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ color: 0xc2c6c6, transparent: true, depthTest: false, depthWrite: false }));
waas.position.z = -0.5; waas.scale.setScalar(4); waasScene.add(waas);
const ROOKKLEUR = new THREE.Color(0xc2c6c6);
function zetRook(lijst) {
  const over = new Set(lijst.map(([id]) => String(id)));
  for (const id in wolken) if (!over.has(id)) { scene.remove(wolken[id].groep); wolken[id].mats.forEach((m) => m.dispose()); delete wolken[id]; }
  for (const [id, x, y, z, oud] of lijst) if (!wolken[id]) {
    const R = config.werpwapens.rook.straal, groep = new THREE.Group(), p = [x, y, z], n = inst.mooi ? 44 : 30; groep.position.set(x, y, z);
    const mats = rookPlaatjes.map((map) => new THREE.SpriteMaterial({ map, transparent: true, depthWrite: false }));
    for (let i = 0; i < n; i++) {      // netjes verdeeld over de wolk, maar niet door muren heen
      const op = 1 - 2 * (i + 0.5) / n, h = i * 2.4, plat = Math.sqrt(1 - op * op), v = new THREE.Vector3(Math.cos(h) * plat, op / ROOK_PLAT, Math.sin(h) * plat), l = v.length(); v.divideScalar(l);
      const wil = R * l * (i % 3 ? 0.72 : 0.36), ver = Math.min(wil, Math.max(0, straal(p, v.toArray(), wil + 1) - 0.4));
      const s = new THREE.Sprite(mats[i % 3]); s.userData = { plek: v.multiplyScalar(ver), maat: R * (0.62 + Math.random() * 0.16) * (0.6 + 0.4 * ver / wil), fase: Math.random() * 6.283 }; groep.add(s);
    }
    scene.add(groep); wolken[id] = { groep, mats, p, R, start: nu() - oud }; if (oud < 1) geluid.rook(...waar(p));
  }
}
function zetMist(dicht) {      // elke map heeft een beetje mist in de verte; in de rook komt die vlak voor je neus
  const f = scene.fog, d = dicht * dicht + 1e-6, [begin, eind] = wereld?.userData.zicht ?? [45, 230]; if (wereld) f.color.set(wereld.userData.mist).lerp(ROOKKLEUR, dicht); f.near = Math.min(begin, 0.9 / d); f.far = Math.min(eind, 4 / d);
}
function tekenRook() {
  let dicht = 0; const hier = new THREE.Vector3(), { duur } = config.werpwapens.rook, c = camera.position;
  for (const id in wolken) {
    const W = wolken[id], t = nu() - W.start, groei = 1 - (1 - klem(t / 1.2, 0, 1)) ** 3, vol = klem((duur - t) / 1.8, 0, 1);
    W.mats.forEach((m, i) => { m.opacity = vol; m.rotation = t * 0.05 * (i - 1) + i; });
    for (const s of W.groep.children) {
      const { plek, maat, fase } = s.userData; s.position.copy(plek).multiplyScalar(groei); s.position.y += Math.sin(t * 0.7 + fase) * 0.12;
      const dichtbij = klem((c.distanceTo(hier.copy(s.position).add(W.groep.position)) - 1.6) / 1.2, 0, 1); s.visible = dichtbij > 0.45;      // vlak voor je neus geen plaatjes: van heel dichtbij zie je elkaar nog net
      s.scale.setScalar(maat * (0.3 + 0.7 * groei) * dichtbij);
    }
    const d = Math.hypot(c.x - W.p[0], (c.y - W.p[1]) * ROOK_PLAT, c.z - W.p[2]) / (W.R * groei + 0.01);
    if (d < 1.05 && vrijeLijn(W.p, c.toArray())) dicht = Math.max(dicht, klem((1.05 - d) / 0.35, 0, 1) * vol);
  }
  zetMist(dicht); waas.material.opacity = dicht * 0.35; return dicht > 0;
}
function vrijeLijn(a, b) { const v = b.map((w, i) => w - a[i]), l = Math.hypot(...v); return l < 0.01 || straal(a, v.map((w) => w / l), l) >= l - 0.02; }
function rookTussen(a, b) {      // zelfde regels als rook_ertussen in spel.py
  const v = b.map((w, i) => w - a[i]); if (Math.hypot(...v) < 1.8) return false;
  return Object.values(wolken).some((W) => {
    const t = nu() - W.start; if (t > config.werpwapens.rook.duur - 1.5) return false;
    const plat = [1, ROOK_PLAT, 1], lijn = v.map((w, i) => w * plat[i]), naar = W.p.map((w, i) => (w - a[i]) * plat[i]);
    const k = klem(lijn.reduce((s, w, i) => s + w * naar[i], 0) / lijn.reduce((s, w) => s + w * w, 0), 0, 1);
    return Math.hypot(...naar.map((w, i) => w - lijn[i] * k)) < W.R * 0.8 * Math.min(1, t) && vrijeLijn(W.p, a.map((w, i) => w + v[i] * k));
  });
}

// ---------- schieten ----------
function straal(o, d, max = 120) {
  let b = max;
  if (d[1] < 0) b = Math.min(b, -o[1] / d[1]);
  for (const k of dozen) {
    let a = 0, e = b;
    for (let i = 0; i < 3 && a <= e; i++) {
      if (Math.abs(d[i]) < 1e-9) { if (o[i] < k[i] || o[i] > k[i + 3]) a = 1e9; }
      else { const p = (k[i] - o[i]) / d[i], q = (k[i + 3] - o[i]) / d[i]; a = Math.max(a, Math.min(p, q)); e = Math.min(e, Math.max(p, q)); }
    }
    if (a <= e && a < b) b = a;
  }
  return b;
}
function spreiding() {
  const w = wapen(), basis = w.spreiding + (w.richten - w.spreiding) * ik.richt;
  return basis * (ik.laag ? 0.75 : 1) * (ik.opGrond ? 1 : 1.9) * (1 + Math.min(1, (ik.snelheid || 0) / 6) * 0.6 * (1 - ik.richt * 0.6)) + ik.hitte * (0.012 - 0.007 * ik.richt);
}
function probeerSchiet() {
  const w = wapen(), t = nu(), m = ik.munitie[ik.hand];
  const tik = toetsen.klik && t - toetsen.klik < 0.18;
  const wil = w.auto ? toetsen.muis || (aanraak && tik) : tik || (aanraak && !pad && toetsen.muis);   // op je telefoon blijft vasthouden schieten
  if (!wil || ik.prop || ik.verstop > 0 || fase !== "bezig" || ik.herlaad || t < ik.volgende || t < ik.wissel + 0.35) return;
  toetsen.klik = 0;
  if (zombies() && m[0] <= 0 && m[1] <= 0 && !w.bereik && ik.wapens.includes("mes")) { geluid.klik(); neemWapen(ik.wapens.indexOf("mes")); return; }     // kogels op: pak je mes
  if (m[0] <= 0 && !w.bereik) { geluid.klik(); ik.volgende = t + 0.25; herlaad(); return; }
  ik.volgende = Math.max(ik.volgende, t - 0.016) + 60 / w.rpm; if (!w.bereik) m[0]--;
  const o = [ik.x, ik.y + oogHoogte(), ik.z], dirs = [], s = spreiding();
  const mond = mondPlek();
  for (let i = 0; i < w.kogels; i++) {
    const hoek = Math.random() * 6.283, r = s * Math.sqrt(Math.random()), p = ik.pitch + ik.terug;
    const d = kijk(ik.yaw + Math.cos(hoek) * r / Math.max(0.2, Math.cos(p)), p + Math.sin(hoek) * r).map((v) => Math.round(v * 1e5) / 1e5); dirs.push(d);
    if (w.bereik || w.groep === "streak") continue; const a = straal(o, d); spoor(mond, new THREE.Vector3(o[0] + d[0] * a, o[1] + d[1] * a, o[2] + d[2] * a));
    if (zperk("kogels") > 1) spoor(mond.clone().setY(mond.y + 0.04), new THREE.Vector3(o[0] + d[0] * a, o[1] + d[1] * a + 0.08, o[2] + d[2] * a));      // Dubbelschot: twee kogels
  }
  stuurStaat(); stuur({ t: "f", o: o.map((v) => Math.round(v * 1000) / 1000), d: dirs, n: Math.round(tekenTijd * 1000) / 1000 });
  geluid.schot(ik.wapens[ik.hand], 0, 0, w.demper); if (!w.bereik && !w.gedempt) flits(mond, true);
  ik.terug += w.terugslag * (1 - 0.35 * ik.richt); ik.yaw += (Math.random() - 0.5) * w.terugslag * 0.7; ik.pitch = klem(ik.pitch + w.terugslag * 0.25, -1.5, 1.5);
  ik.stoot = 1; ik.hitte = Math.min(1, ik.hitte + 0.14); tekenMunitie();
  if (m[0] === 0) setTimeout(() => { if (ik.leeft && ik.munitie[ik.hand][0] === 0) herlaad(); }, 250);
}

// ---------- effecten ----------
const effecten = [], spoorGeo = new THREE.CylinderGeometry(0.012, 0.012, 1, 5).rotateX(Math.PI / 2), vonkGeo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
const spoorMat = new THREE.MeshBasicMaterial({ color: 0xffe2a0, transparent: true, opacity: 0.8 }), stofMat = new THREE.MeshBasicMaterial({ color: 0xc9bca4 }), vuurMat = new THREE.MeshBasicMaterial({ color: 0xffa640, toneMapped: false });
const flitsMat = new THREE.SpriteMaterial({ color: 0xffd27a, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, map: (() => { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "#fff"); r.addColorStop(0.3, "rgba(255,210,120,.8)"); r.addColorStop(1, "rgba(255,120,20,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })() });
const rookMat = flitsMat.clone(); rookMat.blending = THREE.NormalBlending; rookMat.color.set(0x5a5650);
function effect(obj, duur, stap) { scene.add(obj); effecten.push({ obj, duur, t: 0, stap }); }
function spoor(a, b, verborgen = false) {
  const l = a.distanceTo(b); if (l < 0.3) return;
  const m = new THREE.Mesh(spoorGeo, spoorMat), r = b.clone().sub(a).normalize(), len = Math.min(3.5, l * 0.5); m.scale.z = len; m.position.copy(a).addScaledVector(r, len / 2); m.lookAt(b);
  if (!verborgen) effect(m, Math.min(0.12, l / 260), (k) => m.position.copy(a).addScaledVector(r, len / 2 + (l - len) * k));
  if (effecten.length < 160) for (let i = 0; i < 4; i++) deeltje(b, stofMat, 2.2, 0.3, r);
}
function deeltje(p, mat, kracht, duur, weg) {
  const m = new THREE.Mesh(vonkGeo, mat), v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(kracht); if (weg) v.addScaledVector(weg, -1.2); m.position.copy(p);
  effect(m, duur * (0.6 + Math.random() * 0.8), (k, dt) => { v.y -= 7 * dt; m.position.addScaledVector(v, dt); m.scale.setScalar(1 - k * 0.8); });
}
let flitsKracht = 0;
function flits(p, eigen) {
  flitsLamp.position.copy(p); flitsKracht = 1; if (eigen) return;
  const s = new THREE.Sprite(flitsMat); s.position.copy(p); s.scale.setScalar(0.5 + Math.random() * 0.25); effect(s, 0.05, () => {});
}
function ontploffing(p) {
  const s = new THREE.Sprite(flitsMat); s.position.copy(p); effect(s, 0.3, (k) => s.scale.setScalar(2 + k * 6)); flitsLamp.position.copy(p); flitsKracht = 6;
  for (let i = 0; i < 7; i++) { const r = new THREE.Sprite(rookMat), v = new THREE.Vector3(Math.random() - 0.5, Math.random() * 0.7, Math.random() - 0.5).multiplyScalar(3); r.position.copy(p); effect(r, 1.1 + Math.random() * 0.5, (k, dt) => { r.position.addScaledVector(v, dt); r.scale.setScalar(1.2 + Math.sin(Math.min(1, k * 1.2) * Math.PI) * 2.6 * (1 - k * 0.6)); if (k > 0.85) r.scale.multiplyScalar((1 - k) / 0.15); }); }
  for (let i = 0; i < 26; i++) deeltje(p, i % 2 ? vuurMat : stofMat, 13, 0.6);
}
function waar(p) {
  const dx = p[0] - camera.position.x, dy = p[1] - camera.position.y, dz = p[2] - camera.position.z, a = Math.hypot(dx, dz);
  return [Math.hypot(a, Math.max(0, Math.abs(dy) - 1.7) * 2), a < 1 ? 0 : (dx * Math.cos(ik.yaw) - dz * Math.sin(ik.yaw)) / a * 0.8];
}

// ---------- Zombies ----------
const slijmMat = new THREE.MeshBasicMaterial({ color: 0x7a1c16 }), aardeMat = new THREE.MeshBasicMaterial({ color: 0x3a2c1e });
const zombie = maakZombies({
  scene, geluid, waar, kistWapens: () => wapenLijst.filter((id) => config.zombies.schade[config.wapens[id].groep]),
  spetter: (x, y, z, n) => { for (let i = 0; i < n; i++) deeltje(new THREE.Vector3(x, y, z), slijmMat, 5, 0.5); },
  aarde: (P, dt) => { if (Math.random() < dt * 14) deeltje(new THREE.Vector3(P.x, 0.1, P.z), aardeMat, 3.4, 0.5); },
  knal: (p, kleur) => { const m = new THREE.MeshBasicMaterial({ color: kleur }); for (let i = 0; i < 16; i++) deeltje(new THREE.Vector3(p.x, 0.5 + Math.random() * 1.5, p.z), m, 6, 0.6); geluid.plank(...waar([p.x, 1, p.z]), true); },
});
function zperk(naam) { return zombies() ? (ik.zperks ?? []).reduce((v, p) => config.zombies.perks[p][naam] ?? v, 1) : 1; }      // wat doen je gekochte perks?
const vol = () => 100 * zperk("levens");      // hoeveel levens je hebt als je helemaal genezen bent
function zetGebruik(aan) {
  if (!!toetsen.gebruik === aan) return; toetsen.gebruik = aan; $("k_gebruik").classList.toggle("aan", aan);
  if (zombies() && inPotje) { if (aan) stuurStaat(); stuur({ t: "gebruik", aan: aan ? 1 : 0 }); }
}
function tekenAanbod() {
  const a = ik.aanbod, hou = a?.[3]; $("zaanbod").hidden = !a; $("k_gebruik").hidden = !a; if (!a) { $("zbalk").hidden = true; return; }
  const doe = pad ? "Houd vierkant vast" : aanraak ? (hou ? "Houd de knop vast" : "Tik op de knop") : hou ? "Houd F vast" : "Druk op F";
  $("zaanbodtekst").textContent = `${doe}: ${a[1]}${a[2] ? ` (${a[2]} goud)` : ""}`;
  $("zaanbodtekst").classList.toggle("duur", a[2] > (mijnGoud() ?? 0));
  $("k_gebruik").textContent = { help: "Help", zelf: "Sta op", raam: "Bouw", pak: "Pak" }[a[0]] ?? "Koop";
}
const mijnGoud = () => ik.zstand?.s.find(([id]) => id === ikId)?.[1] ?? config?.zombies.goud;
function tekenZombieStand() {
  const z = ik.zstand; if (!z) return;
  $("zrondenr").textContent = z.ronde || ""; $("zrest").textContent = !z.ronde ? "Maak je klaar" : z.rest ? `nog ${z.rest}` : "Even rust";
  if ($("zgoudnu").textContent !== String(mijnGoud())) { $("zgoudnu").textContent = mijnGoud(); tekenAanbod(); }
  $("zspelers").replaceChildren(...z.s.filter(([id]) => id !== ikId).map(([id, goud, staat]) => { const r = el("div", "", staat); r.append(el("b", speler(id)?.naam ?? ""), el("span", staat === "neer" ? "ligt neer!" : staat === "dood" ? "dood" : goud)); return r; }));
  $("zperks").replaceChildren(...(ik.zperks ?? []).map((p) => { const i = el("b", config.zombies.perks[p].naam); i.style.background = config.zombies.perks[p].kleur; return i; }));
  $("zactief").textContent = z.actief.map((s, i) => (s ? `${config.zombies.bonussen[["klap", "goud"][i]].naam} ${s}` : "")).filter(Boolean).join("   ");
}

// ---------- eigen wapen in beeld ----------
let handModel = null, handFlits;
function maakHandModel(id, opzet) {
  const g = new THREE.Group(), w = maakWapen(id, opzet); g.add(w);
  const mouw = camoMateriaal(mijn.skin, config.skins[mijn.skin]).stof, schoen = new THREE.MeshStandardMaterial({ color: 0x24292b, roughness: 0.85 });
  const arm = (x, y, z, ex, ey, ez) => {
    const a = new THREE.Vector3(x, y, z), b = new THREE.Vector3(ex, ey, ez), m = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, a.distanceTo(b), 6, 12).rotateX(Math.PI / 2), mouw); m.name = "mouw"; m.position.copy(a).add(b).multiplyScalar(0.5); m.lookAt(b);
    const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.05, 6, 12), schoen); h.position.copy(a); h.rotation.x = 0.5; g.add(m, h);
    for (let i = 0; i < 4; i++) { const v = new THREE.Mesh(new THREE.CapsuleGeometry(0.0115, 0.045, 4, 8).rotateZ(Math.PI / 2), schoen); v.position.set(x * 0.6 + (x < 0 ? 0.02 : -0.02), y + 0.035 - i * 0.022, z - 0.022); g.add(v); }
  };
  const { groep } = config.wapens[id], mes = groep === "mes", kort = mes || groep === "pistool";
  if (mes) arm(0.004, -0.03, 0.03, 0.14, -0.3, 0.45); else arm(0.012, -0.1, kort ? 0.05 : id === "vk7" ? 0.13 : 0.1, 0.17, -0.34, 0.52);
  if (mes) return Object.assign(g, { userData: w.userData });
  if (kort) arm(-0.03, -0.11, 0.04, -0.22, -0.34, 0.45); else arm(-0.02, -0.055, groep === "smg" ? (id === "wesp" || id === "fret" ? -0.21 : id === "bunzing" ? -0.23 : -0.13) : id === "wolf" ? -0.24 : -0.32, -0.24, -0.36, 0.25);
  g.userData = w.userData; return g;
}
function pakWapen() { if (handModel) hand.remove(handModel); const id = ik.wapens[ik.hand], opzet = ik.opzet?.[id]; handModel = wapenModel[id + opzetSleutel(opzet)] ??= maakHandModel(id, opzet);
  handModel.traverse((o) => { if (o.name === "mouw") o.material = camoMateriaal(mijn.skin, config.skins[mijn.skin]).stof; }); hand.add(handModel); if (!handFlits) { handFlits = new THREE.Sprite(flitsMat.clone()); hand.add(handFlits); } }
function mondPlek() {
  const p = hand.localToWorld(new THREE.Vector3(0, 0.015, handModel.userData.mond)); // plek in handScene, om naar de echte wereld
  return p.applyEuler(camera.rotation).add(camera.position);
}
function tekenHand(dt) {
  const t = nu(), w = wapen(), kort = handModel.userData.kort, r = ik.richt * ik.richt * (3 - 2 * ik.richt), rust = [0.17, kort ? -0.15 : -0.19, kort ? -0.5 : -0.52], mik = [0, -handModel.userData.vizier, kort ? -0.5 : -0.42];
  hand.position.set(...rust.map((v, i) => v + (mik[i] - v) * r));
  ik.stoot = (ik.stoot || 0) * Math.exp((w.bereik ? -7 : -14) * dt); ik.zwaaiX *= Math.exp(-9 * dt); ik.zwaaiY *= Math.exp(-9 * dt);
  const v = Math.min(1, (ik.snelheid || 0) / 5) * (ik.opGrond ? 1 : 0.2) * (1 - r * 0.88), f = ik.loop * Math.PI;
  hand.position.x += Math.cos(f) * 0.014 * v - ik.zwaaiX * (1 - r * 0.8); hand.position.y += -Math.abs(Math.sin(f)) * 0.014 * v + ik.zwaaiY * (1 - r * 0.8) + Math.sin(t * 1.6) * 0.0016 * (1 - r); hand.position.z += ik.stoot * (0.03 + w.terugslag);
  ik.renArm = (ik.renArm || 0) + ((ik.rent ? 1 : 0) - (ik.renArm || 0)) * (1 - Math.exp(-10 * dt));
  hand.rotation.set(ik.stoot * w.terugslag * 1.6 * (1 - r * 0.7) - ik.renArm * 0.35, ik.renArm * 0.65, -ik.zwaaiX * 2);
  hand.position.y -= ik.renArm * 0.05;
  const op = klem((t - ik.wissel) / 0.35, 0, 1); hand.position.y -= (1 - op) * 0.28; hand.rotation.x -= (1 - op) * 0.7;
  const mag = handModel.userData.magazijn; mag.position.y = handModel.userData.magY;
  if (ik.herlaad) { const k = 1 - (ik.herlaad - t) / herlaadTijd(), b = Math.sin(klem(k * 1.15, 0, 1) * Math.PI); hand.rotation.z += b * 0.5; hand.rotation.x += b * 0.22; hand.position.y -= b * 0.06; if (k > 0.15 && k < 0.7) mag.position.y -= Math.sin((k - 0.15) / 0.55 * Math.PI) * 0.3; }
  handFlits.position.set(0, 0.015, handModel.userData.mond - 0.03); handFlits.visible = ik.stoot > 0.6 && !w.bereik;
  if (w.bereik) { hand.rotation.y += 0.25 + ik.stoot * 0.9; hand.rotation.z -= ik.stoot * 0.8; hand.position.x -= ik.stoot * 0.16; hand.position.y += ik.stoot * 0.05; hand.position.z -= ik.stoot * 0.2; } handFlits.scale.setScalar((0.12 + ik.stoot * 0.16) * (w.gedempt ? 0.35 : 1)); handFlits.material.rotation = t * 40;
}

// ---------- andere spelers ----------
function poppetjesBijwerken() {
  const ids = new Set(lobby.spelers.map((s) => s.id));
  for (const id in poppen) if (!ids.has(id) || poppen[id].team !== speler(id).team || poppen[id].skin !== speler(id).uit.skin || poppen[id].vriend !== isVriend(speler(id)) || poppen[id].isProp !== isProp(speler(id))) { scene.remove(poppen[id].groep); delete poppen[id]; }
  for (const s of lobby.spelers) if (s.id !== ikId && !poppen[s.id]) {
    if (isProp(s)) {                 // hunters zien alleen het voorwerp, zonder naam
      const groep = new THREE.Group(), vriend = s.team === mijnTeam(); groep.visible = false; scene.add(groep);
      const naam = vriend ? naamplaat(s.naam, teamKleur(s.team)) : null; if (naam) groep.add(naam);
      poppen[s.id] = { groep, naam, isProp: true, propNr: -1, team: s.team, skin: s.uit.skin, vriend, val: 0, laatsteSchot: -9 }; continue;
    }
    const groep = maakPoppetje(teamKleur(kleurTeam(s)), s.uit.skin, config.skins[s.uit.skin]); groep.visible = false; scene.add(groep);
    if (isVriend(s)) groep.add(naamplaat(s.naam, teamKleur(s.team)));
    poppen[s.id] = { groep, isProp: false, team: s.team, skin: s.uit.skin, vriend: isVriend(s), val: 0, laatsteSchot: -9 };
  }
}
let tekenTijd = 0;
const VERTRAGING = 0.1;    // anderen worden 0,1 s in het verleden getekend, zodat ze soepel bewegen
function tekenAnderen(dt) {
  if (!snaps.length) return;
  tekenTijd = Math.min(serverNu() - VERTRAGING, snaps.at(-1).n); tekenTijd = Math.max(tekenTijd, snaps[0].n);
  let b = snaps.findIndex((s) => s.n >= tekenTijd); if (b < 0) b = snaps.length - 1;
  const A = snaps[Math.max(0, b - 1)], B = snaps[b], k = B.n > A.n ? klem((tekenTijd - A.n) / (B.n - A.n), 0, 1) : 1;
  const inB = new Map(B.p.map((p) => [p[0], p])), inA = new Map(A.p.map((p) => [p[0], p]));
  for (const id in poppen) {
    const P = poppen[id], g = P.groep, q = inB.get(id), d = g.userData;
    if (!q) { g.visible = false; continue; }
    let p = inA.get(id) ?? q; const leeft = q[8];
    if (Math.hypot(p[1] - q[1], p[3] - q[3]) > 3) p = q;
    if (P.isProp) {
      if (!leeft || q[11] < 0) {
        if (g.visible && P.propNr >= 0 && q[11] >= 0) for (let i = 0; i < 24; i++) deeltje(new THREE.Vector3(P.x, g.position.y + 0.5, P.z), i % 2 ? stofMat : vuurMat, 6, 0.6);
        g.visible = false; P.val = 1; continue;
      }
      if (P.propNr !== q[11]) {
        P.propNr = q[11]; const id = propIds()[q[11]], h = kaarten[kaartId].props[id].maat[1]; if (P.model) g.remove(P.model); P.model = maakProp(id); g.add(P.model); P.hoog = h; if (P.naam) P.naam.position.y = h + 0.35;
      }
      const dy = ((q[4] - p[4] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      P.val = 0; g.visible = true; P.x = p[1] + (q[1] - p[1]) * k; P.z = p[3] + (q[3] - p[3]) * k; g.position.set(P.x, p[2] + (q[2] - p[2]) * k, P.z); g.rotation.y = p[4] + dy * k;
      continue;
    }
    if (leeft) {
      P.val = 0; g.visible = true; g.rotation.z = 0; const neer = q[6] & 32; P.neer = neer;
      const dy = ((q[4] - p[4] + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
      const x = p[1] + (q[1] - p[1]) * k, z = p[3] + (q[3] - p[3]) * k; P.x = x; P.z = z;
      const vx = (q[1] - p[1]), vz = (q[3] - p[3]), yaw = p[4] + dy * k;
      g.position.set(x, p[2] + (q[2] - p[2]) * k, z); g.rotation.y = yaw;
      g.rotation.x = neer ? -1.15 : 0; if (neer) g.position.y += 0.12;      // neer: achterover op de grond
      const f = q[6], loopt = f & 1, laag = !neer && f & 2;
      const vooruit = (-Math.sin(yaw) * vx - Math.cos(yaw) * vz) < -0.01 ? -1 : 1, oud = Math.floor(d.fase / Math.PI);
      d.fase += dt * (loopt ? (f & 16 ? 11.5 : laag ? 5.5 : 8.5) : 0) * vooruit;
      if (loopt && !laag && Math.floor(d.fase / Math.PI) !== oud) { const [a, pan] = waar([x, g.position.y, z]); if (a < 16) geluid.stap(0.13 * (1 - a / 16), pan); }
      const s = loopt ? Math.sin(d.fase) * 0.65 : 0; d.uit = (d.uit || 0) + (s - (d.uit || 0)) * Math.min(1, dt * 18);
      const buk = (d.buk = (d.buk || 0) + ((laag ? 1 : 0) - (d.buk || 0)) * Math.min(1, dt * 12));
      d.benen[0].rotation.x = d.uit + buk * 0.95; d.benen[1].rotation.x = -d.uit - buk * 0.8; d.boven.position.y = 0.86 - buk * 0.42; d.benen.forEach((b, i) => { b.position.y = 0.86 - buk * 0.42; b.scale.y = 1 - buk * 0.36; });
      const pitch = p[5] + (q[5] - p[5]) * k; d.armen.rotation.x = pitch; d.hoofd.rotation.x = pitch * 0.7; d.boven.rotation.x = -0.06 - (f & 16 ? 0.16 : 0);
      const wid = wapenLijst[q[9]], opzet = speler(id)?.opzet?.[wid], sleutel = wid + opzetSleutel(opzet);
      if (P.wapenNu !== sleutel) { P.wapenNu = sleutel; if (d.wapen) d.greep.remove(d.wapen); d.wapen = maakWapen(wid, opzet); d.wapen.traverse((o) => (o.castShadow = o.isMesh)); d.greep.add(d.wapen); }
    } else {
      P.val += dt; if (P.val > 2.6) { g.visible = false; continue; }
      const v = Math.min(1, P.val / 0.45); g.rotation.z = v * v * 1.5; if (P.val > 1.9) g.position.y -= dt * 0.7;
    }
  }
  const gezien = new Set();
  for (const [id, x, y, z, soort] of snaps.at(-1).g) {
    gezien.add(String(id)); let b = granaatBollen[id];
    if (!b) { b = granaatBollen[id] = new THREE.Mesh(soort === "flash" || soort === "rook" ? new THREE.CylinderGeometry(0.045, 0.045, 0.17, 12) : new THREE.SphereGeometry(0.075, 12, 10), new THREE.MeshStandardMaterial({ color: soort === "flash" ? 0xb9c0c2 : soort === "werper" ? 0xd9a53a : soort === "rook" ? 0x7d8f86 : 0x3c4a34, roughness: 0.6 })); b.castShadow = true; b.position.set(x, y, z); scene.add(b); }
    b.position.lerp(new THREE.Vector3(x, y, z), Math.min(1, dt * 22));
  }
  for (const id in granaatBollen) if (!gezien.has(id)) { scene.remove(granaatBollen[id]); delete granaatBollen[id]; }
}

// ==================== schermteksten ====================
let kortTimer;
function kortTekst(groot, klein) { ik.kortTot = nu() + 3; middenTekst(groot, klein); clearTimeout(kortTimer); kortTimer = setTimeout(() => { if ((ik.leeft || zombies()) && fase === "bezig") $("midden").replaceChildren(); }, 3000); }
function middenTekst(groot, klein = "") { $("midden").replaceChildren(document.createTextNode(groot)); if (klein) $("midden").append(el("small", klein)); }
function tekenMunitie() {
  $("perk").textContent = ik.perk ? `Perk: ${config.perks[ik.perk].naam}` : "";
  if (ik.prop) {
    const t = pad ? ["Driehoek", "L2", "R2", "R1"] : ["E", "Q", "F", "G"], kaal = aanraak && !pad;
    $("wapennaam").textContent = kaarten[kaartId].props[ik.prop].naam; $("reserve").textContent = ""; $("mag").textContent = ik.vastgezet ? "Vastgezet" : ""; $("mag").style.color = "";
    $("granaten").textContent = kaal ? "" : `Veranderen (${t[0]}): nog ${ik.wissels}\n${ik.vastgezet ? "Loslaten" : "Vastzetten"} (${t[1]})\nFluiten (${t[2]})\nFlashbangs (${t[3]}): ${ik.granaten}`; return;
  }
  const m = ik.munitie[ik.hand]; $("wapennaam").textContent = wapen().naam; $("mag").textContent = wapen().bereik ? "" : m[0]; $("reserve").textContent = wapen().bereik || wapen().groep === "streak" ? "" : oneindig() ? "\u221e" : m[1]; $("mag").style.color = m[0] <= wapen().magazijn * 0.25 ? "#ff7a5e" : ""; $("granaten").textContent = oneindig() || (aanraak && !pad) ? "" : ik.wapens[0] === "mes" ? (ik.wapens[1] === "mes" ? "" : `${pad ? "Driehoek" : "Toets 2"}: pistool`) : `${werpNaam(true)} (${pad ? "R1" : "G"}): ${ik.granaten}`; }
function tekenStand() {
  if (zombies()) { tekenZombieStand(); if (!$("scorebord").hidden) tekenBord(); return; }
  if (gungame()) {       // links jouw wapen, rechts de beste tegenstander
    const l = gunLijst(), n = Math.min(mijnTrede(), l.length - 1), ander = lobby.spelers.filter((s) => s.id !== ikId).sort((a, b) => b.n - a.n)[0];
    $("s0").textContent = n + 1; $("s1").textContent = ander ? Math.min(ander.n + 1, l.length) : 0;
    $("stand_doel").textContent = `Wapen ${n + 1} van ${l.length}${n + 1 < l.length ? `, hierna ${config.wapens[l[n + 1]].naam}` : ""}\n${ander ? `${ander.naam}: wapen ${Math.min(ander.n + 1, l.length)}` : ""}`;
    if (!$("scorebord").hidden) tekenBord(); return;
  }
  $("s0").textContent = lobby.score[0]; $("s1").textContent = lobby.score[1]; $("stand_doel").textContent = prophunt() ? `Ronde ${lobby.ronde} van ${lobby.rondes}, nog ${ik.propsOver ?? 0} ${ik.propsOver === 1 ? "prop" : "props"}` : infected() ? "Overlevers en besmetten" : `Eerste team met ${lobby.doel} kills wint`; if (!$("scorebord").hidden) tekenBord(); }
function tekenBord() {
  if (zombies()) {
    const tab = el("table"), kop = el("tr"); tab.append(el("caption", `Ronde ${ik.zstand?.ronde ?? 0}`)); kop.append(...["Speler", "Kills", "Goud", "Neer"].map((t) => el("th", t))); tab.append(kop);
    for (const [id, goud, , , neer, kills] of [...(ik.zstand?.s ?? [])].sort((a, b) => b[5] - a[5])) { const r = el("tr", "", id === ikId ? "ik" : ""); r.append(el("td", speler(id)?.naam ?? ""), el("td", kills), el("td", goud), el("td", neer)); tab.append(r); }
    $("bord").replaceChildren(tab); return;
  }
  if (gungame()) {
    const tab = el("table"), kop = el("tr"), l = gunLijst(); tab.append(el("caption", "Gun Game")); kop.append(...["Speler", "Wapen", "Kills", "Dood"].map((t) => el("th", t))); tab.append(kop);
    for (const s of [...lobby.spelers].sort((a, b) => b.n - a.n || b.k - a.k || a.d - b.d)) { const r = el("tr", "", s.id === ikId ? "ik" : ""), n = Math.min(s.n, l.length - 1); r.append(el("td", s.naam), el("td", `${n + 1}. ${config.wapens[l[n]].naam}`), el("td", s.k), el("td", s.d)); tab.append(r); }
    $("bord").replaceChildren(tab); return;
  }
  $("bord").replaceChildren(...[0, 1].map((t) => {
    const tab = el("table"), kop = el("tr"); tab.append(el("caption", `${teamNaam(t)}${prophunt() && lobby.fase !== "lobby" ? (t === lobby.prop_team ? " (props)" : " (hunters)") : ""}: ${lobby.score[t]}`)); kop.append(el("th", "Speler"), el("th", "Kills"), el("th", "Dood")); tab.append(kop);
    for (const s of lobby.spelers.filter((s) => s.team === t).sort((a, b) => b.k - a.k || a.d - b.d)) { const r = el("tr", "", s.id === ikId ? "ik" : ""); r.append(el("td", s.naam), el("td", s.k), el("td", s.d)); tab.append(r); }
    return tab;
  }));
}
const kaartDoeken = [0, 1].map(() => document.createElement("canvas")), KS = 7;      // beneden en boven
const verdieping = () => kaarten[kaartId]?.verdieping || 0, isBoven = (y) => verdieping() > 0 && y > verdieping() - 1;
function tekenKaart() {
  const [hx, hz] = kaarten[kaartId].half, V = verdieping();
  const plat = new Set(["dak", "rand", "dakpan", "schuurdak", "plafond", "luifel", "steiger", "vleugel", "systeemplafond", "nachtplafond"]), muren = new Set(["ziekmuur", "tuinmuur", "muur", "huis", "schuur", "snelbouw", "betonmuur", "behang", "gevel", "wit", "kasteelmuur", "slurf"]);
  kaartDoeken.forEach((doek, boven) => {
    doek.width = 2 * hx * KS; doek.height = 2 * hz * KS; const g = doek.getContext("2d"), vak = (kleur, x, z, b, d) => { g.fillStyle = kleur; g.fillRect((x - b / 2 + hx) * KS, (z - d / 2 + hz) * KS, b * KS, d * KS); };
    vak(boven ? "#8fa3a2" : "#cfd8d2", 0, 0, 2 * hx, 2 * hz);
    if (boven) for (const [x, y, z, b, h, d] of blokken) if (Math.abs(y + h - V) < 0.01) vak("#cfd8d2", x, z, b, d);       // de vloer boven
    for (const [x, y, z, b, , d, s] of blokken) if (!plat.has(s) && (boven ? y > V - 0.1 && y < V + 2 : y < 2)) vak(muren.has(s) ? "#0b3b45" : "#5d7d80", x, z, b, d);
  });
}
function tekenRadar() {
  const boven = isBoven(ik.drone?.y ?? ik.y), kaartDoek = kaartDoeken[boven ? 1 : 0], c = $("kaart"), g = c.getContext("2d"), m = 95, t = nu(), uav = uavAan(), mx = ik.drone?.x ?? ik.x, mz = ik.drone?.z ?? ik.z;
  if (uav !== ik.uavWas) { ik.uavWas = uav; c.classList.toggle("uav", uav); tekenStreaks(); }
  let verst = 1; if (uav) for (const id in poppen) { const P = poppen[id]; if (P.groep.visible && !P.val) verst = Math.max(verst, Math.hypot(P.x - mx, P.z - mz)); }
  ik.radarZoom = (ik.radarZoom ?? 1) + ((uav ? klem(82 / (verst * KS), 0.15, 1) : 1) - (ik.radarZoom ?? 1)) * 0.08; const S = KS * ik.radarZoom;      // met een UAV zoomt de kaart uit tot iedereen erop staat
  g.clearRect(0, 0, 190, 190); g.save(); g.translate(m, m); g.rotate(ik.yaw); g.drawImage(kaartDoek, -(mx + kaarten[kaartId].half[0]) * S, -(mz + kaarten[kaartId].half[1]) * S, kaartDoek.width * ik.radarZoom, kaartDoek.height * ik.radarZoom);
  for (const id in poppen) { const P = poppen[id]; if (!P.groep.visible || P.val) continue; if (!P.vriend && !uav && t - P.laatsteSchot > 1.6) continue;
    let x = (P.x - mx) * S, z = (P.z - mz) * S; const a = Math.hypot(x, z); if (a > 86) { x *= 86 / a; z *= 86 / a; } g.fillStyle = "#" + TEAMKLEUR[teamKleur(kleurTeam({ id, team: P.team }))].toString(16).padStart(6, "0"); g.strokeStyle = "#fff"; g.lineWidth = 2; const anders = isBoven(P.groep.position.y) !== boven; g.globalAlpha = anders ? 0.55 : 1; g.beginPath(); g.arc(x, z, anders ? 4 : 6, 0, 7); g.fill(); g.stroke(); g.globalAlpha = 1; }       // klein en licht = andere verdieping
  const box = zombie.kistPlek(); if (box) { let x = (box.x - mx) * S, z = (box.z - mz) * S; const a = Math.hypot(x, z); if (a > 86) { x *= 86 / a; z *= 86 / a; } g.fillStyle = "#5cc8ff"; g.strokeStyle = "#07282f"; g.lineWidth = 2; g.fillRect(x - 5, z - 5, 10, 10); g.strokeRect(x - 5, z - 5, 10, 10); }      // blauw blokje = mystery box
  g.restore(); g.fillStyle = "#fff"; g.strokeStyle = "#07282f"; g.lineWidth = 2; g.beginPath(); g.moveTo(m, m - 10); g.lineTo(m + 7, m + 7); g.lineTo(m, m + 3); g.lineTo(m - 7, m + 7); g.closePath(); g.fill(); g.stroke();
}
function tekenHud(dt) {
  const kr = $("kruis"), snip = wapen().groep === "sniper", kijker = snip && ik.richt > 0.85 && ik.leeft && !ik.drone;
  if (kijker && $("kijker").style.display !== "block") tekenZoom(); $("kijker").style.display = kijker ? "block" : "none"; kr.style.opacity = !ik.leeft || ik.richt > 0.4 || ik.rent ? 0 : 1;
  const g = 3 + (wapen().bereik ? 0.012 : spreiding()) / Math.tan(camera.fov * Math.PI / 360) * innerHeight / 2, i = kr.children; i[0].style.left = g + "px"; i[1].style.left = -g - 9 + "px"; i[2].style.top = g + "px"; i[3].style.top = -g - 9 + "px";
  $("hpgetal").textContent = ik.leeft && !ik.neer ? Math.max(0, ik.hp) : 0; $("hpbalk").style.width = (ik.leeft ? ik.hp / vol() * 100 : 0) + "%"; $("hpbalk").style.background = ik.hp < 35 ? "#ff5a3c" : "#fff";
  ik.pijn *= Math.exp(-3 * dt); $("pijn").style.opacity = kijktMee() ? 0 : ik.leeft ? klem((1 - ik.hp / vol()) * 0.75 + ik.pijn * 0.3, 0, 1) : 0.6;
  $("wit").style.opacity = ik.leeft ? klem(((ik.blindTot || 0) - nu()) / 1.3, 0, 1) : 0;
  const sinds = nu() - (ik.vanTijd ?? -9); $("richting").style.opacity = klem(1.4 - sinds, 0, 1); $("richting").style.transform = `rotate(${-(ik.vanHoek ?? 0) + ik.yaw}rad)`;
  const zoekt = prophunt() && inPotje && fase === "bezig" && ik.verstop > 0 && !ik.prop && ik.leeft; $("zwart").hidden = !zoekt; if (zoekt) $("zwarttel").textContent = Math.ceil(ik.verstop);
  document.body.classList.toggle("kijkmee", kijktMee());
  if (ik.neer && ik.leeft && fase === "bezig") middenTekst("Je ligt neer", `${ik.zelf ? "Help jezelf overeind" : "Wacht op hulp van een teamgenoot"}. Nog ${Math.max(0, Math.ceil(ik.neer - nu()))} seconden.`);
  if (!ik.leeft && !prophunt() && !zombies() && fase === "bezig" && ik.doodTot) middenTekst("Uitgeschakeld", `${ik.doodDoor}. Terug over ${Math.max(0, Math.ceil(ik.doodTot - nu()))}`);
  tekenRadar();
}

// ==================== hoofdlus ====================
let vorige = nu(), draai = 0.6;
function lus() {
  requestAnimationFrame(lus);
  const t = nu(), dt = Math.min(0.05, t - vorige); vorige = t;
  leesPad(dt);
  if (inPotje && config) {
    if (ik.leeft) {
      if (ik.herlaad && t >= ik.herlaad) { const m = ik.munitie[ik.hand], n = Math.min(wapen().magazijn - m[0], m[1]); m[0] += n; if (!oneindig()) m[1] -= n; ik.herlaad = 0; tekenMunitie(); }
      const stappen = Math.ceil(dt / 0.02); for (let i = 0; i < stappen; i++) beweeg(dt / stappen);
      const wilRicht = toetsen.richt && !ik.drone && !wapen().bereik && !ik.herlaad && t > ik.wissel + 0.3 ? 1 : 0; ik.richt = klem(ik.richt + (wilRicht ? dt : -dt) / 0.17, 0, 1);
      ik.terug *= Math.exp(-9 * dt); ik.hitte = Math.max(0, ik.hitte - dt * 1.4); ik.stapY *= Math.exp(-14 * dt); ik.schud *= Math.exp(-4 * dt);
    }
    tekenAnderen(dt); zombie.teken(dt, tekenTijd); if (ik.drone) vliegDrone(dt); tekenDrones(dt);
    const laag = ik.leeft ? oogHoogte() + ik.stapY : 0.45; ik.camY = ik.leeft ? laag : (ik.camY ?? 1) + (laag - (ik.camY ?? 1)) * Math.min(1, dt * 6);
    camera.position.set(ik.x, ik.y + ik.camY, ik.z);
    const sch = ik.schud * 0.03; camera.rotation.set(ik.pitch + ik.terug + (Math.random() - 0.5) * sch, ik.yaw + (Math.random() - 0.5) * sch, ik.leeft ? 0 : 0.5);
    if (ik.drone) {
      const D = ik.drone; D.lijf.position.set(ik.x, ik.y, ik.z); D.lijf.rotation.y = D.lijfYaw;
      camera.position.set(D.x, D.y, D.z); camera.rotation.set(ik.pitch, ik.yaw, -(D.vx * Math.cos(ik.yaw) - D.vz * Math.sin(ik.yaw)) * 0.015);
    } else if (ik.leeft && ik.prop) {
      if (!ik.vastgezet) ik.propYaw = ik.yaw;
      eigenProp.position.set(ik.x, ik.y + ik.stapY, ik.z); eigenProp.rotation.y = ik.propYaw; volgCamera(ik.x, ik.y + ik.stapY, ik.z, ik.hoog);
    } else if (kijktMee()) {
      if (eigenProp) eigenProp.visible = false;
      const [id, P] = meekijkPop() ?? []; if (P) { volgCamera(P.x, P.groep.position.y, P.z, P.isProp ? P.hoog : 1.7); ik.x = P.x; ik.z = P.z; }
      $("wapennaam").textContent = P ? `Je kijkt mee met ${speler(id)?.naam}` : "Je kijkt mee"; for (const k of ["mag", "reserve", "granaten"]) $(k).textContent = "";
    }
    ik.zoomNu += ((ik.zoom === 2 && wapen().groep === "sniper" ? 2 : 1) - ik.zoomNu) * (1 - Math.exp(-16 * dt)); if (Math.abs(ik.zoomNu - Math.round(ik.zoomNu)) < 0.002) ik.zoomNu = Math.round(ik.zoomNu);
    const fov = 2 * Math.atan(Math.tan(basisFov() * Math.PI / 360) / (1 + (wapen().zoom * ik.zoomNu - 1) * ik.richt)) * 180 / Math.PI + (ik.renArm || 0) * 4;
    if (Math.abs(camera.fov - fov) > 0.01) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();
    if (ik.leeft) { if (!ik.prop && !ik.drone) { tekenHand(dt); hand.updateMatrixWorld(true); probeerSchiet(); } if (nu() - staatTijd > 1 / 31) stuurStaat(); }
    if (aanraak || pad) { ik.hulp = ik.leeft && !ik.prop && !ik.drone && mikHulp(); tekenDuim(); }
    tekenHud(dt);
  } else {
    draai += dt * 0.04; const [rx, ry, rz] = wereld?.userData.draai ?? [25, 9.5, 17]; camera.position.set(Math.cos(draai) * rx, ry, Math.sin(draai) * rz); camera.lookAt(0, 1.5, 0);
    if (camera.fov !== 60) { camera.fov = 60; camera.updateProjectionMatrix(); }
  }
  for (let i = effecten.length - 1; i >= 0; i--) { const e = effecten[i]; e.t += dt; if (e.t >= e.duur) { scene.remove(e.obj); effecten.splice(i, 1); } else e.stap(e.t / e.duur, dt); }
  wereld?.userData.licht?.(camera.position.x, camera.position.z, dt);
  flitsKracht *= Math.exp(-28 * dt); flitsLamp.intensity = flitsKracht * 14;
  const inRook = inPotje ? tekenRook() : (zetMist(0), false);
  renderer.clear(); renderer.render(scene, camera);
  if (inRook) renderer.render(waasScene, handCam);
  if (inPotje && ik.leeft && !ik.prop && !ik.drone && handModel && !(wapen().groep === "sniper" && ik.richt > 0.85)) { renderer.clearDepth(); renderer.render(handScene, handCam); }
}
verbind();
lus();
