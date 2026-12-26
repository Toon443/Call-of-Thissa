// Alles wat je ziet: de maps, de wapens en de spelers. De props staan in props.js. Getekend met code, dus zonder losse plaatjes.
import * as THREE from "./lib/three.module.js";
import { voegSamen, propVorm, propMat, isBouwsel, bouwselDelen, teken } from "./props.js";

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

// ---------- extra texturen voor de andere maps ----------
const planken = (kleuren, donker) => doek(512, 512, (g, b, h) => {
  for (let i = 0; i < 16; i++) {
    g.fillStyle = kleuren[i % kleuren.length]; g.fillRect(i * 32, 0, 32, h); g.fillStyle = donker; g.fillRect(i * 32, 0, 3, h);
    for (let k = 0; k < 10; k++) { g.fillStyle = "rgba(0,0,0,.09)"; g.fillRect(i * 32 + 4 + Math.random() * 24, Math.random() * h, 2, 90); }
  }
  vuil(g, b, h, 40, "30,15,10", 60);
});
const blokkenDoek = (basis, voeg, bb, bh) => doek(512, 512, (g, b, h) => {
  g.fillStyle = voeg; g.fillRect(0, 0, b, h);
  for (let r = 0; r * bh < h; r++) for (let k = -1; k * bb < b; k++) { const l = Math.random() * 14 - 7; g.fillStyle = `rgb(${basis.map((v) => v + l).join(",")})`; g.fillRect(k * bb + (r % 2) * bb / 2 + 2, r * bh + 2, bb - 4, bh - 4); }
  vuil(g, b, h, 50, "30,25,20", 70); spikkel(g, b, h, 6000);
});
const effen = (basis, vlek, n = 9000) => doek(512, 512, (g, b, h) => { g.fillStyle = basis; g.fillRect(0, 0, b, h); vuil(g, b, h, 120, vlek, 70); vuil(g, b, h, 60, "255,245,215", 60); spikkel(g, b, h, n); });
const glad = (basis) => doek(512, 512, (g, b, h) => { g.fillStyle = basis; g.fillRect(0, 0, b, h); spikkel(g, b, h, 5000); });      // strak geverfd
const plafondplaten = () => doek(512, 512, (g, b, h) => { g.fillStyle = "#dcdcd4"; g.fillRect(0, 0, b, h); spikkel(g, b, h, 7000); g.strokeStyle = "rgba(90,95,90,.4)"; g.lineWidth = 4; for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) g.strokeRect(i * 128, k * 256, 128, 256); });
const blad = (basis, licht) => doek(512, 512, (g, b, h) => { g.fillStyle = basis; g.fillRect(0, 0, b, h); for (let i = 0; i < 5000; i++) { g.fillStyle = licht[i % licht.length]; g.beginPath(); g.ellipse(Math.random() * b, Math.random() * h, 5, 2.5, Math.random() * 3, 0, 7); g.fill(); } });
const gras = () => doek(512, 512, (g, b, h) => { g.fillStyle = "#76904a"; g.fillRect(0, 0, b, h); vuil(g, b, h, 90, "60,70,20", 70); vuil(g, b, h, 60, "215,200,110", 60); for (let i = 0; i < 7000; i++) { g.fillStyle = ["rgba(60,85,30,.35)", "rgba(160,180,90,.3)"][i % 2]; g.fillRect(Math.random() * b, Math.random() * h, 1.5, 6); } });
const tegels = () => doek(512, 512, (g, b, h) => { for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) { g.fillStyle = (i + k) % 2 ? "#d9d8cf" : "#cbcac0"; g.fillRect(i * 128, k * 128, 128, 128); g.strokeStyle = "rgba(90,90,85,.45)"; g.lineWidth = 3; g.strokeRect(i * 128, k * 128, 128, 128); } vuil(g, b, h, 40, "80,80,70", 60); });
const schapDoek = () => doek(1024, 512, (g, b, h) => {        // planken vol pakken en blikken
  g.fillStyle = "#4a5356"; g.fillRect(0, 0, b, h);
  const kl = ["#c93a28", "#f0b520", "#2a66a8", "#3f7f45", "#eae6da", "#ee6c1c", "#7a4a8a", "#58a7b8"];
  for (let r = 0; r < 4; r++) {
    let x = 6; while (x < b - 62) {      // een pak is hooguit 60 breed, dus er past altijd nog een
      const k = kl[Math.floor(Math.random() * 8)], w = 30 + Math.random() * 30, l = 70 + Math.random() * 34, n = 2 + Math.floor(Math.random() * 3);
      for (let i = 0; i < n && x < b - w; i++, x += w + 3) { g.fillStyle = k; g.fillRect(x, r * 128 + 116 - l, w, l); g.fillStyle = "rgba(255,255,255,.75)"; g.fillRect(x + 4, r * 128 + 116 - l * 0.65, w - 8, l * 0.25); g.fillStyle = "rgba(0,0,0,.25)"; g.fillRect(x + w - 4, r * 128 + 116 - l, 4, l); }
    }
    g.fillStyle = "#d5dad8"; g.fillRect(0, r * 128 + 116, b, 12); for (let i = 0; i < 14; i++) { g.fillStyle = "#fff6c8"; g.fillRect(i * 74 + 20, r * 128 + 117, 26, 10); }
  }
});

const ziekMuur = () => doek(512, 512, (g, b, h) => {        // onderaan groene tegels, erboven afgebladderde verf
  g.fillStyle = "#b9bfb0"; g.fillRect(0, 0, b, h); vuil(g, b, h, 70, "60,50,30", 90); const top = h * 0.55; g.fillStyle = "#5f8078"; g.fillRect(0, top, b, h - top);
  g.strokeStyle = "rgba(20,35,32,.5)"; g.lineWidth = 2; for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * 32, top); g.lineTo(i * 32, h); g.stroke(); } for (let y = top; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(b, y); g.stroke(); }
  g.fillStyle = "#33443f"; g.fillRect(0, top - 6, b, 8); for (let i = 0; i < 12; i++) { g.fillStyle = "rgba(120,112,92,.22)"; g.beginPath(); g.ellipse(Math.random() * b, Math.random() * top, 8 + Math.random() * 22, 5 + Math.random() * 14, Math.random() * 3, 0, 7); g.fill(); } vuil(g, b, h, 60, "25,25,15", 70); spikkel(g, b, h, 5000);
});
// ---------- een map bouwen ----------
const mat = (o) => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05, ...o });
// Soort blok: [materiaal, meters per herhaling van de textuur]
const MATERIAAL = {
  muur: () => [mat({ map: steenDoek() }), 2.4], beton: () => [mat({ map: gevaarDoek() }), 1.1], pallet: () => [mat({ map: kratDoek() }), 1.2],
  dak: () => [mat({ color: 0x4a5558, metalness: 0.4 }), 0], trap: () => [mat({ color: 0x6d7a7c, metalness: 0.5, roughness: 0.5 }), 0],
  machine: () => [mat({ color: 0x2f6f62, metalness: 0.4, roughness: 0.5 }), 0], rand: () => [mat({ map: betonDoek("#a3a59c") }), 4],
  betonmuur: () => [mat({ map: betonDoek("#b1b0a8") }), 3], vloer: () => [mat({ map: betonDoek("#a9aaa4") }), 4], snelbouw: () => [mat({ map: blokkenDoek([186, 176, 158], "#8d877c", 128, 64) }), 2],
  schuur: () => [mat({ map: planken(["#a33a2b", "#96321f", "#aa4232"], "rgba(40,10,5,.6)") }), 3], schuurdak: () => [mat({ map: planken(["#5d666b", "#667076"], "rgba(20,25,30,.6)"), metalness: 0.3 }), 4],
  hooi: () => [mat({ map: effen("#d3ab48", "120,80,10", 14000) }), 1.2], huis: () => [mat({ map: effen("#e6d8bb", "120,100,70") }), 4], dakpan: () => [mat({ map: blokkenDoek([170, 82, 56], "#6d3322", 64, 64) }), 2.5],
  heg: () => [mat({ map: blad("#2f5227", ["#3f6d33", "#4f8140", "#37602d"]) }), 1.6], tuinmuur: () => [mat({ map: steenDoek() }), 2.4],
  schap: () => [mat({ map: schapDoek() }), 0], plafond: () => [new THREE.MeshBasicMaterial({ map: betonDoek("#c9cbc4") }), 4], pilaar: () => [mat({ color: 0xd8d5c9 }), 0],
  behang: () => [mat({ map: glad("#ddd3b8") }), 3], systeemplafond: () => [new THREE.MeshBasicMaterial({ map: plafondplaten() }), 4.8], traphout: () => [mat({ map: planken(["#9a6f42", "#8d6439"], "rgba(50,28,10,.55)") }), 2], flatvloer: () => [mat({ map: planken(["#b08a5c", "#a68053", "#b89465"], "rgba(60,35,15,.5)") }), 3], reling: () => [mat({ color: 0xc9d0cc, metalness: 0.3, roughness: 0.5 }), 0],
  lift: () => [mat({ map: betonDoek("#8f9c9e") }), 3.3],
  gevel: () => [mat({ map: glad("#cfd6d3") }), 5], wit: () => [mat({ map: glad("#e7e4d8") }), 4], tegelvloer: () => [mat({ map: tegels() }), 4], slurf: () => [mat({ map: glad("#b9c4c4") }), 3], vleugel: () => [mat({ color: 0xe6e8e2 }), 0],
  kasteelmuur: () => [mat({ map: blokkenDoek([157, 152, 140], "#77736a", 128, 64) }), 2.8], kasteelvloer: () => [mat({ map: blokkenDoek([138, 134, 124], "#6a675f", 128, 128) }), 3], houtvloer: () => [mat({ map: planken(["#8f6a42", "#85613a"], "rgba(35,20,8,.6)") }), 3], brug: () => [mat({ map: planken(["#94703f", "#87653a"], "rgba(35,20,8,.7)") }), 2.4],
  ziekmuur: () => [mat({ map: ziekMuur() }), 3.2], nachtplafond: () => [mat({ map: plafondplaten(), color: 0x77807c }), 4.8],
  balustrade: () => [mat({ map: planken(["#7a5733", "#6f4e2d"], "rgba(30,15,5,.6)") }), 1.6], balk: () => [mat({ color: 0x6b4a2c }), 0],
};
const kast = {};
const materiaal = (soort) => (kast[soort] ??= MATERIAAL[soort]());
let containerMats;
function containers() {
  if (containerMats) return containerMats;
  const kleuren = { container_blauw: ["#1f5f8f", "KADE 4"], container_rood: ["#a5382a", "SCHIET"], container_oranje: ["#d0691f", "OOST-WEST"], container_groen: ["#3f7a56", "POLDER"], container_wit: ["#c9c8bd", "NOORDZEE"] };
  containerMats = {};
  for (const [naam, [kleur, tekst]] of Object.entries(kleuren)) {
    const lang = mat({ map: golfplaat(kleur, tekst), metalness: 0.25, roughness: 0.6 });
    const kort = mat({ map: deuren(kleur), metalness: 0.25, roughness: 0.6 });
    const boven = mat({ map: golfplaat(kleur, ""), metalness: 0.25, roughness: 0.6 });
    containerMats[naam] = { x: [kort, kort, boven, boven, lang, lang], z: [lang, lang, boven, boven, kort, kort] };
  }
  return containerMats;
}

