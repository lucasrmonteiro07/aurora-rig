// Base de gabinetes: IRs geradas a partir de curvas de resposta típicas de cada tipo de caixa.
// Não são medições nem cópias de nenhum produto (como os "Clássicos" da Pedaleira): são
// aproximações próprias, de fase mínima, 512 pontos a 48 kHz. Nomes e desenhos são próprios;
// o gabinete de referência aparece só como descrição ("estilo …").
import { IR_SR, IR_SAMPLES, fft } from "./ir.js";

/**
 * Curva [[Hz, dB], …] → IR de fase mínima (método do cepstro real), 512 pontos, pico 1,0.
 * Mesmo método do NAM Chain Capture (cab_ir.py), aqui em JS.
 */
export function makeIr(curve, { length = IR_SAMPLES, sr = IR_SR, nfft = 8192 } = {}) {
  const fs = curve.map((c) => Math.log10(c[0])), gs = curve.map((c) => c[1]);
  const gainAt = (f) => {
    const x = Math.log10(Math.max(f, curve[0][0]));
    if (x >= fs[fs.length - 1]) return gs[gs.length - 1];
    let i = 0;
    while (x > fs[i + 1]) i++;
    const t = (x - fs[i]) / (fs[i + 1] - fs[i]);
    return gs[i] + (gs[i + 1] - gs[i]) * t;
  };
  // log|H| simétrico → cepstro real
  const re = new Float64Array(nfft), im = new Float64Array(nfft);
  for (let k = 0; k <= nfft / 2; k++) {
    const lm = (gainAt((k * sr) / nfft) / 20) * Math.LN10;
    re[k] = lm;
    if (k > 0 && k < nfft / 2) re[nfft - k] = lm;
  }
  fft(re, im, true);
  // dobra o cepstro (causal) → espectro de fase mínima
  for (let n = 1; n < nfft / 2; n++) { re[n] *= 2; im[n] = 0; }
  im[0] = 0; im[nfft / 2] = 0;
  for (let n = nfft / 2 + 1; n < nfft; n++) { re[n] = 0; im[n] = 0; }
  fft(re, im);
  for (let k = 0; k < nfft; k++) { const m = Math.exp(re[k]); [re[k], im[k]] = [m * Math.cos(im[k]), m * Math.sin(im[k])]; }
  fft(re, im, true);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = re[i];
  const F = 64; // final suave
  for (let i = 0; i < F; i++) out[length - F + i] *= 0.5 * (1 + Math.cos((Math.PI * (i + 1)) / F));
  let peak = 0;
  for (const s of out) peak = Math.max(peak, Math.abs(s));
  for (let i = 0; i < length; i++) out[i] /= peak || 1;
  return out;
}

