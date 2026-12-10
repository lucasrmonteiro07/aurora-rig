// IR dos gabinetes (IR CAB 1–8) da CUBE Baby: formato da memória e conversão de WAV.
// Mapa conferido no tráfego do programa oficial (CubeSuite):
// - Flash: memória 0, setor de 4096 bytes por gabinete em 0x69000 + (gabinete-1)×0x1000.
//   Setor = 4 bytes de "presença" + float32 "distância" + 512 amostras float32 (48 kHz).
//   O CubeSuite grava só esses 2056 bytes (o resto fica apagado, 0xFF); o app segue o setor que já está lá.
// - Memória 0, 0x2100: informação do aparelho (5 × u32: versão, chip, …, base dos gabinetes 0x69000).
// - RAM do IR ativo: memória 4, flag em 0x764, dados em 0x768 (float32 volume + 512 amostras).
//   Escrever aqui muda o som na hora, sem gravar: some ao trocar de gabinete ou desligar.
// - Trocar o knob IR CAB recarrega da flash o setor do gabinete escolhido.
import { encodeEnvelope, w32 } from "./protocol.js";

export const IR_SR = 48000;
export const IR_SAMPLES = 512;               // ~10,7 ms a 48 kHz
export const IR_SECTOR = 4096;
export const IR_HEADER = 8;
export const IR_PAYLOAD = IR_HEADER + IR_SAMPLES * 4; // 2056, o mesmo do CubeSuite
export const IR_ROM_MEMORY = 0;
export const IR_ROM_BASE = 0x69000;
export const IR_ROM_STRIDE = 0x1000;
export const IR_WRITE_CHUNK = 128;
export const IR_LIVE_MEMORY = 4;
export const IR_LIVE_FLAG = 0x764;
export const IR_LIVE_DATA = 0x768;
export const IR_LIVE_PAYLOAD = 4 + IR_SAMPLES * 4; // 2052

/** Endereço do setor do gabinete 1..8 (o knob IR CAB). */
export function irAddress(cab) {
  if (!Number.isInteger(cab) || cab < 1 || cab > 8) throw new Error("gabinete precisa ser de 1 a 8");
  return IR_ROM_BASE + (cab - 1) * IR_ROM_STRIDE;
}

export const eraseRequest = (mem, addr) => encodeEnvelope(0x21, [mem, ...w32(addr)]);
export const registerRequest = (mem, addr, value) => encodeEnvelope(0x24, [mem, ...w32(addr), ...w32(value)]);

/** Lê o setor: cabeçalho, volume e as 512 amostras (NaN/Inf viram 0). */
export function parseSector(sector) {
  if (sector.length !== IR_SECTOR) throw new Error(`setor precisa ter ${IR_SECTOR} bytes`);
  const v = new DataView(sector.buffer, sector.byteOffset, sector.byteLength);
  const vol = v.getFloat32(4, true);
  const samples = new Float32Array(IR_SAMPLES);
  let bad = 0;
  for (let i = 0; i < IR_SAMPLES; i++) {
    const s = v.getFloat32(IR_HEADER + i * 4, true);
    if (Number.isFinite(s)) samples[i] = s; else bad++;
  }
  const blank = sector.every((b) => b === 0xff) || sector.every((b) => b === 0);
  // cabeçalho de um setor meio gravado pode vir com lixo: só aceita valores plausíveis
  const pres = Array.from(sector.subarray(0, 4));
  const presence = pres.every((b, i) => b === [1, 0, 0, 0][i]) || pres.every((b) => b === 0) ? pres : [1, 0, 0, 0];
  const volume = Number.isFinite(vol) && vol > 0 && vol <= 1 ? vol : 0.5;
  return { presence, volume, samples, bad, blank };
}

/**
 * Monta o setor de 4096 bytes. `presence` vem do setor que estava lá (mantém o que o pedal espera:
 * 01 00 00 00 nos de fábrica); `volume` também (0,5 é o que o CubeSuite usa).
 */