// Hoe elke map eruitziet: grond, mist, zon en hoe hoog je de randmuur ziet
const SFEER = {
  haven: { grond: () => betonDoek("#8f938c"), tegel: 4, mist: 0xe3d6bb, zon: 3.1, lucht: 1.7, rand: 5, draai: [25, 9.5, 17] },
  bouwplaats: { grond: () => effen("#b59a6d", "90,65,30"), tegel: 7, mist: 0xe6d3b0, zon: 3.2, lucht: 1.7, rand: 2.6, draai: [27, 11, 19], randMat: () => [mat({ map: planken(["#2f6f9a", "#2f6f9a", "#2f6f9a", "#e9e6da"], "rgba(10,30,40,.35)") }), 6] },
  boerderij: { grond: gras, tegel: 5, mist: 0xe6dcb8, zon: 3.2, lucht: 1.7, rand: 1.7, draai: [27, 10, 19], randMat: () => [mat({ map: planken(["#8a6438", "#7c5930", "#93703f"], "rgba(30,15,5,.6)") }), 3] },
  supermarkt: { grond: tegels, tegel: 4, mist: 0xe9ebe2, zon: 1.1, lucht: 2.5, binnen: true, rand: 5, draai: [15, 3.4, 9], randMat: () => [mat({ map: effen("#dfe3d6", "120,130,120") }), 5] },
  dorp: { grond: () => blokkenDoek([158, 150, 138], "#7a7468", 64, 64), tegel: 4, mist: 0xe3d9c2, zon: 3.1, lucht: 1.75, rand: 3, draai: [40, 15, 26], randMat: () => [mat({ map: steenDoek() }), 2.4] },
  flat: { grond: () => planken(["#a8875f", "#9e7d55", "#b08f66"], "rgba(60,35,15,.5)"), tegel: 4, mist: 0xe4dfd0, zon: 1.3, lucht: 2.2, binnen: true, rand: 6.6, draai: [4.8, 5.4, 10], randMat: () => [mat({ map: glad("#c9d2c4") }), 4] },
  vliegveld: { grond: () => betonDoek("#a3a6a2"), tegel: 6, mist: 0xdfe3dd, zon: 2.4, lucht: 2.1, rand: 5, draai: [46, 17, 34], randMat: () => [mat({ map: golfplaat("#8fa3a8", "") }), 5] },
  ziekenhuis: { grond: () => blokkenDoek([112, 122, 116], "#46504b", 128, 128), tegel: 4, mist: 0x141d22, zon: 0.25, lucht: 1.6, binnen: true, nacht: true, zicht: [10, 52], rand: 2.6, draai: [5, 2.3, 8], randMat: () => [mat({ map: steenDoek() }), 2.4] },
  kerkhof: { grond: () => effen("#4c5636", "25,25,10"), tegel: 5, mist: 0x25323a, zon: 1.2, lucht: 1.8, nacht: true, zicht: [8, 46], rand: 2.6, draai: [15, 6, 9], randMat: () => [mat({ map: steenDoek() }), 2.4] },
  kasteel: { grond: gras, tegel: 5, mist: 0xe3dcc4, zon: 3.1, lucht: 1.75, rand: 5, draai: [44, 18, 30], randMat: () => materiaal("kasteelmuur") },
};
// Vloeren van een verdieping krijgen aan de onderkant een licht plafond met lampen
const VERDIEPVLOER = new Set(["flatvloer", "tegelvloer"]);

export function bouwWereld(id, kaart) {
  const wereld = new THREE.Group(), sfeer = SFEER[id], [hx, hz] = kaart.half, perMat = new Map(), props = {}, vast = [];
  wereld.userData = { ...sfeer, half: kaart.half };
  const doe = (soort, [m, tegel], b, h, d, x, y, z) => { const geo = doosGeo(b, h, d, tegel); geo.translate(x, y + h / 2, z); if (!perMat.has(m)) perMat.set(m, []); perMat.get(m).push({ geo }); };
  const rand = sfeer.randMat ? (kast["rand_" + id] ??= sfeer.randMat()) : materiaal("rand");
  kaart.blokken.forEach((blok, nr) => {
    const [x, y, z, b, h, d, soort] = blok;
    if (soort === "onzichtbaar") return;               // wordt ergens anders getekend (static/zombies.js)
    if (kaart.props[soort]) (props[soort] ??= []).push(blok);
    else if (isBouwsel(soort)) vast.push(...bouwselDelen(blok, nr >> 1));
    else if (soort.startsWith("container")) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), containers()[soort][b > d ? "x" : "z"]); m.position.set(x, y + h / 2, z); m.castShadow = m.receiveShadow = true; wereld.add(m);
    } else if (soort === "rand") doe(soort, rand, b, sfeer.rand, d, x, y, z);
    else {
      doe(soort, materiaal(soort), b, h, d, x, y, z);
      if (VERDIEPVLOER.has(soort)) { doe("plafond", materiaal("systeemplafond"), b, 0.01, d, x, y - 0.012, z); hangLampen(wereld, x, z, b, d, y - 0.05); }
      if (soort === "dakpan") {          // schuin dak bovenop de platte plaat
        const dak = new THREE.CylinderGeometry(0.12, Math.SQRT1_2, 1, 4).toNonIndexed(); dak.rotateY(Math.PI / 4); dak.scale(b, 2.4, d); dak.translate(x, y + h + 1.2, z); dak.computeVertexNormals(); perMat.get(materiaal(soort)[0]).push({ geo: dak });
      }
    }
  });
  for (const [m, delen] of perMat) { const g = new THREE.Mesh(voegSamen(delen), m); g.castShadow = g.receiveShadow = true; wereld.add(g); }
  if (vast.length) { const g = new THREE.Mesh(voegSamen(vast), propMat); g.castShadow = g.receiveShadow = true; wereld.add(g); }
  // Alle props van één soort worden in één keer getekend.
  const M4 = new THREE.Matrix4(), draai = new THREE.Quaternion(), as = new THREE.Vector3(0, 1, 0);
  for (const [soort, plekken] of Object.entries(props)) {
    const maat = kaart.props[soort].maat, g = new THREE.InstancedMesh(propVorm(soort), propMat, plekken.length);
    plekken.forEach(([x, y, z, b, h, d, , k = 0], i) => {
      const [bb, dd] = k % 2 ? [d, b] : [b, d];
      g.setMatrixAt(i, M4.compose(new THREE.Vector3(x, y, z), draai.setFromAxisAngle(as, k * Math.PI / 2), new THREE.Vector3(bb / maat[0], h / maat[1], dd / maat[2])));
    });
    g.castShadow = g.receiveShadow = true; wereld.add(g);
  }
  const map = sfeer.grond(); map.repeat.set((2 * hx + 1) / sfeer.tegel, (2 * hz + 1) / sfeer.tegel);
  const grond = new THREE.Mesh(new THREE.PlaneGeometry(2 * hx + 1, 2 * hz + 1), mat({ map })); grond.rotation.x = -Math.PI / 2; grond.receiveShadow = true; wereld.add(grond);
  INRICHTING[id](wereld, hx, hz);
  return wereld;
}