// ---------------------------------------------------------------- curvas por tipo de caixa
// Base: corte de graves e ressonância (fechada ≈ 90–120 Hz; aberta perde graves),
// vale nos médios-graves, pico de presença e queda forte depois de ~5 kHz (alto-falante de guitarra).
const C = (...pts) => pts;
export const CABS = [
  { id: "v30-412", model: "guitar", name: "Modern 4x12", ref: "estilo Mesa Rectifier 4x12 (V30)",
    size: "4x12", speaker: "tipo V30", back: "fechada",
    desc: "Grave apertado, médios agressivos e presença marcada. Metal e hard rock.",
    look: { tolex: "#1b1b1d", grill: "mesh", piping: "#2a2a2c", plate: "#9aa0a8", corners: true },
    curve: C([20, -36], [45, -16], [70, -4], [95, 3], [130, 2], [220, 0], [420, -4], [700, -2], [1200, 0], [2000, 3], [2800, 6], [3500, 2], [4300, -5], [5200, -12], [6500, -24], [9000, -38], [24000, -60]) },
  { id: "gb-412", model: "guitar", name: "Vintage 4x12", ref: "estilo Marshall 1960 (Greenback)",
    size: "4x12", slant: true, speaker: "tipo Greenback 25 W", back: "fechada",
    desc: "Médios cheios e agudo macio: o rock clássico dos anos 60 e 70.",
    look: { tolex: "#141414", grill: "basket", piping: "#e8e2d0", plate: "#d8c38a", corners: true },
    curve: C([20, -36], [45, -18], [75, -5], [105, 3], [150, 2], [260, 0], [450, -2], [800, 1], [1500, 3], [2200, 3.5], [3000, 0], [3800, -6], [4600, -13], [6000, -26], [8000, -40], [24000, -60]) },
  { id: "hw-412", model: "guitar", name: "Clean Power 4x12", ref: "estilo Hiwatt 4x12 (Fane)",
    size: "4x12", speaker: "tipo Fane 100 W", back: "fechada",
    desc: "Limpo e encorpado, agudo mais estendido. Rock britânico grande.",
    look: { tolex: "#121212", grill: "salt", piping: "#d0d0d0", plate: "#ffffff", corners: true },
    curve: C([20, -36], [40, -18], [70, -5], [100, 2], [160, 1], [300, 0], [500, -1.5], [1000, 0], [2000, 1.5], [3000, 3], [4200, 1], [5500, -6], [7000, -16], [9500, -32], [24000, -60]) },
  { id: "or-412", model: "guitar", name: "Orange Box 4x12", ref: "estilo Orange PPC412",
    size: "4x12", speaker: "tipo V30", back: "fechada",
    desc: "Médios-graves gordos e muito corpo. Stoner, rock e doom.",
    look: { tolex: "#e8762c", grill: "wheat", piping: "#1a1a1a", plate: "#1a1a1a", corners: true, orangeFrame: true },
    curve: C([20, -36], [45, -15], [70, -3], [100, 3], [180, 3.5], [300, 1.5], [500, -2], [900, 0], [1600, 2], [2500, 4.5], [3300, 1], [4200, -6], [5200, -14], [7000, -28], [24000, -60]) },
  { id: "eg-412", model: "guitar", name: "Tight 4x12", ref: "estilo ENGL/Diezel 4x12",
    size: "4x12", speaker: "tipo V30", back: "fechada",
    desc: "Graves secos e definidos para afinações baixas, médio-agudo cortante.",
    look: { tolex: "#0f0f10", grill: "mesh", piping: "#3a3a3d", plate: "#c8323a", corners: true },
    curve: C([20, -38], [50, -16], [80, -3], [110, 2], [160, 0], [300, -1], [500, -3], [900, -1], [1700, 2], [2600, 5.5], [3400, 3], [4300, -5], [5400, -14], [7000, -28], [24000, -60]) },
  { id: "tw-212", model: "guitar", name: "Clean Twin 2x12", ref: "estilo Fender Twin Reverb 2x12",
    size: "2x12", speaker: "tipo Jensen C12K", back: "aberta",
    desc: "Limpo cristalino e brilhante, grave mais solto (caixa aberta). Ótimo com reverb.",
    look: { tolex: "#121212", grill: "silver", piping: "#cfcfcf", plate: "#c9cdd2" },
    curve: C([20, -38], [50, -20], [80, -8], [120, -2], [200, 0], [400, -1], [700, -2.5], [1200, 0], [2200, 2], [3500, 4], [4500, 1], [5600, -6], [7000, -15], [9500, -32], [24000, -60]) },
  { id: "ac-212", model: "guitar", name: "Chime 2x12", ref: "estilo Vox AC30 (Alnico Blue)",
    size: "2x12", speaker: "tipo Alnico Blue", back: "aberta",
    desc: "Brilho “chime” característico e médios vivos. Britpop, indie e jangle.",
    look: { tolex: "#141414", grill: "diamond", piping: "#e6dcc0", plate: "#c9a94f", topLip: "#b5302c" },
    curve: C([20, -38], [50, -20], [85, -7], [130, -1], [220, 0], [400, -1.5], [800, 0], [1400, 2], [2400, 3], [3400, 5.5], [4300, 2], [5300, -5], [6800, -15], [9000, -30], [24000, -60]) },
  { id: "bo-212", model: "guitar", name: "Boutique 2x12", ref: "estilo Bogner 2x12 fechada",
    size: "2x12", speaker: "tipo Greenback + V30", back: "fechada",
    desc: "Meio-termo entre vintage e moderno, equilibrado. Funciona com quase tudo.",
    look: { tolex: "#3b2a20", grill: "salt", piping: "#c8a878", plate: "#c8a878" },
    curve: C([20, -36], [45, -17], [75, -4], [105, 2.5], [160, 1.5], [280, 0], [480, -2.5], [850, 0], [1500, 2.5], [2400, 4], [3300, 1], [4200, -6], [5200, -13], [7000, -27], [24000, -60]) },
  { id: "dx-112", model: "guitar", name: "Tweed 1x12", ref: "estilo Fender Deluxe 5E3 (tweed)",
    size: "1x12", speaker: "tipo Jensen P12Q", back: "aberta",
    desc: "Pequeno, médio na frente e grave curto: blues e crunch de amp pequeno.",
    look: { tolex: "#c8ad78", grill: "oxblood", piping: "#5a3f22", plate: "#5a3f22", tweed: true },
    curve: C([20, -40], [60, -22], [100, -8], [150, -2], [250, 0], [500, 1], [900, 2.5], [1500, 3], [2300, 1.5], [3200, 0], [4000, -6], [5000, -14], [6500, -26], [24000, -60]) },
  { id: "pr-110", model: "guitar", name: "Studio 1x10", ref: "estilo Fender Princeton 1x10",
    size: "1x10", speaker: "tipo Jensen P10R", back: "aberta",
    desc: "Som de estúdio, enxuto e brilhante. Bom para gravar e tocar baixo volume.",
    look: { tolex: "#121212", grill: "silver", piping: "#cfcfcf", plate: "#c9cdd2" },
    curve: C([20, -42], [70, -22], [120, -8], [180, -2], [300, 0], [600, 0.5], [1100, 1.5], [2000, 2], [3200, 3.5], [4300, 0], [5300, -7], [6800, -18], [24000, -60]) },
  { id: "bm-410", model: "guitar", name: "Bass-man 4x10", ref: "estilo Fender Bassman 4x10",
    size: "4x10", speaker: "tipo Jensen P10R", back: "aberta",
    desc: "Grave firme, ataque rápido e brilho: blues de Chicago e rockabilly.",
    look: { tolex: "#c8ad78", grill: "oxblood", piping: "#5a3f22", plate: "#5a3f22", tweed: true },
    curve: C([20, -38], [50, -18], [85, -5], [125, 1], [200, 1], [400, -1], [800, 0.5], [1500, 2], [2600, 3.5], [3600, 2.5], [4600, -4], [5800, -13], [7500, -27], [24000, -60]) },
  { id: "dark-112", model: "guitar", name: "Dark 1x12", ref: "estilo caixa 1x12 fechada (Creamback)",
    size: "1x12", speaker: "tipo Creamback", back: "fechada",
    desc: "Escuro e redondo, agudo bem contido. Bom para fuzz e solos com muito ganho.",
    look: { tolex: "#1c1a18", grill: "basket", piping: "#8f8a80", plate: "#8f8a80" },
    curve: C([20, -36], [45, -18], [80, -4], [110, 2.5], [180, 2], [320, 0.5], [550, -1], [1000, 1], [1700, 2], [2400, 0], [3200, -5], [4000, -12], [5200, -24], [24000, -60]) },
  // baixo (o envio de IR no Baixo segue bloqueado até o endereço ser conferido: só para baixar o WAV)
  { id: "svt-810", model: "bass", name: "Fridge 8x10", ref: "estilo Ampeg SVT 8x10",
    size: "8x10", speaker: "tipo 10\" de baixo", back: "fechada",
    desc: "A “geladeira”: grave enorme e médio rosnado. Rock.",
    look: { tolex: "#111", grill: "silver", piping: "#cfcfcf", plate: "#9aa0a8" },
    curve: C([20, -18], [35, -4], [55, 2], [80, 3], [150, 1], [300, 0], [500, 1.5], [900, 2], [1500, 0], [2500, -4], [3500, -12], [5000, -26], [24000, -60]) },
  { id: "b15-115", model: "bass", name: "Flip 1x15", ref: "estilo Ampeg B-15",
    size: "1x15", speaker: "tipo 15\"", back: "fechada",
    desc: "Grave redondo e vintage de estúdio, Motown.",
    look: { tolex: "#1a2a4a", grill: "silver", piping: "#cfcfcf", plate: "#9aa0a8" },
    curve: C([20, -16], [35, -3], [60, 2], [100, 2], [200, 0.5], [400, -1], [800, -1], [1400, -4], [2200, -10], [3200, -20], [24000, -60]) },
  { id: "mk-410", model: "bass", name: "Hi-Fi 4x10", ref: "estilo Markbass/Aguilar 4x10",
    size: "4x10", speaker: "tipo 10\" neodímio", back: "fechada",
    desc: "Moderno e definido, com tweeter: slap e baixo de 5 cordas.",
    look: { tolex: "#141414", grill: "mesh", piping: "#2a2a2c", plate: "#e0c040" },
    curve: C([20, -18], [35, -4], [55, 1], [90, 2], [200, 0], [400, -1.5], [800, 0], [1600, 1], [3000, 1], [5000, 0], [8000, -6], [12000, -16], [24000, -50]) },
  { id: "alu-410", model: "bass", name: "Alu 4x10", ref: "estilo Hartke 4x10 (cone de alumínio)",
    size: "4x10", speaker: "tipo 10\" de alumínio", back: "fechada",
    desc: "Ataque metálico e médio-agudo na frente: palheta, punk e rock dos anos 90.",
    look: { tolex: "#1b1b1b", grill: "mesh", piping: "#3a3a3c", plate: "#c9cdd2" },
    curve: C([20, -20], [40, -6], [60, 0], [100, 1], [200, 0], [400, 0.5], [800, 2.5], [1500, 4], [2500, 3], [3500, 0], [4500, -6], [6000, -16], [24000, -55]) },
  { id: "eden-210", model: "bass", name: "Compact 2x10", ref: "estilo Eden/Aguilar 2x10",
    size: "2x10", speaker: "tipo 10\" de baixo", back: "fechada",
    desc: "Pequena e articulada: ensaio, igreja e palco pequeno. Médios limpos.",
    look: { tolex: "#161616", grill: "silver", piping: "#cfcfcf", plate: "#9aa0a8" },
    curve: C([20, -24], [40, -9], [60, -2], [90, 1], [180, 1], [350, 0], [700, 1], [1300, 1.5], [2200, 0.5], [3200, -3], [4500, -10], [6500, -22], [24000, -58]) },
  { id: "sub-212", model: "bass", name: "Twin 2x12", ref: "estilo Mesa Subway 2x12",
    size: "2x12", speaker: "tipo 12\" neodímio", back: "fechada",
    desc: "Grave cheio e médio-grave quente sem embolar. Funciona em quase tudo.",
    look: { tolex: "#0f0f10", grill: "mesh", piping: "#2a2a2c", plate: "#b5b8bd" },
    curve: C([20, -17], [35, -4], [55, 2], [85, 3], [160, 1.5], [300, 0], [600, -0.5], [1200, 0.5], [2200, 0], [3500, -4], [5500, -14], [8000, -26], [24000, -58]) },
  { id: "pj-112", model: "bass", name: "Studio 1x12", ref: "estilo combo compacto 1x12 de baixo",
    size: "1x12", speaker: "tipo 12\" com tweeter", back: "fechada",
    desc: "Som de estúdio, fiel ao instrumento, com brilho de tweeter. Jazz e fretless.",
    look: { tolex: "#2a2520", grill: "wheat", piping: "#8f8a80", plate: "#c9b27a" },
    curve: C([20, -22], [40, -7], [65, 0], [110, 1], [250, 0], [500, 0], [1000, 0.5], [2000, 0.5], [4000, 1], [7000, -1], [10000, -8], [14000, -20], [24000, -50]) },
  { id: "dub-215", model: "bass", name: "Deep 2x15", ref: "estilo caixa 2x15 dos anos 70",
    size: "2x15", speaker: "tipo 15\"", back: "fechada",
    desc: "Grave profundo que empurra o ar e agudo bem escuro: dub, reggae e soul.",
    look: { tolex: "#1a1410", grill: "oxblood", piping: "#5a3f22", plate: "#8f7a5a" },
    curve: C([20, -12], [30, -2], [45, 3], [70, 4], [120, 2], [250, 0], [500, -2], [900, -3], [1500, -7], [2400, -14], [3500, -24], [24000, -60]) },
  { id: "rock-412", model: "bass", name: "Growl 4x12", ref: "estilo 4x12 de rock usada no baixo",
    size: "4x12", speaker: "tipo 12\" de guitarra", back: "fechada",
    desc: "Grave mais curto e médio rasgado. Para baixo com drive, stoner e grunge.",
    look: { tolex: "#141414", grill: "basket", piping: "#cfcfcf", plate: "#c9a64a", slant: true },
    curve: C([20, -30], [45, -12], [75, -2], [110, 1.5], [200, 1], [400, 0], [800, 2], [1400, 3.5], [2200, 2], [3000, -3], [4000, -12], [5500, -26], [24000, -60]) },
  { id: "rb-115", model: "bass", name: "Combo 1x15", ref: "estilo combo de ensaio 1x15",
    size: "1x15", speaker: "tipo 15\" com tweeter", back: "fechada",
    desc: "O combo de sala de ensaio: grave gordo, médio recuado e tweeter discreto.",
    look: { tolex: "#121212", grill: "silver", piping: "#e0e0e0", plate: "#9aa0a8" },
    curve: C([20, -15], [35, -3], [55, 2], [90, 2.5], [180, 0], [400, -2.5], [800, -2], [1500, -1], [3000, -1], [5000, -3], [8000, -10], [12000, -22], [24000, -55]) },
  // violão (CUBE Baby AC): o "gabinete" é o corpo do violão — a IR troca o som seco do captador piezo
  // pelo de um violão microfonado. Curvas típicas de cada formato e madeira, não medições.
  { id: "d28", model: "acoustic", kind: "body", name: "Dread Jacarandá", ref: "estilo Martin D-28",
    size: "Dreadnought", speaker: "tampo de abeto, fundo de jacarandá", back: "sem cutaway",
    desc: "O violão de batida por excelência: grave enorme, médio aberto e brilho cristalino.",
    look: { top: "spruce", guard: "tortoise", shape: "dread" },
    curve: C([20, -30], [60, -6], [100, 4], [200, 2], [400, -1], [800, -3], [1500, -2], [3000, 0], [6000, 2], [10000, 1], [14000, -6], [20000, -18]) },
  { id: "d18", model: "acoustic", kind: "body", name: "Dread Mogno", ref: "estilo Martin D-18",
    size: "Dreadnought", speaker: "tampo de abeto, fundo de mogno", back: "sem cutaway",
    desc: "Mais seco e focado que o de jacarandá: médios na frente, ótimo para gravar e para bluegrass.",
    look: { top: "spruce", guard: "tortoise", shape: "dread", body: "#7a3f22" },
    curve: C([20, -32], [70, -8], [110, 2], [220, 2], [500, 1], [900, -1], [1800, 0], [3500, 1], [7000, 1], [12000, -4], [18000, -16]) },
  { id: "ga814", model: "acoustic", kind: "body", name: "Auditório Moderno", ref: "estilo Taylor 814ce",
    size: "Auditório", speaker: "tampo de abeto, fundo de jacarandá", back: "com cutaway",
    desc: "Equilibrado e definido, grave contido e agudo aberto. O som de palco e de louvor moderno.",
    look: { top: "spruce", guard: "tortoise", shape: "ga", cut: true },
    curve: C([20, -34], [80, -8], [120, 1], [250, 1], [500, -1], [1000, -1], [2000, 1], [4000, 2.5], [8000, 3], [12000, 0], [18000, -12]) },
  { id: "j45", model: "acoustic", kind: "body", name: "Ombro Caído", ref: "estilo Gibson J-45",
    size: "Dreadnought", speaker: "tampo de abeto, fundo de mogno", back: "sem cutaway",
    desc: "Quente, amadeirado e com agudo arredondado. Voz e violão, folk e MPB.",
    look: { top: "burst", guard: "black", shape: "slope" },
    curve: C([20, -30], [70, -6], [120, 3], [250, 3], [500, 1], [1000, 0], [2000, -2], [4000, -3], [7000, -6], [12000, -14], [18000, -24]) },
  { id: "j200", model: "acoustic", kind: "body", name: "Super Jumbo", ref: "estilo Gibson J-200",
    size: "Jumbo", speaker: "tampo de abeto, fundo de bordo", back: "sem cutaway",
    desc: "Corpo gigante: grave que preenche a sala e brilho de cordas. Batida forte de country e sertanejo.",
    look: { top: "burst", guard: "black", shape: "jumbo" },
    curve: C([20, -26], [55, -3], [90, 5], [160, 3], [350, -1], [700, -3], [1500, -2], [3000, 0], [6000, 3], [10000, 2], [15000, -8]) },
  { id: "om28", model: "acoustic", kind: "body", name: "Folk OM", ref: "estilo Martin OM-28 / 000",
    size: "Folk", speaker: "tampo de abeto, fundo de jacarandá", back: "sem cutaway",
    desc: "Corpo menor e cintura fina: notas separadas e equilibradas. Fingerstyle e dedilhado.",
    look: { top: "spruce", guard: "tortoise", shape: "om" },
    curve: C([20, -36], [90, -9], [140, 0], [300, 1], [700, 0], [1400, 0], [3000, 1], [6000, 1.5], [10000, -1], [16000, -12]) },
  { id: "ll6", model: "acoustic", kind: "body", name: "Japonês Brilhante", ref: "estilo Yamaha LL6 / FG",
    size: "Dreadnought", speaker: "tampo de abeto maciço, fundo de jacarandá", back: "sem cutaway",
    desc: "Brilhante e projetado, médio um pouco recuado. O som de muito violão de igreja e de escola.",
    look: { top: "spruce", guard: "black", shape: "dread" },
    curve: C([20, -32], [80, -7], [120, 1], [250, 0], [600, -2], [1200, -1], [2500, 1], [5000, 3], [9000, 3], [14000, -6]) },
  { id: "tak", model: "acoustic", kind: "body", name: "Palco Cutaway", ref: "estilo Takamine EF341",
    size: "Dreadnought", speaker: "tampo de cedro, fundo de bordo", back: "com cutaway",
    desc: "Feito para o palco: grave enxuto, médio cavado e presença. Corta a banda sem microfonia.",
    look: { top: "black", guard: "none", shape: "dread", cut: true },
    curve: C([20, -36], [90, -10], [140, 0], [300, 0], [600, -3], [1200, -2], [2500, 0], [5000, 2], [9000, 2], [14000, -6]) },
  { id: "ova", model: "acoustic", kind: "body", name: "Fundo Redondo", ref: "estilo Ovation Balladeer",
    size: "Bojo redondo", speaker: "tampo de abeto, fundo de fibra arredondado", back: "sem cutaway",
    desc: "Fundo de fibra: pouco grave, agudo vivo e quase nada de microfonia. Som clássico dos anos 80 e 90.",
    look: { top: "spruce", guard: "none", shape: "round", hole: "small" },
    curve: C([20, -38], [100, -12], [160, -2], [300, -1], [600, -3], [1200, -1], [2500, 2], [5000, 3], [9000, 2], [14000, -8]) },
  { id: "nylon", model: "acoustic", kind: "body", name: "Clássico de Nylon", ref: "estilo violão clássico espanhol (Giannini, Di Giorgio)",
    size: "Clássico", speaker: "tampo de cedro, fundo de jacarandá", back: "sem cutaway",
    desc: "Doce e redondo, agudo macio. Bossa, MPB, choro e música clássica.",
    look: { top: "cedar", guard: "none", shape: "classical", tie: true },
    curve: C([20, -32], [80, -6], [120, 2], [250, 2], [500, 0], [1000, -1], [2000, -2], [4000, -4], [7000, -8], [12000, -18], [18000, -30]) },
  { id: "parlor", model: "acoustic", kind: "body", name: "Parlor", ref: "estilo parlor antigo (Martin 0-17)",
    size: "Parlor", speaker: "tampo e fundo de mogno", back: "sem cutaway",
    desc: "Corpinho pequeno e médio na cara: blues antigo, slide e som de varanda.",
    look: { top: "mahogany", guard: "tortoise", shape: "parlor" },
    curve: C([20, -40], [100, -14], [160, -3], [300, 1], [600, 2], [1200, 1], [2500, 0], [5000, -1], [9000, -5], [14000, -14]) },
  { id: "twelve", model: "acoustic", kind: "body", name: "Doze Cordas", ref: "estilo Taylor 12 cordas",
    size: "Jumbo", speaker: "tampo de abeto, fundo de bordo", back: "sem cutaway",
    desc: "O brilho dobrado das cordas oitavadas, como um coro. Rock dos anos 70 e baladas.",
    look: { top: "spruce", guard: "black", shape: "jumbo", strings: 12 },
    curve: C([20, -34], [80, -8], [120, 1], [250, 0], [600, -2], [1200, 0], [3000, 2], [6000, 4], [10000, 4], [15000, -4]) },
  { id: "viola", model: "acoustic", kind: "body", name: "Viola Caipira", ref: "estilo viola caipira brasileira (Rozini)",
    size: "Viola", speaker: "tampo de abeto, fundo de jacarandá", back: "sem cutaway",
    desc: "Dez cordas em pares: médio-agudo cintilante e ponteado de sertanejo raiz e moda de viola.",
    look: { top: "spruce", guard: "none", shape: "viola", strings: 10, hole: "small" },
    curve: C([20, -40], [100, -12], [180, -2], [350, 1], [700, 2], [1500, 2], [3000, 3], [6000, 3], [10000, 0], [15000, -10]) },
];

