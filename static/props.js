// De 50 props: tien per map. De naam en de maat staan in props.json, hier staat hoe ze eruitzien.
// Elke prop wordt één vorm met gekleurde vlakken, zodat de map ook op een telefoon snel blijft.
import * as THREE from "./lib/three.module.js";

// Voegt losse vormen samen tot één vorm. delen = [{ geo, kleur }]
export function voegSamen(delen) {
  const lijst = delen.map((d) => (d.geo.index ? d.geo.toNonIndexed() : d.geo));
  const n = lijst.reduce((a, g) => a + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), kl = new Float32Array(n * 3), c = new THREE.Color();
  let i = 0;
  lijst.forEach((g, k) => {
    const m = g.attributes.position.count;
    pos.set(g.attributes.position.array, i * 3); nor.set(g.attributes.normal.array, i * 3); uv.set(g.attributes.uv.array, i * 2);
    c.set(delen[k].kleur ?? 0xffffff); for (let q = 0; q < m; q++) kl.set([c.r, c.g, c.b], (i + q) * 3);
    i += m;
  });
  const uit = new THREE.BufferGeometry();
  uit.setAttribute("position", new THREE.BufferAttribute(pos, 3)); uit.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  uit.setAttribute("uv", new THREE.BufferAttribute(uv, 2)); uit.setAttribute("color", new THREE.BufferAttribute(kl, 3));
  return uit;
}

// ---------- tekenhulp: D = doos, C = cilinder, B = bol, R = ring. y is steeds het midden. ----------
let delen;
const zet = (geo, kleur, x, y, z, rx = 0, ry = 0, rz = 0) => {
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))); geo.translate(x, y, z); delen.push({ geo, kleur });
};
const D = (kleur, b, h, d, x, y, z, rx, ry, rz) => zet(new THREE.BoxGeometry(b, h, d), kleur, x, y, z, rx, ry, rz);
const C = (kleur, r1, r2, h, x, y, z, rx, ry, rz, n = 16) => zet(new THREE.CylinderGeometry(r1, r2, h, n), kleur, x, y, z, rx, ry, rz);
const B = (kleur, r, x, y, z, sy = 1, n = 12) => { const g = new THREE.SphereGeometry(r, n, 9); g.scale(1, sy, 1); g.computeVertexNormals(); zet(g, kleur, x, y, z); };
const R = (kleur, r, dik, x, y, z, rx, ry, rz) => zet(new THREE.TorusGeometry(r, dik, 7, 20), kleur, x, y, z, rx, ry, rz);
const H = Math.PI / 2, STAAL = 0x8d979b, DONKER = 0x2b3236, HOUT = 0xa9824f, HOUT2 = 0x8a6438, WIT = 0xeae6da, ROOD = 0xc93a28, ORANJE = 0xee6c1c, GEEL = 0xf0b520, GROEN = 0x3f7f45, BLAUW = 0x2a66a8;
const hoeken = (b, d, f) => { for (const x of [-b, b]) for (const z of [-d, d]) f(x, z); };

