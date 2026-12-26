// Alle geluiden worden hier gemaakt met ruis en tonen: er zijn geen geluidsbestanden nodig.
let ctx, uit, ruis;
export let volume = 0.6;

export function start() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  uit = ctx.createGain();
  uit.gain.value = volume;
  const demper = ctx.createDynamicsCompressor();
  uit.connect(demper).connect(ctx.destination);
  ruis = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const d = ruis.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
export function zetVolume(v) { volume = v; if (uit) uit.gain.value = v; }

function knal(hard, pan, filter, duur, toon = 0, soort = "lowpass") {
  if (!ctx || hard < 0.01) return;
  const nu = ctx.currentTime, g = ctx.createGain(), p = ctx.createStereoPanner(), f = ctx.createBiquadFilter();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  f.type = soort;
  f.frequency.setValueAtTime(filter, nu);
  f.frequency.exponentialRampToValueAtTime(Math.max(80, filter * 0.15), nu + duur);
  g.gain.setValueAtTime(hard, nu);
  g.gain.exponentialRampToValueAtTime(0.001, nu + duur);
  const b = ctx.createBufferSource();
  b.buffer = ruis;
  b.connect(f).connect(g).connect(p).connect(uit);
  b.start(nu, Math.random() * 0.4, duur);
  if (toon) piep(toon, duur * 0.6, hard * 0.8, "sine", toon * 0.3, pan);
}
function piep(hz, duur, hard, vorm = "sine", naar = hz, pan = 0, wacht = 0) {
  if (!ctx) return;
  const nu = ctx.currentTime + wacht, o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  o.type = vorm;
  o.frequency.setValueAtTime(hz, nu);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, naar), nu + duur);
  g.gain.setValueAtTime(hard, nu);
  g.gain.exponentialRampToValueAtTime(0.001, nu + duur);
  o.connect(g).connect(p).connect(uit);
  o.start(nu); o.stop(nu + duur);
}

const SCHOT = {   // filter, duur, toon, hardheid
  vk7: [3800, 0.17, 150, 0.5], wesp: [5200, 0.11, 210, 0.38], valk: [2600, 0.6, 85, 0.9],
  beer: [2600, 0.2, 110, 0.55], ram: [2000, 0.35, 90, 0.8], havik: [3300, 0.24, 130, 0.62], kraker: [3000, 0.2, 115, 0.6],
  lynx: [4300, 0.15, 165, 0.46], wolf: [3500, 0.17, 140, 0.52],
  horzel: [6400, 0.08, 250, 0.32], fret: [1500, 0.1, 190, 0.26], otter: [4700, 0.12, 195, 0.38], bunzing: [3700, 0.16, 145, 0.48],
  dubbel: [1700, 0.42, 75, 0.95], donder: [2200, 0.25, 100, 0.65], snoek: [2400, 0.38, 95, 0.8],
  reiger: [3000, 0.4, 100, 0.75], uil: [1100, 0.16, 180, 0.3], adelaar: [2000, 0.8, 65, 1.1],
  stier: [2300, 0.2, 100, 0.55], zwijn: [3300, 0.14, 135, 0.48], walrus: [2000, 0.27, 85, 0.65],
  spin: [6200, 0.09, 260, 0.32], hamer: [3400, 0.26, 130, 0.65],
  mes: [1600, 0.16, 0, 0.35], werper: [900, 0.22, 170, 0.7],
  p9: [5600, 0.12, 240, 0.4], klap: [3000, 0.3, 120, 0.7],
};
export function schot(wapen, afstand = 0, pan = 0, demper = false) {
  const [f, d, t, h] = SCHOT[wapen] ?? SCHOT.vk7;
  if (demper) { knal(h * 0.4 / (1 + afstand * 0.2), pan, Math.min(1500, f * 0.45), d * 0.65, t * 1.2); return; }      // zachter, doffer en minder ver te horen
  knal(h / (1 + afstand * 0.09), pan, f / (1 + afstand * 0.03), d + afstand * 0.004, t);
}
export const boem = (afstand, pan) => knal(1.3 / (1 + afstand * 0.05), pan, 1400, 1.1, 60);
export const flash = (afstand, pan) => knal(1 / (1 + afstand * 0.05), pan, 6500, 0.35, 320);
export const rook = (afstand, pan) => { const h = 0.7 / (1 + afstand * 0.07); knal(h, pan, 1800, 0.25, 110); knal(h * 0.6, pan, 5200, 1.9, 0, "bandpass"); };      // plop en dan sissen
export const claymore = (afstand, pan) => { const h = 0.4 / (1 + afstand * 0.08); piep(2100, 0.07, h, "square", 2100, pan); piep(2800, 0.1, h, "square", 2800, pan, 0.09); };      // klik-klik, wegwezen!
export const fluit = (duur) => piep(3400, duur, 0.12, "sine", 3300);
export const raak = (hoofd) => piep(hoofd ? 1900 : 1200, 0.06, 0.25, "triangle", hoofd ? 1500 : 900);
export const besmet = () => { piep(140, 0.9, 0.35, "sawtooth", 70); piep(210, 0.9, 0.2, "sawtooth", 95); };
export const streak = () => [523, 659, 784, 1047].forEach((hz, i) => piep(hz, 0.16, 0.22, "triangle", hz, 0, i * 0.08));
export const zoem = (afstand, pan) => piep(185, 0.16, 0.14 / (1 + afstand * 0.12), "sawtooth", 195, pan);      // propellers van een drone
export const kill = () => { piep(660, 0.12, 0.25, "triangle"); piep(990, 0.2, 0.25, "triangle", 990, 0, 0.09); };
export const au = () => knal(0.4, 0, 700, 0.15, 90);
export const klik = () => knal(0.2, 0, 3500, 0.04, 0, "bandpass");
export const herlaad = (duur) => { klik(); setTimeout(klik, duur * 550); setTimeout(klik, duur * 900); };
export const stap = (hard = 0.07, pan = 0) => knal(hard, pan, 500 + Math.random() * 250, 0.09);
export const tel = (laatste) => piep(laatste ? 880 : 440, laatste ? 0.4 : 0.12, 0.2, "square");
export const wissel = () => { piep(320, 0.12, 0.2, "triangle", 760); piep(760, 0.14, 0.16, "triangle", 1100, 0, 0.1); };
export function fluitje(afstand, pan) {        // het fluitje van een prop: fuut-fiew
  const h = 0.55 / (1 + afstand * 0.06);
  piep(1500, 0.22, h, "sine", 2300, pan); piep(2300, 0.4, h, "sine", 1250, pan, 0.26);
}