function vlak(wereld, x, z, b, d, m, y = 0.008) { const l = new THREE.Mesh(doosGeo(b, 0.001, d, m.map ? 4 : 0), m); l.position.set(x, y, z); l.receiveShadow = true; wereld.add(l); }
function samen(wereld, maak) { wereld.add(new THREE.Mesh(voegSamen(teken(maak)), propMat)); }
function omgeving(wereld, map, tegel) { map.repeat.set(700 / tegel, 700 / tegel); const g = new THREE.Mesh(new THREE.PlaneGeometry(700, 700), mat({ map })); g.rotation.x = -Math.PI / 2; g.position.y = -0.06; wereld.add(g); }
function willekeurig(n) { return () => (n = (n * 16807) % 2147483647) / 2147483647; }
const bomen = (T, t, n, binnen, buiten) => {       // bomen in een ring om de map
  for (let i = 0; i < n; i++) {
    const a = i / n * 6.283 + t() * 0.1, r = binnen + t() * (buiten - binnen), x = Math.cos(a) * r * 1.25, z = Math.sin(a) * r, s = 1 + t() * 0.8;
    T.C(0x6b4a2c, 0.25 * s, 0.4 * s, 4 * s, x, 2 * s, z, 0, 0, 0, 7); T.B([0x4f7f3c, 0x5b8f45, 0x6b8f3f][i % 3], 2.2 * s, x, 4.6 * s, z, 1, 8); T.B(0x5b8f45, 1.5 * s, x + s, 5.8 * s, z + 0.6 * s, 1, 7);
  }
};
const WITLAK = 0xf0eee2;
const INRICHTING = {
  haven(wereld) {
    const steel = materiaal("trap")[0], lijn = (x, z, b, d, kleur) => vlak(wereld, x, z, b, d, mat({ color: kleur, transparent: true, opacity: 0.75 }));
    for (const k of [-1, 1]) { lijn(k * 19.6, 0, 0.14, 31, TEAMKLEUR[k < 0 ? 0 : 1]); lijn(k * 7, k * 8, 12, 0.14, 0xe8e4d2); lijn(k * 7, -k * 8, 12, 0.14, 0xe8e4d2); }
    // machine in de loods
    const paneel = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.6, 1.34), mat({ color: 0x1b2a2c })); paneel.position.set(0, 1.45, 0); wereld.add(paneel);
    for (let i = 0; i < 4; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.38), new THREE.MeshBasicMaterial({ color: [0xff5a3c, 0xffe07a, 0x8affc0, 0x8affc0][i] })); l.position.set(-0.4 + i * 0.26, 1.55, 0); wereld.add(l); }
    const pijp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 1.95, 14), steel); pijp.position.y = 3.05; wereld.add(pijp);
    lampen(wereld, [[-4.2, 0], [4.2, 0]], 3.9);
    decor(wereld, containers(), mat);
  },
  bouwplaats(wereld) {
    lampen(wereld, [[-3.8, -2.4], [3.8, 2.4]], 2.95, 14);
    omgeving(wereld, effen("#a99266", "80,60,30"), 9);
    const t = willekeurig(5);
    samen(wereld, (T) => {
      for (let i = 0; i < 26; i++) {       // flats en kantoren in de verte
        const a = i / 26 * 6.283, r = 62 + t() * 50, x = Math.cos(a) * r * 1.2, z = Math.sin(a) * r, b = 10 + t() * 12, h = 10 + t() * 26, k = [0xc9bfa9, 0xa8b0ad, 0xb98a6d, 0xd8d2c2][i % 4];
        T.D(k, b, h, b, x, h / 2, z); for (let y = 2.5; y < h - 1; y += 3.2) T.D(0x4b626b, b + 0.1, 1.3, b + 0.1, x, y, z);
      }
      for (const [x, z, h] of [[-44, 34, 34], [50, -36, 40]]) { T.D(0xf0b520, 1.8, h, 1.8, x, h / 2, z); T.D(0xf0b520, 44, 1.4, 1.4, x + 10, h, z); T.D(0x2b3236, 4, 3, 2, x - 10, h - 0.6, z); T.D(0x2b3236, 0.15, 14, 0.15, x + 24, h - 7, z); }
    });
  },
  boerderij(wereld) {
    lampen(wereld, [[-3.6, 0], [3.6, 0]], 4.1, 22);
    const aarde = mat({ map: effen("#9a7a4e", "70,45,20") });
    vlak(wereld, 0, 0, 13.7, 9.3, aarde); for (const k of [-1, 1]) { vlak(wereld, k * 16, k * -0.8, 18, 3, aarde); vlak(wereld, k * -15, k * 11, 7.6, 5.6, aarde); }
    omgeving(wereld, gras(), 6);
    const t = willekeurig(11);
    samen(wereld, (T) => {
      bomen(T, t, 46, 36, 80);
      for (let i = 0; i < 10; i++) T.D([0xd9b24c, 0x8fae3a, 0x9a7a4e][i % 3], 34, 0.1, 16, -90 + i * 20, 0, (i % 2 ? 1 : -1) * (55 + t() * 14));
      // molen en woonhuis
      T.C(0xe6e0d0, 2.2, 3.4, 11, -30, 5.5, -40, 0, 0, 0, 10); T.C(0x6d3322, 0.4, 2.5, 2.6, -30, 12.3, -40, 0, 0, 0, 10); for (const r of [0.5, 2.07]) T.D(0x8a6438, 15, 0.9, 0.12, -30, 11, -36.8, 0, 0, r);
      T.D(0xe6d8bb, 12, 5, 8, 32, 2.5, -38); T.C(0xaa5238, 0.3, 9, 4, 32, 7, -38, 0, Math.PI / 4, 0, 4);
    });
  },
  supermarkt(wereld, hx, hz) {
    const licht = new THREE.MeshBasicMaterial({ color: 0xfffdf0 });
    const delen = []; for (let x = -hx + 6; x < hx; x += 9) for (let z = -hz + 4; z < hz; z += 6) { const g = new THREE.BoxGeometry(2.4, 0.06, 0.5); g.translate(x, 4.36, z); delen.push({ geo: g }); }
    wereld.add(new THREE.Mesh(voegSamen(delen), licht));
    samen(wereld, (T) => {      // hangborden boven de gangpaden en een gekleurde band op de muur
      for (const s of [-1, 1]) { T.D(0x3f7f45, 2 * hx, 0.5, 0.04, 0, 3.6, s * (hz - 0.03)); T.D(0x3f7f45, 0.04, 0.5, 2 * hz, s * (hx - 0.03), 3.6, 0); [[-10.6, -9, 0xc93a28], [-10.6, -5, 0xf0b520], [-11.6, 6, 0x2a66a8], [-5.4, 9, 0x3f7f45]].forEach(([x, z, k]) => { T.D(k, 1.8, 0.5, 0.06, x * s, 3.4, z * s); T.D(0xeae6da, 1.2, 0.12, 0.08, x * s, 3.4, z * s); for (const q of [-0.7, 0.7]) T.D(0x8d979b, 0.02, 0.8, 0.02, x * s + q, 4, z * s); }); }
    });
  },
  dorp(wereld, hx, hz) {
    const weg = mat({ map: effen("#6c6f6d", "30,32,32") }), groen = mat({ map: gras() }), hout = mat({ map: planken(["#a37c4c", "#96703f"], "rgba(50,30,10,.6)") }), wit = mat({ color: 0xe8e4d2 });
    for (const k of [-1, 1]) {
      vlak(wereld, k * -30, k * -18, 28, 20, groen); vlak(wereld, k * -29, k * 17, 30, 21, groen); vlak(wereld, k * -11, k * -21, 11, 14, groen); vlak(wereld, k * -11, k * 20.5, 12, 15, groen);
      vlak(wereld, k * -29, k * 1.6, 30, 6, weg, 0.012); for (let i = 0; i < 6; i++) vlak(wereld, k * (-17 - i * 4.6), k * 1.6, 2, 0.16, wit, 0.018);
      for (const [x, z, b, d] of [[-29, -18, 10.7, 8.7], [-28, 17, 9.7, 8.7], [-12, -20, 9.7, 8.7], [-12, 19, 8.7, 8.7]]) vlak(wereld, k * x, k * z, b, d, hout, 0.02);
    }
    omgeving(wereld, gras(), 6);
    const t = willekeurig(17);
    samen(wereld, (T) => {
      bomen(T, t, 50, 48, 95);
      for (let i = 0; i < 18; i++) {       // huizen en een kerk buiten de muur
        const kant = i % 2 ? 1 : -1, x = -48 + Math.floor(i / 2) * 12, z = kant * (37 + t() * 4), h = 4 + t() * 2;
        T.D([0xe6d8bb, 0xa8523a, 0xd9c6b0, 0xc9bfa9][i % 4], 9, h, 7, x, h / 2, z); T.C([0xaa5238, 0x5d4a44][i % 2], 0.3, 7, 3.4, x, h + 1.7, z, 0, Math.PI / 4, 0, 4); for (const q of [-2.5, 0, 2.5]) T.D(0x2c4650, 1.1, 1.3, 7.1, x + q, h * 0.6, z);
      }
      T.D(0xb39a7a, 7, 22, 7, 14, 11, -52); T.C(0x4b5a60, 0.1, 5.4, 13, 14, 28.5, -52, 0, Math.PI / 4, 0, 4); T.D(0xeae6da, 3, 3, 7.2, 14, 18, -52);
    });
  },
  flat(wereld, hx, hz) {
    hangLampen(wereld, 0, 0, 2 * hx, 2 * hz, 6.45);
    samen(wereld, (T) => {
      for (const s of [-1, 1]) {
        for (const y of [1.65, 5.1]) {       // ramen met uitzicht in de buitenmuren
          for (const x of [-17.6, -10.4, 0, 10.4, 17.6]) { T.D(WITLAK, 2.5, 1.5, 0.06, x, y, s * (hz - 0.02)); T.D(0x9fd0de, 2.26, 1.26, 0.08, x, y, s * (hz - 0.02)); T.D(0xc7dfb8, 2.26, 0.3, 0.09, x, y - 0.48, s * (hz - 0.02)); T.D(WITLAK, 0.07, 1.3, 0.1, x, y, s * (hz - 0.02)); }
          T.D(WITLAK, 0.06, 1.5, 2.1, s * (hx - 0.02), y, 0); T.D(0x9fd0de, 0.08, 1.26, 1.86, s * (hx - 0.02), y, 0);
        }
        for (const y of [0, 3.5]) {          // liftdeuren met een knopje en een lampje
          T.D(0x5d676b, 1.7, 2.25, 0.04, 0, y + 1.13, s * 1.31); for (const x of [-0.38, 0.38]) T.D(0xb4babb, 0.73, 2.1, 0.06, x, y + 1.05, s * 1.31);
          T.D(0x24292b, 0.14, 0.26, 0.05, 1.05, y + 1.2, s * 1.31); T.D(0xf0b520, 0.4, 0.16, 0.05, 0, y + 2.45, s * 1.31);
          T.D(0x2a66a8, 0.04, 0.9, 0.9, s * 1.32, y + 1.7, 0); T.D(0xffffff, 0.05, 0.5, y ? 0.16 : 0.12, s * 1.33, y + 1.7, y ? -0.16 : 0); if (y) T.D(0xffffff, 0.05, 0.5, 0.16, s * 1.33, y + 1.7, 0.16);
        }
      }
    });
  },
  vliegveld(wereld, hx) {
    hangLampen(wereld, 0, 0, 2 * hx, 27, 7.45);
    vlak(wereld, 0, 0, 2 * hx, 27.7, materiaal("tegelvloer")[0], 0.012);
    const geel = mat({ color: 0xf0b520 }), wit = mat({ color: 0xeef0ea });
    for (const s of [-1, 1]) {               // strepen op het platform
      vlak(wereld, s * -21, s * -22.2, 34, 0.18, geel, 0.012); vlak(wereld, s * 20, s * -20.2, 40, 0.18, wit, 0.012); vlak(wereld, 0, s * -15.6, 2 * hx, 0.12, wit, 0.012);
    }
    omgeving(wereld, gras(), 7);
    samen(wereld, (T) => {
      for (const s of [-1, 1]) {
        T.D(0x2a66a8, 24, 0.7, 0.08, s * 6, 7.0, s * -13.8); T.D(0x2a66a8, 9, 1.2, 0.3, s * -20, 6.7, s * -14.35); T.D(0xeae6da, 6, 0.4, 0.34, s * -20, 6.7, s * -14.35);
        [[-10.6, 0xee6c1c], [-7.4, 0xee6c1c], [-4.2, 0xee6c1c]].forEach(([x, k]) => { T.D(k, 1.6, 0.4, 0.06, s * x, 2.75, s * -10); T.D(0xeae6da, 1, 0.1, 0.08, s * x, 2.75, s * -10); for (const q of [-0.6, 0.6]) T.D(0x8d979b, 0.02, 0.4, 0.02, s * x + q, 3.05, s * -10); });
        for (const [x, z, l] of [[-7.5, 6.2, 11], [-7.5, -6.2, 11]]) T.D(0xee6c1c, l, 0.3, 0.02, s * x, 3.35, s * z + (z > 0 ? -0.21 : 0.21) * s);
        // landingsbaan, hangars en vliegtuigen in de verte
        T.D(0x6c6f6d, 420, 0.05, 26, 0, 0, s * 78); for (let i = -8; i <= 8; i++) T.D(0xeef0ea, 12, 0.07, 0.8, i * 24, 0.01, s * 78);
        for (let i = 0; i < 4; i++) { const x = -75 + i * 48, z = s * (112 + i % 2 * 8); T.D([0xb9c4c4, 0x8fa3a8][i % 2], 34, 12, 20, x, 6, z); T.C(0x6d7a7c, 10, 10, 34, x, 12, z, 0, 0, Math.PI / 2, 24); T.D(0x35474c, 24, 9, 20.4, x, 4.5, z); }
        T.C(0xf0f1ec, 2, 2, 28, s * 50, 3.6, s * 62, 0, 0, Math.PI / 2, 18); T.D(0xf0f1ec, 5, 0.4, 30, s * 50, 3, s * 62); T.D(0x2a66a8, 4, 6, 0.5, s * 62, 8, s * 62);
      }
      T.C(0xd8d5c9, 2.2, 3, 30, 70, 15, -46, 0, 0, 0, 14); T.C(0x24343a, 5.4, 4, 4.4, 70, 32, -46, 0, 0, 0, 10); T.C(0xd8d5c9, 5.8, 5.8, 0.8, 70, 34.5, -46, 0, 0, 0, 10); T.C(0xc93a28, 0.15, 0.15, 8, 70, 38, -46, 0, 0, 0, 6);
    });
  },
  kasteel(wereld, hx, hz) {
    lampen(wereld, [[-6.6, 0.6], [6.6, -0.6]], 3.14, 16);
    const aarde = mat({ map: effen("#a08660", "75,55,30") }), steen = materiaal("kasteelvloer")[0], plaat = (x, z, b, d, m) => { for (const k of [-1, 1]) vlak(wereld, k * x, k * z, b, d, m, m === steen ? 0.016 : 0.01); };
    vlak(wereld, 0, 0, 21.6, 15.6, steen, 0.016); plaat(-25.5, 12.5, 10.8, 8.8, steen); plaat(-24, -14, 7.8, 5.8, aarde); plaat(-25, 0, 27, 3.4, aarde); plaat(-1.5, -15.5, 3.4, 15, aarde); plaat(-15, -6, 3.2, 28, aarde);
    omgeving(wereld, gras(), 6);
    const grijs = [], K = (b, h, d, x, y, z) => { const g = doosGeo(b, h, d, 2.8); g.translate(x, y + h / 2, z); grijs.push({ geo: g }); };
    for (const s of [-1, 1]) {               // kantelen op de buitenmuur en op de burcht, en torens op de hoeken
      for (let x = -hx + 1; x < hx; x += 2.4) K(1.2, 0.8, 0.5, x, 5, s * (hz + 0.25)); for (let z = -hz + 1; z < hz; z += 2.4) K(0.5, 0.8, 1.2, s * (hx + 0.25), 5, z);
      for (let x = -10.9; x < 11.5; x += 2.18) K(1.1, 1.1, 0.6, x, 6.9, s * 8.25); for (let z = -6.2; z < 7; z += 2.07) K(0.6, 1.1, 1.1, s * 11.25, 6.9, z);
      for (const k of [-1, 1]) { K(6, 11, 6, s * (hx + 3.6), 0, k * (hz + 3.6)); for (const [a, b] of [[-2.4, -2.4], [0, -2.4], [2.4, -2.4], [-2.4, 0], [2.4, 0], [-2.4, 2.4], [0, 2.4], [2.4, 2.4]]) K(1.2, 1, 1.2, s * (hx + 3.6) + a, 11, k * (hz + 3.6) + b); }
    }
    const muren = new THREE.Mesh(voegSamen(grijs), materiaal("kasteelmuur")[0]); muren.castShadow = muren.receiveShadow = true; wereld.add(muren);
    const t = willekeurig(23);
    samen(wereld, (T) => {
      bomen(T, t, 54, 46, 100);
      for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + 0.2, r = 190 + t() * 40; T.B([0x7f9a5a, 0x8ba566, 0x748f52][i % 3], 60 + t() * 30, Math.cos(a) * r, -14, Math.sin(a) * r, 0.55, 14); }
      for (const s of [-1, 1]) {             // vlaggen op de burcht en de torens
        T.C(0x6b4a2c, 0.07, 0.07, 5, s * 9.6, 9.4, s * 6.8, 0, 0, 0, 8); T.D(TEAMKLEUR[s < 0 ? 0 : 1], 2.4, 1.3, 0.05, s * 9.6 + 1.25, 11.1, s * 6.8);
        for (const k of [-1, 1]) { const x = s * (hx + 3.6), z = k * (hz + 3.6); T.C(0x6b4a2c, 0.08, 0.08, 6, x, 14, z, 0, 0, 0, 8); T.D(TEAMKLEUR[s < 0 ? 0 : 1], 2.6, 1.4, 0.05, x + 1.35, 16.1, z); }
      }
    });
  },
};
const LAMPEN = 6;                    // meer echte lichten tegelijk is te zwaar voor een telefoon
function loopLampen(wereld, plekken, kleur, kracht) {      // alleen de lampen bij jou in de buurt geven echt licht
  const echt = Array.from({ length: LAMPEN }, () => { const p = new THREE.PointLight(kleur, 0, 14, 1.7); wereld.add(p); return p; });
  wereld.userData.licht = (x, z, dt) => {
    const dichtbij = plekken.map((p) => [Math.hypot(p[0] - x, p[2] - z), p]).sort((a, b) => a[0] - b[0]).slice(0, LAMPEN).map((d) => d[1]);
    for (const p of echt) { p.weg = !dichtbij.includes(p.plek); if (p.weg && p.intensity < 0.5) p.plek = null; }
    for (const plek of dichtbij) if (!echt.some((p) => p.plek === plek)) { const p = echt.find((e) => !e.plek); if (p) { p.plek = plek; p.weg = false; p.intensity = 0; p.position.set(...plek); } }
    for (const p of echt) p.intensity += ((p.weg || !p.plek ? 0 : kracht) - p.intensity) * Math.min(1, dt * 7);      // rustig aan en uit
  };
}
INRICHTING.ziekenhuis = (wereld) => {
  const plekken = [[0, 16], [0, 10], [-12.5, 13.5], [12.6, 13.4], [-12, 0], [-1, 0], [11.5, 0.5], [-25, 13], [-25, 0], [25, 13], [25, 0], [8, -13], [22, -13]];
  samen(wereld, ({ D }) => { for (const [x, z] of plekken) D(0xfff2cf, 1.6, 0.06, 0.25, x, 3.15, z); });
  loopLampen(wereld, [...plekken.map(([x, z]) => [x, 2.75, z]), [-8, 2.6, -13], [-24, 2.6, -13]], 0xffe2ae, 30);
  samen(wereld, ({ D }) => { let n = 5; const t = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 150; i++) D([0xc9c6b4, 0x8a9490, 0x5e1512][i % 3], 0.12 + t() * 0.2, 0.012, 0.1 + t() * 0.2, (t() - 0.5) * 62, 0.008, (t() - 0.5) * 39, 0, t() * 3); });
};
INRICHTING.kerkhof = (wereld, hx, hz) => {
  loopLampen(wereld, [[-6.6, 11.6], [6.6, 11.6], [0, 19.4], [-9.8, 7.8], [9.8, 7.8], [-6.6, 5.4], [6.6, 5.4], [-4, -6.4], [4, -6.4], [-26.4, 16.4], [-31, -1.4], [22.6, 17], [30, -1.2], [25.4, 4.8], [-3, -18], [3, -18], [-23.4, -10.6], [23.4, -10.6]].map(([x, z]) => [x, 1.6, z]), 0xff9a3c, 36);
  vlak(wereld, 0, 15.5, 15.7, 10.7, materiaal("houtvloer")[0], 0.012);
  omgeving(wereld, effen("#39422a", "20,20,8"), 9);
  samen(wereld, ({ D, C, B }) => {
    let n = 11; const t = () => (n = (n * 16807) % 2147483647) / 2147483647;
    D(0x4a3526, 1.7, 1.0, 0.8, 0, 0.5, 19.9); D(0xd9d5c8, 1.75, 0.05, 0.85, 0, 1.02, 19.9); for (const x of [-0.6, 0.6]) { C(0xe9e2c4, 0.04, 0.04, 0.3, x, 1.2, 19.9, 0, 0, 0, 8); B(0xffb84a, 0.04, x, 1.39, 19.9, 1.6, 6); }
    for (let i = 0; i < 220; i++) { const x = (t() - 0.5) * 66, z = -20 + t() * 40; if (Math.abs(x) < 9 && z > 9) continue; D([0x59653c, 0x434c2b, 0x6a6a44][i % 3], 0.05, 0.2 + t() * 0.2, 0.05, x, 0.1, z, t() * 0.5, t() * 3, t() * 0.5); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * 6.283, x = Math.cos(a) * (hx + 6 + t() * 12), z = Math.sin(a) * (hz + 6 + t() * 12), l = 5 + t() * 4; C(0x231f1c, 0.12, 0.35, l, x, l / 2, z, 0, 0, 0, 6); C(0x231f1c, 0.04, 0.14, l * 0.6, x + 0.8, l * 0.85, z, 0, 0, -0.7, 5); C(0x231f1c, 0.04, 0.12, l * 0.5, x - 0.7, l * 0.75, z, 0.4, 0, 0.8, 5); }
  });
  const maan = new THREE.Mesh(new THREE.SphereGeometry(13, 24, 16), new THREE.MeshBasicMaterial({ color: 0xe8ecd8, fog: false })); maan.position.set(-130, 120, -210); wereld.add(maan);
};
const lichtMat = new THREE.MeshBasicMaterial({ color: 0xfffdf0 });
function hangLampen(wereld, x, z, b, d, y) {      // rijen lichtbakken onder een plafond, zonder echte lampen: dat blijft snel op een telefoon
  const nx = Math.floor(b / 5), nz = Math.max(1, Math.floor(d / 5)), delen = []; if (d < 1.4) return;
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const g = new THREE.BoxGeometry(1.7, 0.06, 0.35); g.translate(x + ((i + 0.5) / nx - 0.5) * b, y, z + ((k + 0.5) / nz - 0.5) * d); delen.push({ geo: g }); }
  if (delen.length) wereld.add(new THREE.Mesh(voegSamen(delen), lichtMat));
}
function lampen(wereld, plekken, y, kracht = 28) {
  for (const [x, z] of plekken) {
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.08, 0.25), new THREE.MeshBasicMaterial({ color: 0xfff2cf })); lamp.position.set(x, y, z); wereld.add(lamp);
    const p = new THREE.PointLight(0xffe2ae, kracht, 11, 1.8); p.position.set(x, y - 0.4, z); wereld.add(p);
  }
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
  return bol;
}

