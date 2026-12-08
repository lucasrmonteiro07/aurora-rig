// AURORA PAD: o fundo contínuo de teclado usado no worship, sintetizado aqui mesmo (sem arquivos de áudio).
// Cada tom vira um acorde sustentado; trocar de tom cruza o som antigo com o novo, sem corte.
// Toca pela saída de som do computador, não pelo pedal.

export const KEYS = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
export const KEY_NAMES = ["Dó", "Dó#", "Ré", "Mi♭", "Mi", "Fá", "Fá#", "Sol", "Lá♭", "Lá", "Si♭", "Si"];

// "Aberto" (tônica, quinta e oitava) serve em música maior e menor: é o mais usado.
export const CHORDS = {
  aberto: { label: "Aberto (1–5)", notes: [0, 7, 12, 19] },
  maior: { label: "Maior", notes: [0, 7, 12, 16, 19] },
  menor: { label: "Menor", notes: [0, 7, 12, 15, 19] },
  sus: { label: "Sus2", notes: [0, 7, 12, 14, 19] },
};

// wave: forma de onda; detune: abertura do coro em cents; cut: brilho base do filtro (Hz);
// attack/release em segundos; air: quanto do shimmer (oitava acima) entra por padrão.
export const SOUNDS = {
  quente: { label: "Quente", wave: "sawtooth", detune: 7, cut: 900, attack: 2.5, release: 3, air: 0.6 },
  etereo: { label: "Etéreo", wave: "triangle", detune: 5, cut: 2600, attack: 3.5, release: 4, air: 1 },
  cordas: { label: "Cordas", wave: "sawtooth", detune: 11, cut: 2000, attack: 1.8, release: 2.5, air: 0.4 },
  orgao: { label: "Órgão suave", wave: "sine", detune: 3, cut: 5000, attack: 0.9, release: 1.5, air: 0.5 },
};

export const DEFAULTS = { key: 0, chord: "aberto", sound: "quente", bright: 50, space: 60, shimmer: 35, motion: 40, volume: 70 };

/** Frequências do acorde: a tônica fica entre Lá1 e Sol#2, grave mas sem embolar. */
export function padNotes(key, chord = "aberto") {
  const k = ((Math.round(key) % 12) + 12) % 12;
  const root = 45 + ((k - 9 + 12) % 12) - 12; // MIDI 33 (Lá1) … 44 (Sol#2)
  const iv = (CHORDS[chord] || CHORDS.aberto).notes;
  return iv.map((n) => midiHz(root + 12 + n)).concat(midiHz(root)); // o último é o sub, uma oitava abaixo
}
export const midiHz = (m) => 440 * 2 ** ((m - 69) / 12);

/** Corte do filtro (Hz) para um brilho de 0 a 100. */
export function cutoffFor(sound, bright) {
  const base = (SOUNDS[sound] || SOUNDS.quente).cut;
  return Math.max(180, Math.min(12000, base * 2 ** ((bright - 50) / 22)));
}

/** Resposta de sala sintética, estéreo, com cauda escura e longa (ruído com decaimento). */
export function hallImpulse(sampleRate, seconds = 6, seed = 1) {
  const len = Math.round(sampleRate * seconds);
  let s = seed >>> 0 || 1;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296) * 2 - 1;
  const out = [new Float32Array(len), new Float32Array(len)];
  for (const ch of out) {
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sampleRate;
      const k = 0.08 + 0.6 * (t / seconds); // o agudo some antes do grave, como numa sala de verdade
      lp += k * (rnd() - lp);
      ch[i] = lp * Math.exp(-3.2 * t) * (t < 0.02 ? t / 0.02 : 1);
    }
  }
  return out;
}

export class Pad {
  constructor(opts = {}) { this.o = { ...DEFAULTS, ...opts }; this.ctx = null; this.voice = null; }

  get playing() { return !!this.voice; }

  /** Monta a cadeia de áudio. `ctx` opcional (OfflineAudioContext) serve para gerar amostras em arquivo. */
  build(ctx) {
    if (this.ctx) return;
    const c = (this.ctx = ctx || new AudioContext());
    this.out = c.createGain();
    const lim = c.createDynamicsCompressor();
    lim.threshold.value = -10; lim.ratio.value = 12; lim.attack.value = 0.01; lim.release.value = 0.3;
    this.out.connect(lim).connect(c.destination);
    this.filter = c.createBiquadFilter();
    this.filter.type = "lowpass"; this.filter.Q.value = 0.7;
    this.bus = c.createGain(); // vozes principais
    this.bus.connect(this.filter);
    this.dry = c.createGain(); this.wet = c.createGain();
    this.verb = c.createConvolver();
    const ir = hallImpulse(c.sampleRate);
    const buf = c.createBuffer(2, ir[0].length, c.sampleRate);
    ir.forEach((ch, i) => buf.copyToChannel(ch, i));
    this.verb.buffer = buf;
    this.filter.connect(this.dry).connect(this.out);
    this.filter.connect(this.verb);
    this.air = c.createGain(); // shimmer: oitava acima, só dentro do reverb
    this.air.connect(this.verb);
    this.verb.connect(this.wet).connect(this.out);
    // movimento: o filtro respira devagar
    this.lfo = c.createOscillator(); this.lfo.frequency.value = 0.09;
    this.lfoDepth = c.createGain();
    this.lfo.connect(this.lfoDepth).connect(this.filter.frequency);
    this.lfo.start();
    this.apply(true);
  }

