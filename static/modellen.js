// Alles wat je ziet: de haven, de wapens en de spelers. Getekend met code, dus zonder losse plaatjes.
import * as THREE from "./lib/three.module.js";

export const TEAMKLEUR = [0x2a74d8, 0xf0641e, 0x5aa52f]   /* blauw, oranje, besmet */;

// ---------- texturen ----------
function doek(b, h, teken, herhaal = true) {
  const c = document.createElement("canvas");
  c.width = b; c.height = h;
  teken(c.getContext("2d"), b, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (herhaal) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
function vuil(g, b, h, n, kleur, max = 40) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(${kleur},${Math.random() * 0.09})`;
    g.beginPath();
    g.ellipse(Math.random() * b, Math.random() * h, Math.random() * max, Math.random() * max * 0.6, Math.random() * 3, 0, 7);
    g.fill();
  }
}
const spikkel = (g, b, h, n) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.07)" : "rgba(255,255,255,.07)";
    g.fillRect(Math.random() * b, Math.random() * h, 2, 2);
  }
};
const betonDoek = (basis) => doek(512, 512, (g, b, h) => {
  g.fillStyle = basis; g.fillRect(0, 0, b, h);
  vuil(g, b, h, 90, "30,35,35", 80); vuil(g, b, h, 50, "255,250,235", 60); spikkel(g, b, h, 9000);
  g.strokeStyle = "rgba(20,25,25,.5)"; g.lineWidth = 3; g.strokeRect(0, 0, b, h);
});
const golfplaat = (kleur, tekst) => doek(1024, 512, (g, b, h) => {
  g.fillStyle = kleur; g.fillRect(0, 0, b, h);
  for (let x = 0; x < b; x += 32) {
    const v = g.createLinearGradient(x, 0, x + 32, 0);
    v.addColorStop(0, "rgba(0,0,0,.38)"); v.addColorStop(0.25, "rgba(255,255,255,.16)");
    v.addColorStop(0.55, "rgba(255,255,255,.05)"); v.addColorStop(0.8, "rgba(0,0,0,.22)"); v.addColorStop(1, "rgba(0,0,0,.38)");
    g.fillStyle = v; g.fillRect(x, 0, 32, h);
  }
  vuil(g, b, h, 60, "70,35,15", 50);
  for (let i = 0; i < 26; i++) {
    const x = Math.random() * b, l = 40 + Math.random() * 160, v = g.createLinearGradient(0, 0, 0, l);
    v.addColorStop(0, "rgba(90,45,20,.45)"); v.addColorStop(1, "rgba(90,45,20,0)");
    g.fillStyle = v; g.fillRect(x, 0, 3 + Math.random() * 7, l);
  }
  g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(0, 0, b, 16); g.fillRect(0, h - 20, b, 20);
  if (tekst) {
    g.fillStyle = "rgba(245,240,225,.86)"; g.font = "800 190px Stencil, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(tekst, b / 2, h / 2 + 8);
    g.font = "800 40px Stencil, sans-serif"; g.fillText("NLRT 443 102 7", b - 170, 60);
  }
});
const deuren = (kleur) => doek(512, 512, (g, b, h) => {
  g.fillStyle = kleur; g.fillRect(0, 0, b, h); vuil(g, b, h, 50, "50,30,15", 60);
  g.strokeStyle = "rgba(0,0,0,.55)"; g.lineWidth = 8; g.strokeRect(10, 10, b / 2 - 14, h - 20); g.strokeRect(b / 2 + 4, 10, b / 2 - 14, h - 20);
  for (const x of [90, 180, 330, 420]) { g.fillStyle = "#b9bdb8"; g.fillRect(x, 14, 12, h - 28); g.fillStyle = "#4c5250"; g.fillRect(x - 14, 300, 40, 18); }
});
const kratDoek = () => doek(256, 256, (g, b, h) => {
  for (let i = 0; i < 6; i++) {
    g.fillStyle = ["#a9824f", "#9c7645", "#b28c58"][i % 3]; g.fillRect(0, i * 43, b, 42);
    g.fillStyle = "rgba(50,30,10,.6)"; g.fillRect(0, i * 43 + 40, b, 3);
    for (let k = 0; k < 14; k++) { g.fillStyle = "rgba(70,40,15,.16)"; g.fillRect(Math.random() * b, i * 43 + Math.random() * 38, 60, 1.5); }
  }
  g.strokeStyle = "#7c5a31"; g.lineWidth = 26; g.strokeRect(13, 13, b - 26, h - 26);
  g.beginPath(); g.moveTo(20, h - 20); g.lineTo(b - 20, 20); g.stroke();
  g.strokeStyle = "rgba(40,22,5,.5)"; g.lineWidth = 2; g.strokeRect(27, 27, b - 54, h - 54); g.strokeRect(1, 1, b - 2, h - 2);
  g.fillStyle = "#50565a"; for (const [x, y] of [[13, 13], [243, 13], [13, 243], [243, 243]]) { g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
});
const steenDoek = () => doek(512, 512, (g, b, h) => {
  g.fillStyle = "#8d8479"; g.fillRect(0, 0, b, h);
  for (let r = 0; r < 16; r++) for (let k = -1; k < 8; k++) {
    const l = Math.random() * 16;
    g.fillStyle = `rgb(${142 + l},${76 + l * 0.8},${58 + l * 0.6})`;
    g.fillRect(k * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28);
  }
  vuil(g, b, h, 60, "20,15,10", 70); spikkel(g, b, h, 5000);
});
const gevaarDoek = () => doek(256, 256, (g, b, h) => {
  g.fillStyle = "#b9b7ab"; g.fillRect(0, 0, b, h); spikkel(g, b, h, 2500); vuil(g, b, h, 30, "30,30,30", 50);
  g.save(); g.beginPath(); g.rect(0, 0, b, 60); g.clip();
  for (let x = -60; x < b + 60; x += 64) { g.fillStyle = "#d8432b"; g.beginPath(); g.moveTo(x, 60); g.lineTo(x + 32, 60); g.lineTo(x + 72, 0); g.lineTo(x + 40, 0); g.fill(); }
  g.restore();
});

// Doos met texturen op ware grootte (1 herhaling per 'tegel' meter)
function doosGeo(b, h, d, tegel) {
  const geo = new THREE.BoxGeometry(b, h, d), uv = geo.attributes.uv;
  if (tegel) {
    const maat = [[d, h], [d, h], [b, d], [b, d], [b, h], [b, h]];
    for (let i = 0; i < 24; i++) { const [u, v] = maat[i >> 2]; uv.setXY(i, uv.getX(i) * u / tegel, uv.getY(i) * v / tegel); }
  }
  return geo;
}

// ---------- de haven ----------
export function bouwWereld(scene, blokken) {
  const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, ...o });
  const beton = betonDoek("#8f938c");
  const kleuren = { container_blauw: ["#1f5f8f", "KADE 4"], container_rood: ["#a5382a", "SCHIET"], container_oranje: ["#d0691f", "OOST-WEST"], container_groen: ["#3f7a56", "POLDER"], container_wit: ["#c9c8bd", "NOORDZEE"] };
  const mats = {};
  for (const [naam, [kleur, tekst]] of Object.entries(kleuren)) {
    const lang = mat({ map: golfplaat(kleur, tekst), metalness: 0.25, roughness: 0.6 });
    const kort = mat({ map: deuren(kleur), metalness: 0.25, roughness: 0.6 });
    const boven = mat({ map: golfplaat(kleur, ""), metalness: 0.25, roughness: 0.6 });
    mats[naam] = { x: [kort, kort, boven, boven, lang, lang], z: [lang, lang, boven, boven, kort, kort] };
  }
  const steen = mat({ map: steenDoek() }), krat = mat({ map: kratDoek() }), gevaar = mat({ map: gevaarDoek() });
  const los = {
    muur: [steen, 2.4], krat: [krat, 0], pallet: [krat, 1.2], beton: [gevaar, 1.1], dak: [mat({ color: 0x4a5558, metalness: 0.4 }), 0],
    rand: [mat({ map: betonDoek("#a3a59c") }), 4], trap: [mat({ color: 0x6d7a7c, metalness: 0.5, roughness: 0.5 }), 0], machine: [mat({ color: 0x2f6f62, metalness: 0.4, roughness: 0.5 }), 0],
  };
  for (const [x, y, z, b, h, d, soort] of blokken) {
    let m;
    if (soort === "vat") {
      m = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, h, 20), mat({ color: x < 0 ? 0x2a74d8 : 0xf0641e, metalness: 0.4, roughness: 0.5 }));
      for (const k of [-0.2, 0.2]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.345, 0.02, 6, 20), los.trap[0]); r.rotation.x = Math.PI / 2; r.position.y = k * h; m.add(r); }
    } else if (mats[soort]) m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), mats[soort][b > d ? "x" : "z"]);
    else m = new THREE.Mesh(doosGeo(b, h, d, los[soort][1]), los[soort][0]);
    m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    if (soort === "machine") {
      const paneel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.34), mat({ color: 0x1b2a2c })); paneel.position.set(0, 0.4, 0); m.add(paneel);
      for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.38), new THREE.MeshBasicMaterial({ color: [0xff5a3c, 0xffe07a, 0x8affc0, 0x8affc0][i] })); l.position.set(-0.4 + i * 0.26, 0.5, 0); m.add(l); }
      const pijp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.95, 14), los.trap[0]); pijp.position.y = h / 2 + 0.95; m.add(pijp);
    }
  }
  // grond met vakken en belijning
  const grond = new THREE.Mesh(new THREE.PlaneGeometry(49, 33), mat({ map: beton }));
  beton.repeat.set(12, 8); grond.rotation.x = -Math.PI / 2; grond.receiveShadow = true; scene.add(grond);
  const lijn = (x, z, b, d, kleur) => { const l = new THREE.Mesh(new THREE.PlaneGeometry(b, d), mat({ color: kleur, transparent: true, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2 })); l.rotation.x = -Math.PI / 2; l.position.set(x, 0.008, z); l.receiveShadow = true; scene.add(l); };
  for (const k of [-1, 1]) {
    lijn(k * 19.6, 0, 0.14, 31, TEAMKLEUR[k < 0 ? 0 : 1]);
    lijn(k * 7, k * 8, 12, 0.14, 0xe8e4d2); lijn(k * 7, -k * 8, 12, 0.14, 0xe8e4d2);
  }
  // lampen in de loods
  for (const x of [-4.2, 4.2]) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.25), new THREE.MeshBasicMaterial({ color: 0xfff2cf })); lamp.position.set(x, 3.9, 0); scene.add(lamp);
    const p = new THREE.PointLight(0xffe2ae, 28, 11, 1.8); p.position.set(x, 3.5, 0); scene.add(p);
  }
  decor(scene, mats, mat);
}

function decor(scene, mats, mat) {
  // Buiten de muren: water, stapels containers, hijskranen en een schip
  const water = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat({ color: 0x3e6a70, roughness: 0.25, metalness: 0.4 }));
  water.rotation.x = -Math.PI / 2; water.position.y = -1.2; scene.add(water);
  const kade = new THREE.Mesh(new THREE.BoxGeometry(110, 1.1, 60), mat({ color: 0x858a84 })); kade.position.set(0, -0.65, 0); scene.add(kade);
  const soorten = Object.values(mats), geo = new THREE.BoxGeometry(6.1, 2.6, 2.4);
  let n = 7;
  const toeval = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const kant of [-1, 1]) for (let i = 0; i < 9; i++) for (let v = 0; v < 2 + toeval() * 3; v++) {
    const m = new THREE.Mesh(geo, soorten[Math.floor(toeval() * 5)].x); m.position.set(-28 + i * 7, 1.3 + v * 2.6, kant * (20.5 + toeval() * 0.6)); scene.add(m);
  }
  const staal = mat({ color: 0xc7452c, roughness: 0.6 }), donker = mat({ color: 0x35474c });
  const balk = (g, b, h, d, x, y, z, m = staal) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); g.add(k); };
  for (const [x, z] of [[-34, -46], [6, -50], [44, -42], [-20, 52]]) {
    const g = new THREE.Group();
    for (const a of [-6, 6]) for (const c of [-5, 5]) balk(g, 1, 26, 1, a, 13, c);
    balk(g, 14, 1.4, 1.2, 0, 20, -5); balk(g, 14, 1.4, 1.2, 0, 20, 5); balk(g, 2, 1.8, 46, 0, 27, -8); balk(g, 1.2, 14, 1.2, 0, 33, 3);
    balk(g, 3.4, 3, 4, 0, 24.8, -12, donker); balk(g, 0.15, 12, 0.15, 0, 20, -20, donker);
    g.position.set(x, -0.5, z); if (z > 0) g.rotation.y = Math.PI; scene.add(g);
  }
  const schip = new THREE.Group();
  balk(schip, 90, 9, 16, 0, 3, 0, donker); balk(schip, 88, 1, 15.6, 0, 7.6, 0, mat({ color: 0xa5382a })); balk(schip, 8, 14, 13, 36, 14, 0, mat({ color: 0xe8e4d8 }));
  for (let i = 0; i < 10; i++) for (let v = 0; v < 2 + toeval() * 3; v++) { const m = new THREE.Mesh(geo, soorten[Math.floor(toeval() * 5)].x); m.scale.z = 4; m.position.set(-38 + i * 7, 9.4 + v * 2.6, 0); schip.add(m); }
  schip.position.set(-12, 0, -84); scene.add(schip);
}

export function maakLucht(scene) {
  const t = doek(1024, 512, (g, b, h) => {
    const v = g.createLinearGradient(0, 0, 0, h);
    v.addColorStop(0, "#4f8ba6"); v.addColorStop(0.36, "#9cc3c6"); v.addColorStop(0.5, "#f3dfbd"); v.addColorStop(1, "#dcc7a6");
    g.fillStyle = v; g.fillRect(0, 0, b, h);
    for (let i = 0; i < 170; i++) {
      const y = 70 + Math.random() * 165, w = 40 + Math.random() * 150, x = Math.random() * b;
      for (const dx of [-b, 0, b]) {
        const r = g.createRadialGradient(0, 0, 0, 0, 0, w);
        r.addColorStop(0, "rgba(255,246,228,.13)"); r.addColorStop(1, "rgba(255,246,228,0)");
        g.save(); g.translate(x + dx, y); g.scale(1, 0.16); g.fillStyle = r; g.beginPath(); g.arc(0, 0, w, 0, 7); g.fill(); g.restore();
      }
    }
  });
  const bol = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(bol);
  scene.fog = new THREE.Fog(0xe3d6bb, 45, 230);
}

// ---------- wapens (loop wijst naar -z) ----------
const M = (kleur, metal = 0.55, ruw = 0.45) => new THREE.MeshStandardMaterial({ color: kleur, metalness: metal, roughness: ruw });
const zwart = M(0x23282b), grijs = M(0x555d60), zand = M(0xa68d62, 0.15, 0.7), groen = M(0x4c5a41, 0.15, 0.7), hout = M(0x7b4d2b, 0.05, 0.6), rood = M(0xd8432b, 0.2, 0.5), chroom = M(0xb4babb, 0.85, 0.25);
const lens = new THREE.MeshStandardMaterial({ color: 0x4bb3c9, metalness: 0.9, roughness: 0.1, emissive: 0x123b44 });

export function maakWapen(id) {
  const g = new THREE.Group();
  const D = (b, h, d, x, y, z, m = zwart, rx = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.rotation.x = rx; g.add(k); return k; };
  const C = (r, l, x, y, z, m = zwart, r2 = r) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, l, 14), m); k.rotation.x = Math.PI / 2; k.position.set(x, y, z); g.add(k); return k; };
  const R = (r, x, y, z) => { const k = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 24), zwart); k.position.set(x, y, z); g.add(k); };
  let mond = -0.7, vizier = 0.12, magazijn;
  if (id === "vk7") {
    D(0.055, 0.085, 0.36, 0, 0, 0, zand); D(0.05, 0.03, 0.34, 0, 0.055, -0.02, grijs); D(0.06, 0.065, 0.26, 0, 0.005, -0.3, zwart);
    for (let i = 0; i < 5; i++) D(0.064, 0.012, 0.02, 0, 0.02, -0.2 - i * 0.045, grijs);
    C(0.012, 0.24, 0, 0.012, -0.53, grijs); C(0.02, 0.07, 0, 0.012, -0.66, zwart);
    magazijn = D(0.036, 0.19, 0.075, 0, -0.125, -0.08, zwart, 0.22); D(0.038, 0.12, 0.05, 0, -0.095, 0.12, zwart, -0.3);
    D(0.035, 0.04, 0.2, 0, 0.005, 0.25, grijs); D(0.048, 0.125, 0.07, 0, -0.02, 0.36, zand);
    D(0.04, 0.025, 0.07, 0, 0.08, -0.03, zwart); R(0.027, 0, 0.12, -0.03); vizier = 0.12;
    g.userData.stip = [0, 0.12, -0.03];
  } else if (id === "wesp") {
    D(0.055, 0.09, 0.28, 0, 0, 0, zwart); D(0.058, 0.03, 0.2, 0, 0.0, -0.01, rood); D(0.05, 0.05, 0.13, 0, 0.0, -0.2, grijs);
    C(0.024, 0.17, 0, 0.01, -0.32, zwart); magazijn = D(0.032, 0.24, 0.045, 0, -0.15, -0.09, grijs, 0.08); D(0.036, 0.12, 0.05, 0, -0.095, 0.09, zwart, -0.25);
    D(0.012, 0.012, 0.2, 0.02, 0.02, 0.22, grijs); D(0.012, 0.012, 0.2, -0.02, 0.02, 0.22, grijs); D(0.05, 0.1, 0.02, 0, -0.01, 0.32, zwart);
    D(0.036, 0.02, 0.05, 0, 0.055, 0.02, grijs); R(0.024, 0, 0.09, 0.02); g.userData.stip = [0, 0.09, 0.02]; vizier = 0.09; mond = -0.42;
  } else if (id === "valk") {
    D(0.055, 0.075, 0.5, 0, 0, 0.02, groen); D(0.05, 0.045, 0.3, 0, -0.01, -0.34, groen); C(0.015, 0.62, 0, 0.018, -0.74, zwart); D(0.05, 0.035, 0.09, 0, 0.018, -1.06, zwart);
    magazijn = D(0.04, 0.1, 0.1, 0, -0.08, -0.05, zwart); D(0.038, 0.12, 0.05, 0, -0.09, 0.17, groen, -0.35); D(0.05, 0.13, 0.2, 0, -0.02, 0.36, groen); D(0.045, 0.03, 0.14, 0, 0.06, 0.33, zwart);
    C(0.022, 0.24, 0, 0.115, -0.02, zwart); C(0.034, 0.08, 0, 0.115, -0.17, zwart, 0.024); C(0.029, 0.06, 0, 0.115, 0.12, zwart); C(0.03, 0.004, 0, 0.115, -0.212, lens); C(0.025, 0.004, 0, 0.115, 0.152, lens);
    D(0.02, 0.05, 0.03, 0, 0.07, -0.08, grijs); D(0.02, 0.05, 0.03, 0, 0.07, 0.06, grijs); D(0.07, 0.012, 0.012, 0.05, 0.02, 0.09, chroom); D(0.01, 0.2, 0.01, 0.04, -0.1, -0.44, grijs, 0.5); D(0.01, 0.2, 0.01, -0.04, -0.1, -0.44, grijs, 0.5);
    vizier = 0.115; mond = -1.12;
  } else if (id === "beer") {
    D(0.075, 0.12, 0.42, 0, 0, 0, groen); D(0.08, 0.03, 0.3, 0, 0.07, 0, zwart); C(0.024, 0.42, 0, 0.02, -0.42, grijs); for (let i = 0; i < 6; i++) C(0.029, 0.015, 0, 0.02, -0.26 - i * 0.055, zwart); C(0.028, 0.08, 0, 0.02, -0.66, zwart);
    magazijn = D(0.13, 0.15, 0.16, -0.03, -0.13, -0.06, groen); D(0.04, 0.12, 0.05, 0, -0.11, 0.15, zwart, -0.3); D(0.055, 0.12, 0.2, 0, -0.02, 0.31, zwart); D(0.02, 0.05, 0.16, 0, 0.11, -0.12, zwart);
    D(0.01, 0.22, 0.01, 0.05, -0.1, -0.5, grijs, 0.4); D(0.01, 0.22, 0.01, -0.05, -0.1, -0.5, grijs, 0.4); D(0.04, 0.02, 0.05, 0, 0.09, 0.08, zwart); R(0.03, 0, 0.165, 0.08); D(0.012, 0.035, 0.03, 0, 0.12, 0.08, zwart); g.userData.stip = [0, 0.165, 0.08]; vizier = 0.165;
  } else if (id === "ram") {
    D(0.055, 0.085, 0.28, 0, 0, 0, zwart); C(0.021, 0.52, 0, 0.022, -0.38, zwart); C(0.018, 0.44, 0, -0.022, -0.34, grijs); magazijn = D(0.056, 0.05, 0.17, 0, -0.022, -0.34, hout);
    D(0.04, 0.12, 0.05, 0, -0.07, 0.15, hout, -0.5); D(0.05, 0.11, 0.24, 0, -0.045, 0.29, hout, 0.12); D(0.008, 0.02, 0.01, 0, 0.052, -0.62, rood); D(0.03, 0.014, 0.05, 0, 0.05, 0.08, grijs); vizier = 0.075; mond = -0.66;
  } else if (id === "havik") {
    D(0.052, 0.08, 0.38, 0, 0, 0, grijs); D(0.056, 0.055, 0.32, 0, 0.004, -0.34, hout); C(0.013, 0.28, 0, 0.014, -0.62, zwart); C(0.021, 0.08, 0, 0.014, -0.78, grijs);
    magazijn = D(0.036, 0.13, 0.085, 0, -0.095, -0.08, zwart, 0.1); D(0.038, 0.12, 0.05, 0, -0.09, 0.14, hout, -0.35); D(0.046, 0.1, 0.24, 0, -0.025, 0.31, hout, 0.08); D(0.046, 0.03, 0.12, 0, 0.045, 0.3, zwart);
    D(0.04, 0.025, 0.1, 0, 0.055, -0.04, zwart); C(0.024, 0.13, 0, 0.098, -0.04, zwart); C(0.021, 0.004, 0, 0.098, -0.107, lens); R(0.024, 0, 0.098, 0.03); R(0.024, 0, 0.148, -0.03); g.userData.stip = [0, 0.148, -0.03]; vizier = 0.148; mond = -0.82;
  } else if (id === "kraker") {
    D(0.052, 0.08, 0.34, 0, 0, 0, zwart); D(0.048, 0.03, 0.26, 0, 0.05, 0.02, grijs); D(0.056, 0.06, 0.2, 0, 0, -0.27, hout); C(0.015, 0.2, 0, 0.045, -0.26, zwart); C(0.012, 0.3, 0, 0.012, -0.5, grijs); C(0.02, 0.07, 0, 0.012, -0.64, zwart);
    magazijn = D(0.036, 0.13, 0.08, 0, -0.095, -0.1, rood, 0.3); const punt = D(0.035, 0.1, 0.07, 0, -0.1, -0.035, rood, 0.35); g.remove(punt); magazijn.add(punt);
    D(0.036, 0.12, 0.05, 0, -0.09, 0.12, hout, -0.35); D(0.044, 0.1, 0.25, 0, -0.035, 0.29, hout, 0.1); D(0.01, 0.05, 0.012, 0, 0.055, -0.56, zwart); D(0.012, 0.022, 0.012, 0.012, 0.075, -0.06, zwart); D(0.012, 0.022, 0.012, -0.012, 0.075, -0.06, zwart); vizier = 0.09; mond = -0.68;
  } else if (id === "dubbel") {
    for (const x of [-0.021, 0.021]) C(0.02, 0.56, x, 0.02, -0.36, grijs); D(0.012, 0.012, 0.54, 0, 0.038, -0.36, zwart); D(0.06, 0.08, 0.16, 0, 0, 0, chroom); magazijn = D(0.06, 0.045, 0.24, 0, -0.022, -0.24, hout);
    D(0.04, 0.11, 0.05, 0, -0.06, 0.13, hout, -0.6); D(0.046, 0.1, 0.24, 0, -0.045, 0.24, hout, 0.12); D(0.006, 0.016, 0.01, 0, 0.05, -0.62, rood); vizier = 0.068; mond = -0.64;
  } else if (id === "donder") {
    D(0.062, 0.1, 0.36, 0, 0, 0, zwart); D(0.066, 0.07, 0.24, 0, 0.005, -0.29, groen); C(0.024, 0.18, 0, 0.014, -0.48, grijs); C(0.032, 0.07, 0, 0.014, -0.58, zwart); magazijn = C(0.085, 0.062, 0, -0.13, -0.08, zwart); magazijn.rotation.set(0, 0, Math.PI / 2);
    D(0.04, 0.12, 0.05, 0, -0.1, 0.13, zwart, -0.3); D(0.05, 0.12, 0.2, 0, -0.02, 0.28, groen); D(0.036, 0.02, 0.06, 0, 0.06, -0.02, grijs); R(0.027, 0, 0.097, -0.02); g.userData.stip = [0, 0.097, -0.02]; vizier = 0.097; mond = -0.62;
  } else if (id === "snoek") {
    D(0.05, 0.08, 0.3, 0, 0, 0, chroom); C(0.02, 0.74, 0, 0.022, -0.5, zwart); C(0.017, 0.5, 0, -0.02, -0.38, zwart); magazijn = D(0.054, 0.05, 0.2, 0, -0.02, -0.33, groen); D(0.014, 0.01, 0.7, 0, 0.046, -0.5, grijs);
    D(0.038, 0.12, 0.05, 0, -0.08, 0.15, groen, -0.4); D(0.046, 0.11, 0.24, 0, -0.035, 0.3, groen, 0.08); D(0.006, 0.018, 0.01, 0, 0.058, -0.84, rood); vizier = 0.078; mond = -0.88;
  } else if (id === "reiger" || id === "uil" || id === "adelaar") {
    const m = { reiger: zand, uil: zwart, adelaar: grijs }[id], dik = id === "adelaar" ? 1.25 : 1, l = { reiger: 0.44, uil: 0.26, adelaar: 0.72 }[id];
    D(0.054 * dik, 0.08 * dik, 0.46, 0, 0, 0, m); D(0.05 * dik, 0.05 * dik, 0.28, 0, -0.005, -0.34, id === "reiger" ? zwart : m); C(0.013 * dik, l, 0, 0.016, -0.46 - l / 2, zwart);
    mond = -0.46 - l; if (id === "uil") { C(0.027, 0.3, 0, 0.016, mond - 0.13, grijs); mond -= 0.28; } else { D(0.046 * dik, 0.036 * dik, 0.08 * dik, 0, 0.016, mond, zwart); mond -= 0.05; }
    magazijn = D(0.04 * dik, (id === "reiger" ? 0.15 : 0.1) * dik, 0.09 * dik, 0, -0.09, -0.06, zwart, 0.05); D(0.038, 0.12, 0.05, 0, -0.09, 0.15, zwart, -0.3);
    if (id === "uil") { for (const y of [0.02, -0.06]) D(0.014, 0.014, 0.2, 0, y, 0.3, grijs); D(0.04, 0.12, 0.025, 0, -0.02, 0.41, zwart); } else { D(0.048, 0.12, 0.2, 0, -0.02, 0.33, m); D(0.044, 0.03, 0.13, 0, 0.055, 0.31, zwart); }
    const r = 0.022 * dik; C(r, 0.24, 0, 0.115, -0.02, zwart); C(r * 1.5, 0.08, 0, 0.115, -0.17, zwart, r * 1.05); C(r * 1.3, 0.06, 0, 0.115, 0.12, zwart); C(r * 1.35, 0.004, 0, 0.115, -0.212, lens); C(r * 1.1, 0.004, 0, 0.115, 0.152, lens);
    for (const z of [-0.08, 0.06]) D(0.02, 0.05, 0.03, 0, 0.07, z, grijs); if (id !== "reiger") D(0.07, 0.012, 0.012, 0.05, 0.02, 0.09, chroom);
    if (id === "adelaar") for (const x of [-0.05, 0.05]) D(0.014, 0.24, 0.014, x, -0.12, -0.46, grijs, 0.5); vizier = 0.115;
  } else if (id === "stier" || id === "zwijn" || id === "walrus") {
    const m = { stier: zand, zwijn: zwart, walrus: grijs }[id], l = { stier: 0.44, zwijn: 0.26, walrus: 0.5 }[id];
    D(0.08, 0.13, 0.42, 0, 0, 0, m); D(0.084, 0.03, 0.32, 0, 0.075, 0, zwart); D(0.074, 0.08, 0.2, 0, 0, -0.29, id === "walrus" ? hout : zwart); C(id === "walrus" ? 0.034 : 0.022, l, 0, 0.02, -0.38 - l / 2, grijs);
    for (let i = 0; i < 4; i++) C(id === "walrus" ? 0.04 : 0.028, 0.014, 0, 0.02, -0.44 - i * 0.05, zwart); mond = -0.42 - l; C(0.03, 0.08, 0, 0.02, mond + 0.03, zwart);
    if (id === "zwijn") { magazijn = C(0.095, 0.08, 0, -0.14, -0.06, grijs); magazijn.rotation.set(0, 0, Math.PI / 2); } else magazijn = D(id === "stier" ? 0.17 : 0.1, id === "stier" ? 0.18 : 0.15, id === "stier" ? 0.2 : 0.14, id === "stier" ? -0.04 : 0, -0.15, -0.06, id === "stier" ? groen : zwart);
    D(0.04, 0.12, 0.05, 0, -0.11, 0.15, zwart, -0.3); D(0.056, 0.13, 0.2, 0, -0.02, 0.31, id === "walrus" ? hout : m); for (const x of [-0.05, 0.05]) D(0.011, 0.22, 0.011, x, -0.1, -0.5, grijs, 0.4);
    D(0.04, 0.02, 0.05, 0, 0.1, 0.06, zwart); D(0.012, 0.035, 0.03, 0, 0.12, 0.06, zwart); R(0.03, 0, 0.165, 0.06); g.userData.stip = [0, 0.165, 0.06]; vizier = 0.165;
  } else if (id === "spin") {
    D(0.036, 0.05, 0.22, 0, 0.02, -0.04, zwart); D(0.034, 0.03, 0.16, 0, -0.016, -0.03, rood); magazijn = D(0.03, 0.2, 0.045, 0, -0.12, 0.04, grijs, -0.15); C(0.013, 0.06, 0, 0.022, -0.17, grijs); D(0.012, 0.012, 0.14, 0, 0.02, 0.13, grijs); D(0.012, 0.07, 0.012, 0, -0.005, 0.2, grijs);
    D(0.006, 0.012, 0.01, 0, 0.05, -0.14, rood); for (const x of [-0.011, 0.011]) D(0.008, 0.012, 0.01, x, 0.05, 0.05, zwart); vizier = 0.064; mond = -0.2;
  } else if (id === "hamer") {
    D(0.044, 0.06, 0.26, 0, 0.022, -0.06, chroom); D(0.04, 0.032, 0.2, 0, -0.022, -0.05, grijs); magazijn = D(0.04, 0.13, 0.058, 0, -0.085, 0.045, zwart, -0.2); C(0.013, 0.03, 0, 0.026, -0.2, zwart); for (let i = 0; i < 4; i++) D(0.046, 0.04, 0.005, 0, 0.025, 0.02 + i * 0.012, grijs);
    D(0.006, 0.014, 0.01, 0, 0.058, -0.17, rood); for (const x of [-0.012, 0.012]) D(0.009, 0.014, 0.01, x, 0.058, 0.05, zwart); D(0.01, 0.03, 0.05, 0, -0.05, -0.03, zwart); vizier = 0.074; mond = -0.22;
  } else if (id === "mes") {
    const lem = D(0.007, 0.036, 0.19, 0, 0.01, -0.15, chroom); D(0.007, 0.024, 0.04, 0, 0.004, -0.262, chroom, 0.35); D(0.003, 0.012, 0.15, 0.003, 0.016, -0.15, grijs); D(0.02, 0.06, 0.012, 0, 0.006, -0.05, zwart);
    magazijn = D(0.026, 0.034, 0.12, 0, 0, 0.012, groen); lem.castShadow = true; vizier = 0.1; mond = -0.27;
  } else if (id === "p9") {
    D(0.036, 0.045, 0.2, 0, 0.02, -0.04, grijs); D(0.034, 0.03, 0.17, 0, -0.015, -0.03, zwart); magazijn = D(0.034, 0.12, 0.05, 0, -0.075, 0.04, zwart, -0.2); C(0.009, 0.03, 0, 0.022, -0.15, zwart);
    D(0.006, 0.012, 0.01, 0, 0.048, -0.13, rood); D(0.008, 0.012, 0.01, 0.011, 0.048, 0.05, zwart); D(0.008, 0.012, 0.01, -0.011, 0.048, 0.05, zwart); D(0.008, 0.03, 0.05, 0, -0.045, -0.03, zwart); vizier = 0.062; mond = -0.17;
  } else {
    D(0.034, 0.055, 0.12, 0, 0.01, 0.0, chroom); C(0.015, 0.2, 0, 0.026, -0.15, chroom); D(0.014, 0.022, 0.19, 0, 0.0, -0.145, chroom); magazijn = C(0.034, 0.062, 0, 0.004, -0.005, grijs);
    D(0.036, 0.13, 0.05, 0, -0.075, 0.075, hout, -0.35); D(0.006, 0.014, 0.02, 0, 0.05, -0.235, rood); D(0.012, 0.024, 0.02, 0, 0.045, 0.065, zwart); vizier = 0.066; mond = -0.26;
  }
  if (g.userData.stip) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3418, toneMapped: false })); s.position.set(...g.userData.stip); g.add(s); }
  Object.assign(g.userData, { mond, vizier, magazijn, magY: magazijn.position.y });
  return g;
}

// ---------- skins ----------
const camo = {};
export function camoMateriaal(id, skin) {
  if (camo[id]) return camo[id];
  const [basis, ...rest] = skin.kleuren;
  const t = doek(256, 256, (g, b, h) => {
    g.fillStyle = basis; g.fillRect(0, 0, b, h);
    if (skin.patroon === "digitaal") {
      for (let i = 0; i < 150; i++) {       // groepjes blokjes
        g.fillStyle = rest[i % rest.length]; const x = Math.floor(Math.random() * 32), y = Math.floor(Math.random() * 32);
        for (let k = 0; k < 7; k++) g.fillRect(((x + Math.floor(Math.random() * 5)) % 32) * 8, ((y + Math.floor(Math.random() * 3)) % 32) * 8, 16, 8);
      }
    } else for (let i = 0; i < 66; i++) {   // golvende vlekken
      g.fillStyle = rest[i % rest.length]; const x = Math.random() * b, y = Math.random() * h, r = 12 + Math.random() * 17;
      for (const dx of [-b, 0, b]) for (const dy of [-h, 0, h]) { g.beginPath(); for (let k = 0; k < 4; k++) g.ellipse(x + dx + (k - 1.5) * r * 0.7, y + dy + Math.sin(k * 2 + i) * r * 0.45, r * 0.75, r * 0.42, i, 0, 7); g.fill(); }
    }
    spikkel(g, b, h, 1500);
  });
  return (camo[id] = { stof: new THREE.MeshStandardMaterial({ map: t, roughness: 0.92 }), vest: M(skin.vest, 0.05, 0.85) });
}

// ---------- spelers ----------
// Helm, schouders en rugzak houden altijd de teamkleur, zodat je vriend en vijand kunt zien.
export function maakPoppetje(team, id, skin) {
  const { stof, vest } = camoMateriaal(id, skin);
  const g = new THREE.Group(), kleur = M(TEAMKLEUR[team], 0.05, 0.75), huid = M(team === 2 ? 0x86a860 : 0xc99472, 0, 0.7);
  const deel = (ouder, b, h, d, x, y, z, m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.castShadow = true; ouder.add(k); return k; };
  const benen = [-0.12, 0.12].map((x) => {
    const p = new THREE.Group(); p.position.set(x, 0.86, 0);
    deel(p, 0.18, 0.44, 0.2, 0, -0.2, 0, stof); deel(p, 0.16, 0.42, 0.18, 0, -0.6, 0.01, stof); deel(p, 0.17, 0.12, 0.3, 0, -0.8, -0.04, vest); deel(p, 0.17, 0.12, 0.05, 0, -0.42, -0.1, vest);
    g.add(p); return p;
  });
  const boven = new THREE.Group(); boven.position.y = 0.86; g.add(boven);
  deel(boven, 0.44, 0.58, 0.24, 0, 0.3, 0, stof); for (const x of [-0.24, 0.24]) deel(boven, 0.13, 0.13, 0.25, x, 0.52, 0, kleur); deel(boven, 0.4, 0.4, 0.31, 0, 0.32, 0, vest); deel(boven, 0.46, 0.08, 0.26, 0, 0.02, 0, vest);
  for (const x of [-0.12, 0, 0.12]) deel(boven, 0.09, 0.13, 0.05, x, 0.2, -0.17, stof);
  deel(boven, 0.28, 0.34, 0.14, 0, 0.34, 0.2, kleur);
  const hoofd = new THREE.Group(); hoofd.position.y = 0.64; boven.add(hoofd);
  deel(hoofd, 0.2, 0.22, 0.21, 0, 0.1, 0, huid);
  const helm = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 10, 0, 7, 0, 1.75), kleur); helm.position.y = 0.14; helm.scale.set(1, 1, 1.12); helm.castShadow = true; hoofd.add(helm);
  deel(hoofd, 0.21, 0.07, 0.05, 0, 0.125, -0.105, M(0x182024, 0.6, 0.2)); deel(hoofd, 0.15, 0.08, 0.04, 0, 0.03, -0.1, vest);
  const armen = new THREE.Group(); armen.position.set(0, 0.5, 0); boven.add(armen);
  const arm = (x, naarX, naarZ, l) => { const p = new THREE.Group(); p.position.set(x, 0, 0); p.lookAt(naarX, -0.12, naarZ); const k = deel(p, 0.12, 0.12, l, 0, 0, l / 2, stof); k.castShadow = true; deel(p, 0.1, 0.1, 0.1, 0, 0, l + 0.03, vest); armen.add(p); };
  arm(0.27, 0.12, -0.32, 0.36); arm(-0.27, 0.06, -0.55, 0.56);
  const greep = new THREE.Group(); greep.position.set(0.1, -0.03, -0.42); armen.add(greep);
  g.userData = { benen, boven, armen, hoofd, greep, wapen: null, fase: 0 };
  return g;
}
export function naamplaat(naam, team) {
  const t = doek(256, 56, (g) => {
    g.font = "700 30px Barlow, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.lineWidth = 6; g.strokeStyle = "rgba(8,30,36,.8)";
    g.strokeText(naam, 128, 28); g.fillStyle = ["#a9d0ff", "#ffb48a", "#b9ec8f"][team]; g.fillText(naam, 128, 28);
  }, false);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: true, fog: false }));
  s.scale.set(1.3, 0.285, 1); s.position.y = 2.12; return s;
}
