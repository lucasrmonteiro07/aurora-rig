// Gravador do som do pedal (entrada "USB-Audio" da CUBE Baby) com dois takes, A e B, para comparar
// timbres tocando o mesmo trecho. Os takes ficam só na memória do app (somem ao fechar) e podem ser
// baixados em WAV. Na reprodução, A e B tocam juntos e sincronizados; trocar só muda qual se ouve.

export const MAX_SECONDS = 90;

/** WAV PCM 16 bits a partir de canais Float32 (1 ou 2). */
export function wavFromChannels(channels, sampleRate) {
  const nCh = channels.length, len = channels[0]?.length || 0;
  const buf = new ArrayBuffer(44 + len * nCh * 2), v = new DataView(buf);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + len * nCh * 2, true); w(8, "WAVE");
  w(12, "fmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, nCh, true);
  v.setUint32(24, sampleRate, true); v.setUint32(28, sampleRate * nCh * 2, true); v.setUint16(32, nCh * 2, true); v.setUint16(34, 16, true);
  w(36, "data"); v.setUint32(40, len * nCh * 2, true);
  let o = 44;
  for (let i = 0; i < len; i++) for (let c = 0; c < nCh; c++) {
    const s = Math.max(-1, Math.min(1, channels[c][i] || 0));
    v.setInt16(o, s < 0 ? s * 0x8000 : s * 0x7fff, true); o += 2;
  }
  return new Uint8Array(buf);
}

/** Tira o silêncio do começo e do fim (abaixo de -50 dB do pico), deixando 50 ms de folga. */
export function trimBuffer(channels, sampleRate) {
  let peak = 0;
  for (const ch of channels) for (const s of ch) peak = Math.max(peak, Math.abs(s));
  if (!peak) return channels;
  const thr = peak * 0.003, len = channels[0].length;
  const loud = (i) => channels.some((ch) => Math.abs(ch[i]) > thr);
  let a = 0, b = len - 1;
  while (a < len && !loud(a)) a++;
  while (b > a && !loud(b)) b--;
  const pad = Math.round(sampleRate * 0.05);
  a = Math.max(0, a - pad); b = Math.min(len, b + pad);
  return channels.map((ch) => ch.slice(a, b));
}

export class TakeRecorder {
  constructor() { this.takes = { A: null, B: null }; this.playing = null; this.hear = "A"; }

  get recording() { return !!this.rec; }

  /** Começa a gravar no take `slot`. onLevel(0–1) recebe o nível da entrada a cada quadro. */
  async start(deviceId, slot, onLevel, onLimit) {
    if (this.rec || this.stream) this.abort(); // chamada dupla: solta o microfone e o medidor da anterior
    this.stopPlay();
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 2, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    this.stream = stream;
    this.ctx ||= new AudioContext();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    const src = this.ctx.createMediaStreamSource(stream);
    const an = this.ctx.createAnalyser();
    an.fftSize = 1024;
    src.connect(an);
    const buf = new Float32Array(an.fftSize);
    const meter = () => {
      an.getFloatTimeDomainData(buf);
      let pk = 0;
      for (const s of buf) pk = Math.max(pk, Math.abs(s));
      onLevel?.(pk);
      this.raf = requestAnimationFrame(meter);
    };
    meter();
    const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) => MediaRecorder.isTypeSupported?.(m)) || "";
    const rec = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 256000 } : undefined);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    this.done = new Promise((res) => (rec.onstop = () => res(new Blob(chunks, { type: rec.mimeType }))));
    rec.start(250);
    this.rec = rec; this.slot = slot; this.t0 = performance.now();
    this.limit = setTimeout(() => onLimit?.(), MAX_SECONDS * 1000);
  }

  get elapsed() { return this.rec ? (performance.now() - this.t0) / 1000 : 0; }

  /** Para a gravação e guarda o take. `meta` (timbre usado etc.) vai junto. Devolve o take ou null. */
  async stop(meta) {
    if (!this.rec) return null;
    clearTimeout(this.limit);
    cancelAnimationFrame(this.raf);
    const rec = this.rec, slot = this.slot;
    this.rec = null;
    rec.state !== "inactive" && rec.stop();
    const blob = await this.done;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    if (!blob.size) return null;
    const audio = await this.ctx.decodeAudioData(await blob.arrayBuffer());
    const chans = trimBuffer(Array.from({ length: audio.numberOfChannels }, (_, c) => audio.getChannelData(c)), audio.sampleRate);
    if (chans[0].length < audio.sampleRate * 0.3) return null; // menos de 0,3 s de som: nada tocado
    const out = this.ctx.createBuffer(chans.length, chans[0].length, audio.sampleRate);
    chans.forEach((ch, c) => out.copyToChannel(ch, c));
    this.takes[slot] = { buffer: out, at: Date.now(), ...meta };
    return this.takes[slot];
  }

  /** Cancela sem guardar (troca de aba, erro). */
  abort() {
    clearTimeout(this.limit);
    cancelAnimationFrame(this.raf);
    if (this.rec && this.rec.state !== "inactive") this.rec.stop();
    this.rec = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
  }

  /** Toca A e B juntos, em loop, ouvindo `this.hear`. onEnd é chamado se parar sozinho. */
  async play() {
    this.stopPlay();
    const have = ["A", "B"].filter((k) => this.takes[k]);
    if (!have.length) return false;
    if (!this.takes[this.hear]) this.hear = have[0];
    this.ctx ||= new AudioContext();
    if (this.ctx.state === "suspended") await this.ctx.resume();
    const t = this.ctx.currentTime + 0.05;
    const longest = Math.max(...have.map((k) => this.takes[k].buffer.duration));
    this.playing = {};
    for (const k of have) {
      const src = this.ctx.createBufferSource(), g = this.ctx.createGain();
      src.buffer = this.padded(this.takes[k].buffer, longest); // mesmo tamanho: os dois voltam ao começo juntos
      src.loop = true;
      g.gain.value = k === this.hear ? 1 : 0;
      src.connect(g).connect(this.ctx.destination);
      src.start(t);
      this.playing[k] = { src, g };
    }
    this.playing.t0 = t; this.playing.len = longest;
    return true;
  }

  padded(b, seconds) {
    const len = Math.round(seconds * b.sampleRate);
    if (b.length >= len) return b;
    const out = this.ctx.createBuffer(b.numberOfChannels, len, b.sampleRate);
    for (let c = 0; c < b.numberOfChannels; c++) out.copyToChannel(b.getChannelData(c), c);
    return out;
  }

  get position() { return this.playing ? ((this.ctx.currentTime - this.playing.t0) % this.playing.len + this.playing.len) % this.playing.len : 0; }

  /** Troca o take ouvido sem parar (cruzamento de 15 ms, sem estalo). */
  listen(k) {
    if (!this.takes[k]) return;
    this.hear = k;
    if (!this.playing) return;
    const now = this.ctx.currentTime;
    for (const x of ["A", "B"]) {
      const p = this.playing[x];
      if (!p) continue;
      p.g.gain.cancelScheduledValues(now);
      p.g.gain.setTargetAtTime(x === k ? 1 : 0, now, 0.005);
    }
  }

  stopPlay() {
    if (!this.playing) return;
    for (const x of ["A", "B"]) { try { this.playing[x]?.src.stop(); } catch { /* já parado */ } }
    this.playing = null;
  }

  wav(k) {
    const b = this.takes[k]?.buffer;
    if (!b) return null;
    return wavFromChannels(Array.from({ length: b.numberOfChannels }, (_, c) => b.getChannelData(c)), b.sampleRate);
  }
}
