// "Quero este som": ouve um trecho de música e sugere um ponto de partida (gabinete, EQ e quanto drive).
// É uma aproximação pelo equilíbrio de graves, médios e agudos e pela compressão do som; funciona melhor
// num trecho em que a guitarra (ou o baixo, ou o violão) aparece sozinha ou bem na frente.
import { fft } from "./ir.js";

export const BANDS = { lo: [60, 250], mid: [250, 2000], hi: [2000, 8000] };
// Correção do método (média por janelas × resposta exata da IR), medida passando ruído rosa pelas 12 caixas
// de guitarra da base: sem ela, o agudo da música sai ~1,6 dB acima do da IR equivalente.
const BIAS = [-0.35, -1.65, 1.0];

/** [grave−médio, agudo−médio, médio−média(grave, agudo)] em dB a partir de pontos { f, db }. */
export function balanceOf(pts) {
  const band = ([a, b]) => { const l = pts.filter((p) => p.f >= a && p.f < b); return l.reduce((s, p) => s + p.db, 0) / (l.length || 1); };
  const lo = band(BANDS.lo), mid = band(BANDS.mid), hi = band(BANDS.hi);
  return [lo - mid, hi - mid, mid - (lo + hi) / 2];
}

/**
 * Espectro médio do trecho (Hann, 4096 pontos), compensado como ruído rosa (+3 dB/oitava) para ficar
 * comparável à resposta de uma IR, e a compressão (pico ÷ RMS em janelas de 50 ms).
 */
export function analyze(x, sr, { maxSeconds = 60 } = {}) {
  const N = 4096, hop = 2048;
  const n = Math.min(x.length, Math.round(sr * maxSeconds));
  if (n < N * 4) throw new Error("o trecho é curto demais (precisa de pelo menos meio segundo)");
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  const pow = new Float64Array(N / 2);
  const re = new Float64Array(N), im = new Float64Array(N);
  let frames = 0;
  for (let s = 0; s + N <= n; s += hop) {
    let e = 0;
    for (let i = 0; i < N; i++) { re[i] = x[s + i] * win[i]; im[i] = 0; e += x[s + i] * x[s + i]; }
    if (e / N < 1e-7) continue; // silêncio não entra na média
    fft(re, im);
    for (let k = 0; k < N / 2; k++) pow[k] += re[k] * re[k] + im[k] * im[k];
    frames++;
  }
  if (!frames) throw new Error("o trecho está em silêncio");
  const pts = [];
  for (let j = 0; j < 64; j++) {
    const f = 60 * Math.pow(8000 / 60, j / 63);
    const k = Math.max(1, Math.round((f / sr) * N));
    const k0 = Math.max(1, Math.round(k * 0.94)), k1 = Math.max(k0, Math.round(k * 1.06));
    let p = 0; for (let q = k0; q <= k1; q++) p += pow[q];
    pts.push({ f, db: 10 * Math.log10(p / (k1 - k0 + 1) / frames + 1e-20) + 10 * Math.log10(f / 1000) });
  }
  // compressão: quanto o pico passa do RMS, em janelas de 50 ms (som saturado fica "achatado")
  const w = Math.round(sr * 0.05), crest = [];
  for (let s = 0; s + w <= n; s += w) {
    let pk = 0, e = 0;
    for (let i = s; i < s + w; i++) { const v = Math.abs(x[i]); pk = Math.max(pk, v); e += v * v; }
    const rms = Math.sqrt(e / w);
    if (rms > 1e-3) crest.push(20 * Math.log10(pk / rms));
  }
  crest.sort((a, b) => a - b);
  const crestDb = crest.length ? crest[Math.floor(crest.length / 2)] : 12;
  const bal = balanceOf(pts).map((v, i) => v + BIAS[i]);
  return { pts, balance: bal, crestDb };
}

/** Limpo, crunch ou distorcido pela compressão do trecho. */
export const driveOf = (crestDb) => (crestDb < 7.5 ? "distorcido" : crestDb < 10 ? "crunch" : "limpo");

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Math.round(v)));

/**
 * Sugestão para a versão do pedal. cabs = [{ cab, name, balance }] (os gabinetes que dá para usar já);
 * amps = lista [nome, categoria] da Guitarra; max = faixas dos knobs. Devolve { cab, name, drive, params, diff }.
 */
export function suggest(model, a, cabs, { amps = [], max = {}, current = {} } = {}) {
  const t = a.balance, drive = driveOf(a.crestDb);
  let best = null;
  for (const c of cabs) {
    const d = Math.hypot(t[0] - c.balance[0], t[1] - c.balance[1], (t[2] - c.balance[2]) * 0.7);
    if (!best || d < best.d) best = { ...c, d };
  }
  const base = best ? best.balance : [0, 0, 0];
  const r = [t[0] - base[0], t[1] - base[1], t[2] - base[2]]; // o que o gabinete não resolve fica no EQ
  const p = {};
  if (best) p.cabinet = best.cab;
  if (model === "guitar") {
    const cat = { limpo: "Limpo", crunch: "Overdrive", distorcido: "Distorção" }[drive];
    const curCat = amps[current.type]?.[1];
    const type = curCat === cat ? current.type : amps.findIndex((x) => x[1] === cat);
    if (type >= 0) p.type = type;
    const gmax = max.gain ?? 7;
    p.gain = clamp({ limpo: 0.2, crunch: 0.5, distorcido: 0.8 }[drive] * gmax, 0, gmax);
    const tmax = max.tone ?? 15;
    p.tone = clamp(tmax / 2 + r[1] * 0.6, 0, tmax);
  } else {
    const k = 5; // passos de knob (0–127) por dB
    const [bass, mid, treb] = model === "bass" ? ["modulation", "tone", "gain"] : ["tone", "gain", "type"];
    p[bass] = clamp(64 + r[0] * k, 0, max[bass] ?? 127);
    p[mid] = clamp(64 + r[2] * k, 0, max[mid] ?? 127);
    p[treb] = clamp(64 + r[1] * k, 0, max[treb] ?? 127);
    if (model === "bass") p.type = clamp({ limpo: 0, crunch: 45, distorcido: 90 }[drive], 0, max.type ?? 127); // BOOST
  }
  return { cab: best?.cab ?? null, name: best?.name ?? "", drive, params: p, residual: r };
}
