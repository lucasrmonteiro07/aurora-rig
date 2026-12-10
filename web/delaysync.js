// Delay no andamento: o knob TIME da Guitarra vai de 0 a 31 em passos, e ninguém publicou quantos ms vale
// cada passo. Por isso o app aprende com o seu ouvido: em dois andamentos, você gira o TIME até a repetição
// cair junto com o clique; com esses dois pontos ele traça a reta passo → ms e acerta o resto sozinho.

export const NOTES = {
  "1/4": { label: "Semínima", beats: 1 },
  "1/8.": { label: "Colcheia pontuada", beats: 0.75 },
  "1/8": { label: "Colcheia", beats: 0.5 },
  "1/4.": { label: "Semínima pontuada", beats: 1.5 },
  "1/8t": { label: "Tercina de colcheia", beats: 1 / 3 },
};

/** Duração da figura em ms no andamento dado. */
export const noteMs = (bpm, note = "1/4") => (60000 / bpm) * (NOTES[note]?.beats ?? 1);

/** Reta ms = a·passo + b a partir de pontos { step, ms } (mínimos quadrados). Precisa de 2 passos diferentes. */
export function fitPoints(points) {
  const ok = (Array.isArray(points) ? points : []).filter((p) => Number.isFinite(p?.step) && Number.isFinite(p?.ms) && p.ms > 0);
  if (new Set(ok.map((p) => p.step)).size < 2) return null;
  const n = ok.length, sx = ok.reduce((s, p) => s + p.step, 0), sy = ok.reduce((s, p) => s + p.ms, 0);
  const sxx = ok.reduce((s, p) => s + p.step * p.step, 0), sxy = ok.reduce((s, p) => s + p.step * p.ms, 0);
  const a = (n * sxy - sx * sy) / (n * sxx - sx * sx), b = (sy - a * sx) / n;
  return a > 0 ? { a, b } : null; // TIME maior tem de ser eco mais longo
}

/** Passo do TIME (0–max) mais perto de `ms`; null se cair fora da faixa do pedal. */
export function stepFor(ms, fit, max = 31) {
  if (!fit) return null;
  const raw = (ms - fit.b) / fit.a;
  const lo = fit.b, hi = fit.a * max + fit.b, tol = fit.a * 0.6;
  if (ms < lo - tol || ms > hi + tol) return null;
  return Math.max(0, Math.min(max, Math.round(raw)));
}

/** Faixa de ms que o pedal alcança com a calibração. */
export const rangeMs = (fit, max = 31) => (fit ? [Math.round(Math.max(0, fit.b)), Math.round(fit.a * max + fit.b)] : null);
