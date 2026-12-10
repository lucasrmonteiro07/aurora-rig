// Metrônomo: os cliques são agendados no relógio do Web Audio (precisão de amostra), com 0,12 s de folga.
// O som sai pela saída de áudio do computador (o pedal não gera clique pelo USB).

export const BPM_MIN = 30, BPM_MAX = 250;
export const METERS = {
  "2/4": { beats: 2, accents: [0] },
  "3/4": { beats: 3, accents: [0] },
  "4/4": { beats: 4, accents: [0] },
  "5/4": { beats: 5, accents: [0] },
  "6/8": { beats: 6, accents: [0, 3] }, // 6/8: duas pulsações de três colcheias
  "7/8": { beats: 7, accents: [0, 2, 4] },
};
export const SOUNDS = { click: "Clique", wood: "Madeira", beep: "Bipe" };

const AHEAD = 0.12; // segundos agendados à frente

export class Metronome {
  constructor(onBeat) {
    this.onBeat = onBeat; // (índice do tempo, acentuado?) no instante em que o som toca
    this.bpm = 100; this.meter = "4/4"; this.sound = "click"; this.volume = 0.8;
    this.running = false;
    this.ctx = null; this.timer = null; this.visual = [];
  }

  get spb() { return 60 / this.bpm; } // cada clique é um tempo do compasso (em x/8, uma colcheia)

  async start() {
    if (this.running) return;
    this.ctx ??= new AudioContext({ latencyHint: "interactive" });
    if (this.ctx.state !== "running") await this.ctx.resume();
    this.out ??= this.ctx.createGain();
    this.out.connect(this.ctx.destination);
    this.out.gain.value = this.volume;
    this.running = true;
    this.beat = 0;
    this.next = this.ctx.currentTime + 0.06;
    if (!this.timer) {
      try { this.timer = new Worker(new URL("./metro-timer.js", import.meta.url)); this.timer.onmessage = () => this.tick(); }
      catch { this.timer = { postMessage: (m) => { clearInterval(this.iv); if (m === "start") this.iv = setInterval(() => this.tick(), 25); } }; }
    }
    this.timer.postMessage("start");
    this.tick();
  }

  stop() {
    this.running = false;
    this.timer?.postMessage("stop");
    this.visual.forEach(clearTimeout); this.visual = [];
  }

  toggle() { return this.running ? (this.stop(), false) : this.start().then(() => true); }

  setVolume(v) { this.volume = v; if (this.out) this.out.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); }

  tick() {
    if (!this.running) return;
    const m = METERS[this.meter] ?? METERS["4/4"];
    const now = this.ctx.currentTime;
    // a janela atrasou (aba pesada, GC): pula as batidas perdidas sem tocar no passado e sem mudar a grade,
    // assim o looper (que segue a mesma grade) continua no tempo
    while (this.next < now) { this.next += this.spb; this.beat++; }
    while (this.next < now + AHEAD) {
      if (this.beat >= m.beats) this.beat = 0;
      const b = this.beat, accent = b === 0 ? 2 : m.accents.includes(b) ? 1 : 0;
      this.play(this.next, accent);
      const delay = Math.max(0, (this.next - now) * 1000);
      this.visual.push(setTimeout(() => { this.visual.shift(); if (this.running) this.onBeat?.(b, accent); }, delay));
      this.next += this.spb;
      this.beat++;
    }
  }

  // accent: 2 = primeiro tempo, 1 = acento secundário (6/8, 7/8), 0 = normal
  play(t, accent) {
    const c = this.ctx, g = c.createGain();
    g.connect(this.out);
    const peak = [0.55, 0.8, 1][accent];
    if (this.sound === "beep") {
      const o = c.createOscillator();
      o.type = "sine"; o.frequency.value = [880, 1175, 1760][accent];
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      o.connect(g); o.start(t); o.stop(t + 0.1);
    } else if (this.sound === "wood") {
      // bloco de madeira: senoide curta com um "toc" de ruído filtrado
      const o = c.createOscillator();
      o.type = "sine"; o.frequency.setValueAtTime([700, 820, 980][accent], t); o.frequency.exponentialRampToValueAtTime([520, 600, 720][accent], t + 0.05);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g); o.start(t); o.stop(t + 0.08);
      this.noise(t, g, 2400, 0.015, peak * 0.5);
    } else {
      // clique de metrônomo: estalo de ruído com uma ponta aguda
      this.noise(t, g, [3000, 4200, 5200][accent], 0.03, peak);
      const o = c.createOscillator();
      o.type = "triangle"; o.frequency.value = [1500, 1900, 2400][accent];
      const og = c.createGain();
      og.gain.setValueAtTime(peak * 0.5, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.025);
      o.connect(og); og.connect(this.out); o.start(t); o.stop(t + 0.03);
    }
  }

  noise(t, dest, freq, len, peak) {
    const c = this.ctx;
    this.buf ??= (() => { const b = c.createBuffer(1, c.sampleRate * 0.05, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.buf; f.type = "bandpass"; f.frequency.value = freq; f.Q.value = 2.5;
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.001, t + len);
    s.connect(f); f.connect(g); g.connect(dest);
    s.start(t); s.stop(t + len + 0.01);
  }
}

/** Toque no tempo (tap tempo): média dos últimos intervalos; recomeça depois de 2 s parado. */
export class Tap {
  constructor() { this.t = []; }
  hit(now = performance.now()) {
    if (this.t.length && now - this.t.at(-1) > 2000) this.t = [];
    this.t.push(now);
    if (this.t.length > 5) this.t.shift();
    if (this.t.length < 2) return null;
    const avg = (this.t.at(-1) - this.t[0]) / (this.t.length - 1);
    return Math.max(BPM_MIN, Math.min(BPM_MAX, Math.round(60000 / avg)));
  }
}