  /** Aplica os knobs; `now` pula a rampa (primeira vez). */
  apply(now = false) {
    if (!this.ctx) return;
    const o = this.o, t = this.ctx.currentTime, tc = now ? 0.001 : 0.08;
    const cut = cutoffFor(o.sound, o.bright);
    this.filter.frequency.setTargetAtTime(cut, t, tc);
    this.lfoDepth.gain.setTargetAtTime(cut * 0.45 * (o.motion / 100), t, tc);
    this.lfo.frequency.setTargetAtTime(0.05 + 0.25 * (o.motion / 100), t, tc);
    const sp = o.space / 100;
    this.wet.gain.setTargetAtTime(sp * 0.9, t, tc);
    this.dry.gain.setTargetAtTime(1 - sp * 0.45, t, tc);
    this.air.gain.setTargetAtTime((o.shimmer / 100) * 0.5 * (SOUNDS[o.sound] || SOUNDS.quente).air, t, tc);
    this.out.gain.setTargetAtTime((o.volume / 100) ** 2 * 0.9, t, tc);
  }

  /** Troca a saída de som (deviceId de um "audiooutput"; "" = a saída padrão do computador). */
  async setOutput(deviceId = "") {
    this.sink = deviceId;
    if (!this.ctx || typeof this.ctx.setSinkId !== "function") return;
    try { await this.ctx.setSinkId(deviceId); } catch { this.sink = ""; await this.ctx.setSinkId(""); throw new Error("saída indisponível"); }
  }

  set(k, v) {
    const was = this.o[k];
    this.o[k] = v;
    this.apply();
    // som e acorde mudam as vozes: cruza para as novas sem parar
    if (this.voice && (k === "sound" || k === "chord") && was !== v) this.voice = this.swap(this.voice, this.makeVoice());
  }

  async play(key = this.o.key) {
    const fresh = !this.ctx;
    this.build();
    if (fresh && this.sink) await this.setOutput(this.sink).catch(() => {});
    if (this.ctx.state === "suspended") await this.ctx.resume();
    if (this.voice && key === this.o.key) return;
    this.o.key = key;
    const v = this.makeVoice();
    this.voice = this.voice ? this.swap(this.voice, v) : v;
  }

  stop() {
    if (!this.voice) return;
    this.release(this.voice);
    this.voice = null;
  }

  swap(old, v) { this.release(old, 0.6); return v; }

  makeVoice() {
    const c = this.ctx, o = this.o, snd = SOUNDS[o.sound] || SOUNDS.quente, t = c.currentTime;
    const env = c.createGain(), airEnv = c.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(1, t + snd.attack);
    airEnv.gain.setValueAtTime(0, t);
    airEnv.gain.linearRampToValueAtTime(1, t + snd.attack * 1.6); // o brilho chega depois do corpo
    env.connect(this.bus); airEnv.connect(this.air);
    const freqs = padNotes(o.key, o.chord), sub = freqs.pop();
    const oscs = [];
    const add = (f, type, det, gain, dest) => {
      const osc = c.createOscillator(), g = c.createGain();
      osc.type = type; osc.frequency.value = f; osc.detune.value = det;
      g.gain.value = gain;
      osc.connect(g).connect(dest);
      osc.start(t);
      oscs.push(osc);
    };
    const per = 0.36 / Math.sqrt(freqs.length * 3); // ~-20 dBFS no volume 70: fundo, sem cobrir a guitarra
    for (const f of freqs) for (const d of [-snd.detune, 0, snd.detune]) add(f, snd.wave, d + (Math.random() - 0.5) * 2, per, env);
    add(sub, "sine", 0, 0.12, env);
    for (const f of freqs.slice(0, 3)) add(f * 2, "triangle", 4, per * 1.4, airEnv);
    return { env, airEnv, oscs, release: snd.release };
  }

  release(v, factor = 1) {
    const t = this.ctx.currentTime, r = v.release * factor;
    for (const g of [v.env.gain, v.airEnv.gain]) {
      g.cancelScheduledValues(t);
      g.setValueAtTime(g.value, t);
      g.setTargetAtTime(0, t, r / 4);
    }
    setTimeout(() => { v.oscs.forEach((x) => { try { x.stop(); } catch { /* já parou */ } }); v.env.disconnect(); v.airEnv.disconnect(); }, (r + 0.5) * 1000);
  }
}