// ---------- wapens (loop wijst naar -z) ----------
const M = (kleur, metal = 0.55, ruw = 0.45) => new THREE.MeshStandardMaterial({ color: kleur, metalness: metal, roughness: ruw });
const zwart = M(0x23282b), grijs = M(0x555d60), zand = M(0xa68d62, 0.15, 0.7), groen = M(0x4c5a41, 0.15, 0.7), hout = M(0x7b4d2b, 0.05, 0.6), rood = M(0xd8432b, 0.2, 0.5), chroom = M(0xb4babb, 0.85, 0.25);
const geel = M(0xe0a92c, 0.2, 0.5), messing = M(0xc79a45, 0.8, 0.3), rook = new THREE.MeshStandardMaterial({ color: 0x3a4a50, metalness: 0.1, roughness: 0.25, transparent: true, opacity: 0.55 });
const lens = new THREE.MeshStandardMaterial({ color: 0x4bb3c9, metalness: 0.9, roughness: 0.1, emissive: 0x123b44 });

const kijkbuis = new THREE.MeshStandardMaterial({ color: 0x1c2124, metalness: 0.4, roughness: 0.6, side: THREE.DoubleSide });
const kijkglas = new THREE.MeshBasicMaterial({ color: 0x8fd4e0, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide });
const GRIPPLEK = { wolf: -0.17, horzel: -0.08, otter: -0.03 };      // deze hebben zelf al een greepje voorop
const PISTOLEN = new Set(["p9", "klap", "spin", "hamer"]);