// ---------- Zombies ----------
export function grom(afstand, pan, boos) {      // een lage, schorre brom
  const h = 0.32 / (1 + afstand * 0.14), hz = (boos ? 105 : 72) + Math.random() * 30, duur = boos ? 0.5 : 0.9;
  piep(hz, duur, h, "sawtooth", hz * 0.6, pan); piep(hz * 1.06, duur, h * 0.7, "square", hz * 0.55, pan); knal(h * 0.7, pan, 620, duur * 0.8);
}
export const zombieDood = (afstand, pan) => { const h = 0.4 / (1 + afstand * 0.1); piep(130, 0.4, h, "sawtooth", 45, pan); knal(h, pan, 900, 0.18); };
export const plank = (afstand, pan, stuk) => { const h = 0.6 / (1 + afstand * 0.1); knal(h, pan, stuk ? 1500 : 2600, stuk ? 0.22 : 0.08, stuk ? 110 : 320); };
export const koop = () => { piep(880, 0.09, 0.2, "triangle"); piep(1320, 0.22, 0.2, "triangle", 1320, 0, 0.08); };
export const mis = () => piep(200, 0.2, 0.2, "square", 150);
export const kist = (afstand, pan) => { const h = 0.3 / (1 + afstand * 0.08); [392, 440, 523, 587, 659, 784, 880, 1047].forEach((hz, i) => piep(hz, 0.3, h, "triangle", hz, pan, i * 0.42)); };
export const kabouter = (afstand, pan) => { const h = 0.4 / (1 + afstand * 0.05); [520, 470, 520, 470, 380].forEach((hz, i) => piep(hz, 0.13, h, "square", hz * 0.8, pan, i * 0.16)); };
export const ronde = () => { [98, 117, 147, 98].forEach((hz, i) => { piep(hz, 1.1, 0.3, "sawtooth", hz * 0.98, 0, i * 0.55); piep(hz * 2, 1.1, 0.12, "triangle", hz * 2, 0, i * 0.55); }); };
export const rondeKlaar = () => [294, 247, 196].forEach((hz, i) => piep(hz, 0.7, 0.25, "triangle", hz, 0, i * 0.3));
export const bonus = () => [659, 880, 1175, 1568].forEach((hz, i) => piep(hz, 0.25, 0.22, "sine", hz * 1.02, 0, i * 0.07));