// ---------------------------------------------------------------- desenho
const GRID = { "1x10": [1, 1, 0.42], "1x12": [1, 1, 0.48], "1x15": [1, 1, 0.56], "2x10": [2, 1, 0.4], "2x12": [2, 1, 0.42], "2x15": [1, 2, 0.46], "4x10": [2, 2, 0.4], "4x12": [2, 2, 0.43], "8x10": [2, 4, 0.36] };

// Corpo de violão visto de frente: formato, madeira do tampo, boca com roseta, cavalete, escudo e cordas.
const SHAPES = { // meia-largura do bojo de cima, da cintura e do bojo de baixo (fração), comprimento
  dread: [0.8, 0.7, 1, 1], slope: [0.66, 0.66, 1, 1], jumbo: [0.8, 0.52, 1.08, 1.02], ga: [0.72, 0.56, 0.96, 0.98],
  om: [0.7, 0.56, 0.9, 0.95], classical: [0.72, 0.6, 0.9, 0.95], round: [0.76, 0.64, 0.98, 1], parlor: [0.6, 0.5, 0.76, 0.86], viola: [0.64, 0.48, 0.8, 0.86],
};
const TOPS = {
  spruce: ["#f1d79c", "#d9b06a", "#b88a45"], cedar: ["#d99a5f", "#b8733d", "#8a4f26"], mahogany: ["#9a5530", "#7a3f22", "#4e2614"],
  burst: ["#f0c46a", "#b3561f", "#2a1208"], black: ["#3a3a3c", "#1c1c1e", "#0a0a0b"],
};
function bodySvg(c, uid) {
  const L = c.look, [u, w, lo, len] = SHAPES[L.shape] || SHAPES.dread;
  const R = 62, cx = 80, top = 34, Ln = 150 * len, bot = top + Ln;
  const U = R * u, Wd = R * w, Lw = R * lo, yU = top + Ln * 0.24, yW = top + Ln * 0.45, yL = top + Ln * 0.72;
  const right = L.cut
    ? `C${cx + U * 0.35} ${top} ${cx + U * 0.4} ${top + Ln * 0.05} ${cx + U * 0.42} ${top + Ln * 0.1} C${cx + U * 0.5} ${top + Ln * 0.2} ${cx + U * 0.95} ${top + Ln * 0.16} ${cx + U} ${yU + Ln * 0.04}`
    : `C${cx + U * 0.62} ${top} ${cx + U} ${top + Ln * 0.07} ${cx + U} ${yU}`;
  const half = (s) => `C${cx + s * U} ${yU + Ln * 0.11} ${cx + s * Wd} ${yW - Ln * 0.07} ${cx + s * Wd} ${yW} C${cx + s * Wd} ${yW + Ln * 0.08} ${cx + s * Lw} ${yL - Ln * 0.17} ${cx + s * Lw} ${yL} C${cx + s * Lw} ${yL + Ln * 0.2} ${cx + s * Lw * 0.55} ${bot} ${cx} ${bot}`;
  const leftUp = `C${cx - Lw * 0.55} ${bot} ${cx - Lw} ${yL + Ln * 0.2} ${cx - Lw} ${yL} C${cx - Lw} ${yL - Ln * 0.17} ${cx - Wd} ${yW + Ln * 0.08} ${cx - Wd} ${yW} C${cx - Wd} ${yW - Ln * 0.07} ${cx - U} ${yU + Ln * 0.11} ${cx - U} ${yU} C${cx - U} ${top + Ln * 0.07} ${cx - U * 0.62} ${top} ${cx} ${top}`;
  const outline = `M${cx} ${top} ${right} ${half(1)} ${leftUp} Z`;
  const [t1, t2, t3] = TOPS[L.top] || TOPS.spruce;
  const holeY = top + Ln * 0.36, holeR = (L.hole === "small" ? 0.2 : 0.27) * R;
  const brY = top + Ln * 0.7, nStr = L.strings === 12 ? 12 : L.strings === 10 ? 10 : 6;
  const strings = Array.from({ length: nStr }, (_, i) => {
    const x = cx - 9 + (18 * i) / (nStr - 1), xb = cx - 14 + (28 * i) / (nStr - 1);
    return `<path d="M${x} 0 L${xb} ${brY}" stroke="${i < nStr / 2 ? "#d8d2c4" : "#ece8de"}" stroke-width="${nStr > 6 ? 0.45 : 0.4 + (nStr - i) * 0.08}" opacity=".9"/>`;
  }).join("");
  const guard = L.guard && L.guard !== "none"
    ? `<path d="M${cx + holeR * 0.5} ${holeY + holeR * 0.95} C${cx + holeR * 1.6} ${holeY + holeR * 1.3} ${cx + holeR * 2.3} ${holeY + holeR * 0.2} ${cx + holeR * 1.9} ${holeY - holeR * 0.9} C${cx + holeR * 1.6} ${holeY - holeR * 1.5} ${cx + holeR * 0.9} ${holeY - holeR * 1.1} ${cx + holeR * 0.95} ${holeY - holeR * 0.3} Z" fill="${L.guard === "tortoise" ? `url(#ts-${uid})` : "#111"}" opacity=".92"/>` : "";
  const bridge = L.tie
    ? `<rect x="${cx - 22}" y="${brY - 4}" width="44" height="9" rx="2" fill="#3a2414"/><rect x="${cx - 16}" y="${brY - 1}" width="32" height="2" fill="#efe6d2"/>`
    : `<path d="M${cx - 24} ${brY - 3} Q${cx - 24} ${brY - 6} ${cx - 18} ${brY - 6} H${cx + 18} Q${cx + 24} ${brY - 6} ${cx + 24} ${brY - 3} V${brY + 4} Q${cx + 24} ${brY + 7} ${cx + 18} ${brY + 7} H${cx - 18} Q${cx - 24} ${brY + 7} ${cx - 24} ${brY + 4} Z" fill="#1d120b"/><path d="M${cx - 15} ${brY - 3.5} L${cx + 15} ${brY - 2}" stroke="#efe6d2" stroke-width="1.4"/>${Array.from({ length: 6 }, (_, i) => `<circle cx="${cx - 12.5 + i * 5}" cy="${brY + 2.5}" r="1" fill="#e9e1cf"/>`).join("")}`;
  const H = bot + 10, W = 160;
  return `<svg class="cabsvg bodysvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Desenho de violão ${esc2(c.size)}">
    <defs>
      <radialGradient id="tp-${uid}" cx=".5" cy=".55" r=".62"><stop offset="0" stop-color="${t1}"/><stop offset=".72" stop-color="${t2}"/><stop offset="1" stop-color="${t3}"/></radialGradient>
      <linearGradient id="gl-${uid}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".25"/></linearGradient>
      <pattern id="ts-${uid}" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#4a1d0c"/><circle cx="3" cy="3" r="2.4" fill="#7a3a14" opacity=".8"/><circle cx="8" cy="7" r="1.8" fill="#9a5a20" opacity=".6"/><circle cx="6" cy="1" r="1" fill="#2a0e05"/></pattern>
      <filter id="wg-${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".02 .6" numOctaves="2" seed="5" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 0 0 0 -.15" result="a"/><feComposite in="a" in2="SourceAlpha" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>
      <filter id="bb-${uid}" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    </defs>
    <ellipse cx="${cx + 4}" cy="${bot + 4}" rx="${Lw * 0.9}" ry="4" fill="#000" opacity=".5" filter="url(#bb-${uid})"/>
    <rect x="${cx - 11}" y="0" width="22" height="${top + 8}" fill="#3a2414"/><rect x="${cx - 11}" y="0" width="22" height="${top + 8}" fill="url(#gl-${uid})"/>
    ${[6, 16, 25].map((y) => `<rect x="${cx - 11}" y="${y}" width="22" height="1.2" fill="#c9c3b6" opacity=".8"/>`).join("")}
    <path d="${outline}" fill="${L.body || "#5a2f18"}" transform="translate(2.5 3)"/>
    <path d="${outline}" fill="url(#tp-${uid})" filter="url(#wg-${uid})"/>
    <path d="${outline}" fill="none" stroke="#f3ead8" stroke-width="1.6" opacity="${L.top === "black" ? 0.7 : 0.9}"/>
    <path d="${outline}" fill="none" stroke="#000" stroke-width=".6" opacity=".6"/>
    <rect x="${cx - 11}" y="${top - 2}" width="22" height="${holeY - holeR - top}" fill="#2e1c10"/>
    ${guard}
    <circle cx="${cx}" cy="${holeY}" r="${holeR + 5}" fill="none" stroke="${L.top === "black" ? "#bbb" : "#3b2412"}" stroke-width="2.5" stroke-dasharray="1.2 1.2" opacity=".8"/>
    <circle cx="${cx}" cy="${holeY}" r="${holeR + 2.3}" fill="none" stroke="#efe6d2" stroke-width="1"/>
    <circle cx="${cx}" cy="${holeY}" r="${holeR}" fill="#0c0705"/>
    <circle cx="${cx - holeR * 0.25}" cy="${holeY + holeR * 0.2}" r="${holeR * 0.7}" fill="#1c120c" opacity=".7"/>
    ${bridge}
    ${strings}
    <path d="${outline}" fill="url(#gl-${uid})"/>
  </svg>`;
}
const esc2 = (s) => String(s).replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[m]);