export function buildSector(samples, { presence = [0, 0, 0, 0], volume = 0.5, tail = 0 } = {}) {
  // tail: como fica o resto do setor. 0xFF = só os 2056 bytes são gravados (como o CubeSuite);
  // 0 = setor inteiro gravado. O app copia o padrão do setor que já está no pedal.
  const sector = new Uint8Array(IR_SECTOR).fill(tail === 0xff ? 0xff : 0);
  if (!(volume > 0 && volume <= 1)) throw new Error("volume da IR fora da faixa");
  sector.set(presence.slice(0, 4), 0);
  const v = new DataView(sector.buffer);
  v.setFloat32(4, volume, true);
  for (let i = 0; i < IR_SAMPLES; i++) {
    const s = samples[i] ?? 0;
    if (!Number.isFinite(s) || Math.abs(s) > 4) throw new Error("a IR tem amostras inválidas");
    v.setFloat32(IR_HEADER + i * 4, s, true);
  }
  return sector;
}

/** Bloco da RAM do IR ativo (volume + 512 amostras). */
export function livePayload(samples, volume = 0.5) {
  const out = new Uint8Array(IR_LIVE_PAYLOAD);
  const v = new DataView(out.buffer);
  v.setFloat32(0, volume > 0 && volume <= 1 ? volume : 0.5, true);
  for (let i = 0; i < IR_SAMPLES; i++) { const s = samples[i]; v.setFloat32(4 + i * 4, Number.isFinite(s) ? Math.max(-4, Math.min(4, s)) : 0, true); } // mesmas faixas do setor
  return out;
}

// ---------------------------------------------------------------- WAV
const tag = (v, o) => String.fromCharCode(v.getUint8(o), v.getUint8(o + 1), v.getUint8(o + 2), v.getUint8(o + 3));

/** WAV PCM 16/24/32 ou float 32, qualquer taxa, mono ou estéreo (vira mono pela média). */
export function decodeWav(bytes, { channel = "mix" } = {}) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 44 || tag(v, 0) !== "RIFF" || tag(v, 8) !== "WAVE") throw new Error("não é um arquivo WAV");
  let fmt, data, o = 12;
  while (o + 8 <= v.byteLength) {
    const id = tag(v, o), size = v.getUint32(o + 4, true);
    if (id === "fmt ") fmt = { o: o + 8, size };
    if (id === "data") { data = { o: o + 8, size: Math.min(size, v.byteLength - o - 8) }; if (fmt) break; }
    o += 8 + size + (size % 2);
  }
  if (!fmt || !data) throw new Error("WAV sem os blocos fmt/data");
  let format = v.getUint16(fmt.o, true);
  const channels = v.getUint16(fmt.o + 2, true);
  const sampleRate = v.getUint32(fmt.o + 4, true);
  const bits = v.getUint16(fmt.o + 14, true);
  if (format === 0xfffe && fmt.size >= 26) format = v.getUint16(fmt.o + 24, true); // WAVE_FORMAT_EXTENSIBLE
  if (fmt.size < 16) throw new Error("WAV com bloco fmt incompleto");
  if (!channels || !sampleRate) throw new Error("WAV sem canais ou taxa de amostragem");
  const blockAlign = v.getUint16(fmt.o + 12, true);
  const bps = bits / 8, frame = blockAlign >= bps * channels ? blockAlign : bps * channels;
  const stride = frame / channels; // alguns programas guardam 24 bits em caixas de 4 bytes
  const frames = Math.floor(data.size / frame);
  const read = format === 3 && bits === 32 ? (p) => v.getFloat32(p, true)
    : format === 3 && bits === 64 ? (p) => v.getFloat64(p, true)
    : format === 1 && bits === 16 ? (p) => v.getInt16(p, true) / 32768
    : format === 1 && bits === 24 ? (p) => { let s = v.getUint8(p) | (v.getUint8(p + 1) << 8) | (v.getUint8(p + 2) << 16); if (s & 0x800000) s |= ~0xffffff; return s / 8388608; }
    : format === 1 && bits === 32 ? (p) => v.getInt32(p, true) / 2147483648
    : format === 1 && bits === 8 ? (p) => (v.getUint8(p) - 128) / 128
    : null;
  if (!read) throw new Error(`formato de WAV não suportado (${bits} bits, tipo ${format})`);
  const mono = new Float32Array(frames);
  for (let i = 0, p = data.o; i < frames; i++) {
    let sum = 0, n = 0;
    for (let c = 0; c < channels; c++, p += stride) {
      if (channel === "left" && c !== 0) continue;
      if (channel === "right" && c !== Math.min(1, channels - 1)) continue;
      sum += read(p); n++;
    }
    mono[i] = Number.isFinite(sum) ? sum / n : 0; // NaN/Inf de exportação quebrada viram silêncio
  }
  return { sampleRate, channels, bits, samples: mono };
}