const TEKEN = {
  // ----- haven -----
  krat() {
    D(HOUT, 1.3, 1.3, 1.3, 0, 0.7, 0);
    for (let i = 1; i < 5; i++) { D(0x6f4e29, 1.32, 0.025, 1.32, 0, 0.12 + i * 0.235, 0); }
    hoeken(0.64, 0.64, (x, z) => D(HOUT2, 0.12, 1.4, 0.12, x, 0.7, z));
    for (const y of [0.06, 1.34]) { for (const k of [-0.64, 0.64]) { D(HOUT2, 1.4, 0.12, 0.12, 0, y, k); D(HOUT2, 0.12, 0.12, 1.4, k, y, 0); } }
    for (const k of [-1, 1]) { D(HOUT2, 1.55, 0.12, 0.05, 0, 0.7, k * 0.665, 0, 0, k * 0.75); D(HOUT2, 0.05, 0.12, 1.55, k * 0.665, 0.7, 0, k * 0.75); }
  },
  vat() { C(BLAUW, 0.32, 0.32, 1.06, 0, 0.53, 0, 0, 0, 0, 20); for (const y of [0.04, 0.38, 0.72, 1.07]) R(0x1d4d80, 0.32, 0.022, 0, y, 0, H); C(0x1d4d80, 0.29, 0.29, 0.02, 0, 1.07, 0); C(DONKER, 0.05, 0.05, 0.03, 0.16, 1.085, 0); D(WIT, 0.3, 0.26, 0.02, 0, 0.56, -0.32); },
  haspel() { for (const z of [-0.39, 0.39]) { C(HOUT, 0.65, 0.65, 0.09, 0, 0.65, z, H, 0, 0, 24); D(HOUT2, 1.2, 0.09, 0.02, 0, 0.65, z * 1.13); D(HOUT2, 0.09, 1.2, 0.02, 0, 0.65, z * 1.13); } C(DONKER, 0.44, 0.44, 0.7, 0, 0.65, 0, H, 0, 0, 20); for (const z of [-0.24, -0.08, 0.08, 0.24]) R(0x4a545a, 0.44, 0.035, 0, 0.65, z); C(STAAL, 0.08, 0.08, 0.9, 0, 0.65, 0, H); },
  bolder() { D(DONKER, 0.8, 0.08, 0.6, 0, 0.04, 0); for (const x of [-0.2, 0.2]) { C(0x3b464b, 0.13, 0.15, 0.6, x, 0.36, 0); C(GEEL, 0.18, 0.18, 0.1, x, 0.7, 0); } C(0x3b464b, 0.07, 0.07, 0.74, 0, 0.42, 0, 0, 0, H); },
  viskist() { D(0x2f86a6, 1.0, 0.06, 0.65, 0, 0.03, 0); for (const z of [-0.3, 0.3]) D(0x2f86a6, 1.0, 0.38, 0.05, 0, 0.2, z); for (const x of [-0.475, 0.475]) D(0x2f86a6, 0.05, 0.38, 0.65, x, 0.2, 0); D(0xdfeef2, 0.9, 0.26, 0.55, 0, 0.2, 0); for (let i = 0; i < 6; i++) { const x = -0.33 + i * 0.13, z = (i % 2) * 0.16 - 0.08; B(i % 2 ? 0x9fb4bb : 0xd98a6a, 0.12, x, 0.39, z, 0.5, 8); D(0x7c9097, 0.05, 0.05, 0.14, x, 0.41, z + 0.13, 0, 0.6); } },
  anker() { C(DONKER, 0.05, 0.05, 1.2, 0, 0.72, 0); R(DONKER, 0.1, 0.03, 0, 1.37, 0); D(DONKER, 0.7, 0.08, 0.08, 0, 1.12, 0); for (const s of [-1, 1]) { D(DONKER, 0.5, 0.11, 0.11, s * 0.24, 0.17, 0, 0, 0, s * 0.35); D(DONKER, 0.32, 0.09, 0.1, s * 0.5, 0.38, 0, 0, 0, s * 1.2); C(DONKER, 0, 0.12, 0.2, s * 0.52, 0.55, 0, 0, 0, s * -0.2, 4); } D(0x6d7577, 0.9, 0.08, 0.4, 0, 0.04, 0); },
  boei() { C(ORANJE, 0.45, 0.4, 0.45, 0, 0.23, 0, 0, 0, 0, 20); C(WIT, 0.452, 0.446, 0.12, 0, 0.27, 0, 0, 0, 0, 20); C(ORANJE, 0.12, 0.38, 0.72, 0, 0.8, 0, 0, 0, 0, 12); C(WIT, 0.22, 0.28, 0.16, 0, 0.78, 0, 0, 0, 0, 12); C(STAAL, 0.09, 0.09, 0.2, 0, 1.25, 0); B(GEEL, 0.12, 0, 1.45, 0); },
  gasfles() { C(0x4d8f7c, 0.2, 0.2, 0.85, 0, 0.45, 0); B(0x4d8f7c, 0.2, 0, 0.87, 0, 0.7); C(DONKER, 0.21, 0.21, 0.05, 0, 0.03, 0); C(0xb48a3a, 0.035, 0.035, 0.16, 0, 1.06, 0); R(ROOD, 0.07, 0.018, 0, 1.17, 0, H); D(WIT, 0.2, 0.16, 0.02, 0, 0.55, -0.195); },
  touw() { for (let i = 0; i < 4; i++) R(i % 2 ? 0xc9ab72 : 0xb8975c, 0.38 - i * 0.012, 0.06, 0, 0.06 + i * 0.1, 0, H); R(0xb8975c, 0.26, 0.06, 0, 0.06, 0, H); R(0xc9ab72, 0.15, 0.06, 0, 0.06, 0, H); D(0xc9ab72, 0.08, 0.08, 0.4, 0.1, 0.36, 0, 0, 0.7); },
  steekwagen() { for (const x of [-0.18, 0.18]) { D(ORANJE, 0.04, 1.2, 0.04, x, 0.7, 0.12, 0.12); C(DONKER, 0.13, 0.13, 0.08, x * 1.45, 0.13, 0.16, 0, 0, H); } for (const y of [0.35, 0.65, 0.95]) D(ORANJE, 0.36, 0.04, 0.03, 0, y, 0.08 + y * 0.06); D(STAAL, 0.42, 0.03, 0.36, 0, 0.03, -0.17); C(DONKER, 0.025, 0.025, 0.42, 0, 1.26, 0.19, 0, 0, H); D(HOUT, 0.4, 0.4, 0.3, 0, 0.25, -0.16); },
  // ----- bouwplaats -----
  kruiwagen() { D(GROEN, 0.66, 0.04, 0.8, 0, 0.38, -0.15); for (const x of [-1, 1]) { D(GROEN, 0.04, 0.32, 0.9, x * 0.33, 0.55, -0.15, 0, 0, -x * 0.12); D(HOUT, 0.05, 0.05, 1.42, x * 0.24, 0.34, 0.04, -0.13); D(DONKER, 0.04, 0.36, 0.04, x * 0.24, 0.18, 0.28); C(DONKER, 0.03, 0.03, 0.18, x * 0.24, 0.44, 0.65, H); } for (const s of [-1, 1]) D(GROEN, 0.7, 0.32, 0.04, 0, 0.55, -0.15 + s * 0.43, s * 0.2); D(0xc8ab74, 0.6, 0.12, 0.72, 0, 0.64, -0.15); C(DONKER, 0.19, 0.19, 0.1, 0, 0.19, -0.55, 0, 0, H); },
  molen() { C(ORANJE, 0.24, 0.4, 0.5, 0, 1.0, -0.1, -0.5); C(ORANJE, 0.4, 0.3, 0.32, 0, 0.7, 0.1, -0.5); R(DONKER, 0.25, 0.03, 0, 1.22, -0.22, H - 0.5); for (const x of [-0.42, 0.42]) { D(BLAUW, 0.06, 0.75, 0.06, x, 0.42, 0.05); D(BLAUW, 0.06, 0.06, 1.0, x, 0.1, 0.02); } D(BLAUW, 0.86, 0.06, 0.06, 0, 0.1, -0.35); C(DONKER, 0.16, 0.16, 0.07, 0.4, 0.17, 0.38, 0, 0, H); C(DONKER, 0.16, 0.16, 0.07, -0.4, 0.17, 0.38, 0, 0, H); D(DONKER, 0.12, 0.3, 0.3, -0.38, 0.7, 0.05); },
  pylon() { D(DONKER, 0.46, 0.05, 0.46, 0, 0.025, 0); C(ORANJE, 0.035, 0.17, 0.7, 0, 0.4, 0); C(WIT, 0.108, 0.135, 0.13, 0, 0.3, 0); C(WIT, 0.065, 0.088, 0.11, 0, 0.51, 0); },
  bigbag() { D(0xe6e2d4, 1.02, 0.85, 1.02, 0, 0.44, 0); D(0xd8d3c2, 1.08, 0.5, 1.08, 0, 0.42, 0); B(0xcdb27c, 0.5, 0, 0.84, 0, 0.35); D(BLAUW, 0.5, 0.3, 0.02, 0, 0.45, -0.54); hoeken(0.42, 0.42, (x, z) => { D(BLAUW, 0.09, 0.24, 0.03, x, 0.92, z, 0, 0.7); }); },
  stenen() { D(HOUT, 1.2, 0.04, 1.0, 0, 0.14, 0); for (const x of [-0.5, 0, 0.5]) D(HOUT2, 0.12, 0.12, 1.0, x, 0.06, 0); for (let l = 0; l < 6; l++) for (let i = 0; i < 4; i++) D([0xa8523a, 0x9a4732, 0xb35c42][(l + i) % 3], 0.265, 0.125, 0.9, -0.4125 + i * 0.275, 0.23 + l * 0.138, 0); for (const y of [0.3, 0.57, 0.85]) D(0x7f3a28, 1.09, 0.012, 0.91, 0, y, 0); D(DONKER, 1.11, 0.03, 0.05, 0, 0.99, 0.25); D(DONKER, 1.11, 0.03, 0.05, 0, 0.99, -0.25); },
  gereedschap() { D(ROOD, 0.75, 0.32, 0.4, 0, 0.16, 0); D(0xa32c1d, 0.75, 0.07, 0.4, 0, 0.36, 0); D(DONKER, 0.3, 0.035, 0.05, 0, 0.48, 0); for (const x of [-0.15, 0.15]) D(DONKER, 0.035, 0.1, 0.05, x, 0.43, 0); for (const x of [-0.22, 0.22]) D(STAAL, 0.08, 0.1, 0.02, x, 0.31, -0.2); D(0xa32c1d, 0.6, 0.02, 0.41, 0, 0.17, 0); },
  toilet() { D(0x2b8a86, 1.08, 2.1, 1.08, 0, 1.08, 0); D(0x24706d, 1.15, 0.06, 1.15, 0, 0.03, 0); D(WIT, 1.15, 0.1, 1.15, 0, 2.17, 0); D(WIT, 0.8, 0.08, 0.8, 0, 2.25, 0); D(0xdfe8e4, 0.8, 1.8, 0.03, 0, 1.0, -0.545); D(0x24706d, 0.5, 0.12, 0.02, 0, 1.75, -0.565); D(DONKER, 0.05, 0.16, 0.05, 0.3, 1.0, -0.56); D(ROOD, 0.08, 0.05, 0.02, 0.3, 1.15, -0.565); for (const x of [-0.55, 0.55]) for (const z of [-0.3, 0, 0.3]) D(0x24706d, 0.03, 1.7, 0.06, x, 1.0, z); },
  afzethek() { for (const x of [-0.62, 0.62]) { D(DONKER, 0.12, 0.08, 0.5, x, 0.04, 0); D(STAAL, 0.05, 1.0, 0.05, x, 0.53, 0); } for (const y of [0.88, 0.5]) { D(WIT, 1.5, 0.2, 0.05, 0, y, 0); for (let i = 0; i < 4; i++) D(ROOD, 0.17, 0.202, 0.054, -0.56 + i * 0.375, y, 0); } },
  bouwlamp() { for (let i = 0; i < 3; i++) { const a = i * 2.094; C(GEEL, 0.02, 0.02, 0.75, Math.sin(a) * 0.2, 0.34, Math.cos(a) * 0.2, -Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55, 8); } C(GEEL, 0.025, 0.025, 1.0, 0, 1.0, 0); D(GEEL, 0.8, 0.05, 0.05, 0, 1.45, 0); for (const x of [-0.24, 0.24]) { D(GEEL, 0.36, 0.28, 0.12, x, 1.58, 0); D(0xfff6d2, 0.3, 0.22, 0.02, x, 1.58, -0.07); } },
  emmer() { C(WIT, 0.19, 0.16, 0.36, 0, 0.18, 0); C(BLAUW, 0.192, 0.176, 0.16, 0, 0.2, 0); C(BLAUW, 0.17, 0.17, 0.02, 0, 0.365, 0); R(STAAL, 0.19, 0.012, 0, 0.36, 0, H); D(HOUT, 0.03, 0.02, 0.3, 0.05, 0.395, 0, 0, 0.5); },
  // ----- boerderij -----
  hooibaal() { D(0xd9b24c, 1.3, 0.72, 0.8, 0, 0.37, 0); for (let i = 0; i < 6; i++) { D(0xc49a35, 1.31, 0.02, 0.81, 0, 0.09 + i * 0.12, 0); D(0xe8c767, 0.02, 0.6, 0.812, -0.5 + i * 0.2, 0.37, 0); } for (const x of [-0.35, 0.35]) D(0x7a4a24, 0.03, 0.75, 0.82, x, 0.375, 0); },
  melkbus() { C(STAAL, 0.2, 0.2, 0.52, 0, 0.27, 0); C(STAAL, 0.12, 0.2, 0.14, 0, 0.6, 0); C(0xa9b3b6, 0.12, 0.12, 0.08, 0, 0.7, 0); C(0xa9b3b6, 0.16, 0.15, 0.07, 0, 0.78, 0); B(STAAL, 0.05, 0, 0.82, 0, 0.6); for (const y of [0.04, 0.5]) R(0x727c80, 0.2, 0.015, 0, y, 0, H); for (const x of [-0.19, 0.19]) R(0x727c80, 0.05, 0.013, x, 0.62, 0); },
  pompoen() { for (let i = 0; i < 8; i++) { const a = i * 0.785; B(i % 2 ? 0xe87a1b : 0xdb6b12, 0.19, Math.cos(a) * 0.135, 0.22, Math.sin(a) * 0.135, 1.15, 10); } C(0x5d7a33, 0.03, 0.05, 0.16, 0, 0.47, 0, 0.2); D(0x5d7a33, 0.2, 0.015, 0.14, 0.1, 0.43, 0.05, 0.2, 0.4); },
  verschrikker() { D(HOUT2, 0.07, 1.6, 0.07, 0, 0.8, 0); D(HOUT2, 1.36, 0.06, 0.06, 0, 1.25, 0); D(0xb0402f, 0.46, 0.6, 0.24, 0, 1.05, 0); for (const x of [-0.42, 0.42]) { D(0xb0402f, 0.4, 0.17, 0.2, x, 1.25, 0); D(0xe0bd59, 0.12, 0.13, 0.15, x * 1.55, 1.24, 0); } D(0x3d5a8a, 0.4, 0.34, 0.22, 0, 0.62, 0); B(0xe5cf9a, 0.16, 0, 1.52, 0); C(0x8b6a35, 0.26, 0.28, 0.03, 0, 1.63, 0, 0, 0, 0.06); C(0x8b6a35, 0.11, 0.17, 0.2, 0, 1.75, 0); for (const x of [-0.06, 0.06]) D(DONKER, 0.04, 0.04, 0.02, x, 1.54, -0.155); D(DONKER, 0.12, 0.02, 0.02, 0, 1.46, -0.15); },
  regenton() { C(0x7b5230, 0.36, 0.33, 0.5, 0, 0.26, 0); C(0x7b5230, 0.33, 0.36, 0.5, 0, 0.76, 0); for (const y of [0.12, 0.5, 0.9]) C(DONKER, y === 0.5 ? 0.37 : 0.352, y === 0.5 ? 0.37 : 0.352, 0.05, 0, y, 0); C(0x5a94a8, 0.3, 0.3, 0.02, 0, 1.01, 0); R(0x64421f, 0.32, 0.025, 0, 1.01, 0, H); C(0xb48a3a, 0.025, 0.025, 0.08, 0, 0.2, -0.36, H); },
  kippenhok() { hoeken(0.55, 0.38, (x, z) => D(HOUT2, 0.08, 0.35, 0.08, x, 0.17, z)); D(0xb5563b, 1.2, 0.55, 0.85, 0, 0.62, 0); for (const s of [-1, 1]) D(0x5b646a, 1.3, 0.05, 0.6, 0, 1.03, s * 0.23, s * 0.6); D(0xb5563b, 1.15, 0.2, 0.4, 0, 0.95, 0); D(DONKER, 0.28, 0.32, 0.02, -0.25, 0.58, -0.43); D(WIT, 0.3, 0.24, 0.02, 0.28, 0.65, -0.43); D(HOUT, 0.24, 0.03, 0.14, -0.25, 0.37, -0.42); },
  voerbak() { D(STAAL, 1.6, 0.04, 0.4, 0, 0.2, 0); for (const s of [-1, 1]) { D(STAAL, 1.6, 0.36, 0.04, 0, 0.38, s * 0.25, s * 0.25); D(0x727c80, 0.04, 0.38, 0.56, s * 0.78, 0.37, 0); D(HOUT2, 0.08, 0.3, 0.6, s * 0.6, 0.15, 0); } D(0xc9a95a, 1.5, 0.14, 0.44, 0, 0.42, 0); },
  appelmand() { C(0xb98e4e, 0.31, 0.24, 0.32, 0, 0.16, 0); for (const y of [0.05, 0.15, 0.25]) R(0x96703a, 0.25 + y * 0.2, 0.018, 0, y, 0, H); R(0x96703a, 0.3, 0.025, 0, 0.32, 0, H); for (let i = 0; i < 9; i++) { const a = i * 0.785; B(i % 3 ? 0xc42f25 : 0x8fae3a, 0.075, i < 8 ? Math.cos(a) * 0.19 : 0, i < 8 ? 0.36 : 0.42, i < 8 ? Math.sin(a) * 0.19 : 0, 1, 8); } },
  hakblok() { C(0x7a5733, 0.29, 0.32, 0.55, 0, 0.275, 0); C(0xcaa36a, 0.27, 0.27, 0.02, 0, 0.555, 0); R(0xa9824f, 0.15, 0.01, 0, 0.562, 0, H); D(HOUT, 0.045, 0.6, 0.05, 0.06, 0.78, 0.08, 0.5, 0, 0); D(STAAL, 0.05, 0.12, 0.24, 0.06, 0.6, -0.06, 0.5); },
  voerzak() { D(0xd6c39a, 0.52, 0.6, 0.34, 0, 0.31, 0); D(0xcbb688, 0.58, 0.4, 0.38, 0, 0.27, 0); D(0xd6c39a, 0.4, 0.1, 0.2, 0, 0.64, 0); C(0xcbb688, 0.13, 0.06, 0.1, 0, 0.74, 0); C(ROOD, 0.07, 0.07, 0.03, 0, 0.69, 0); D(GROEN, 0.3, 0.2, 0.02, 0, 0.32, -0.195); },
  // ----- supermarkt -----
  winkelwagen() { for (const x of [-0.27, 0.27]) { for (let i = 0; i < 4; i++) D(STAAL, 0.015, 0.015, 0.8, x, 0.5 + i * 0.12, -0.08); for (let i = 0; i < 6; i++) D(STAAL, 0.015, 0.4, 0.015, x, 0.68, -0.46 + i * 0.15); D(STAAL, 0.03, 0.03, 0.85, x * 0.85, 0.2, 0); D(STAAL, 0.03, 0.8, 0.03, x * 0.95, 0.6, 0.4, 0.12); for (const z of [-0.38, 0.36]) C(DONKER, 0.06, 0.06, 0.04, x * 0.85, 0.06, z, 0, 0, H); } for (const z of [-0.47, 0.32]) for (let i = 0; i < 4; i++) D(STAAL, 0.54, 0.015, 0.015, 0, 0.5 + i * 0.12, z); D(0xa9b3b6, 0.54, 0.02, 0.8, 0, 0.48, -0.08); C(ROOD, 0.025, 0.025, 0.58, 0, 1.0, 0.45, 0, 0, H); D(GEEL, 0.2, 0.22, 0.14, -0.1, 0.6, -0.2); D(GROEN, 0.14, 0.28, 0.14, 0.12, 0.63, 0); },
  mandjes() { for (let i = 0; i < 6; i++) { D(ROOD, 0.5, 0.05, 0.38, 0, 0.27 + i * 0.09, 0); D(0xa32c1d, 0.46, 0.04, 0.34, 0, 0.225 + i * 0.09, 0); } D(ROOD, 0.44, 0.2, 0.32, 0, 0.1, 0); D(DONKER, 0.42, 0.01, 0.3, 0, 0.75, 0); for (const z of [-0.17, 0.17]) D(DONKER, 0.4, 0.025, 0.02, 0, 0.82, z * 0.4); },
  doos() { D(0xb98d5a, 0.74, 0.58, 0.59, 0, 0.29, 0); D(0xd9c08d, 0.75, 0.01, 0.1, 0, 0.585, 0); D(0xd9c08d, 0.1, 0.2, 0.6, 0, 0.49, 0); D(0x8f6a3e, 0.745, 0.012, 0.012, 0, 0.587, 0); D(0x8f6a3e, 0.2, 0.12, 0.6, -0.2, 0.2, 0); for (const x of [0.15, 0.25]) D(0x5b4225, 0.04, 0.14, 0.6, x, 0.2, 0); },
  flessenkrat() { D(GEEL, 0.45, 0.28, 0.35, 0, 0.14, 0); D(0xc98f12, 0.16, 0.06, 0.352, 0, 0.21, 0); D(DONKER, 0.4, 0.01, 0.3, 0, 0.283, 0); for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { C(0x5b3a1c, 0.03, 0.035, 0.1, -0.15 + i * 0.1, 0.33, -0.1 + k * 0.1, 0, 0, 0, 8); C(STAAL, 0.018, 0.018, 0.03, -0.15 + i * 0.1, 0.395, -0.1 + k * 0.1, 0, 0, 0, 8); } },
  chipsrek() { for (const x of [-0.43, 0.43]) D(DONKER, 0.04, 1.45, 0.5, x, 0.73, 0); D(DONKER, 0.86, 1.4, 0.03, 0, 0.72, 0.24); D(ROOD, 0.9, 0.18, 0.5, 0, 1.51, 0); D(GEEL, 0.6, 0.08, 0.51, 0, 1.51, 0); for (let r = 0; r < 4; r++) { D(STAAL, 0.84, 0.03, 0.48, 0, 0.08 + r * 0.34, 0); for (let i = 0; i < 4; i++) D([ROOD, GEEL, BLAUW, GROEN][(r + i) % 4], 0.18, 0.25, 0.2, -0.3 + i * 0.2, 0.23 + r * 0.34, -0.1, -0.12); } },
  koeler() { D(ROOD, 0.75, 1.9, 0.6, 0, 0.95, 0.05); D(0xcfe6ea, 0.62, 1.35, 0.03, 0, 0.95, -0.26); D(WIT, 0.62, 0.16, 0.02, 0, 1.76, -0.26); D(DONKER, 0.65, 0.14, 0.02, 0, 0.12, -0.26); for (let r = 0; r < 4; r++) { D(0x9fb4bb, 0.6, 0.02, 0.035, 0, 0.32 + r * 0.33, -0.27); for (let i = 0; i < 6; i++) D([ORANJE, GROEN, DONKER, BLAUW][(r + i) % 4], 0.07, 0.2, 0.035, -0.25 + i * 0.1, 0.44 + r * 0.33, -0.265); } D(STAAL, 0.03, 0.5, 0.05, 0.31, 1.0, -0.3); },
  prullenbak() { C(STAAL, 0.24, 0.22, 0.75, 0, 0.39, 0, 0, 0, 0, 20); C(DONKER, 0.25, 0.25, 0.08, 0, 0.8, 0, 0, 0, 0, 20); B(DONKER, 0.24, 0, 0.83, 0, 0.45); D(0x0f1416, 0.24, 0.1, 0.05, 0, 0.72, -0.225); C(DONKER, 0.23, 0.23, 0.04, 0, 0.02, 0); },
  reclamebord() {              // twee borden die bovenaan tegen elkaar leunen
    const plaat = (s, kleur, b, h, y, uit) => D(kleur, b, h, 0.025, 0, y, s * (0.135 - (y - 0.54) * 0.2 + uit), -s * 0.2);
    for (const s of [-1, 1]) { plaat(s, DONKER, 0.7, 1.1, 0.54, 0); plaat(s, GEEL, 0.6, 0.86, 0.6, 0.01); plaat(s, ROOD, 0.44, 0.22, 0.8, 0.018); plaat(s, DONKER, 0.4, 0.05, 0.52, 0.018); plaat(s, DONKER, 0.3, 0.05, 0.4, 0.018); }
  },
  wcpapier() { for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) { D(0xeef1f2, 0.43, 0.34, 0.68, -0.22 + i * 0.44, 0.27 + r * 0.355, 0); D(0x6fa9cf, 0.435, 0.12, 0.69, -0.22 + i * 0.44, 0.27 + r * 0.355, 0); } D(HOUT, 0.9, 0.04, 0.7, 0, 0.08, 0); for (const x of [-0.38, 0, 0.38]) D(HOUT2, 0.1, 0.07, 0.7, x, 0.035, 0); },
  fruitkist() { D(HOUT, 0.7, 0.03, 0.5, 0, 0.02, 0); for (const y of [0.08, 0.2]) { for (const z of [-0.24, 0.24]) D(HOUT, 0.7, 0.09, 0.02, 0, y, z); for (const x of [-0.34, 0.34]) D(HOUT, 0.02, 0.09, 0.5, x, y, 0); } hoeken(0.32, 0.22, (x, z) => D(HOUT2, 0.05, 0.3, 0.05, x, 0.15, z)); D(0xb9651a, 0.64, 0.16, 0.44, 0, 0.13, 0); for (let i = 0; i < 5; i++) for (let k = 0; k < 3; k++) B((i + k) % 3 ? 0xf08a1c : 0xe57a10, 0.07, -0.25 + i * 0.125, 0.25 + (i % 2 && k === 1 ? 0.06 : 0), -0.14 + k * 0.14, 1, 8); B(0xf08a1c, 0.07, 0, 0.34, 0, 1, 8); },
  // ----- dorp -----
  brievenbus() { D(DONKER, 0.12, 0.6, 0.12, 0, 0.3, 0.05); D(DONKER, 0.4, 0.05, 0.36, 0, 0.025, 0.05); D(ORANJE, 0.58, 0.72, 0.42, 0, 0.92, 0.03); C(ORANJE, 0.21, 0.21, 0.58, 0, 1.13, 0.03, 0, 0, H); for (const x of [-0.14, 0.14]) D(DONKER, 0.2, 0.035, 0.02, x, 1.1, -0.19); D(WIT, 0.34, 0.2, 0.02, 0, 0.8, -0.185); },
  bank() { for (let i = 0; i < 4; i++) D(HOUT, 1.7, 0.04, 0.11, 0, 0.45, -0.2 + i * 0.13); for (let i = 0; i < 3; i++) D(HOUT, 1.7, 0.1, 0.035, 0, 0.58 + i * 0.13, 0.25 + i * 0.03, 0.2); for (const x of [-0.7, 0.7]) { D(DONKER, 0.06, 0.45, 0.06, x, 0.22, -0.22); D(DONKER, 0.06, 0.9, 0.06, x, 0.45, 0.25, 0.08); D(DONKER, 0.06, 0.05, 0.5, x, 0.42, 0); D(DONKER, 0.06, 0.04, 0.46, x, 0.64, -0.03); } },
  bloembak() { D(0x9b958a, 1.2, 0.45, 0.6, 0, 0.225, 0); D(0xb3ada1, 1.2, 0.06, 0.6, 0, 0.43, 0); D(0x4a3423, 1.08, 0.03, 0.48, 0, 0.46, 0); for (let i = 0; i < 12; i++) { const x = -0.46 + (i % 6) * 0.185, z = i < 6 ? -0.12 : 0.12; B(GROEN, 0.11, x, 0.53, z, 0.9, 8); B([ROOD, GEEL, 0xd86aa8, WIT][i % 4], 0.065, x + 0.02, 0.68 + (i % 3) * 0.04, z, 0.8, 8); } },
  kliko() { D(0x3b4a45, 0.54, 0.86, 0.6, 0, 0.53, -0.02); D(0x323f3a, 0.46, 0.5, 0.52, 0, 0.3, -0.02); D(GROEN, 0.6, 0.07, 0.7, 0, 0.99, -0.01, 0.05); D(GROEN, 0.5, 0.05, 0.5, 0, 1.04, -0.02, 0.05); C(DONKER, 0.02, 0.02, 0.5, 0, 0.95, 0.345, 0, 0, H); for (const x of [-0.25, 0.25]) C(DONKER, 0.11, 0.11, 0.06, x, 0.11, 0.24, 0, 0, H); D(WIT, 0.16, 0.12, 0.02, 0, 0.72, -0.325); },
  brandkraan() { C(ROOD, 0.17, 0.17, 0.05, 0, 0.025, 0); C(ROOD, 0.12, 0.13, 0.55, 0, 0.32, 0); C(ROOD, 0.15, 0.15, 0.05, 0, 0.6, 0); B(ROOD, 0.13, 0, 0.64, 0, 0.9); C(STAAL, 0.035, 0.035, 0.1, 0, 0.79, 0); C(STAAL, 0.06, 0.06, 0.48, 0, 0.43, 0, 0, 0, H); C(STAAL, 0.075, 0.075, 0.18, 0, 0.4, -0.1, H); },
  telefooncel() { D(ROOD, 1.0, 0.1, 1.0, 0, 0.05, 0); hoeken(0.44, 0.44, (x, z) => D(ROOD, 0.1, 2.1, 0.1, x, 1.1, z)); D(ROOD, 1.0, 0.24, 1.0, 0, 2.14, 0); D(ROOD, 0.8, 0.09, 0.8, 0, 2.3, 0); D(WIT, 0.7, 0.13, 1.01, 0, 2.14, 0); D(WIT, 1.01, 0.13, 0.7, 0, 2.14, 0); D(0x9cc6cf, 0.86, 1.9, 0.86, 0, 1.08, 0); for (let i = 0; i < 5; i++) D(ROOD, 0.9, 0.04, 0.9, 0, 0.42 + i * 0.36, 0); for (const k of [-0.15, 0.15]) { D(ROOD, 0.03, 1.9, 0.9, k, 1.08, 0); D(ROOD, 0.9, 1.9, 0.03, 0, 1.08, k); } },
  kabouter() { C(DONKER, 0.14, 0.15, 0.08, 0, 0.04, 0); C(BLAUW, 0.11, 0.16, 0.3, 0, 0.22, 0); C(DONKER, 0.145, 0.15, 0.04, 0, 0.2, 0); B(0xe0a982, 0.1, 0, 0.42, 0); B(WIT, 0.1, 0, 0.36, -0.05, 1.1); C(ROOD, 0.005, 0.12, 0.28, 0, 0.6, 0); B(0xd88a68, 0.022, 0, 0.43, -0.1, 1, 6); for (const x of [-0.14, 0.14]) B(BLAUW, 0.05, x, 0.28, -0.02, 1.5, 8); for (const x of [-0.04, 0.04]) D(DONKER, 0.018, 0.018, 0.01, x, 0.455, -0.095); },
  terrastafel() { C(WIT, 0.5, 0.5, 0.04, 0, 0.74, 0, 0, 0, 0, 24); C(DONKER, 0.035, 0.035, 0.7, 0, 0.37, 0); C(DONKER, 0.25, 0.28, 0.04, 0, 0.02, 0); R(DONKER, 0.49, 0.015, 0, 0.74, 0, H); C(0x7b4d2b, 0.04, 0.03, 0.05, 0.2, 0.78, 0.1); C(0x7b4d2b, 0.04, 0.03, 0.05, -0.18, 0.78, -0.14); },
  hondenhok() { D(0xb5563b, 0.8, 0.55, 1.0, 0, 0.29, 0); D(0xb5563b, 0.42, 0.2, 0.98, 0, 0.64, 0); for (const s of [-1, 1]) D(0x4f5d63, 0.6, 0.05, 1.1, s * 0.22, 0.73, 0, 0, 0, -s * 0.72); D(0x14191b, 0.34, 0.36, 0.02, 0, 0.2, -0.505); C(0x14191b, 0.17, 0.17, 0.02, 0, 0.38, -0.505, H); D(WIT, 0.3, 0.08, 0.02, 0, 0.64, -0.505); D(HOUT2, 0.84, 0.05, 1.04, 0, 0.025, 0); },
  verkeersbord() { C(STAAL, 0.035, 0.035, 2.1, 0, 1.05, 0.02); C(DONKER, 0.14, 0.15, 0.06, 0, 0.03, 0); C(ROOD, 0.32, 0.32, 0.03, 0, 1.86, -0.03, H, 0, 0, 24); C(WIT, 0.25, 0.25, 0.012, 0, 1.86, -0.05, H, 0, 0, 24); D(DONKER, 0.07, 0.24, 0.01, -0.06, 1.86, -0.06); D(DONKER, 0.07, 0.24, 0.01, 0.07, 1.86, -0.06); },
};

