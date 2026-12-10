// Captura de gabinete: o computador toca uma varredura de frequências (sweep) pelo amplificador e pela caixa,
// um microfone grava, e a IR sai da deconvolução (método de Farina: sweep exponencial e filtro inverso).
// Tudo acontece no computador; nada é enviado.
import { fft } from "./ir.js";

export const SWEEP = { f1: 40, f2: 20000, seconds: 3, lead: 0.4, tail: 1.2, level: 0.5 };

/** Sweep exponencial de f1 a f2 Hz, com entrada e saída suaves (sem estalo). */
export function makeSweep(sr, { f1 = SWEEP.f1, f2 = Math.min(SWEEP.f2, sr * 0.45), seconds = SWEEP.seconds } = {}) {
  const n = Math.round(sr * seconds), L = Math.log(f2 / f1), K = (2 * Math.PI * f1 * seconds) / L;
  const x = new Float32Array(n), fade = Math.round(sr * 0.01);
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    let g = 1;
    if (i < fade) g = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
    else if (i > n - fade) g = 0.5 - 0.5 * Math.cos((Math.PI * (n - i)) / fade);
    x[i] = g * Math.sin(K * (Math.exp((t / seconds) * L) - 1));
  }
  return x;
}

/** Filtro inverso: o sweep de trás para frente, com o grave atenuado 6 dB/oitava para a soma dar plana. */
export function inverseFilter(sweep, sr, { f1 = SWEEP.f1, f2 = Math.min(SWEEP.f2, sr * 0.45) } = {}) {
  const n = sweep.length, seconds = n / sr, L = Math.log(f2 / f1), inv = new Float32Array(n);
  for (let i = 0; i < n; i++) inv[i] = sweep[n - 1 - i] * Math.exp((-(i / sr) / seconds) * L);
  return inv;
}

function convolve(a, b) {
  const len = a.length + b.length - 1;
  let N = 1; while (N < len) N <<= 1;
  const ar = new Float64Array(N), ai = new Float64Array(N), br = new Float64Array(N), bi = new Float64Array(N);
  ar.set(a); br.set(b);
  fft(ar, ai); fft(br, bi);
  for (let k = 0; k < N; k++) {
    const r = ar[k] * br[k] - ai[k] * bi[k], i = ar[k] * bi[k] + ai[k] * br[k];
    ar[k] = r; ai[k] = i;
  }
  fft(ar, ai, true);
  return ar.subarray(0, len);
}

/**
 * Tira a IR da gravação. Devolve { ir, snrDb, peakAt, clipped }: ir em Float32Array (a partir de 1 ms antes do pico,
 * `ms` de comprimento), snrDb = quanto o pico fica acima do ruído (abaixo de ~25 dB a captura ficou fraca).
 */
export function deconvolve(rec, sweep, sr, { ms = 120 } = {}) {
  const inv = inverseFilter(sweep, sr);
  const ref = convolve(sweep, inv);
  let refPeak = 0; for (const v of ref) refPeak = Math.max(refPeak, Math.abs(v));
  const h = convolve(rec, inv);
  const start = sweep.length - 1; // atraso zero; antes disso só ficam as distorções harmônicas
  let peakAt = start, peak = 0;
  for (let i = start; i < h.length; i++) { const v = Math.abs(h[i]); if (v > peak) { peak = v; peakAt = i; } }
  const pre = Math.round(sr * 0.001), len = Math.round((sr * ms) / 1000);
  const from = Math.max(start, peakAt - pre);
  const ir = new Float32Array(len);
  for (let i = 0; i < len && from + i < h.length; i++) ir[i] = h[from + i] / refPeak;
  // ruído: trecho bem depois da IR (o fim da gravação, só sala e ruído de fundo)
  const nFrom = Math.min(h.length - 1, from + Math.round(sr * 0.4)), nTo = Math.min(h.length, nFrom + Math.round(sr * 0.3));
  let e = 0; for (let i = nFrom; i < nTo; i++) e += h[i] * h[i];
  const rms = Math.sqrt(e / Math.max(1, nTo - nFrom)) || 1e-12;
  let clip = 0; for (const v of rec) if (Math.abs(v) >= 0.99) clip++;
  return { ir, snrDb: 20 * Math.log10(peak / rms), peakAt: peakAt - start, clipped: clip > 8 };
}

/**
 * Toca o sweep e grava a entrada no mesmo relógio de áudio (sem compressão, ao contrário do gravador A/B).
 * deviceId = microfone; sinkId = saída que vai ao amplificador (vazio = padrão). Devolve { rec, sweep, sr }.
 */
export async function captureSweep({ deviceId = "", sinkId = "", level = SWEEP.level, onLevel } = {}) {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  let ctx;
  try {
    ctx = new AudioContext({ latencyHint: "playback" });
    if (sinkId && ctx.setSinkId) await ctx.setSinkId(sinkId);
    if (ctx.state !== "running") await ctx.resume();
    const sr = ctx.sampleRate, sweep = makeSweep(sr);
    const total = Math.round(sr * (SWEEP.lead + SWEEP.seconds + SWEEP.tail));
    const rec = new Float32Array(total);
    let w = 0;
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const mute = ctx.createGain(); mute.gain.value = 0;
    const done = new Promise((resolve) => {
      proc.onaudioprocess = (e) => {
        const d = e.inputBuffer.getChannelData(0);
        let pk = 0;
        for (let i = 0; i < d.length && w < total; i++) { rec[w++] = d[i]; pk = Math.max(pk, Math.abs(d[i])); }
        onLevel?.(pk, w / total);
        if (w >= total) resolve();
      };
    });
    src.connect(proc); proc.connect(mute); mute.connect(ctx.destination);
    const buf = ctx.createBuffer(1, sweep.length, sr);
    buf.copyToChannel(sweep, 0);
    const play = ctx.createBufferSource(), g = ctx.createGain();
    play.buffer = buf; g.gain.value = level;
    play.connect(g).connect(ctx.destination);
    play.start(ctx.currentTime + SWEEP.lead);
    // se o áudio parar (saída removida, contexto suspenso), não fica esperando para sempre com o microfone aberto
    let timer;
    const limit = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("o áudio parou durante a captura")), (total / sr + 5) * 1000); });
    try { await Promise.race([done, limit]); } finally { clearTimeout(timer); }
    proc.onaudioprocess = null;
    return { rec, sweep, sr };
  } finally {
    stream.getTracks().forEach((t) => t.stop());
    ctx?.close();
  }
}