/** WAV mono float 32 (para baixar a IR de um gabinete). */
export function encodeWav(samples, sampleRate = IR_SR) {
  const buf = new ArrayBuffer(44 + samples.length * 4);
  const v = new DataView(buf);
  const ascii = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  ascii(0, "RIFF"); v.setUint32(4, 36 + samples.length * 4, true); ascii(8, "WAVE");
  ascii(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 3, true); v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 32, true);
  ascii(36, "data"); v.setUint32(40, samples.length * 4, true);
  samples.forEach((s, i) => v.setFloat32(44 + i * 4, s, true));
  return new Uint8Array(buf);
}

// ---------------------------------------------------------------- FFT (radix 2, in-place)
export function fft(re, im, inverse = false) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const ang = ((inverse ? 2 : -2) * Math.PI) / len;
    const wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len) {
      let cr = 1, ci = 0;
      for (let k = 0; k < len / 2; k++) {
        const a = i + k, b = a + len / 2;
        const tr = re[b] * cr - im[b] * ci, ti = re[b] * ci + im[b] * cr;
        re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
        [cr, ci] = [cr * wr - ci * wi, cr * wi + ci * wr];
      }
    }
  }
  if (inverse) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}

/**
 * Fase mínima (cepstro real): mesma resposta em frequência, com a energia puxada para o começo.
 * Assim uma IR longa perde muito menos ao ser cortada nos 512 pontos do pedal.
 */
export function minimumPhase(x) {
  let n = 1024;
  while (n < 4 * x.length) n <<= 1;
  n = Math.min(n, 1 << 17);
  const re = new Float64Array(n), im = new Float64Array(n);
  for (let i = 0; i < Math.min(x.length, n); i++) re[i] = x[i];
  fft(re, im);
  let maxMag = 0;
  const mag = new Float64Array(n);
  for (let k = 0; k < n; k++) { mag[k] = Math.hypot(re[k], im[k]); maxMag = Math.max(maxMag, mag[k]); }
  const floor = maxMag * 1e-5; // -100 dB: evita log(0) nos vales
  for (let k = 0; k < n; k++) { re[k] = Math.log(Math.max(mag[k], floor)); im[k] = 0; }
  fft(re, im, true); // cepstro real
  for (let i = 1; i < n / 2; i++) { re[i] *= 2; im[i] = 0; }
  im[0] = 0; im[n / 2] = 0;
  for (let i = n / 2 + 1; i < n; i++) { re[i] = 0; im[i] = 0; }
  fft(re, im);
  for (let k = 0; k < n; k++) { const m = Math.exp(re[k]); [re[k], im[k]] = [m * Math.cos(im[k]), m * Math.sin(im[k])]; }
  fft(re, im, true);
  const out = new Float32Array(Math.min(x.length, n)); // a FFT vai até 2^17 pontos: além disso seria NaN
  for (let i = 0; i < out.length; i++) out[i] = re[i];
  return out;
}

/** Reamostragem com sinc janelada (Blackman): sem dobrar agudos ao reduzir a taxa. */
export function resample(x, fromRate, toRate = IR_SR) {
  if (fromRate === toRate) return Float32Array.from(x);
  const ratio = fromRate / toRate;              // amostras de entrada por amostra de saída
  const cut = Math.min(1, 1 / ratio) * 0.95;    // passa-baixa logo abaixo do novo Nyquist
  const half = Math.ceil(16 / Math.min(1, 1 / ratio)); // meia largura do filtro, em amostras de entrada
  const outLen = Math.max(1, Math.round(x.length / ratio));
  const out = new Float32Array(outLen);
  for (let i = 0; i < outLen; i++) {
    const t = i * ratio, c = Math.floor(t);
    let s = 0;
    for (let j = c - half + 1; j <= c + half; j++) {
      if (j < 0 || j >= x.length) continue;
      const d = t - j;
      const w = Math.abs(d) >= half ? 0 : 0.42 + 0.5 * Math.cos((Math.PI * d) / half) + 0.08 * Math.cos((2 * Math.PI * d) / half);
      const arg = Math.PI * cut * d;
      s += x[j] * w * cut * (arg === 0 ? 1 : Math.sin(arg) / arg);
    }
    out[i] = s;
  }
  return out;
}

