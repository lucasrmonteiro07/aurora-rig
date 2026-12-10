// Looper: grava alguns compassos presos ao andamento do metrônomo e repete, com camadas por cima.
// A gravação é crua (sem compressão) e no mesmo relógio do metrônomo, para as camadas não escorregarem do clique.

export const LOOP_BARS = [1, 2, 4, 8];
export const MAX_LAYERS = 8;

/** Duração do loop em segundos: compassos × tempos do compasso × duração de um tempo. */
export const loopSeconds = (bpm, beatsPerBar, bars) => (60 / bpm) * beatsPerBar * bars;

/** Soma as camadas (cada uma com o seu ganho) num buffer só, com limitador suave para não estourar. */
export function mixLayers(layers, length) {
  const out = new Float32Array(length);
  for (const l of layers) {
    if (l.muted) continue;
    const g = l.gain ?? 1, d = l.data;
    for (let i = 0; i < length && i < d.length; i++) out[i] += d[i] * g;
  }
  // joelho suave acima de 0,9: sobe devagar até 1,0 e nunca deixa um pico maior sair mais baixo (tanh(0,95) = 0,74 dava estalo)
  for (let i = 0; i < length; i++) { const v = out[i], a = Math.abs(v); if (a > 0.9) out[i] = Math.sign(v) * (0.9 + 0.1 * Math.tanh((a - 0.9) / 0.1)); }
  return out;
}

export class Looper {
  constructor() { this.layers = []; this.state = "idle"; this.ctx = null; this.len = 0; this.sr = 48000; this.vol = 0.9; }

  get busy() { return this.state === "arming" || this.state === "recording"; }

  /** Prepara a entrada no mesmo contexto de áudio do metrônomo (o loop fica preso ao clique). */
  async open(deviceId, ctx) {
    if (this.ctx !== ctx) {
      this.close();
      this.ctx = ctx;
      this.out = ctx.createGain();
      this.out.gain.value = this.vol ?? 0.9;
      this.out.connect(ctx.destination);
    }
    if (this.ctx.state !== "running") await this.ctx.resume();
    const live = this.stream?.getAudioTracks()[0]?.readyState === "live"; // pedal desligado e religado: a trilha antiga acabou
    if (!this.stream || this.dev !== deviceId || !live) {
      this.stream?.getTracks().forEach((t) => t.stop());
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { deviceId: deviceId ? { exact: deviceId } : undefined, channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      this.dev = deviceId;
      this.unplug();
      this.src = this.ctx.createMediaStreamSource(this.stream);
      this.proc = this.ctx.createScriptProcessor(2048, 1, 1);
      const mute = (this.mute = this.ctx.createGain()); mute.gain.value = 0;
      this.src.connect(this.proc); this.proc.connect(mute); mute.connect(this.ctx.destination);
      this.proc.onaudioprocess = (e) => this.onInput(e);
    }
    this.sr = this.ctx.sampleRate;
  }

  /**
   * Começa uma camada. A 1ª define o tamanho (seconds) e começa em `at` (relógio do áudio, depois da contagem);
   * as outras começam na próxima volta do loop. onLevel(pico) a cada bloco; onDone() quando a camada fecha.
   */
  record({ seconds, at, onLevel, onDone }) {
    if (this.busy) return;
    if (!this.layers.length) { this.len = Math.round(seconds * this.sr); this.t0 = at; }
    const startAt = this.layers.length ? this.nextLoopStart() : at;
    // compensa a latência de ida e volta (o que se ouve sai depois, o que se toca chega depois)
    const lat = (this.ctx.baseLatency || 0) + (this.ctx.outputLatency || 0);
    this.cur = { data: new Float32Array(this.len), from: startAt + lat, w: 0, onLevel, onDone };
    this.state = "arming";
  }

  nextLoopStart() {
    const loop = this.len / this.sr, now = this.ctx.currentTime;
    const n = Math.ceil((now + 0.05 - this.t0) / loop);
    return this.t0 + n * loop;
  }

  onInput(e) {
    const c = this.cur;
    if (!c) return;
    const d = e.inputBuffer.getChannelData(0), sr = this.sr;
    // e.playbackTime é quando a SAÍDA deste bloco toca; a entrada foi captada um bloco antes
    const blockStart = (e.playbackTime ?? this.ctx.currentTime) - d.length / sr;
    let pk = 0;
    for (let i = 0; i < d.length; i++) {
      const t = blockStart + i / sr;
      if (t < c.from) continue;
      if (this.state === "arming") this.state = "recording";
      if (c.w < c.data.length) { c.data[c.w++] = d[i]; pk = Math.max(pk, Math.abs(d[i])); }
    }
    if (this.state === "recording") c.onLevel?.(pk);
    if (c.w >= c.data.length) this.finish();
  }

  finish() {
    const c = this.cur;
    if (!c) return;
    this.cur = null;
    this.state = "playing";
    if (this.layers.length >= MAX_LAYERS) this.layers.shift();
    this.layers.push({ data: c.data, gain: 1 });
    this.restart();
    c.onDone?.();
  }

  /** Cancela a camada em gravação (a que estava tocando continua). */
  cancel() {
    if (!this.cur) return;
    this.cur = null;
    this.state = this.layers.length ? "playing" : "idle";
  }

  /** Recria o som do loop a partir das camadas, sem perder a fase (continua de onde estava). */
  restart() {
    const now = this.ctx.currentTime + 0.02, old = this.node;
    this.node = null;
    if (!this.layers.length || this.state === "stopped") return old?.stop();
    old?.stop(now); // a troca acontece no mesmo instante em que a nova entra, sem buraco
    const buf = this.ctx.createBuffer(1, this.len, this.sr);
    buf.copyToChannel(mixLayers(this.layers, this.len), 0);
    const n = this.ctx.createBufferSource();
    n.buffer = buf; n.loop = true;
    n.connect(this.out);
    const loop = this.len / this.sr;
    if (this.t0 > now) n.start(this.t0, 0); // ainda não começou: entra no compasso certo
    else n.start(now, (((now - this.t0) % loop) + loop) % loop);
    this.node = n;
  }

  stop() { this.cancel(); this.node?.stop(); this.node = null; if (this.layers.length) this.state = "stopped"; }

  /** Volta a tocar do começo, no instante `at` (relógio do áudio; o app passa o próximo compasso do clique). */
  play(at) {
    if (!this.layers.length) return;
    this.t0 = Math.max(at ?? 0, this.ctx.currentTime + 0.05);
    this.state = "playing";
    this.restart();
  }

  undo() { if (this.busy) return; this.layers.pop(); if (!this.layers.length) this.clear(); else this.restart(); }

  clear() { this.cancel(); this.node?.stop(); this.node = null; this.layers = []; this.len = 0; this.state = "idle"; }

  setVolume(v) { if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); this.vol = v; }

  /** Desliga a cadeia de entrada (fonte → processador → mudo), para não sobrar um processador antigo gravando junto. */
  unplug() {
    if (this.proc) { this.proc.onaudioprocess = null; this.proc.disconnect(); }
    this.src?.disconnect(); this.mute?.disconnect();
    this.proc = this.src = this.mute = null;
  }

  close() { this.clear(); this.stream?.getTracks().forEach((t) => t.stop()); this.stream = null; this.dev = undefined; this.unplug(); }

  wav() {
    if (!this.layers.length) return null;
    return { samples: mixLayers(this.layers, this.len), sr: this.sr };
  }
}
