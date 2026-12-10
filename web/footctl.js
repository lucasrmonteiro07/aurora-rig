// Pedaleira MIDI de pé ligada ao computador (USB ou Bluetooth): cada chave vira uma "pisada" no app.
// Não fala com a CUBE Baby: é outro aparelho, que manda Program Change, CC ou nota.

/** Traduz uma mensagem MIDI em { sig, press }. O canal é ignorado (cada marca usa um). */
export function readMsg(data) {
  const st = data?.[0] & 0xf0, n = data?.[1], v = data?.[2];
  if (st === 0xc0) return { sig: `pc:${n}`, press: true };
  if (st === 0xb0) return { sig: `cc:${n}`, press: v >= 64 }; // chave momentânea: 127 ao pisar, 0 ao soltar
  if (st === 0x90) return { sig: `note:${n}`, press: v > 0 };
  if (st === 0x80) return { sig: `note:${n}`, press: false };
  return null;
}

export const sigOk = (s) => typeof s === "string" && /^(pc|cc|note):\d{1,3}$/.test(s) && +s.split(":")[1] <= 127;

/** Nome para a tela. Program Change aparece como no visor da maioria das pedaleiras (contando de 1). */
export function sigName(s) {
  if (!sigOk(s)) return "";
  const [k, n] = s.split(":");
  return k === "pc" ? `Program ${+n + 1}` : k === "cc" ? `CC ${n}` : `Nota ${n}`;
}

export const ACTIONS = ["next", "prev", "songNext", "songPrev", "click", "pad", "loop"];

/**
 * O que uma pisada faz. Ordem: ação aprendida (próxima, anterior, CLICK, PAD), cena aprendida e,
 * sem nada aprendido para ela, Program Change N chama a cena N (a primeira é Program 1).
 */
export function resolveAction(sig, map = {}, scenes = []) {
  for (const a of ACTIONS) if (map[a] === sig) return { act: a };
  const s = scenes.find((x) => x.midi === sig);
  if (s) return { act: "scene", id: s.id };
  const pc = /^pc:(\d+)$/.exec(sig);
  if (pc && scenes[+pc[1]]) return { act: "scene", id: scenes[+pc[1]].id };
  return null;
}

// Nome das portas da própria CUBE Baby: não aparecem como controlador.
export const PEDAL_PORT = /cube|sinco|m-?vave|cuvave/i;

export class FootCtl {
  constructor(onMsg) { this.onMsg = onMsg; this.access = null; this.input = null; this.last = {}; }

  async init() {
    if (this.access) return;
    if (!navigator.requestMIDIAccess) throw new Error("este navegador não tem Web MIDI");
    this.access = await navigator.requestMIDIAccess();
    this.access.addEventListener("statechange", () => this.onPorts?.());
  }

  inputs() {
    return this.access ? [...this.access.inputs.values()].filter((p) => !PEDAL_PORT.test(p.name || "")).map((p) => ({ id: p.id, name: p.name || p.id, on: p.state === "connected" })) : [];
  }

  /** Escuta a porta com esse nome (o id muda de um computador para outro; o nome não). "" desliga. */
  async use(name) {
    if (this.input) { this.input.onmidimessage = null; this.input.close?.(); this.input = null; }
    if (!name) return null;
    const p = [...(this.access?.inputs.values() || [])].find((x) => (x.name || x.id) === name);
    if (!p) return null;
    await p.open?.();
    this.input = p;
    p.onmidimessage = (e) => {
      const m = readMsg(e.data);
      if (!m) return;
      // chave com contato que repica manda duas pisadas seguidas: só vale uma a cada 150 ms
      const t = e.timeStamp || performance.now();
      if (m.press && t - (this.last[m.sig] ?? -1e9) < 150) return;
      if (m.press) this.last[m.sig] = t;
      this.onMsg(m);
    };
    return p.name || p.id;
  }

  get name() { return this.input ? this.input.name || this.input.id : ""; }
  get live() { return this.input?.state === "connected"; }
}
