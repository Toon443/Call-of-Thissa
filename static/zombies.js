// Zombies: alles wat je alleen in die modus ziet. De regels staan in zombies.py op de server.
import * as THREE from "./lib/three.module.js";
import { voegSamen, propMat, teken } from "./props.js";
import { maakWapen } from "./modellen.js";

const PLANKEN = 6, MAX = 64;                    // 24 levende zombies en nog wat die net gevallen zijn
const BUITEN = 0, SLOOPT = 1, KLIMT = 2, BINNEN = 3, STAAT_OP = 4, SLAAT = 8;
const H = Math.PI / 2, klem = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- hoe een zombie eruitziet: zes losse delen, die we per zombie op hun plek zetten ----------
const KLEREN = {
  ziekenhuis: [[0x9fc4c0, 0x86aaa6, 0x7f9a78], [0xd8d8cc, 0x4a5a66, 0x8a9b74]],      // patiënt en arts: jas, broek, huid
  kerkhof: [[0x3d3a38, 0x2b2a2c, 0x7c8f6c], [0x6b5138, 0x3a3026, 0x93997a]],         // in hun nette pak
};
const BLOED = 0x5e1512;
function zombieDelen([jas, broek, huid]) {
  const vorm = (maak) => voegSamen(teken(maak));
  return {
    romp: vorm(({ D }) => {
      D(jas, 0.42, 0.36, 0.23, 0, 0.42, 0, 0.06); D(jas, 0.38, 0.26, 0.22, 0.01, 0.13, 0); D(huid, 0.13, 0.12, 0.13, 0, 0.64, 0);
      D(BLOED, 0.19, 0.2, 0.02, -0.06, 0.36, -0.125, 0.06); D(BLOED, 0.12, 0.1, 0.02, 0.1, 0.12, -0.112); D(huid, 0.1, 0.13, 0.02, 0.1, 0.33, -0.12, 0.06);
      for (const y of [0.29, 0.33, 0.37]) D(0xcfc9ae, 0.09, 0.012, 0.025, 0.1, y, -0.122); D(jas, 0.1, 0.14, 0.05, -0.14, -0.05, -0.08, 0.2); D(jas, 0.12, 0.17, 0.05, 0.12, -0.06, 0.07, -0.15);
    }),
    hoofd: vorm(({ D, B }) => {
      D(huid, 0.19, 0.2, 0.2, 0, 0.13, 0); D(huid, 0.15, 0.08, 0.15, 0, 0.0, -0.035, 0.22); D(0x2a1512, 0.11, 0.045, 0.02, 0, 0.045, -0.105); D(0xcfc9ae, 0.09, 0.012, 0.02, 0, 0.063, -0.11);
      B(0x3a332a, 0.115, 0, 0.2, 0.02, 0.62, 8); D(0x211a17, 0.055, 0.045, 0.012, -0.045, 0.145, -0.1); D(0x211a17, 0.055, 0.045, 0.012, 0.045, 0.145, -0.1); D(huid, 0.035, 0.05, 0.03, 0, 0.105, -0.11); D(BLOED, 0.06, 0.09, 0.012, 0.075, 0.2, -0.1);
    }),
    arm: vorm(({ D }) => { D(jas, 0.11, 0.3, 0.12, 0, -0.13, 0); D(huid, 0.085, 0.28, 0.085, 0, -0.4, 0); D(BLOED, 0.09, 0.05, 0.09, 0, -0.3, 0); D(huid, 0.09, 0.1, 0.05, 0, -0.57, 0); for (const x of [-0.03, 0, 0.03]) D(huid, 0.018, 0.08, 0.02, x, -0.65, -0.01, 0.25); }),
    been: vorm(({ D }) => { D(broek, 0.16, 0.44, 0.18, 0, -0.2, 0); D(broek, 0.13, 0.26, 0.15, 0, -0.52, 0.01); D(huid, 0.09, 0.18, 0.1, 0, -0.7, 0.01); D(0x2b2622, 0.13, 0.09, 0.25, 0, -0.81, -0.04); }),
  };
}
const oogMat = new THREE.MeshBasicMaterial({ color: 0xffb020, toneMapped: false, fog: false });
const M4 = () => new THREE.Matrix4(), lijf = M4(), deel = M4(), hulp = M4(), NUL = M4().makeScale(0, 0, 0), eu = new THREE.Euler(), een = new THREE.Vector3(1, 1, 1), qu = new THREE.Quaternion(), plekje = new THREE.Vector3();
const zetMatrix = (m, x, y, z, rx = 0, ry = 0, rz = 0) => m.compose(plekje.set(x, y, z), qu.setFromEuler(eu.set(rx, ry, rz, "YXZ")), een);