// opzet = { vizier: "geen" | "0.5x" | "1x" | "1.5x", extra: ["demper", ...] }, of niets voor het gewone wapen
export function maakWapen(id, opzet) {
  const g = new THREE.Group(), eigen = [];       // eigen = het vizier dat al op het wapen zit
  const D = (b, h, d, x, y, z, m = zwart, rx = 0) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.rotation.x = rx; g.add(k); return k; };
  const C = (r, l, x, y, z, m = zwart, r2 = r) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(r, r2, l, 14), m); k.rotation.x = Math.PI / 2; k.position.set(x, y, z); g.add(k); return k; };
  const R = (r, x, y, z) => { const k = new THREE.Mesh(new THREE.TorusGeometry(r, 0.006, 8, 24), zwart); k.position.set(x, y, z); g.add(k); eigen.push(k); };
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
  } else if (id === "horzel") {        // blokvormig pistoolmitrailleurtje, magazijn door de greep
    D(0.056, 0.085, 0.24, 0, 0.005, -0.03, grijs); D(0.05, 0.02, 0.22, 0, 0.056, -0.03, zwart); D(0.044, 0.05, 0.05, 0, 0.0, -0.17, zwart); C(0.014, 0.07, 0, 0.012, -0.225, zwart);
    magazijn = D(0.03, 0.25, 0.05, 0, -0.16, 0.02, zwart, -0.06); D(0.042, 0.11, 0.064, 0, -0.085, 0.02, zwart, -0.06); D(0.034, 0.09, 0.035, 0, -0.07, -0.15, geel, 0.12); D(0.058, 0.014, 0.1, 0, 0.012, -0.03, geel);
    for (const x of [-0.02, 0.02]) D(0.01, 0.01, 0.19, x, 0.03, 0.18, zwart); D(0.05, 0.1, 0.018, 0, -0.005, 0.275, zwart); D(0.034, 0.02, 0.05, 0, 0.07, -0.02, zwart); R(0.023, 0, 0.105, -0.02); g.userData.stip = [0, 0.105, -0.02]; vizier = 0.105; mond = -0.27;
  } else if (id === "fret") {          // met een dikke demper
    D(0.05, 0.08, 0.3, 0, 0, 0, zwart); D(0.054, 0.056, 0.15, 0, 0, -0.21, groen); C(0.028, 0.24, 0, 0.01, -0.4, zwart); C(0.03, 0.014, 0, 0.01, -0.3, grijs); C(0.03, 0.014, 0, 0.01, -0.5, grijs);
    magazijn = D(0.032, 0.2, 0.05, 0, -0.13, -0.09, zwart, 0.16); D(0.036, 0.12, 0.05, 0, -0.095, 0.1, groen, -0.28); D(0.03, 0.036, 0.14, 0, 0.004, 0.21, grijs); D(0.044, 0.11, 0.05, 0, -0.02, 0.3, groen);
    D(0.036, 0.022, 0.06, 0, 0.05, -0.02, grijs); R(0.024, 0, 0.088, -0.02); g.userData.stip = [0, 0.088, -0.02]; vizier = 0.088; mond = -0.53;
  } else if (id === "otter") {         // plat magazijn van 50 kogels, bovenop het wapen
    D(0.056, 0.09, 0.44, 0, -0.005, 0.03, zand); D(0.06, 0.05, 0.12, 0, -0.045, -0.13, zwart); C(0.013, 0.12, 0, 0.01, -0.25, zwart); C(0.019, 0.04, 0, 0.01, -0.31, grijs);
    magazijn = D(0.044, 0.028, 0.34, 0, 0.055, 0.0, rook); for (let i = 0; i < 9; i++) { const p = D(0.034, 0.02, 0.012, 0, 0.0025, -0.14 + i * 0.034, messing); g.remove(p); magazijn.add(p); }
    D(0.036, 0.11, 0.05, 0, -0.095, 0.06, zwart, -0.25); D(0.032, 0.09, 0.04, 0, -0.095, -0.12, zwart, 0.2); D(0.052, 0.13, 0.05, 0, -0.03, 0.27, zwart); D(0.03, 0.03, 0.05, 0, 0.08, 0.03, zwart); R(0.024, 0, 0.118, 0.03); g.userData.stip = [0, 0.118, 0.03]; vizier = 0.118; mond = -0.34;
  } else if (id === "bunzing") {       // ouderwets, met hout en een rond geperforeerd loophuis
    C(0.027, 0.32, 0, 0.012, 0, zwart); D(0.046, 0.05, 0.3, 0, -0.024, 0.04, hout); C(0.024, 0.2, 0, 0.012, -0.25, grijs); for (let i = 0; i < 5; i++) C(0.0255, 0.012, 0, 0.012, -0.18 - i * 0.034, zwart); C(0.013, 0.05, 0, 0.012, -0.37, zwart);
    magazijn = D(0.03, 0.21, 0.048, 0, -0.14, -0.1, grijs, 0.1); D(0.038, 0.11, 0.05, 0, -0.085, 0.14, hout, -0.5); D(0.044, 0.1, 0.22, 0, -0.045, 0.27, hout, 0.12); D(0.03, 0.012, 0.012, 0.035, 0.02, -0.03, chroom);
    D(0.008, 0.028, 0.01, 0, 0.048, -0.33, zwart); for (const x of [-0.012, 0.012]) D(0.009, 0.026, 0.012, x, 0.048, 0.06, zwart); vizier = 0.066; mond = -0.4;
  } else if (id === "lynx") {          // slank en lang, met een kleine kijker
    D(0.05, 0.08, 0.34, 0, 0, 0, grijs); D(0.054, 0.056, 0.32, 0, 0.004, -0.33, zand); for (let i = 0; i < 6; i++) D(0.058, 0.02, 0.022, 0, 0.006, -0.21 - i * 0.048, zwart); C(0.012, 0.22, 0, 0.012, -0.59, zwart); C(0.019, 0.08, 0, 0.012, -0.73, grijs);
    magazijn = D(0.034, 0.18, 0.07, 0, -0.12, -0.08, zand, 0.18); D(0.036, 0.12, 0.05, 0, -0.095, 0.12, zwart, -0.3); D(0.03, 0.034, 0.2, 0, 0.012, 0.25, zwart); D(0.044, 0.12, 0.09, 0, -0.018, 0.35, zand); D(0.03, 0.08, 0.035, 0, -0.065, -0.36, zwart);
    D(0.036, 0.022, 0.12, 0, 0.05, -0.02, zwart); eigen.push(C(0.021, 0.11, 0, 0.088, -0.03, zwart), C(0.018, 0.004, 0, 0.088, -0.087, lens)); R(0.024, 0, 0.138, -0.02); g.userData.stip = [0, 0.138, -0.02]; vizier = 0.138; mond = -0.77;
  } else if (id === "wolf") {          // magazijn achter de greep, daardoor lekker kort
    D(0.056, 0.1, 0.5, 0, -0.005, 0.1, groen); D(0.05, 0.03, 0.34, 0, 0.056, 0.02, zwart); D(0.06, 0.07, 0.16, 0, -0.005, -0.22, zwart); C(0.013, 0.14, 0, 0.01, -0.36, grijs); C(0.021, 0.06, 0, 0.01, -0.44, zwart);
    magazijn = D(0.036, 0.18, 0.075, 0, -0.13, 0.22, zwart, 0.16); D(0.036, 0.12, 0.05, 0, -0.1, 0.03, zwart, -0.25); D(0.06, 0.13, 0.03, 0, -0.012, 0.36, zwart); D(0.032, 0.09, 0.035, 0, -0.075, -0.24, zwart, 0.1);
    D(0.04, 0.025, 0.07, 0, 0.08, 0.0, zwart); R(0.027, 0, 0.122, 0.0); g.userData.stip = [0, 0.122, 0.0]; vizier = 0.122; mond = -0.48;
  } else if (id === "valk") {
    D(0.055, 0.075, 0.5, 0, 0, 0.02, groen); D(0.05, 0.045, 0.3, 0, -0.01, -0.34, groen); C(0.015, 0.62, 0, 0.018, -0.74, zwart); D(0.05, 0.035, 0.09, 0, 0.018, -1.06, zwart);
    magazijn = D(0.04, 0.1, 0.1, 0, -0.08, -0.05, zwart); D(0.038, 0.12, 0.05, 0, -0.09, 0.17, groen, -0.35); D(0.05, 0.13, 0.2, 0, -0.02, 0.36, groen); D(0.045, 0.03, 0.14, 0, 0.06, 0.33, zwart);
    C(0.022, 0.24, 0, 0.115, -0.02, zwart); C(0.034, 0.08, 0, 0.115, -0.17, zwart, 0.024); C(0.029, 0.06, 0, 0.115, 0.12, zwart); C(0.03, 0.004, 0, 0.115, -0.212, lens); C(0.025, 0.004, 0, 0.115, 0.152, lens);
    D(0.02, 0.05, 0.03, 0, 0.07, -0.08, grijs); D(0.02, 0.05, 0.03, 0, 0.07, 0.06, grijs); D(0.07, 0.012, 0.012, 0.05, 0.02, 0.09, chroom); D(0.01, 0.2, 0.01, 0.04, -0.1, -0.44, grijs, 0.5); D(0.01, 0.2, 0.01, -0.04, -0.1, -0.44, grijs, 0.5);
    vizier = 0.115; mond = -1.12;
  } else if (id === "beer") {
    D(0.075, 0.12, 0.42, 0, 0, 0, groen); D(0.08, 0.03, 0.3, 0, 0.07, 0, zwart); C(0.024, 0.42, 0, 0.02, -0.42, grijs); for (let i = 0; i < 6; i++) C(0.029, 0.015, 0, 0.02, -0.26 - i * 0.055, zwart); C(0.028, 0.08, 0, 0.02, -0.66, zwart);
    magazijn = D(0.13, 0.15, 0.16, -0.03, -0.13, -0.06, groen); D(0.04, 0.12, 0.05, 0, -0.11, 0.15, zwart, -0.3); D(0.055, 0.12, 0.2, 0, -0.02, 0.31, zwart); D(0.02, 0.05, 0.16, 0, 0.11, -0.12, zwart);
    D(0.01, 0.22, 0.01, 0.05, -0.1, -0.5, grijs, 0.4); D(0.01, 0.22, 0.01, -0.05, -0.1, -0.5, grijs, 0.4); D(0.04, 0.02, 0.05, 0, 0.09, 0.08, zwart); R(0.03, 0, 0.165, 0.08); eigen.push(D(0.012, 0.035, 0.03, 0, 0.12, 0.08, zwart)); g.userData.stip = [0, 0.165, 0.08]; vizier = 0.165;
  } else if (id === "ram") {
    D(0.055, 0.085, 0.28, 0, 0, 0, zwart); C(0.021, 0.52, 0, 0.022, -0.38, zwart); C(0.018, 0.44, 0, -0.022, -0.34, grijs); magazijn = D(0.056, 0.05, 0.17, 0, -0.022, -0.34, hout);
    D(0.04, 0.12, 0.05, 0, -0.07, 0.15, hout, -0.5); D(0.05, 0.11, 0.24, 0, -0.045, 0.29, hout, 0.12); D(0.008, 0.02, 0.01, 0, 0.052, -0.62, rood); D(0.03, 0.014, 0.05, 0, 0.05, 0.08, grijs); vizier = 0.075; mond = -0.66;
  } else if (id === "havik") {
    D(0.052, 0.08, 0.38, 0, 0, 0, grijs); D(0.056, 0.055, 0.32, 0, 0.004, -0.34, hout); C(0.013, 0.28, 0, 0.014, -0.62, zwart); C(0.021, 0.08, 0, 0.014, -0.78, grijs);
    magazijn = D(0.036, 0.13, 0.085, 0, -0.095, -0.08, zwart, 0.1); D(0.038, 0.12, 0.05, 0, -0.09, 0.14, hout, -0.35); D(0.046, 0.1, 0.24, 0, -0.025, 0.31, hout, 0.08); D(0.046, 0.03, 0.12, 0, 0.045, 0.3, zwart);
    D(0.04, 0.025, 0.1, 0, 0.055, -0.04, zwart); eigen.push(C(0.024, 0.13, 0, 0.098, -0.04, zwart), C(0.021, 0.004, 0, 0.098, -0.107, lens)); R(0.024, 0, 0.098, 0.03); R(0.024, 0, 0.148, -0.03); g.userData.stip = [0, 0.148, -0.03]; vizier = 0.148; mond = -0.82;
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
    D(0.04, 0.02, 0.05, 0, 0.1, 0.06, zwart); eigen.push(D(0.012, 0.035, 0.03, 0, 0.12, 0.06, zwart)); R(0.03, 0, 0.165, 0.06); g.userData.stip = [0, 0.165, 0.06]; vizier = 0.165;
  } else if (id === "spin") {
    D(0.036, 0.05, 0.22, 0, 0.02, -0.04, zwart); D(0.034, 0.03, 0.16, 0, -0.016, -0.03, rood); magazijn = D(0.03, 0.2, 0.045, 0, -0.12, 0.04, grijs, -0.15); C(0.013, 0.06, 0, 0.022, -0.17, grijs); D(0.012, 0.012, 0.14, 0, 0.02, 0.13, grijs); D(0.012, 0.07, 0.012, 0, -0.005, 0.2, grijs);
    D(0.006, 0.012, 0.01, 0, 0.05, -0.14, rood); for (const x of [-0.011, 0.011]) D(0.008, 0.012, 0.01, x, 0.05, 0.05, zwart); vizier = 0.064; mond = -0.2;
  } else if (id === "hamer") {
    D(0.044, 0.06, 0.26, 0, 0.022, -0.06, chroom); D(0.04, 0.032, 0.2, 0, -0.022, -0.05, grijs); magazijn = D(0.04, 0.13, 0.058, 0, -0.085, 0.045, zwart, -0.2); C(0.013, 0.03, 0, 0.026, -0.2, zwart); for (let i = 0; i < 4; i++) D(0.046, 0.04, 0.005, 0, 0.025, 0.02 + i * 0.012, grijs);
    D(0.006, 0.014, 0.01, 0, 0.058, -0.17, rood); for (const x of [-0.012, 0.012]) D(0.009, 0.014, 0.01, x, 0.058, 0.05, zwart); D(0.01, 0.03, 0.05, 0, -0.05, -0.03, zwart); vizier = 0.074; mond = -0.22;
  } else if (id === "werper") {
    D(0.055, 0.08, 0.3, 0, 0, 0.02, groen); C(0.04, 0.34, 0, 0.012, -0.36, zwart); C(0.046, 0.03, 0, 0.012, -0.53, grijs); D(0.05, 0.035, 0.2, 0, -0.045, -0.32, groen);
    magazijn = C(0.075, 0.15, 0, -0.005, -0.11, grijs); for (let i = 0; i < 6; i++) C(0.02, 0.156, Math.cos(i * 1.047) * 0.05, Math.sin(i * 1.047) * 0.05 - 0.005, -0.11, zwart);
    D(0.038, 0.12, 0.05, 0, -0.095, 0.11, zwart, -0.3); D(0.03, 0.04, 0.16, 0, 0, 0.24, grijs); D(0.05, 0.12, 0.05, 0, -0.02, 0.34, zwart);
    D(0.036, 0.03, 0.05, 0, 0.055, 0.04, zwart); R(0.027, 0, 0.115, 0.04); g.userData.stip = [0, 0.115, 0.04]; vizier = 0.115; mond = -0.55;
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
  const stip = (x, y, z, r = 0.0022) => { const s = new THREE.Mesh(new THREE.SphereGeometry(r, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff3418, toneMapped: false })); s.position.set(x, y, z); g.add(s); return s; };
  if (g.userData.stip) eigen.push(stip(...g.userData.stip));
  const kort = mond > -0.3;
  if (opzet) {
    // Elk wapen heeft een andere vorm, dus we meten eerst waar de boven-, voor- en onderkant zit.
    const doos = (k) => { k.updateMatrixWorld(true); return new THREE.Box3().setFromObject(k); };
    const past = opzet.vizier && !(opzet.vizier === "1x" && eigen.length);         // 1x: heeft het wapen zelf al een rode stip, dan blijft die
    if (past) for (const k of eigen) g.remove(k);
    const delen = g.children.map(doos), alles = delen.reduce((u, d) => u.union(d), new THREE.Box3());
    const bij = (z, half = 0.02) => delen.filter((d) => d.min.z < z + half && d.max.z > z - half && d.min.x < 0.012 && d.max.x > -0.012);
    const top = (z) => Math.max(0, ...bij(z).map((d) => d.max.y)), onder = (z) => Math.min(0, ...bij(z).map((d) => d.min.y));
    const vz = g.userData.stip?.[2] ?? -0.02;
    if (past && opzet.vizier === "geen") {
      if (eigen.length) {                       // keep en korrel in plaats van de rode stip
        const voor = Math.max(mond + 0.16, -0.36), y = Math.max(top(voor), top(0.06), top(vz), alles.max.y) + 0.016;
        const korrel = top(voor), keep = top(0.06);
        D(0.006, y - korrel + 0.01, 0.01, 0, (y + korrel - 0.01) / 2, voor); D(0.004, 0.005, 0.011, 0, y - 0.0025, voor, rood);
        D(0.036, y - keep - 0.006, 0.014, 0, (y + keep - 0.014) / 2, 0.06); for (const x of [-0.0125, 0.0125]) D(0.009, 0.016, 0.014, x, y - 0.006, 0.06); vizier = y;
      }
    } else if (past) {
      const r = { "0.5x": 0.02, "1x": 0.025, "1.5x": 0.034 }[opzet.vizier], voet = top(vz), y = Math.max(voet + r + 0.012, alles.max.y + r * 0.65), l = opzet.vizier === "1.5x" ? 0.13 : 0.05;
      D(0.038, y - r - voet + 0.022, l * 0.8, 0, (y - r + voet - 0.014) / 2, vz);
      if (opzet.vizier === "0.5x") { for (const x of [-r - 0.002, r + 0.002]) D(0.005, 2 * r, 0.03, x, y, vz); D(2 * r + 0.009, 0.005, 0.03, 0, y + r, vz); D(2 * r + 0.009, 0.005, 0.03, 0, y - r, vz); stip(0, y, vz); }
      else {
        const buis = (straal1, straal2, lang, z) => { const k = new THREE.Mesh(new THREE.CylinderGeometry(straal2, straal1, lang, 24, 1, true).rotateX(Math.PI / 2), kijkbuis); k.position.set(0, y, z); g.add(k); };      // open buis, daar kijk je doorheen
        const rand = (straal, z) => { const k = new THREE.Mesh(new THREE.TorusGeometry(straal, 0.003, 8, 28), zwart); k.position.set(0, y, z); g.add(k); };
        if (opzet.vizier === "1x") { buis(r, r, l, vz); rand(r, vz - l / 2); rand(r, vz + l / 2); }
        else {
          buis(r, r, l * 0.6, vz + l * 0.2); buis(r, r * 1.3, l * 0.4, vz - l * 0.3); rand(r, vz + l / 2); rand(r * 1.3, vz - l / 2); D(0.018, 0.014, 0.018, 0, y + r + 0.004, vz + 0.01); D(0.014, 0.018, 0.018, r + 0.004, y, vz + 0.01);
          for (const [b, h, x, dy] of [[0.012, 0.0009, -0.014, 0], [0.012, 0.0009, 0.014, 0], [0.0009, 0.014, 0, -0.014]]) D(b, h, 0.0009, x, y + dy, vz);       // dradenkruis
        }
        const glas = new THREE.Mesh(new THREE.CircleGeometry(r, 24), kijkglas); glas.position.set(0, y, vz - l / 2 + 0.002); g.add(glas); stip(0, y, vz, 0.0019);
      }
      vizier = y;
    }
    const heeft = (o) => opzet.extra.includes(o), mag = doos(magazijn), pomp = id === "ram" || id === "snoek";
    if (heeft("magazijn")) {
      if (pomp) C(0.021, 0.3, 0, -0.021, mond + 0.17, grijs);                      // langere buis onder de loop
      else if (id === "donder" || id === "zwijn" || id === "klap") magazijn.scale.set(1.22, 1.22, 1.22);       // dikkere trommel
      else if (id === "otter") { magazijn.scale.y = 1.6; magazijn.position.y += 0.004; }
      else { const h = magazijn.geometry.parameters.height; magazijn.scale.y = 1.45; magazijn.position.y -= h * 0.225 * Math.cos(magazijn.rotation.x); magazijn.position.z -= h * 0.225 * Math.sin(magazijn.rotation.x); }
    }
    if (heeft("grip")) {
      const z = GRIPPLEK[id] ?? (pomp || id === "dubbel" ? mag.getCenter(new THREE.Vector3()).z : kort ? mond + 0.05 : Math.max(mond + 0.12, Math.min(mag.min.z, -0.12) - 0.09)), y = onder(z);
      D(0.034, 0.014, 0.07, 0, y - 0.003, z, grijs); D(0.03, kort ? 0.06 : 0.1, 0.034, 0, y - (kort ? 0.036 : 0.056), z, zwart, 0.12); if (!kort) D(0.034, 0.012, 0.038, 0, y - 0.108, z - 0.006, grijs);
    }
    if (heeft("stock")) {
      const z = alles.max.z;
      if (PISTOLEN.has(id)) { for (const y of [0.012, -0.03]) D(0.01, 0.012, 0.27, 0, y, z + 0.045, grijs); D(0.034, 0.1, 0.022, 0, -0.018, z + 0.185, zwart); }
      else { const achter = delen.filter((d) => d.max.z > z - 0.03), h = Math.max(...achter.map((d) => d.max.y)), l = Math.min(...achter.map((d) => d.min.y)); D(0.046, h - l + 0.03, 0.03, 0, (h + l) / 2 - 0.012, z + 0.012, grijs); D(0.05, h - l + 0.036, 0.022, 0, (h + l) / 2 - 0.012, z + 0.036, zwart); }
    }
    if (heeft("demper")) {
      const z = alles.min.z, punt = delen.filter((d) => d.min.z < z + 0.012).reduce((u, d) => u.union(d), new THREE.Box3()), m = punt.getCenter(new THREE.Vector3()), r = Math.max(0.021, (punt.max.x - punt.min.x) / 2 + 0.004), l = kort ? 0.13 : 0.19;
      C(r, l, 0, m.y, z - l / 2 + 0.015, zwart); for (const k of [0.03, l - 0.025]) C(r + 0.0015, 0.01, 0, m.y, z + 0.015 - k, grijs); mond = z - l + 0.01;
    }
  }
  Object.assign(g.userData, { mond, vizier, magazijn, kort, magY: magazijn.position.y });
  return g;
}