const vormen = {};
export const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.08 });
export function propVorm(id) {
  if (!vormen[id]) { delen = []; TEKEN[id](); vormen[id] = voegSamen(delen); }
  return vormen[id];
}
export function maakProp(id) {
  const m = new THREE.Mesh(propVorm(id), propMat); m.castShadow = m.receiveShadow = true; return m;
}

// ---------- grote dingen die bij de map horen (hier kun je niet in veranderen) ----------
// Ze zijn getekend met de lange kant langs de x-as. b, h, d = breedte, hoogte, diepte.
const BOUWSEL = {
  tractor(b, h, d) {
    D(GROEN, 1.5, 0.6, 0.8, -0.85, 0.95, 0); D(DONKER, 0.05, 0.5, 0.7, -1.62, 0.95, 0); D(GROEN, 1.2, 0.35, 1.1, 0.7, 0.85, 0); D(GROEN, 1.2, 0.08, 1.3, 0.75, h - 0.05, 0);
    for (const x of [0.22, 1.25]) for (const z of [-0.55, 0.55]) D(DONKER, 0.07, h - 0.95, 0.07, x, (h + 0.85) / 2, z); D(0x9cc6cf, 0.95, h - 1.15, 1.04, 0.74, (h + 0.92) / 2, 0); C(DONKER, 0.04, 0.05, 0.6, -0.9, 1.5, 0.25);
    for (const z of [-1, 1]) { C(DONKER, 0.68, 0.68, 0.36, 0.95, 0.68, z * (d / 2 - 0.18), H, 0, 0, 20); C(GEEL, 0.34, 0.34, 0.38, 0.95, 0.68, z * (d / 2 - 0.18), H); C(DONKER, 0.4, 0.4, 0.26, -1.15, 0.4, z * (d / 2 - 0.25), H, 0, 0, 18); C(GEEL, 0.2, 0.2, 0.28, -1.15, 0.4, z * (d / 2 - 0.25), H); }
  },
  auto(b, h, d, n) {
    const k = [0xb93427, 0x2d6a8f, 0xdedbd0, 0x4d6b52, 0xe0a526][n % 5];
    D(k, b, 0.55, d * 0.94, 0, 0.62, 0); D(k, b * 0.5, 0.08, d * 0.78, 0.15, h - 0.04, 0); D(0x24343a, b * 0.54, h - 0.93, d * 0.8, 0.15, (h + 0.85) / 2, 0); for (const x of [-0.95, 0.15, 1.24]) for (const z of [-1, 1]) D(k, 0.08, h - 0.9, 0.05, x, (h + 0.85) / 2, z * d * 0.4);
    for (const x of [-1, 1]) { D(DONKER, 0.12, 0.2, d * 0.95, x * (b / 2 - 0.05), 0.45, 0); for (const z of [-1, 1]) { C(DONKER, 0.34, 0.34, 0.24, x * b * 0.31, 0.34, z * (d / 2 - 0.12), H, 0, 0, 18); C(STAAL, 0.18, 0.18, 0.25, x * b * 0.31, 0.34, z * (d / 2 - 0.12), H); D(x < 0 ? 0xfff6d2 : ROOD, 0.04, 0.13, 0.28, x * b / 2, 0.68, z * d * 0.33); } }
  },
  busje(b, h, d) {
    D(WIT, b * 0.72, h - 0.35, d * 0.96, b * 0.13, (h + 0.35) / 2, 0); D(WIT, b * 0.27, 0.85, d * 0.96, -b * 0.36, 0.78, 0); D(0x24343a, b * 0.16, 0.75, d * 0.88, -b * 0.3, 1.55, 0); D(ORANJE, b * 0.73, 0.35, d * 0.97, b * 0.13, 1.0, 0);
    D(DONKER, 0.1, 0.25, d * 0.96, -b / 2 + 0.03, 0.42, 0); for (const x of [-0.3, 0.3]) for (const z of [-1, 1]) { C(DONKER, 0.38, 0.38, 0.26, x * b, 0.38, z * (d / 2 - 0.13), H, 0, 0, 18); C(STAAL, 0.2, 0.2, 0.27, x * b, 0.38, z * (d / 2 - 0.13), H); }
  },
  silo(b, h) { C(0xb9c1c0, b / 2, b / 2, h - 1, 0, (h - 1) / 2, 0, 0, 0, 0, 24); B(0x9aa5a5, b / 2, 0, h - 1, 0, 0.7, 20); for (let y = 0.8; y < h - 1; y += 1.3) R(0x8b9696, b / 2, 0.03, 0, y, 0, H); D(DONKER, 0.4, h - 1.4, 0.06, 0, h / 2 - 0.5, -b / 2 - 0.02); },
  kraan(b, h) { for (const x of [-1, 1]) for (const z of [-1, 1]) D(GEEL, 0.18, h, 0.18, x * (b / 2 - 0.09), h / 2, z * (b / 2 - 0.09)); for (let y = 1; y < h; y += 1.7) for (const k of [-1, 1]) { D(GEEL, b, 0.1, 0.1, 0, y, k * (b / 2 - 0.09)); D(GEEL, 0.1, 0.1, b, k * (b / 2 - 0.09), y, 0); D(GEEL, b * 1.25, 0.08, 0.08, 0, y + 0.85, k * (b / 2 - 0.09), 0, 0, 0.78); D(GEEL, 0.08, 0.08, b * 1.25, k * (b / 2 - 0.09), y + 0.85, 0, 0.78); } D(0xb9b7ab, b, 0.9, b, 0, 0.45, 0); D(GEEL, 26, 0.9, 0.9, 7, h + 0.6, 0); D(DONKER, 2.5, 1.8, 1.3, -4.6, h + 0.2, 0); D(WIT, 1.3, 1.6, 1.3, 1.2, h - 0.5, 0.9); D(DONKER, 0.05, 6, 0.05, 15, h - 2.6, 0); },
  buizen(b, h, d) { const r = d / 6; for (let l = 0; l < 3; l++) for (let i = 0; i < 3; i++) { const y = r + l * (h - 2 * r) / 2, z = (i - 1) * 2 * r; C(0x6f8f94, r, r, b, 0, y, z, 0, 0, H, 14); C(0x1b2427, r * 0.8, r * 0.8, b + 0.02, 0, y, z, 0, 0, H, 14); } for (const x of [-0.35, 0.35]) D(HOUT, 0.1, h, d, x * b, h / 2, 0); },
  planken(b, h, d) { const n = Math.round(h / 0.13); for (let l = 0; l < n; l++) D([HOUT, 0xb8925c, 0x9c7645][l % 3], b - (l % 2) * 0.1, h / n - 0.02, d - (l % 3) * 0.04, 0, (l + 0.5) * h / n, 0); D(HOUT2, b * 0.9, h, d * 0.9, 0, h / 2 - 0.01, 0); for (const x of [-0.3, 0.3]) D(DONKER, 0.05, h, d + 0.01, x * b, h / 2, 0); },
  zand(b, h, d) { D(0xc7a873, b, h * 0.5, d, 0, h * 0.25, 0); D(0xcfb27e, b * 0.96, h * 0.3, d * 0.96, 0, h * 0.62, 0); D(0xd6ba87, b * 0.86, h * 0.25, d * 0.88, 0, h * 0.86, 0); for (let i = 0; i < 7; i++) B([0xcfb27e, 0xc7a873][i % 2], 0.4, (i % 3 - 1) * b * 0.28, h * 0.78, (i / 6 - 0.5) * d * 0.78, 0.55, 9); },
  steiger(b, h, d) { D(HOUT, b, h, d, 0, h / 2, 0); for (let x = -b / 2 + 0.05; x <= b / 2; x += (b - 0.1) / 4) for (const z of [-1, 1]) { C(STAAL, 0.035, 0.035, 2, x, -1, z * (d / 2 - 0.04), 0, 0, 0, 8); } for (const y of [-0.9]) D(STAAL, b, 0.05, 0.05, 0, y, -d / 2 + 0.04); },
  keet(b, h, d) { D(0x2f6f9a, b, h, d, 0, h / 2, 0); for (let x = -b / 2 + 0.3; x < b / 2; x += 0.45) D(0x28628a, 0.06, h - 0.3, d + 0.03, x, h / 2, 0); D(WIT, b + 0.04, 0.16, d + 0.04, 0, h - 0.1, 0); D(WIT, b + 0.04, 0.12, d + 0.04, 0, 0.06, 0); for (const z of [-1, 1]) { for (const x of [-1.5, 1.6]) { D(WIT, 1.3, 1.0, 0.05, x, 1.55, z * d / 2); D(0x2c4650, 1.14, 0.84, 0.07, x, 1.55, z * d / 2); } D(WIT, 0.85, 2.0, 0.07, 0.05, 1.05, z * d / 2); } },
  mais(b, h, d) { D(0x4b7330, b * 0.85, h * 0.8, d * 0.96, 0, h * 0.4, 0); let n = 3; const t = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < d * 16; i++) { const x = (t() - 0.5) * b * 0.95, z = (t() - 0.5) * d; D([0x5f8f3a, 0x73a045, 0x88ad4c][i % 3], 0.05, h * (0.75 + t() * 0.25), 0.05, x, h * 0.42, z); D([0x5f8f3a, 0x73a045][i % 2], 0.42, 0.03, 0.08, x, h * (0.3 + t() * 0.55), z, 0, t() * 3, 0.5); if (i % 3 === 0) D(GEEL, 0.07, 0.2, 0.07, x, h * (0.6 + t() * 0.2), z); } },
  hek(b, h) { for (let x = -b / 2 + 0.08; x < b / 2 + 0.01; x += (b - 0.16) / Math.round(b / 1.2)) D(HOUT2, 0.14, h, 0.14, x, h / 2, 0); for (const y of [0.3, 0.63, 0.95]) D(HOUT, b, 0.15, 0.06, 0, y, 0); },
  kraam(b, h, d, n) { D(HOUT, b, 0.06, d, 0, h - 0.03, 0); D([ROOD, BLAUW, GROEN][n % 3], b * 0.98, h - 0.15, d * 0.96, 0, (h - 0.1) / 2, 0); for (let i = 0; i < 4; i++) D(HOUT2, b * 0.21, 0.12, d * 0.8, (i - 1.5) * b * 0.24, h - 0.02, 0); for (let i = 0; i < 24; i++) B([ROOD, GEEL, 0x8fae3a, ORANJE][Math.floor(i / 6)], 0.09, (Math.floor(i / 6) - 1.5) * b * 0.24 + (i % 2 - 0.5) * 0.25, h + 0.04, (i % 3 - 1) * d * 0.25, 1, 7); },
  luifel(b, h, d, n) { const k = [ROOD, BLAUW, GROEN][n % 3]; for (let i = 0; i < 8; i++) D(i % 2 ? WIT : k, b / 8, h, d, (i - 3.5) * b / 8, h / 2, 0); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) D(i % 2 ? WIT : k, b / 8, 0.22, 0.03, (i - 3.5) * b / 8, -0.08, s * d / 2); for (const x of [-1, 1]) for (const z of [-1, 1]) C(STAAL, 0.03, 0.03, 2.4, x * (b / 2 - 0.1), -1.2, z * (d / 2 - 0.1), 0, 0, 0, 8); },
  boom(b, h) { C(0x6b4a2c, b * 0.3, b * 0.55, h, 0, h / 2, 0); B(0x4f7f3c, 2.2, 0, h - 0.4, 0, 0.85, 14); B(0x5b8f45, 1.6, 1.2, h + 0.4, 0.5, 0.9); B(0x457236, 1.6, -1.1, h, -0.7, 0.9); B(0x5b8f45, 1.4, 0.1, h + 1.2, -0.2, 0.9); },
  fontein(b, h) { for (let i = 0; i < 4; i++) { const a = i * H; D(0xa8a297, b, h, 0.35, Math.sin(a) * (b / 2 - 0.175), h / 2, Math.cos(a) * (b / 2 - 0.175), 0, a); D(0xbdb7ab, b, 0.1, 0.5, Math.sin(a) * (b / 2 - 0.25), h - 0.05, Math.cos(a) * (b / 2 - 0.25), 0, a); } D(0x4b93ab, b - 0.6, 0.1, b - 0.6, 0, h - 0.2, 0); },
  fonteinpaal(b, h) { C(0xa8a297, 0.25, 0.42, h, 0, h / 2, 0); C(0xbdb7ab, 0.85, 0.3, 0.3, 0, h * 0.55, 0); C(0x7dbccd, 0.75, 0.75, 0.04, 0, h * 0.55 + 0.15, 0); B(0xbdb7ab, 0.3, 0, h, 0); },
  kassa(b, h, d) { D(0xd9d5c8, b, h - 0.15, d, 0, (h - 0.15) / 2, 0); D(DONKER, b * 0.62, 0.05, d * 0.7, -b * 0.08, h - 0.13, 0); D(ROOD, b + 0.02, 0.14, d + 0.02, 0, 0.55, 0); D(DONKER, 0.4, 0.3, 0.08, b * 0.32, h + 0.08, 0, 0, 1.57); D(STAAL, 0.05, 0.25, 0.05, b * 0.38, h - 0.1, 0); C(STAAL, 0.025, 0.025, 1.6, b * 0.44, h + 0.4, d * 0.4, 0, 0, 0, 8); D(GEEL, 0.36, 0.36, 0.08, b * 0.44, h + 1.2, d * 0.4); },
  koeling(b, h, d) { D(WIT, b, h - 0.1, d, 0, (h - 0.1) / 2, 0); D(BLAUW, b + 0.02, 0.16, d + 0.02, 0, 0.62, 0); D(DONKER, b, 0.1, d + 0.01, 0, 0.05, 0); D(0xc7e4ea, b * 0.96, 0.12, d * 0.88, 0, h - 0.05, 0); for (let i = 0; i < 6; i++) D(STAAL, 0.04, 0.13, d * 0.9, (i - 2.5) * b * 0.16, h - 0.04, 0); },
  groente(b, h, d) { D(GROEN, b, h - 0.25, d, 0, (h - 0.25) / 2, 0); D(HOUT, b, 0.12, d, 0, h - 0.2, 0); const k = [ROOD, GEEL, 0x7ea83a, ORANJE, 0x6b3f7a, 0xc8d36a], lang = Math.max(b, d), n = 6; for (let i = 0; i < n; i++) for (let q = 0; q < 10; q++) { const u = (i - 2.5) * lang / n + (q % 2 - 0.5) * 0.2, v = (Math.floor(q / 2) - 2) * Math.min(b, d) / 5.4; B(k[i], 0.13, b > d ? u : v, h - 0.1, b > d ? v : u, 0.9, 8); } },
  koelwand(b, h, d) { D(DONKER, b, h, d * 0.98, 0, h / 2, 0); D(WIT, b, 0.3, d, 0, h - 0.15, 0); D(0x9fd4e2, b, 0.08, d + 0.02, 0, h - 0.33, 0); for (const s of [-1, 1]) for (let i = 0; i < Math.round(b); i++) { const x = (i + 0.5 - Math.round(b) / 2) * b / Math.round(b); D(0xdcecef, 0.88, h - 0.65, 0.03, x, h / 2 - 0.1, s * d / 2); for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) D([BLAUW, WIT, ROOD, GEEL, GROEN][(i + r * 2 + q) % 5], 0.17, 0.3, 0.05, x - 0.3 + q * 0.2, 0.42 + r * 0.42, s * d / 2); D(STAAL, 0.05, h - 0.5, 0.06, x + 0.45, h / 2 - 0.1, s * d / 2); } },
};
export const isBouwsel = (soort) => soort in BOUWSEL;
// Geeft losse delen terug op de goede plek, zodat alles in één keer samengevoegd kan worden.
export function bouwselDelen([x, y, z, b, h, d, soort], n) {
  delen = [];
  const dwars = d > b && !["groente", "kassa", "zand", "silo"].includes(soort);
  if (soort === "kassa" || soort === "zand" || soort === "groente") BOUWSEL[soort](b, h, d, n);
  else if (dwars) { BOUWSEL[soort](d, h, b, n); for (const k of delen) k.geo.rotateY(H); } else BOUWSEL[soort](b, h, d, n);
  if (x > 0) for (const k of delen) k.geo.rotateY(Math.PI);        // de rechterhelft is gespiegeld
  for (const k of delen) k.geo.translate(x, y, z);
  return delen;
}
// Voor het decor buiten de muren
export function teken(maak) { delen = []; maak({ D, C, B, R }); return delen; }