// ---------- bordjes en losse dingen ----------
function bordje(b, h, teken2d) {
  const c = document.createElement("canvas"); c.width = b; c.height = h; teken2d(c.getContext("2d"), b, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const licht = (kleur) => new THREE.MeshBasicMaterial({ color: kleur, toneMapped: false });
function tekst(g, t, x, y, maat, breed) { g.font = `800 ${maat}px Stencil, sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(t, x, y, breed); }
const gloed = (() => { let t; return () => (t ??= bordje(64, 64, (g) => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,1)"); r.addColorStop(0.35, "rgba(255,255,255,.45)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); })); })();
function gloedPlaat(kleur, maat, kracht = 0.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gloed(), color: kleur, transparent: true, opacity: kracht, blending: THREE.AdditiveBlending, depthWrite: false })); s.scale.setScalar(maat); return s;
}
function perkAutomaat(perk) {
  const g = new THREE.Group(), kleur = new THREE.Color(perk.kleur).getHex();
  g.add(new THREE.Mesh(voegSamen(teken(({ D, C }) => {
    D(kleur, 1.06, 1.35, 0.62, 0, 0.72, 0); D(0x23282b, 1.1, 0.1, 0.68, 0, 0.05, 0); D(0xd9d5c8, 1.1, 0.07, 0.68, 0, 1.42, 0); D(kleur, 1.0, 0.6, 0.4, 0, 1.76, 0.06); D(0xd9d5c8, 1.08, 0.06, 0.46, 0, 2.07, 0.06);
    D(0x23282b, 0.5, 0.36, 0.05, 0.18, 0.5, -0.31); D(0xb9c0c2, 0.1, 0.2, 0.04, -0.32, 0.6, -0.32); for (let i = 0; i < 3; i++) C([kleur, 0xf0b520, 0xd9d5c8][i], 0.045, 0.045, 0.2, 0.04 + i * 0.13, 0.46, -0.3, 0, 0, 0, 10);
    D(0x8d979b, 0.9, 0.03, 0.03, 0, 1.12, -0.32); D(0x8d979b, 0.9, 0.03, 0.03, 0, 0.86, -0.32);
  })), propMat));
  const plaat = new THREE.Mesh(new THREE.PlaneGeometry(0.94, 0.52), new THREE.MeshBasicMaterial({ toneMapped: false, map: bordje(376, 208, (c, b, h) => {
    c.fillStyle = "#fff6dc"; c.fillRect(0, 0, b, h); c.fillStyle = perk.kleur; c.fillRect(8, 8, b - 16, h - 16); c.fillStyle = "#fff"; const w = perk.naam.split(" "); w.forEach((t, i) => tekst(c, t, b / 2, h / 2 + (i - (w.length - 1) / 2) * 76, 72, b - 40));
  }) })); plaat.position.set(0, 1.76, -0.145); plaat.rotation.y = Math.PI; g.add(plaat);
  const buis = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.03, 0.03), licht(perk.kleur)); buis.position.set(0, 1.46, -0.32); g.add(buis);
  const s = gloedPlaat(perk.kleur, 3.4, 0.4); s.position.set(0, 1.5, -0.55); g.add(s);
  return g;
}
function maakKist() {                           // de mystery box: een krat met een deksel en vraagtekens
  const g = new THREE.Group(), hout = teken(({ D }) => {
    D(0x5b4128, 1.76, 0.62, 0.84, 0, 0.35, 0); for (const y of [0.14, 0.35, 0.56]) D(0x7a5a37, 1.8, 0.16, 0.88, 0, y, 0); for (const x of [-0.84, 0.84]) D(0x3b2a1a, 0.12, 0.68, 0.92, x, 0.35, 0);
  }), deksel = new THREE.Group(), klep = new THREE.Mesh(voegSamen(teken(({ D }) => { D(0x7a5a37, 1.8, 0.09, 0.9, 0, 0.04, -0.45); for (const x of [-0.84, 0.84]) D(0x3b2a1a, 0.13, 0.12, 0.93, x, 0.045, -0.45); })), propMat);
  g.add(new THREE.Mesh(voegSamen(hout), propMat)); deksel.position.set(0, 0.69, 0.45); deksel.add(klep); g.add(deksel);
  const vraag = bordje(256, 96, (c) => { c.clearRect(0, 0, 256, 96); c.fillStyle = "#7fe3ff"; for (const x of [48, 128, 208]) tekst(c, "?", x, 52, 92); });
  const v = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.5), new THREE.MeshBasicMaterial({ map: vraag, transparent: true, toneMapped: false })); v.position.set(0, 0.35, -0.455); v.rotation.y = Math.PI; g.add(v);
  const zuil = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 9, 20, 1, true).translate(0, 4.5, 0), new THREE.MeshBasicMaterial({ color: 0x5cc8ff, transparent: true, opacity: 0.09, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); g.add(zuil);
  const s = gloedPlaat(0x5cc8ff, 3, 0.45); s.position.y = 0.8; g.add(s);
  const houder = new THREE.Group(); houder.position.y = 1.0; g.add(houder);
  const kabouter = new THREE.Mesh(voegSamen(teken(({ C, B }) => { C(0x2a66a8, 0.1, 0.16, 0.34, 0, 0.17, 0); B(0xe0b08a, 0.1, 0, 0.42, 0); B(0xf4f1e6, 0.1, 0, 0.35, -0.05, 1.1); C(0xc93a28, 0.0, 0.13, 0.34, 0, 0.64, 0); B(0xd98a70, 0.03, 0, 0.43, -0.1); })), propMat); kabouter.visible = false; houder.add(kabouter);
  return Object.assign(g, { userData: { deksel, houder, kabouter, open: 0, wapen: null } });
}

/** Het beeld van Zombies. h = wat main.js uitleent: scene, geluid, waar (afstand tot jou), deeltje, wapens. */
export function maakZombies(h) {
  let groep = null, kaart = null, staat = null, delen = null, zsnaps = [], poppen = {}, lijken = [], deuren = [], planken = null, kist = null, bonus = {}, gromTijd = 0, kistKies = 0, tijd = 0;

  function bouw(id, k, config) {                // alles wat vaststaat op deze map
    stop(); kaart = k.zombies; groep = new THREE.Group(); h.scene.add(groep);
    delen = KLEREN[id].map((kl) => {
      const vorm = zombieDelen(kl), maak = (geo, mat = propMat) => { const m = new THREE.InstancedMesh(geo, mat, MAX); m.frustumCulled = false; m.castShadow = mat === propMat; m.count = 0; groep.add(m); return m; };
      const oog = new THREE.BoxGeometry(0.03, 0.022, 0.012), ogen = voegSamen([-1, 1].map((s) => ({ geo: oog.clone().translate(s * 0.045, 0.148, -0.108) })));
      return { romp: maak(vorm.romp), hoofd: maak(vorm.hoofd), arm1: maak(vorm.arm), arm2: maak(vorm.arm), been1: maak(vorm.been), been2: maak(vorm.been), ogen: maak(ogen, oogMat) };
    });
    // deuren: dikke planken met de prijs erop
    deuren = kaart.deuren.map((d) => {
      const g = new THREE.Group(), langsX = d.richting === "x"; g.position.set(d.p[0], 0, d.p[1]); if (!langsX) g.rotation.y = H;
      g.add(new THREE.Mesh(voegSamen(teken(({ D }) => { for (let i = 0; i < 6; i++) D([0x6d4e30, 0x7b5a39, 0x60442a][i % 3], 0.385, 2.36, 0.12, (i - 2.5) * 0.4, 1.19, 0); for (const y of [0.4, 1.95]) for (const s of [-1, 1]) D(0x4b5357, 2.36, 0.13, 0.03, 0, y, s * 0.075); D(0x54402a, 2.5, 0.18, 0.2, 0, 1.2, 0, 0, 0, 0.42); })), propMat));
      const plaat = bordje(256, 112, (c) => { c.fillStyle = "#1c1a17"; c.fillRect(0, 0, 256, 112); c.strokeStyle = "#ffd23c"; c.lineWidth = 6; c.strokeRect(6, 6, 244, 100); c.fillStyle = "#ffd23c"; tekst(c, `${d.prijs} goud`, 128, 60, 54, 226); });
      for (const s of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.4), new THREE.MeshBasicMaterial({ map: plaat })); m.position.set(0, 1.5, s * 0.13); if (s < 0) m.rotation.y = Math.PI; g.add(m); }
      groep.add(g); return g;
    });
    planken = new THREE.InstancedMesh(new THREE.BoxGeometry(1.86, 0.17, 0.05), new THREE.MeshStandardMaterial({ color: 0x8a6a45, roughness: 0.9 }), kaart.ramen.length * PLANKEN); planken.frustumCulled = false; groep.add(planken);
    if (kaart.graven.length) groep.add(new THREE.Mesh(voegSamen(teken(({ D, B }) => { for (const { p: [x, z] } of kaart.graven) { D(0x3a2c1e, 1.0, 0.05, 1.8, x, 0.02, z); for (let i = 0; i < 6; i++) B([0x46351f, 0x33271a][i % 2], 0.17, x + (i % 2 - 0.5) * 0.55, 0.04, z + (i - 2.5) * 0.28, 0.4, 7); } })), propMat));
    for (const p of kaart.plekken) {            // automaten en wapens aan de muur
      const [x, z] = p.p, [nx, nz] = p.n, yaw = Math.atan2(-nx, -nz);      // voorkant (-z) wijst de kamer in
      if (p.soort === "perk") { const m = perkAutomaat(config.zombies.perks[p.wat]); m.position.set(x + nx * 0.35, 0, z + nz * 0.35); m.rotation.y = yaw; groep.add(m); }
      if (p.soort === "wapen") {
        const m = new THREE.Group(), bord = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.75), new THREE.MeshBasicMaterial({ map: bordje(384, 192, (c) => { c.fillStyle = "#b9b49c"; c.fillRect(0, 0, 384, 192); c.strokeStyle = "#3a3426"; c.lineWidth = 6; c.strokeRect(5, 5, 374, 182); c.fillStyle = "#1c1a14"; tekst(c, `${config.wapens[p.wat].naam}  ${p.prijs}`, 192, 158, 40, 350); }) }));
        bord.rotation.y = Math.PI; bord.position.set(0, 1.55, -0.02); m.add(bord); const w = maakWapen(p.wat); w.rotation.y = H; w.scale.setScalar(1.15); w.position.set(-0.1, 1.68, -0.09); m.add(w); m.position.set(x, 0, z); m.rotation.y = yaw; groep.add(m);
      }
      if (p.soort === "kist") { const m = new THREE.Mesh(voegSamen(teken(({ D }) => { D(0x3d3020, 1.7, 0.14, 0.84, 0, 0.07, 0); D(0x4a3a26, 1.2, 0.1, 0.5, 0.1, 0.19, 0.05, 0, 0.3); D(0x4a3a26, 0.9, 0.09, 0.12, -0.2, 0.27, 0, 0, -0.5); })), propMat); m.position.set(x + nx * 0.45, 0, z + nz * 0.45); m.rotation.y = yaw; groep.add(m); p.model = m; }
    }
    kist = maakKist(); groep.add(kist);
  }
  function stop() {
    if (groep) { h.scene.remove(groep); groep.traverse((o) => { if (o.isInstancedMesh) o.dispose(); }); }
    groep = kaart = staat = null; zsnaps = []; poppen = {}; lijken = []; bonus = {};
  }

  function zetStaat(m, config) {                // deuren, planken, de box en bonussen
    if (!groep) return; const oud = staat; staat = m;
    deuren.forEach((d, i) => { const open = m.open.includes(i); if (open && d.visible && oud) h.knal(d.position, 0x7b5a39); d.visible = !open; });
    m.ramen.forEach((n, r) => { const { p: [x, z], n: [nx, nz] } = kaart.ramen[r]; for (let i = 0; i < PLANKEN; i++) planken.setMatrixAt(r * PLANKEN + i, i < n ? zetMatrix(hulp, x + (i % 2 ? 0.17 : -0.17) * nx, 1.16 + i * 0.215, z + (i % 2 ? 0.17 : -0.17) * nz, 0, nx ? H : 0, [0.05, -0.07, 0.03, -0.04, 0.09, -0.05][i]) : NUL); });
    planken.instanceMatrix.needsUpdate = true;
    const [plek, wat, wapen] = m.kist, p = kaart.plekken[plek], u = kist.userData;
    kaart.plekken.forEach((q, i) => { if (q.model) q.model.visible = i !== plek; });
    kist.position.set(p.p[0] + p.n[0] * 0.45, 0, p.p[1] + p.n[1] * 0.45); kist.rotation.y = Math.atan2(-p.n[0], -p.n[1]);
    if (wat !== oud?.kist[1]) { if (wat === "draait") { u.start = tijd; h.geluid.kist(...h.waar([kist.position.x, 1, kist.position.z])); } if (wat === "weg") h.geluid.kabouter(...h.waar([kist.position.x, 1, kist.position.z])); }
    u.staat = wat; u.kabouter.visible = wat === "weg"; toonInKist(wat === "klaar" ? wapen : null);
    const er = new Set(m.bonus.map((b) => String(b[0])));
    for (const id in bonus) if (!er.has(id)) { groep.remove(bonus[id]); delete bonus[id]; }
    for (const [id, soort, x, z] of m.bonus) if (!bonus[id]) {
      const b = config.zombies.bonussen[soort], g = new THREE.Group(), s = gloedPlaat(b.kleur, 2.2, 0.7), bord = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, map: bordje(256, 128, (c) => { c.fillStyle = b.kleur; c.strokeStyle = "#0009"; c.lineWidth = 10; const w = b.naam.split(" "); w.forEach((t, i) => { const y = 64 + (i - (w.length - 1) / 2) * 56; c.font = "800 56px Stencil, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.strokeText(t, 128, y, 240); c.fillText(t, 128, y, 240); }); }) }));
      bord.scale.set(1.1, 0.55, 1); g.add(s, bord); g.position.set(x, 0.9, z); groep.add(g); bonus[id] = g;
    }
  }
  function toonInKist(id) {
    const u = kist.userData; if (u.wapenId === id) return; u.wapenId = id; if (u.wapen) u.houder.remove(u.wapen); u.wapen = null;
    if (id) { u.wapen = maakWapen(id); u.wapen.rotation.y = H; u.wapen.position.x = -0.1; u.wapen.scale.setScalar(1.3); u.houder.add(u.wapen); }
  }

  function snap(n, lijst) {
    if (!groep) return; zsnaps.push({ n, p: new Map(lijst.map((z) => [z[0], z])) }); if (zsnaps.length > 24) zsnaps.shift();
  }
  function dood(id, hoofd) {                    // hij valt om en zakt daarna weg
    const P = poppen[id]; if (!P) return; delete poppen[id]; P.val = 0; P.kopEraf = hoofd; P.kant = Math.random() < 0.5 ? 1 : -1; lijken.push(P); if (lijken.length > MAX - 28) lijken.shift();
    h.spetter(P.x, P.y + (hoofd ? 1.6 : 1.1), P.z, hoofd ? 14 : 7); h.geluid.zombieDood(...h.waar([P.x, 1, P.z]));
  }

  function tekenEen(P, nr, dt) {                // zet de zes delen van één zombie op hun plek
    const D = delen[P.soort], i = D.romp.count; if (i >= MAX) return;
    let armen = 1.35, slinger = 0.12, hel = -0.12, y = P.y, val = 0, knik = Math.sin(P.fase * 0.5 + nr) * 0.12;
    const been = Math.sin(P.fase) * klem(P.snel * 0.24, 0, 0.75), t = tijd + nr * 1.7;
    let a1 = armen + Math.sin(P.fase + 1) * slinger, a2 = armen - 0.15 + Math.sin(P.fase) * slinger;
    if (P.snel > 3.4) { hel = -0.3; }
    if (P.staat === SLOOPT) { a1 = 1.5 + Math.sin(t * 6) * 0.5; a2 = 1.5 - Math.sin(t * 6) * 0.5; }
    if (P.staat === KLIMT) { hel = -0.6; a1 = a2 = 1.7; }
    if (P.staat === STAAT_OP) { P.op = Math.min(1, P.op + dt / 1.8); y -= (1 - P.op) * 1.75; a1 = a2 = 2.9 - P.op * 1.5; h.aarde(P, dt); }
    if (P.slaat) { P.klap = Math.min(1, (P.klap || 0) + dt / 0.45); a1 = 1.4 + Math.sin(P.klap * Math.PI) * 1.3; a2 = 1.2 + Math.sin(P.klap * Math.PI) * 0.9; } else P.klap = 0;
    if (P.val !== undefined) { val = klem(P.val / 0.5, 0, 1); val *= val; a1 = 1.2 - val * 0.9; a2 = 1 - val * 1.3; if (P.val > 3) y -= (P.val - 3) * 0.5; }
    zetMatrix(lijf, P.x, y + val * 0.13, P.z, 0, P.yaw, 0); if (val) lijf.multiply(zetMatrix(hulp, 0, 0, 0, val * H * P.kant, 0, 0));
    const zet = (m, x, yy, z, rx, ry = 0, rz = 0) => m.setMatrixAt(i, deel.multiplyMatrices(lijf, zetMatrix(hulp, x, yy, z, rx, ry, rz)));
    const s = Math.sin(hel), c = Math.cos(hel);
    zet(D.romp, 0, 0.86, 0, hel, 0, Math.sin(P.fase * 0.5) * 0.06);
    if (P.kopEraf) { D.hoofd.setMatrixAt(i, NUL); D.ogen.setMatrixAt(i, NUL); }
    else for (const m of [D.hoofd, D.ogen]) zet(m, 0, 0.86 + 0.68 * c, 0.68 * s, hel * 0.4, 0, knik);
    zet(D.arm1, -0.26, 0.86 + 0.53 * c, 0.53 * s, a1, 0.1); zet(D.arm2, 0.26, 0.86 + 0.53 * c, 0.53 * s, a2, -0.1);
    zet(D.been1, -0.11, 0.86, 0, been); zet(D.been2, 0.11, 0.86, 0, -been);
    for (const k in D) D[k].count = i + 1;
  }

  function teken3d(dt, tekenTijd) {
    if (!groep) return; tijd += dt;
    if (zsnaps.length) {
      let b = zsnaps.findIndex((s) => s.n >= tekenTijd); if (b < 0) b = zsnaps.length - 1;
      const A = zsnaps[Math.max(0, b - 1)], B = zsnaps[b], k = B.n > A.n ? klem((tekenTijd - A.n) / (B.n - A.n), 0, 1) : 1;
      for (const [id, q] of B.p) {
        let p = A.p.get(id) ?? q; if (Math.hypot(p[1] - q[1], p[3] - q[3]) > 2) p = q;
        const P = (poppen[id] ??= { soort: +id.slice(1) % 2, fase: Math.random() * 6, snel: 0, op: 0, x: q[1], z: q[3], yaw: q[4], y: q[2] });
        const x = p[1] + (q[1] - p[1]) * k, z = p[3] + (q[3] - p[3]) * k, v = Math.hypot(x - P.x, z - P.z) / Math.max(dt, 0.001);
        P.snel += (Math.min(v, 6) - P.snel) * Math.min(1, dt * 8); P.fase += dt * (P.snel > 0.2 ? 2.2 + P.snel * 1.9 : 1);
        P.x = x; P.z = z; P.y = p[2] + (q[2] - p[2]) * k; const dy = ((q[4] - P.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; P.yaw += dy * Math.min(1, dt * 9);
        const nieuw = q[5] & 7; if (nieuw === STAAT_OP && P.staat !== STAAT_OP) P.op = 0; P.staat = nieuw; P.slaat = q[5] & SLAAT;
      }
      for (const id in poppen) if (!B.p.has(id)) delete poppen[id];
    }
    for (const D of delen) for (const k in D) D[k].count = 0;
    for (const id in poppen) tekenEen(poppen[id], +id.slice(1) % 97, dt);
    lijken = lijken.filter((P) => (P.val += dt) < 4); lijken.forEach((P, i) => tekenEen(P, i, dt));
    for (const D of delen) for (const k in D) D[k].instanceMatrix.needsUpdate = true;
    if (tijd > gromTijd) {                      // af en toe hoor je er een grommen
      gromTijd = tijd + 0.5 + Math.random() * 1.2; const l = Object.values(poppen); if (l.length) { const P = l[Math.floor(Math.random() * l.length)], [a, pan] = h.waar([P.x, 1, P.z]); if (a < 24) h.geluid.grom(a, pan, P.snel > 3.4); }
    }
    const u = kist.userData; u.open += ((u.staat && u.staat !== "dicht" ? 1 : 0) - u.open) * Math.min(1, dt * 6); u.deksel.rotation.x = u.open * 1.9;
    if (u.staat === "draait") { u.houder.position.y = 0.5 + klem((tijd - (u.start ?? tijd)) / 3, 0, 1) * 0.75; if (tijd > kistKies) { kistKies = tijd + 0.16; const l = h.kistWapens(); toonInKist(l[Math.floor(Math.random() * l.length)]); } }
    else u.houder.position.y = u.staat === "weg" ? u.houder.position.y + dt * 0.9 : 1.25;
    if (u.staat === "weg") u.houder.rotation.y += dt * 5; else u.houder.rotation.y = 0;
    for (const id in bonus) { bonus[id].position.y = 0.95 + Math.sin(tijd * 3) * 0.08; bonus[id].children[0].material.opacity = 0.55 + Math.sin(tijd * 6) * 0.2; }
  }

  return {
    bouw, stop, zetStaat, snap, dood, teken: teken3d,
    dichteDeuren: () => (kaart ? kaart.deuren.filter((_, i) => !staat?.open.includes(i)).map((d) => d.blok) : []),
    levend: () => Object.values(poppen),
    raam: (i) => kaart?.ramen[i].p, kistPlek: () => (groep ? kist.position : null),
  };
}