// ---------- drone ----------
const CLAYMORE_BEREIK = 2.6;       // staat ook in spel.py
let claymoreTekst;
export function maakClaymore(team) {      // de voorkant wijst naar -z, net als een speler
  const g = new THREE.Group(), groen = new THREE.MeshStandardMaterial({ color: 0x5c6b3a, roughness: 0.75 }), staal = new THREE.MeshStandardMaterial({ color: 0x2b3030, roughness: 0.5, metalness: 0.5 });
  if (!claymoreTekst) {
    const c = document.createElement("canvas"); c.width = 256; c.height = 128; const x = c.getContext("2d");
    x.fillStyle = "#5c6b3a"; x.fillRect(0, 0, 256, 128); x.fillStyle = "#dfe3c4"; x.textAlign = "center"; x.font = "800 40px Stencil, sans-serif"; x.fillText("DEZE KANT", 128, 56); x.fillText("NAAR VIJAND", 128, 102);
    claymoreTekst = new THREE.CanvasTexture(c); claymoreTekst.colorSpace = THREE.SRGBColorSpace;
  }
  const doos = (b, h, d, mat, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  for (const k of [-1, 0, 1]) doos(0.125, 0.17, 0.045, groen, k * 0.115, 0.2, Math.abs(k) * 0.018).rotation.y = k * -0.3;      // drie stukken: een beetje gebogen
  const plaat = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshStandardMaterial({ map: claymoreTekst, roughness: 0.75 })); plaat.position.set(0, 0.2, -0.046); plaat.rotation.y = Math.PI; g.add(plaat);
  for (const x of [-0.11, 0.11]) for (const z of [-1, 1]) doos(0.012, 0.14, 0.012, staal, x, 0.06, z * 0.035).rotation.x = z * -0.45;
  doos(0.06, 0.03, 0.03, staal, 0, 0.3, 0);
  const licht = new THREE.MeshBasicMaterial({ color: TEAMKLEUR[team], toneMapped: false }), straal = new THREE.MeshBasicMaterial({ color: TEAMKLEUR[team], transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), licht); lamp.position.set(0, 0.325, 0); g.add(lamp);
  for (const k of [-1, 1]) {              // twee lichtstralen laten zien waar hij afgaat
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.008, CLAYMORE_BEREIK).translate(0, 0, -CLAYMORE_BEREIK / 2), straal); m.position.set(0, 0.3, -0.02); m.rotation.y = k * -Math.PI / 3; g.add(m);
  }
  return g;
}
export function maakDrone(team) {
  const g = new THREE.Group(), kleur = M(TEAMKLEUR[team], 0.2, 0.5), rotors = [];
  const D = (b, h, d, x, y, z, m) => { const k = new THREE.Mesh(new THREE.BoxGeometry(b, h, d), m); k.position.set(x, y, z); k.castShadow = true; g.add(k); return k; };
  D(0.2, 0.09, 0.3, 0, 0, 0, zwart); D(0.14, 0.04, 0.2, 0, 0.06, 0, kleur); D(0.08, 0.07, 0.06, 0, -0.03, -0.17, lens); D(0.09, 0.08, 0.16, 0, -0.08, 0.02, rood);
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    D(0.26, 0.025, 0.03, x * 0.17, 0.02, z * 0.17, grijs).rotation.y = -x * z * Math.PI / 4;
    const r = D(0.26, 0.008, 0.025, x * 0.26, 0.07, z * 0.26, grijs); r.rotation.y = x + z; rotors.push(r);
  }
  g.userData.rotors = rotors; return g;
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