/**
 * WAV → 512 amostras a 48 kHz prontas para o pedal.
 * Opções: trimSilence (tira o silêncio do começo), minPhase (fase mínima antes do corte) e normalize.
 * Reamostra com sinc janelada, corta em 512 com final suave e normaliza o pico em 1,0 como o CubeSuite.
 */
export function prepareIr(decoded, { normalize = true, trimSilence = true, minPhase = false } = {}) {
  let x = decoded.samples;
  if (!x.length) throw new Error("o WAV não tem áudio");
  let trimmedMs = 0;
  if (trimSilence) { // começa um pouco antes do primeiro ponto acima de -60 dB do pico
    let pk = 0;
    for (const s of x) pk = Math.max(pk, Math.abs(s));
    const thr = pk * 0.001;
    let i0 = 0;
    while (i0 < x.length && Math.abs(x[i0]) < thr) i0++;
    i0 = Math.max(0, i0 - 2);
    if (i0 > 0 && i0 < x.length) { x = x.subarray(i0); trimmedMs = (i0 / decoded.sampleRate) * 1000; }
  }
  // só os primeiros 3 s importam (512 pontos, ou ~2,7 s com fase mínima): um WAV longo não trava a janela
  const maxIn = Math.ceil(decoded.sampleRate * 3) + 64;
  if (x.length > maxIn) x = x.subarray(0, maxIn);
  let y = resample(x, decoded.sampleRate);
  // energia que ficaria nos 512 pontos sem fase mínima (para comparar)
  const energy = (a, n = a.length) => { let e = 0; for (let i = 0; i < Math.min(n, a.length); i++) e += a[i] * a[i]; return e; };
  const eAll = energy(y);
  const keptLinear = eAll ? Math.round((energy(y, IR_SAMPLES) / eAll) * 100) : 100;
  if (minPhase && y.length > 8) y = minimumPhase(y);
  const keptPct = eAll ? Math.min(100, Math.round((energy(y, IR_SAMPLES) / eAll) * 100)) : 100;
  const out = new Float32Array(IR_SAMPLES);
  out.set(y.subarray(0, IR_SAMPLES));
  const lengthMs = (decoded.samples.length / decoded.sampleRate) * 1000;
  const cut = y.length > IR_SAMPLES;
  if (cut) { // meia janela de Hann nos últimos 64 pontos
    const F = 64;
    for (let i = 0; i < F; i++) out[IR_SAMPLES - F + i] *= 0.5 * (1 + Math.cos((Math.PI * (i + 1)) / F));
  }
  let peak = 0;
  for (const s of out) peak = Math.max(peak, Math.abs(s));
  if (!(peak >= 1e-6)) throw new Error("a IR está em silêncio nos primeiros 10 ms");
  if (normalize) for (let i = 0; i < out.length; i++) out[i] /= peak;
  return { samples: out, lengthMs, cut, keptPct, keptLinear, trimmedMs, minPhase: !!minPhase, sampleRate: decoded.sampleRate, channels: decoded.channels };
}

/**
 * Microfone no gabinete: muda o timbre da IR antes de gravar, mantendo a mesma energia
 * (o nível continua sendo a "distância" do cabeçalho).
 * - pos 0–100: onde o mic aponta. 0 = centro do cone (mais brilho e ataque), 50 = como veio,
 *   100 = borda do cone (mais escuro e macio). Inclinação de até +3 / -6 dB por oitava acima de 1,5 kHz.
 * - room 0–100: ambiente. Soma reflexões curtas (paredes e chão perto do gabinete, 1,9 a 9 ms),
 *   cada uma mais abafada que a anterior; cabe nos 10,7 ms do pedal.
 */