/**
 * Ilustração própria do gabinete (SVG), em 3/4 com profundidade: couro com textura, tela sobre
 * falantes de verdade (cone, suspensão, calota), cantoneiras, alça lateral, plaqueta lisa e rodinhas
 * nas caixas grandes. Sem marcas.
 */
export function cabSvg(c, uid = c.id) {
  if (c.kind === "body") return bodySvg(c, uid);
  const L = c.look, [cols, rows, rr] = GRID[c.size];
  // largura × altura da frente, na proporção das caixas reais
  const [W0, H0] = { "1x10": [112, 108], "1x12": [134, 120], "1x15": [124, 142], "2x10": [150, 94], "2x12": [162, 104],
    "2x15": [118, 196], "4x10": [140, 140], "4x12": [150, 150], "8x10": [118, 206] }[c.size];
  const big = ["8x10", "4x10", "4x12", "2x15"].includes(c.size);
  const dx = 10, dy = 7; // profundidade (lado direito e tampa)
  const x0 = 4, x1 = 4 + W0, yB = 4 + dy + H0, yT = 4 + dy, slant = c.slant ? 12 : 0;
  const W = x1 + dx + 4, H = yB + (big ? 12 : 8);
  const P = (pts) => pts.map((p) => p.join(" ")).join(" L");
  const FL = [x0, yT + slant], FR = [x1, yT], BR = [x1, yB], BL = [x0, yB];
  const d = ([x, y]) => [x + dx, y - dy];
  const front = `M${P([FL, FR, BR, BL])} Z`, top = `M${P([FL, d(FL), d(FR), FR])} Z`, side = `M${P([FR, d(FR), d(BR), BR])} Z`;
  // tela
  const m = 9, gx0 = x0 + m, gx1 = x1 - m, gyB = yB - m - (big ? 2 : 0);
  const gyT = (x) => yT + slant * (1 - (x - x0) / (x1 - x0)) + m + (L.topLip ? 7 : 0) + 6;
  const grill = `M${gx0} ${gyT(gx0)} L${gx1} ${gyT(gx1)} L${gx1} ${gyB} L${gx0} ${gyB} Z`;
  const gTop = gyT(gx0), gw = gx1 - gx0, gh = gyB - gTop - 4, cw = gw / cols, ch = gh / rows;
  const r = Math.min(cw, ch) * rr * 1.08;
  const tweeter = /tweeter/.test(c.speaker || "") || c.id === "mk-410";
  const metal = L.grill === "mesh";
  let spk = "", shade = ""; // shade: o falante aparece através da tela
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const cx = gx0 + cw * (x + 0.5), cy = gTop + 4 + ch * (y + 0.5);
    spk += `<g><circle cx="${cx}" cy="${cy}" r="${r * 1.06}" fill="#050505"/>
      <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#sr-${uid})"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="url(#cn-${uid})"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="none" stroke="rgb(255 255 255 / .05)" stroke-width="${r * 0.08}" stroke-dasharray="${r * 0.05} ${r * 0.2}"/>
      <circle cx="${cx}" cy="${cy}" r="${r * 0.3}" fill="url(#dc-${uid})"/></g>`;
    shade += `<circle cx="${cx}" cy="${cy}" r="${r * 1.04}" fill="url(#ov-${uid})"/>`;
  }
  if (tweeter) {
    const tx = cols === 2 && rows >= 2 ? gx0 + gw / 2 : gx1 - 14, ty = cols === 2 && rows >= 2 ? gTop + 4 + ch : gTop + 12;
    spk += `<rect x="${tx - 9}" y="${ty - 5}" width="18" height="10" rx="2.5" fill="#0a0a0a" stroke="#333" stroke-width=".8"/><ellipse cx="${tx}" cy="${ty}" rx="4" ry="3" fill="url(#dc-${uid})"/>`;
  }
  const grillFill = {
    basket: `url(#bw-${uid})`, salt: `url(#sp-${uid})`, mesh: `url(#ms-${uid})`, silver: `url(#sv-${uid})`,
    wheat: `url(#wh-${uid})`, diamond: `url(#dm-${uid})`, oxblood: `url(#ox-${uid})`,
  }[L.grill];
  const tolex = L.tweed ? `url(#tw-${uid})` : L.tolex;
  // cantoneiras (todas as caixas têm; as de "corners" são maiores)
  const cs = L.corners || big ? 13 : 9;
  const corner = (x, y, sx, sy) => `<path d="M${x} ${y} h${sx * cs} q${-sx * 2} ${sy * 2} ${-sx * 2} ${sy * 4} h${-sx * (cs - 6)} q${-sx * 2} 0 ${-sx * 2} ${sy * 2} v${sy * (cs - 6)} q${-sx * 2} ${-sy * 2} ${-sx * 4} ${-sy * 2} Z" fill="url(#mt-${uid})" stroke="rgb(0 0 0 / .5)" stroke-width=".6"/><circle cx="${x + sx * 3.5}" cy="${y + sy * 3.5}" r="1" fill="#555"/>`;
  const corners = [corner(FL[0], FL[1], 1, 1), corner(FR[0], FR[1], -1, 1), corner(BL[0], BL[1], 1, -1), corner(BR[0], BR[1], -1, -1)].join("");
  // alça encaixada na lateral
  const hy = (yT + yB) / 2 - dy / 2, hx = x1 + dx / 2;
  const handle = `<path d="M${hx - 3} ${hy - 12} l3 -2 v26 l-3 2 Z" fill="#050505" opacity=".85"/><path d="M${hx - 2.2} ${hy - 9} l1.6 -1 v20 l-1.6 1 Z" fill="url(#mt-${uid})" opacity=".7"/>`;
  const wheels = big ? [x0 + 16, x1 - 16].map((wx) => `<rect x="${wx - 4}" y="${yB - 1}" width="8" height="4" fill="#2a2a2a"/><circle cx="${wx}" cy="${yB + 6}" r="5" fill="#111" stroke="#3a3a3a" stroke-width="1.2"/><circle cx="${wx}" cy="${yB + 6}" r="1.6" fill="#777"/>`).join("") : "";
  const feet = big ? "" : [x0 + 12, x1 - 12].map((fx) => `<rect x="${fx - 6}" y="${yB - 1}" width="12" height="4" rx="1.5" fill="#0a0a0a"/>`).join("");
  const plateY = gTop - (L.topLip ? 2 : 0) + 4, plateX = c.slant ? gx0 + gw * 0.55 : (gx0 + gx1) / 2;
  return `<svg class="cabsvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Desenho de gabinete ${c.size}">
    <defs>
      <pattern id="bw-${uid}" width="6" height="6" patternUnits="userSpaceOnUse"><rect width="6" height="6" fill="#d9cfb4"/><path d="M0 1.5h3M3 4.5h3M1.5 0v3M4.5 3v3" stroke="#a89c7c" stroke-width="1.2"/></pattern>
      <pattern id="sp-${uid}" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#262626"/><circle cx=".8" cy=".8" r=".55" fill="#c4c4c4"/><circle cx="2.2" cy="2.2" r=".45" fill="#8a8a8a"/></pattern>
      <pattern id="ms-${uid}" width="3.2" height="3.2" patternUnits="userSpaceOnUse"><rect width="3.2" height="3.2" fill="#202022"/><circle cx="1.6" cy="1.6" r="1.05" fill="#000" opacity=".75"/></pattern>
      <pattern id="sv-${uid}" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#a3a8b0"/><path d="M0 1.5h3M1.5 0v3" stroke="#80868e" stroke-width=".6"/></pattern>
      <pattern id="wh-${uid}" width="4" height="4" patternUnits="userSpaceOnUse"><rect width="4" height="4" fill="#d8c79a"/><path d="M0 2h4" stroke="#b39f70" stroke-width=".9"/><path d="M2 0v4" stroke="#c7b585" stroke-width=".5"/></pattern>
      <pattern id="dm-${uid}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#5a4630"/><path d="M3.5 0L7 3.5L3.5 7L0 3.5Z" fill="none" stroke="#a38a5c" stroke-width=".9"/></pattern>
      <pattern id="ox-${uid}" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#5e2b24"/><path d="M0 0l3 3" stroke="#7e3e33" stroke-width=".7"/></pattern>
      <pattern id="tw-${uid}" width="7" height="7" patternUnits="userSpaceOnUse"><rect width="7" height="7" fill="#c8ad78"/><path d="M0 7L7 0M-2 2L2 -2M5 9L9 5" stroke="#9c8250" stroke-width="1.4"/></pattern>
      <radialGradient id="sr-${uid}" cx=".5" cy=".5" r=".5"><stop offset=".8" stop-color="#1c1c1c"/><stop offset=".9" stop-color="#3a3a3a"/><stop offset="1" stop-color="#0c0c0c"/></radialGradient>
      <radialGradient id="cn-${uid}" cx=".38" cy=".34" r=".75"><stop offset="0" stop-color="#4a4744"/><stop offset=".55" stop-color="#22201f"/><stop offset="1" stop-color="#0b0b0b"/></radialGradient>
      <radialGradient id="dc-${uid}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#9a9792"/><stop offset=".5" stop-color="#3c3a38"/><stop offset="1" stop-color="#111"/></radialGradient>
      <linearGradient id="mt-${uid}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#f2f3f5"/><stop offset=".45" stop-color="#a9adb3"/><stop offset="1" stop-color="#5d6168"/></linearGradient>
      <linearGradient id="pl-${uid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
      <linearGradient id="sh-${uid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".10"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient>
      <radialGradient id="ov-${uid}"><stop offset="0" stop-color="#000" stop-opacity=".32"/><stop offset=".3" stop-color="#000" stop-opacity=".1"/><stop offset=".78" stop-color="#000" stop-opacity=".16"/><stop offset=".93" stop-color="#000" stop-opacity=".34"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
      <radialGradient id="vg-${uid}" cx=".5" cy=".45" r=".75"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".5"/></radialGradient>
      <filter id="gr-${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="1.3" numOctaves="2" seed="${uid.length * 7}" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .9 0 0 0 -.32" result="a"/><feComposite in="a" in2="SourceAlpha" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>
      <filter id="cl-${uid}" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".9 .35" numOctaves="1" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .35 0 0 0 -.1" result="a"/><feComposite in="a" in2="SourceAlpha" operator="in" result="g"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="g"/></feMerge></filter>
      <filter id="bl-${uid}" x="-20%" y="-50%" width="140%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
      <clipPath id="gc-${uid}"><path d="${grill}"/></clipPath>
    </defs>
    <ellipse cx="${(x0 + x1 + dx) / 2}" cy="${H - 4}" rx="${(x1 - x0) / 2 + 6}" ry="4" fill="#000" opacity=".55" filter="url(#bl-${uid})"/>
    ${wheels}${feet}
    <path d="${side}" fill="${tolex}" filter="url(#gr-${uid})"/><path d="${side}" fill="#000" opacity=".45"/>
    <path d="${top}" fill="${tolex}" filter="url(#gr-${uid})"/><path d="${top}" fill="#fff" opacity=".10"/>
    <path d="${front}" fill="${tolex}" filter="url(#gr-${uid})"/>
    ${L.topLip ? `<path d="M${FL[0]} ${FL[1] + 3} L${FR[0]} ${FR[1] + 3} L${FR[0]} ${FR[1] + 10} L${FL[0]} ${FL[1] + 10} Z" fill="${L.topLip}" opacity=".9"/>` : ""}
    ${L.orangeFrame ? `<path d="${grill}" fill="none" stroke="#e8762c" stroke-width="9"/>` : ""}
    <path d="${grill}" fill="#000"/>
    <g clip-path="url(#gc-${uid})">
      ${spk}
      <path d="${grill}" fill="${grillFill}" opacity="${metal ? 0.6 : 0.86}" filter="url(#cl-${uid})"/>
      ${metal ? "" : shade}
      <path d="${grill}" fill="url(#vg-${uid})"/>
    </g>
    <path d="${grill}" fill="none" stroke="${L.piping}" stroke-width="2"/>
    <path d="${grill}" fill="none" stroke="rgb(0 0 0 / .5)" stroke-width=".6" transform="translate(.8 .8)"/>
    <rect x="${plateX - 15}" y="${plateY}" width="30" height="6.5" rx="1.6" fill="${L.plate}"/><rect x="${plateX - 15}" y="${plateY}" width="30" height="6.5" rx="1.6" fill="url(#pl-${uid})"/>
    <path d="${front}" fill="url(#sh-${uid})"/>
    <path d="M${P([FL, d(FL), d(FR), d(BR), BR, BL])} Z" fill="none" stroke="rgb(0 0 0 / .7)" stroke-width="1"/>
    <path d="M${FL[0]} ${FL[1]} L${FR[0]} ${FR[1]} L${d(FR)[0]} ${d(FR)[1]}" fill="none" stroke="rgb(255 255 255 / .18)" stroke-width=".8"/>
    ${handle}${corners}
  </svg>`;
}