export function micShape(samples, { pos = 50, room = 0 } = {}) {
  const n = 1024; // 2× as 512 amostras: a inclinação não "dobra" o fim da IR para o começo
  const re = new Float64Array(n), im = new Float64Array(n);
  re.set(samples);
  const tilt = pos < 50 ? ((50 - pos) / 50) * 3 : -((pos - 50) / 50) * 6; // dB por oitava
  if (tilt) {
    fft(re, im);
    for (let k = 1; k <= n / 2; k++) {
      const f = (k * IR_SR) / n;
      const oct = Math.max(0, Math.min(3.5, Math.log2(f / 1500)));
      const g = 10 ** ((tilt * oct) / 20);
      re[k] *= g; im[k] *= g;
      if (k < n / 2) { re[n - k] *= g; im[n - k] *= g; }
    }
    fft(re, im, true);
  }
  let out = Float32Array.from(re.subarray(0, IR_SAMPLES));
  if (room > 0) {
    const dry = out, wet = Float32Array.from(out), amt = room / 100;
    const taps = [[1.9, 0.42], [3.1, 0.33], [4.7, 0.26], [6.3, 0.2], [8.2, 0.14]];
    let blur = Float32Array.from(dry);
    taps.forEach(([ms, gain], t) => {
      // cada reflexão passa por mais um passa-baixa simples: parede absorve o agudo
      const b2 = new Float32Array(blur.length);
      for (let i = 0; i < blur.length; i++) b2[i] = (blur[i] + (blur[i - 1] || 0) + (blur[i - 2] || 0)) / 3;
      blur = b2;
      const d = Math.round((ms / 1000) * IR_SR);
      const sign = t % 2 ? -1 : 1; // reflexões com polaridade alternada não empilham só os graves
      for (let i = d; i < IR_SAMPLES; i++) wet[i] += sign * amt * gain * blur[i - d];
    });
    out = wet;
  }
  // mesma energia de antes; pico limitado a 1
  const e = (a) => a.reduce((s, x) => s + x * x, 0);
  const k0 = Math.sqrt(e(samples) / (e(out) || 1));
  let peak = 0;
  for (let i = 0; i < out.length; i++) { out[i] *= k0; peak = Math.max(peak, Math.abs(out[i])); }
  if (peak > 1) for (let i = 0; i < out.length; i++) out[i] /= peak;
  return out;
}

/** Resposta em frequência (dB) em pontos log de 60 Hz a 16 kHz, para desenhar a curva do gabinete. */
export function response(samples, points = 64, sr = IR_SR) {
  const out = [];
  for (let k = 0; k < points; k++) {
    const f = 60 * Math.pow(16000 / 60, k / (points - 1));
    const w = (2 * Math.PI * f) / sr;
    let re = 0, im = 0;
    for (let n = 0; n < samples.length; n++) { re += samples[n] * Math.cos(w * n); im -= samples[n] * Math.sin(w * n); }
    out.push({ f, db: 10 * Math.log10(re * re + im * im + 1e-12) });
  }
  return out;
}

/** Igualdade byte a byte (setor gravado × lido). */
export const sameBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

/** base64 ⇄ bytes, para guardar os backups no navegador. */
export const toB64 = (u8) => btoa(String.fromCharCode(...u8));
export const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

/** Quantos bytes do setor precisam ser gravados: até o último que não é 0xFF (no mínimo o registro de 2056). */
export function writeLength(sector) {
  let n = sector.length;
  while (n > IR_PAYLOAD && sector[n - 1] === 0xff) n--;
  return n;
}

// Informação do aparelho (memória 0, 0x2100, 20 bytes = 5 × u32): versão, chip, …, base dos gabinetes.
export const DEVICE_INFO = { memory: 0, address: 0x2100, length: 20 };
export const CHIP_AC = 0x4fce;
export const CHIP_GUITAR = 20230; // 0x4F06, "Cube Baby 20230" (projeto da comunidade)
export const CHIP_BASS = 20530; // 0x5032, lido num CUBE Baby Bass real em 09/12/2026
export const CHIP_MODEL = { [CHIP_AC]: "acoustic", [CHIP_GUITAR]: "guitar", [CHIP_BASS]: "bass" };
export function parseDeviceInfo(bytes) {
  if (!bytes || bytes.length < 20) return null;
  const v = new DataView(Uint8Array.from(bytes).buffer);
  const u = [0, 4, 8, 12, 16].map((o) => v.getUint32(o, true));
  return { version: u[0], chip: u[1], irBase: u[4], raw: u };
}

/** O resto do setor (depois dos 2056 bytes) está apagado (0xFF)? */
export const tailOf = (sector) => (sector && sector.length === IR_SECTOR && sector.subarray(IR_PAYLOAD).every((b) => b === 0xff) ? 0xff : 0);
