// Presets iniciais. Valores no formato do pedal:
// type 0–8, gain 0–7, tone 0–15, reverb 0–15, feedback 0–127, volume 0–127, time 0–31,
// mix 0–118, modulation 0–15 (0–6 chorus, 7–8 off, 9–15 phaser), cabinet 0–8, seções 0/1.
const p = (type, gain, tone, volume, cabinet, reverb, mix = 0, feedback = 30, time = 10, modulation = 8, extra = {}) => ({
  type, gain, tone, volume, cabinet, reverb, mix, feedback, time, modulation,
  irSection: 1, delaySection: mix > 0 || modulation < 7 || modulation > 8 ? 1 : 0, toneSection: 1, ...extra,
});

// Baixo (CUBE Baby Bass): mesmos bytes, outros knobs (mapa do CubeSuite oficial, ver protocol.js).
// time 0–127, space 0–30, mod 0–14, comp 0–8, bass/mid/treb 0–127 (64 = meio), boost 0–127.
// O que cada valor de MOD faz ainda não foi conferido no pedal: os presets deixam MOD em 0.
const pb = ({ vol = 90, cab = 1, time = 40, space = 0, mod = 0, comp = 2, bass = 64, mid = 64, treb = 64, boost = 0 } = {}) => ({
  volume: vol, cabinet: cab, reverb: time, mix: space, feedback: mod, time: comp,
  modulation: bass, tone: mid, gain: treb, type: boost,
  irSection: 1, delaySection: space > 0 || mod > 0 ? 1 : 0, toneSection: 1,
});

// Violão (CUBE Baby AC): time 0–127, space 0–31, mod 0–15, anti fb 0–8, comp 0–8, bass/mid/treb 0–127 (64 = meio).
const pa = ({ vol = 90, cab = 1, time = 40, space = 0, mod = 0, antifb = 2, comp = 2, bass = 64, mid = 64, treb = 64 } = {}) => ({
  volume: vol, cabinet: cab, reverb: time, mix: space, feedback: mod, time: antifb,
  modulation: comp, tone: bass, gain: mid, type: treb,
  irSection: 1, delaySection: space > 0 || mod > 0 ? 1 : 0, toneSection: 1,
});

export const STARTER = [
  // ===== guitarra =====
  // Guias de timbre: a receita completa (guitarra, pedais e ordem) com a parte que a CUBE faz já ajustada.
  // "cube: true" marca o que este timbre já faz; o resto fica fora do pedal (guitarra ou outros pedais).
  { model: "guitar", name: "Worship versátil", genre: "Guias de timbre", tags: ["worship", "limpo ao drive"],
    params: p(5, 2, 10, 90, 1, 7, 30, 40, 16),
    guide: {
      tip: "Um compressor depois do amp deixa você controlar o drive pelo volume da guitarra e a força da palheta, sem o volume geral mudar na mix.",
      pickup: "Qualquer captador funciona.",
      chain: [["Guitarra"], ["Overdrive"], ["Noise gate"], ["Amp com cara de Vox AC30", 1], ["Compressor depois do amp"], ["Gabinete (IR)", 1], ["Equalizador"], ["Delay", 1], ["Reverb", 1]],
      deck: { drive: "gold", space: "cloud", cab: 1 },
      note: "Para chegar mais perto, grave a IR “Chime 2x12” (aba Gabinetes) e use no lugar do gabinete 1.",
    } },
  { model: "guitar", name: "Rock clássico de sustain", genre: "Guias de timbre", tags: ["rock", "solo", "sustain"],
    params: p(6, 5, 8, 86, 2, 4, 22, 25, 12),
    guide: {
      tip: "Não precisa de Les Paul. Numa Strato, feche um pouco o tone da guitarra: menos agudo antes do ganho dá aquele solo cantado, quase de violino. Depois do ganho, devolva a definição dos agudos.",
      pickup: "Humbucker na ponte e no braço.",
      chain: [["Guitarra"], ["Wah"], ["Drive"], ["Noise gate"], ["Amp britânico (Marshall)", 1], ["Equalizador"], ["Delay analógico", 1], ["Reverb", 1]],
      deck: { drive: "guv", space: "echo", cab: 2 },
      note: "O TONE do pedal já vem um pouco fechado. Se o som ficar abafado, abra o TONE e feche o da guitarra.",
    } },
  { model: "guitar", name: "Marshall saturado com médios", genre: "Guias de timbre", tags: ["hard rock", "phaser", "anos 80"],
    params: p(6, 6, 10, 86, 2, 3, 18, 20, 14, 10),
    guide: {
      tip: "Sem pedal de distorção: o ganho vem do amp saturado, empurrado por um boost de médios na frente dele.",
      pickup: "Humbucker na ponte.",
      chain: [["Guitarra"], ["Boost de médios (EQ)"], ["Amp britânico saturado (Plexi)", 1], ["Gabinete 4x12", 1], ["Phaser", 1], ["Flanger"], ["Eco de fita", 1]],
      deck: { drive: "plus", mod: "phase", space: "echo", cab: 2 },
      note: "A CUBE faz phaser ou chorus, não flanger. Para o boost de médios, use um pedal de EQ ou de boost antes da CUBE.",
    } },
  { model: "guitar", name: "Clean dos anos 80", genre: "Guias de timbre", tags: ["limpo", "chorus", "anos 80"],
    params: p(0, 1, 12, 90, 1, 7, 25, 30, 14, 3),
    guide: {
      tip: "O clássico era gravar direto em linha, pelo loop do amp, sem o gabinete: sobra definição e brilho para o chorus e o delay brilharem.",
      pickup: "Single coil, no meio ou na ponte.",
      chain: [["Guitarra"], ["Compressor"], ["Amp limpo", 1], ["Equalizador"], ["Chorus", 1], ["Delay", 1], ["Reverb", 1], ["Saída em linha"]],
      deck: { mod: "ce2", space: "dd3", cab: 1 },
      note: "Num amp de verdade, use a CUBE em “Sem gabinete”. No fone ou na mesa, deixe um gabinete leve (1x12), senão o agudo fica áspero.",
    } },
  { model: "guitar", name: "Blues texano", genre: "Guias de timbre", tags: ["blues", "strato", "mola"],
    params: p(3, 4, 9, 88, 3, 6),
    guide: {
      tip: "Pouco ganho no pedal e volume alto: quem sustenta é o amp no limite, o overdrive só empurra os médios. Toque forte e use o volume da guitarra para limpar.",
      pickup: "Single coil no braço ou no meio.",
      chain: [["Guitarra"], ["Overdrive de médios", 1], ["Amp limpo no limite", 1], ["Gabinete", 1], ["Reverb de mola", 1]],
      deck: { drive: "green", space: "spring", cab: 3 },
    } },
  { model: "guitar", name: "Grunge com chorus", genre: "Guias de timbre", tags: ["grunge", "anos 90", "chorus"],
    params: p(7, 6, 8, 84, 6, 3, 0, 30, 10, 5),
    guide: {
      tip: "O segredo é o contraste: limpo com chorus nas estrofes e distorção grossa nos refrões. Monte um preset para cada parte e troque no pé.",
      pickup: "Humbucker na ponte.",
      chain: [["Guitarra"], ["Distorção", 1], ["Amp", 1], ["Gabinete 4x12", 1], ["Chorus", 1]],
      deck: { drive: "rodent", mod: "clone", cab: 6 },
      note: "Para o limpo das estrofes, use “Clean dos anos 80” em outro preset.",
    } },
  { model: "guitar", name: "Delay pontuado de estádio", genre: "Guias de timbre", tags: ["delay", "worship", "rock"],
    params: p(5, 2, 11, 90, 4, 5, 35, 35, 15),
    guide: {
      tip: "Delay em colcheia pontuada (3/4 do tempo) com poucas repetições: você toca colcheias simples e o eco completa o ritmo.",
      pickup: "Single coil na ponte ou no meio.",
      chain: [["Guitarra"], ["Boost"], ["Amp em crunch leve", 1], ["Gabinete", 1], ["Delay pontuado", 1], ["Reverb", 1]],
      deck: { drive: "epboost", space: "dd3", cab: 4 },
      note: "Acerte o TIME pela música: o eco tem de cair em 3/4 do tempo (a 120 BPM, 375 ms). Confira com o metrônomo da aba Ensaio.",
    } },
  { model: "guitar", name: "Country com slapback", genre: "Guias de timbre", tags: ["country", "slapback", "brilhante"],
    params: p(1, 2, 13, 90, 1, 2, 30, 8, 3),
    guide: {
      tip: "Um eco bem curto, de uma repetição só, dá o estalo. Um compressor antes deixa todas as notas com o mesmo peso.",
      pickup: "Single coil na ponte.",
      chain: [["Guitarra"], ["Compressor"], ["Amp limpo e brilhante", 1], ["Gabinete", 1], ["Slapback (eco curto)", 1]],
      deck: { drive: "epboost", space: "slap", cab: 1 },
    } },
  { model: "guitar", name: "Metal apertado", genre: "Guias de timbre", tags: ["metal", "gate", "alto ganho"],
    params: p(8, 7, 11, 80, 8, 2),
    guide: {
      tip: "Um overdrive com ganho no zero e level alto antes do amp aperta os graves e deixa a palhetada definida. O noise gate entra antes de tudo.",
      pickup: "Humbucker na ponte.",
      chain: [["Guitarra"], ["Noise gate"], ["Overdrive como boost"], ["Amp de alto ganho", 1], ["Gabinete 4x12", 1], ["Reverb curto", 1]],
      deck: { drive: "zone", cab: 8 },
    } },
  // Jazz
  { model: "guitar", name: "Jazz quente de hollow", genre: "Jazz", tags: ["jazz", "limpo", "quente"], params: p(1, 0, 5, 90, 1, 3) },
  { model: "guitar", name: "Jazz com chorus suave", genre: "Jazz", tags: ["jazz", "limpo", "chorus"], params: p(1, 1, 6, 90, 1, 4, 0, 30, 10, 1) },
  { model: "guitar", name: "Jazz fusion com delay", genre: "Jazz", tags: ["fusion", "solo", "delay"], params: p(3, 2, 8, 88, 4, 4, 25, 30, 12) },
  // Blues
  { model: "guitar", name: "Blues crocante", genre: "Blues", tags: ["blues", "crunch"], params: p(2, 3, 8, 88, 3, 5) },
  { model: "guitar", name: "Blues de Chicago", genre: "Blues", tags: ["blues", "crunch", "vintage"], params: p(2, 3, 7, 88, 1, 4) },
  { model: "guitar", name: "Blues do Texas", genre: "Blues", tags: ["blues", "drive", "solo"], params: p(3, 4, 9, 88, 3, 3) },
  { model: "guitar", name: "Blues lento com eco", genre: "Blues", tags: ["blues", "solo", "delay"], params: p(3, 3, 7, 90, 2, 6, 20, 30, 14) },
  // Rock
  { model: "guitar", name: "Rock clássico", genre: "Rock", tags: ["rock", "crunch"], params: p(3, 4, 9, 86, 4, 4, 10, 20, 9) },
  { model: "guitar", name: "Solo com delay", genre: "Rock", tags: ["solo", "rock", "delay"], params: p(4, 5, 10, 90, 5, 5, 35, 45, 16) },
  { model: "guitar", name: "Hard rock", genre: "Rock", tags: ["rock", "distorção"], params: p(5, 6, 9, 84, 6, 3) },
  // Metal
  { model: "guitar", name: "Metal moderno", genre: "Metal", tags: ["metal", "distorção"], params: p(8, 7, 11, 80, 8, 2) },
  { model: "guitar", name: "Djent seco e apertado", genre: "Metal", tags: ["metal", "djent", "seco"], params: p(8, 7, 10, 80, 7, 1) },
  { model: "guitar", name: "Thrash cortante", genre: "Metal", tags: ["metal", "thrash", "agudo"], params: p(6, 7, 12, 82, 6, 2) },
  { model: "guitar", name: "Doom arrastado", genre: "Metal", tags: ["metal", "doom", "grave"], params: p(7, 7, 5, 82, 8, 5) },
  // Funk e soul
  { model: "guitar", name: "Funk limpo", genre: "Funk e soul", tags: ["limpo", "funk"], params: p(1, 1, 12, 92, 1, 2) },
  { model: "guitar", name: "Chicken scratch brilhante", genre: "Funk e soul", tags: ["funk", "limpo", "brilhante"], params: p(1, 1, 13, 92, 1, 1) },
  { model: "guitar", name: "Funk com phaser de wah", genre: "Funk e soul", tags: ["funk", "soul", "phaser"], params: p(1, 2, 12, 90, 1, 2, 0, 30, 10, 14) },
  // Pop
  { model: "guitar", name: "Limpo cristalino", genre: "Pop", tags: ["limpo", "pop", "chorus"], params: p(0, 1, 10, 90, 2, 6, 18, 25, 12, 3) },
  { model: "guitar", name: "Pop crunch de refrão", genre: "Pop", tags: ["pop", "crunch"], params: p(5, 2, 11, 90, 4, 5, 22, 25, 12, 2) },
  // Country
  { model: "guitar", name: "Twang country com slapback", genre: "Country", tags: ["country", "twang", "slapback"], params: p(1, 1, 13, 90, 1, 2, 30, 8, 3) },
  { model: "guitar", name: "Chicken pickin' estalado", genre: "Country", tags: ["country", "brilhante", "slapback"], params: p(1, 2, 14, 90, 1, 1, 28, 5, 2) },
  // MPB e bossa
  { model: "guitar", name: "Bossa limpa e macia", genre: "MPB e bossa", tags: ["bossa", "limpo", "suave"], params: p(1, 0, 6, 88, 1, 3, 0, 30, 10, 1) },
  { model: "guitar", name: "MPB com chorus leve", genre: "MPB e bossa", tags: ["mpb", "limpo", "chorus"], params: p(0, 1, 8, 90, 2, 4, 0, 30, 10, 2) },
  // Gospel e worship
  { model: "guitar", name: "Worship com delay longo", genre: "Gospel e worship", tags: ["worship", "limpo", "delay"], params: p(0, 1, 10, 90, 2, 9, 45, 55, 22) },
  { model: "guitar", name: "Gospel drive de solo", genre: "Gospel e worship", tags: ["gospel", "solo", "drive"], params: p(3, 3, 10, 88, 4, 5, 25, 35, 13) },
  // Reggae
  { model: "guitar", name: "Skank de reggae", genre: "Reggae", tags: ["reggae", "limpo", "brilhante"], params: p(1, 0, 12, 90, 1, 2) },
  { model: "guitar", name: "Dub com eco", genre: "Reggae", tags: ["reggae", "dub", "delay"], params: p(1, 1, 9, 90, 1, 4, 45, 70, 20) },
  // Indie e alternativo
  { model: "guitar", name: "Indie phaser", genre: "Indie e alternativo", tags: ["indie", "modulação"], params: p(2, 3, 9, 88, 3, 6, 0, 30, 10, 12) },
  { model: "guitar", name: "Indie jangle com chorus", genre: "Indie e alternativo", tags: ["indie", "jangle", "chorus"], params: p(1, 2, 12, 90, 1, 4, 15, 20, 8, 2) },
  // Ambiente
  { model: "guitar", name: "Ambiente", genre: "Ambiente", tags: ["ambiente", "worship"], params: p(0, 0, 9, 88, 2, 12, 60, 70, 24, 2) },
  { model: "guitar", name: "Shoegaze com phaser", genre: "Ambiente", tags: ["shoegaze", "phaser", "reverb"], params: p(7, 4, 8, 86, 3, 15, 70, 90, 28, 12) },
  { model: "guitar", name: "Nuvem de delay", genre: "Ambiente", tags: ["ambiente", "delay", "reverb"], params: p(0, 0, 8, 88, 2, 14, 80, 85, 30) },
  // Sertanejo
  { model: "guitar", name: "Sertanejo limpo com chorus", genre: "Sertanejo", tags: ["sertanejo", "limpo", "chorus"], params: p(1, 1, 11, 90, 1, 4, 15, 20, 9, 2) },
  { model: "guitar", name: "Sertanejo com crunch", genre: "Sertanejo", tags: ["sertanejo", "crunch"], params: p(5, 3, 10, 88, 3, 4, 15, 20, 10) },
  // Punk
  { model: "guitar", name: "Punk rápido e sujo", genre: "Punk", tags: ["punk", "distorção"], params: p(6, 6, 11, 86, 6, 2) },
  { model: "guitar", name: "Pop punk", genre: "Punk", tags: ["punk", "pop", "distorção"], params: p(8, 5, 11, 86, 7, 2) },

  // ===== baixo (knobs do Baixo: COMP, BASS, MID, TREB, BOOST) =====
  // Jazz
  { model: "bass", name: "Jazz fretless quente", genre: "Jazz", tags: ["jazz", "quente", "macio"], params: pb({ comp: 2, bass: 80, mid: 70, treb: 40, space: 6, time: 30 }) },
  // Funk e soul
  { model: "bass", name: "Slap brilhante", genre: "Funk e soul", tags: ["slap", "funk"], params: pb({ comp: 6, bass: 72, mid: 46, treb: 92, boost: 10 }) },
  { model: "bass", name: "Motown de dedo", genre: "Funk e soul", tags: ["soul", "dedo", "vintage"], params: pb({ comp: 4, bass: 84, mid: 66, treb: 44 }) },
  // Pop
  { model: "bass", name: "Baixo limpo redondo", genre: "Pop", tags: ["limpo", "pop"], params: pb({ comp: 2, bass: 76, mid: 60, treb: 56 }) },
  // Rock
  { model: "bass", name: "Rock com drive", genre: "Rock", tags: ["rock", "drive"], params: pb({ comp: 3, bass: 76, mid: 76, treb: 70, boost: 90 }) },
  // Metal
  { model: "bass", name: "Ganho no máximo", genre: "Metal", tags: ["pesado", "stoner"], params: pb({ comp: 3, bass: 90, mid: 52, treb: 72, boost: 127, vol: 84 }) },
  { model: "bass", name: "Metal com médio cortante", genre: "Metal", tags: ["metal", "drive", "médio"], params: pb({ comp: 4, bass: 78, mid: 84, treb: 88, boost: 110 }) },
  // Punk
  { model: "bass", name: "Punk de palheta com boost", genre: "Punk", tags: ["punk", "palheta", "drive"], params: pb({ comp: 3, bass: 72, mid: 78, treb: 84, boost: 80 }) },
  // Reggae
  { model: "bass", name: "Dub bem grave", genre: "Reggae", tags: ["reggae", "dub", "grave"], params: pb({ comp: 4, bass: 110, mid: 44, treb: 30 }) },
  // Gospel e worship
  { model: "bass", name: "Gospel encorpado", genre: "Gospel e worship", tags: ["gospel", "slap", "grave"], params: pb({ comp: 5, bass: 80, mid: 58, treb: 80, boost: 15 }) },
  // Ambiente
  { model: "bass", name: "Ambiente", genre: "Ambiente", tags: ["ambiente", "worship"], params: pb({ comp: 3, bass: 70, mid: 60, treb: 64, space: 18, time: 60 }) },
  // MPB e bossa
  { model: "bass", name: "MPB macio", genre: "MPB e bossa", tags: ["mpb", "bossa", "macio"], params: pb({ comp: 3, bass: 76, mid: 62, treb: 52, space: 4, time: 25 }) },
  // Sertanejo
  { model: "bass", name: "Sertanejo firme", genre: "Sertanejo", tags: ["sertanejo", "comprimido"], params: pb({ comp: 4, bass: 80, mid: 64, treb: 62 }) },
  // Country
  { model: "bass", name: "Country de palheta", genre: "Country", tags: ["country", "palheta"], params: pb({ comp: 3, bass: 70, mid: 68, treb: 76 }) },

  // ===== violões famosos: um guia por violão (EQ da CUBE + o corpo certo na Base de violões) =====
  { model: "acoustic", name: "Dread de jacarandá (estilo Martin D-28)", genre: "Violões famosos", tags: ["batida", "dreadnought", "grave"],
    params: pa({ comp: 4, bass: 72, mid: 56, treb: 74, space: 6, time: 35 }),
    guide: {
      tip: "Grave cheio e médio levemente cavado: o som de batida que todo mundo conhece. Não exagere no BASS em palco, ou o grave embola.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Dread Jacarandá” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Dread de mogno (estilo Martin D-18)", genre: "Violões famosos", tags: ["dreadnought", "gravação", "seco"],
    params: pa({ comp: 3, bass: 64, mid: 68, treb: 68, space: 4, time: 30 }),
    guide: {
      tip: "Mais seco e com médios na frente: cada nota aparece. Bom para gravar e para tocar com banda.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Dread Mogno” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Auditório moderno (estilo Taylor 814ce)", genre: "Violões famosos", tags: ["worship", "palco", "brilhante"],
    params: pa({ antifb: 3, comp: 4, bass: 58, mid: 60, treb: 80, space: 10, time: 45 }),
    guide: {
      tip: "Equilibrado, grave contido e agudo aberto: o violão do louvor moderno. Um pouco de reverb deixa o dedilhado bonito.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Auditório Moderno” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Ombro caído (estilo Gibson J-45)", genre: "Violões famosos", tags: ["voz e violão", "quente", "folk"],
    params: pa({ comp: 3, bass: 70, mid: 66, treb: 56, space: 5, time: 30 }),
    guide: {
      tip: "Quente e amadeirado, agudo redondo. Perfeito para acompanhar voz sem brigar com ela.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Ombro Caído” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Super jumbo (estilo Gibson J-200)", genre: "Violões famosos", tags: ["country", "sertanejo", "batida forte"],
    params: pa({ comp: 5, bass: 76, mid: 54, treb: 80, space: 6, time: 35 }),
    guide: {
      tip: "Grave que preenche a sala e brilho das cordas: batida forte de country e sertanejo.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Super Jumbo” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Folk de dedilhado (estilo Martin OM-28)", genre: "Violões famosos", tags: ["fingerstyle", "dedilhado", "equilibrado"],
    params: pa({ comp: 3, bass: 60, mid: 64, treb: 72, space: 8, time: 40 }),
    guide: {
      tip: "Notas separadas e equilibradas: o melhor para fingerstyle. Compressão baixa preserva a dinâmica do dedo.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Folk OM” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Japonês brilhante (estilo Yamaha LL6)", genre: "Violões famosos", tags: ["igreja", "brilhante", "versátil"],
    params: pa({ comp: 4, bass: 62, mid: 58, treb: 78, space: 8, time: 40 }),
    guide: {
      tip: "Brilhante e projetado: o som de muito violão de igreja e de escola. Fica bem em quase tudo.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Japonês Brilhante” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Palco cutaway (estilo Takamine EF341)", genre: "Violões famosos", tags: ["palco", "ao vivo", "sem microfonia"],
    params: pa({ antifb: 6, comp: 5, bass: 52, mid: 58, treb: 76, space: 6, time: 35 }),
    guide: {
      tip: "Feito para palco alto: grave enxuto e anti-microfonia forte. Corta a banda sem apitar.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Palco Cutaway” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Fundo redondo (estilo Ovation)", genre: "Violões famosos", tags: ["anos 80", "palco", "brilhante"],
    params: pa({ antifb: 5, comp: 5, bass: 50, mid: 56, treb: 82, space: 10, time: 45 }),
    guide: {
      tip: "Pouco grave e agudo vivo, quase sem microfonia: o som acústico de show dos anos 80 e 90.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Fundo Redondo” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Clássico de nylon (estilo Giannini / Di Giorgio)", genre: "Violões famosos", tags: ["nylon", "bossa", "choro"],
    params: pa({ comp: 2, bass: 68, mid: 62, treb: 52, space: 6, time: 35 }),
    guide: {
      tip: "Doce e redondo: bossa, MPB e choro. Deixe o TREB baixo para o nylon não ficar com som de plástico.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Clássico de Nylon” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Parlor de blues (estilo Martin 0-17)", genre: "Violões famosos", tags: ["blues", "slide", "vintage"],
    params: pa({ comp: 3, bass: 54, mid: 76, treb: 60, space: 4, time: 30 }),
    guide: {
      tip: "Corpinho pequeno e médio na cara: blues antigo, slide e som de varanda.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Parlor” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Doze cordas (estilo Taylor 12 cordas)", genre: "Violões famosos", tags: ["12 cordas", "rock", "brilho"],
    params: pa({ comp: 4, bass: 58, mid: 56, treb: 84, space: 10, time: 45 }),
    guide: {
      tip: "O brilho dobrado das cordas oitavadas, como um coro: baladas e rock dos anos 70.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Doze Cordas” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  { model: "acoustic", name: "Viola caipira (estilo Rozini)", genre: "Violões famosos", tags: ["viola", "sertanejo raiz", "ponteado"],
    params: pa({ antifb: 3, comp: 4, bass: 54, mid: 70, treb: 82, space: 6, time: 35 }),
    guide: {
      tip: "Médio-agudo cintilante dos pares de cordas: ponteado de sertanejo raiz e moda de viola.",
      pickup: "Violão com captador piezo ligado direto na CUBE.",
      chain: [["Violão"], ["Anti-microfonia e compressor", 1], ["Corpo do violão (IR)", 1], ["Equalizador", 1], ["Reverb", 1]],
      note: "Para chegar mais perto, grave o corpo “Viola Caipira” da Base de violões (aba Gabinetes) num gabinete e use-o neste timbre.",
    } },
  // ===== violão (knobs do AC: ANTI FB, COMP, BASS, MID, TREB) =====
  // MPB e bossa
  { model: "acoustic", name: "Violão natural", genre: "MPB e bossa", tags: ["limpo", "mpb"], params: pa({ comp: 2, bass: 60, mid: 64, treb: 70 }) },
  { model: "acoustic", name: "Bossa de nylon", genre: "MPB e bossa", tags: ["bossa", "nylon", "suave"], params: pa({ comp: 2, bass: 66, mid: 62, treb: 58, space: 4, time: 25 }) },
  // Gospel e worship
  { model: "acoustic", name: "Dedilhado com sala", genre: "Gospel e worship", tags: ["ambiente", "worship"], params: pa({ comp: 3, bass: 62, mid: 60, treb: 72, space: 12, time: 50 }) },
  { model: "acoustic", name: "Worship de sala grande", genre: "Gospel e worship", tags: ["worship", "batida", "reverb"], params: pa({ comp: 4, bass: 60, mid: 58, treb: 74, space: 20, time: 70 }) },
  // Pop
  { model: "acoustic", name: "Palco sem microfonia", genre: "Pop", tags: ["ao vivo", "palco"], params: pa({ antifb: 6, comp: 4, bass: 52, mid: 66, treb: 66 }) },
  { model: "acoustic", name: "Batida brilhante", genre: "Pop", tags: ["pop", "batida"], params: pa({ comp: 5, bass: 56, mid: 54, treb: 84 }) },
  // Country
  { model: "acoustic", name: "Batida country", genre: "Country", tags: ["country", "batida"], params: pa({ comp: 5, bass: 58, mid: 60, treb: 82 }) },
  { model: "acoustic", name: "Folk de quintal", genre: "Country", tags: ["folk", "dedilhado"], params: pa({ comp: 3, bass: 64, mid: 60, treb: 70, space: 8, time: 35 }) },
  // Blues
  { model: "acoustic", name: "Blues de slide", genre: "Blues", tags: ["blues", "slide"], params: pa({ comp: 3, bass: 66, mid: 72, treb: 62, space: 5, time: 30 }) },
  // Indie e alternativo
  { model: "acoustic", name: "Fingerstyle detalhado", genre: "Indie e alternativo", tags: ["fingerstyle", "dedilhado", "indie"], params: pa({ comp: 3, bass: 60, mid: 62, treb: 78, space: 6, time: 30 }) },
  // Sertanejo
  { model: "acoustic", name: "Sertanejo de viola", genre: "Sertanejo", tags: ["sertanejo", "batida", "brilhante"], params: pa({ antifb: 3, comp: 5, bass: 54, mid: 62, treb: 86 }) },
  // Reggae
  { model: "acoustic", name: "Reggae acústico", genre: "Reggae", tags: ["reggae", "batida"], params: pa({ comp: 4, bass: 58, mid: 56, treb: 80 }) },
];

// ---------------------------------------------------------------------------
// Clássicos: ajustes da CUBE que se aproximam do caráter de pedais famosos.
// É aproximação (a CUBE não tem o circuito deles). Nomes e visual são próprios;
// o pedal de referência aparece só como descrição ("estilo …").
// amps (guitarra): 0 Power-Zone Clean · 1 US Gold 100 Clean · 2 Two Stone Coral OD · 3 Doctor3 B
//                  4 Cali JP A · 5 Day Tripper OD · 6 Shittcow Dist · 7 Wo Stone Coral OD · 8 Mr Smith Dist
// p(type, gain, tone, volume, cabinet, reverb, mix, feedback, time, modulation)
export const CLASSICS = [
  // boost
  { id: "epboost", model: "guitar", kind: "boost", color: "#e7e2d6", name: "Clean Push", ref: "estilo EP Booster",
    desc: "Boost limpo para o solo ficar na frente, sem mudar o timbre.", params: p(1, 2, 10, 106, 2, 3) },
  { id: "treble", model: "guitar", kind: "boost", color: "#b8862f", name: "Treble Lift", ref: "estilo Rangemaster",
    desc: "Treble booster dos anos 60: realça o agudo e empurra o amp para o crunch.", params: p(2, 3, 13, 100, 3, 3) },
  // drive
  { id: "green", model: "guitar", kind: "drive", color: "#2f8f4e", name: "Green Drive", ref: "estilo Tube Screamer",
    desc: "Overdrive com médios na frente, o blues-rock dos anos 80.", params: p(2, 3, 9, 92, 3, 3) },
  { id: "gold", model: "guitar", kind: "drive", color: "#c9a443", name: "Gold Horse", ref: "estilo Klon Centaur",
    desc: "Drive transparente, só empurra o amp limpo.", params: p(3, 2, 10, 94, 3, 3) },
  { id: "bluesy", model: "guitar", kind: "drive", color: "#3a68c4", name: "Blue Breaker", ref: "estilo Blues Driver",
    desc: "Crunch dinâmico que limpa quando você toca leve.", params: p(4, 3, 9, 90, 2, 4) },
  // fuzz
  { id: "muff", model: "guitar", kind: "fuzz", color: "#a9adb5", name: "Big Wall", ref: "estilo Big Muff",
    desc: "Fuzz grosso com muita sustentação, parede de som.", params: p(7, 7, 6, 82, 6, 3) },
  { id: "face", model: "guitar", kind: "fuzz", color: "#c8413a", name: "Round Fuzz", ref: "estilo Fuzz Face",
    desc: "Fuzz vintage, aberto e rasgado, anos 60.", params: p(5, 6, 8, 86, 2, 4) },
  // distorção
  { id: "orange", model: "guitar", kind: "dist", color: "#e6792c", name: "Orange Dist", ref: "estilo DS-1",
    desc: "Distorção brilhante e direta do rock e punk.", params: p(6, 5, 10, 86, 4, 2) },
  { id: "rodent", model: "guitar", kind: "dist", color: "#2a2b2e", name: "Black Rodent", ref: "estilo RAT",
    desc: "Distorção áspera entre o drive e o fuzz.", params: p(6, 6, 8, 84, 5, 2) },
  { id: "zone", model: "guitar", kind: "dist", color: "#3b3f46", name: "Metal Area", ref: "estilo Metal Zone",
    desc: "Ganho alto e agudos marcados para metal.", params: p(8, 7, 12, 80, 8, 2) },
  // modulação
  { id: "clone", model: "guitar", kind: "mod", color: "#6fa4d8", name: "Small Choir", ref: "estilo Small Clone",
    desc: "Chorus líquido do grunge, sobre um limpo.", params: p(1, 1, 9, 92, 2, 4, 0, 30, 10, 5) },
  { id: "phase", model: "guitar", kind: "mod", color: "#f08a24", name: "Phase Orange", ref: "estilo Phase 90",
    desc: "Phaser lento sobre distorção, rock dos anos 70/80.", params: p(6, 5, 9, 86, 4, 3, 0, 30, 10, 11) },
  // delay / reverb
  { id: "echo", model: "guitar", kind: "space", color: "#8c5a3c", name: "Tape Echo", ref: "estilo Memory Man",
    desc: "Eco analógico com repetições que se perdem.", params: p(0, 1, 8, 90, 2, 4, 45, 55, 18, 2) },
  { id: "grail", model: "guitar", kind: "space", color: "#9aa3ad", name: "Holy Hall", ref: "estilo Holy Grail",
    desc: "Reverb grande de sala sobre um limpo.", params: p(1, 1, 9, 90, 2, 12) },
  // guitarra: segunda leva
  { id: "sd1", model: "guitar", kind: "drive", color: "#e9c832", name: "Yellow Push", ref: "estilo Boss SD-1",
    desc: "Overdrive assimétrico com agudo um pouco mais aberto.", params: p(2, 3, 10, 90, 3, 3) },
  { id: "ocd", model: "guitar", kind: "drive", color: "#e7e2d6", name: "Clear Drive", ref: "estilo Fulltone OCD",
    desc: "Drive de amp aberto, do crunch ao rock pesado.", params: p(5, 5, 9, 88, 4, 3) },
  { id: "bloom", model: "guitar", kind: "drive", color: "#4f6d8a", name: "Blues Bloom", ref: "estilo Marshall Bluesbreaker",
    desc: "Crunch suave com graves cheios, quase sem compressão.", params: p(3, 3, 8, 92, 2, 4) },
  { id: "royal", model: "guitar", kind: "drive", color: "#6b3fa0", name: "Royal Tone", ref: "estilo King of Tone",
    desc: "Drive dinâmico que responde ao volume da guitarra.", params: p(4, 4, 9, 90, 3, 3) },
  { id: "bender", model: "guitar", kind: "fuzz", color: "#b07a3a", name: "Bender Fuzz", ref: "estilo Tone Bender",
    desc: "Fuzz britânico dos anos 60, rasgado e com médios.", params: p(5, 7, 9, 84, 2, 3) },
  { id: "factory", model: "guitar", kind: "fuzz", color: "#4a7f8c", name: "Factory Fuzz", ref: "estilo Fuzz Factory",
    desc: "Fuzz extremo, cheio de sustentação e agudo.", params: p(7, 7, 11, 80, 6, 2) },
  { id: "saw", model: "guitar", kind: "dist", color: "#8a1c1c", name: "Swedish Saw", ref: "estilo Boss HM-2",
    desc: "Serra sueca: muito ganho, graves e agudos no talo.", params: p(8, 7, 13, 80, 8, 2) },
  { id: "guv", model: "guitar", kind: "dist", color: "#6e7b3a", name: "Guv Box", ref: "estilo Marshall Guv'nor",
    desc: "Distorção de Marshall num pedal, rock britânico.", params: p(6, 5, 9, 86, 4, 3) },
  { id: "plus", model: "guitar", kind: "dist", color: "#f4a300", name: "Plus Dist", ref: "estilo MXR Distortion+",
    desc: "Distorção simples e crua do rock dos anos 70.", params: p(5, 6, 10, 86, 3, 2) },
  { id: "beod", model: "guitar", kind: "dist", color: "#5a3a28", name: "Brown Eye", ref: "estilo Friedman BE-OD",
    desc: "High gain moderno com médios fortes.", params: p(4, 6, 10, 84, 5, 2) },
  { id: "ce2", model: "guitar", kind: "mod", color: "#4aa3a8", name: "Water Chorus", ref: "estilo Boss CE-2",
    desc: "Chorus quente e largo dos anos 80.", params: p(0, 1, 10, 92, 2, 4, 0, 30, 10, 3) },
  { id: "vibe", model: "guitar", kind: "mod", color: "#7a4a9e", name: "Vibe Swirl", ref: "estilo Uni-Vibe",
    desc: "Ondulação psicodélica sobre um crunch.", params: p(2, 3, 8, 88, 3, 3, 0, 30, 10, 13) },
  { id: "dd3", model: "guitar", kind: "space", color: "#d9dce1", name: "White Echo", ref: "estilo Boss DD-3",
    desc: "Delay digital limpo, repetições definidas.", params: p(1, 1, 10, 90, 2, 3, 40, 40, 14, 8) },
  { id: "slap", model: "guitar", kind: "space", color: "#2f6b4f", name: "Slap Tape", ref: "estilo Echoplex",
    desc: "Slapback curto do rockabilly e do country.", params: p(3, 3, 9, 90, 3, 2, 35, 10, 4, 8) },
  { id: "spring", model: "guitar", kind: "space", color: "#c0b8a8", name: "Spring Tank", ref: "estilo reverb de mola Fender",
    desc: "Mola cheia de surf sobre um limpo.", params: p(1, 1, 10, 90, 1, 10) },
  { id: "cloud", model: "guitar", kind: "space", color: "#4f7fd0", name: "Cloud Space", ref: "estilo Strymon BigSky",
    desc: "Delay longo e reverb grande para ambiências.", params: p(0, 0, 9, 88, 2, 14, 70, 80, 28, 2) },
  // baixo: a CUBE Baby Bass não tem knob de gain; o "drive" vem do BOOST com o EQ
  { id: "bcomp", model: "bass", kind: "comp", color: "#2c6e8f", name: "Comp Squeeze", ref: "estilo MXR Bass Compressor",
    desc: "Compressão firme, notas iguais e sustentadas.", params: pb({ comp: 6, boost: 10 }) },
  { id: "bslapc", model: "bass", kind: "comp", color: "#3f8f7a", name: "Slap Comp", ref: "estilo Keeley Bassist",
    desc: "Compressor rápido com agudo aberto para slap.", params: pb({ comp: 7, bass: 60, mid: 50, treb: 92, boost: 8 }) },
  { id: "bdrive", model: "bass", kind: "drive", color: "#4b4f57", name: "Bass Driver", ref: "estilo SansAmp Bass Driver",
    desc: "Grave firme, médio na frente e presença.", params: pb({ comp: 3, bass: 80, mid: 70, treb: 80, boost: 90 }) },
  { id: "bvt", model: "bass", kind: "drive", color: "#b8463a", name: "Valve Bass", ref: "estilo VT Bass",
    desc: "Amp valvulado grande, gordo e quente.", params: pb({ comp: 2, bass: 88, mid: 64, treb: 52, boost: 70 }) },
  { id: "bodb", model: "bass", kind: "drive", color: "#2f6fb0", name: "Blue Low Drive", ref: "estilo ODB-3",
    desc: "Ataque e médios para rock.", params: pb({ comp: 2, bass: 70, mid: 80, treb: 72, boost: 100 }) },
  { id: "bgrit", model: "bass", kind: "drive", color: "#1f2124", name: "Dark Grit", ref: "estilo Darkglass B7K",
    desc: "Moderno: grave cheio, médio e agudo rasgando.", params: pb({ comp: 4, bass: 72, mid: 88, treb: 90, boost: 115 }) },
  { id: "bmuff", model: "bass", kind: "drive", color: "#7d8188", name: "Bass Wall", ref: "estilo Big Muff Bass",
    desc: "Boost no máximo e médio cavado, o mais perto de um fuzz.", params: pb({ comp: 3, bass: 96, mid: 40, treb: 70, boost: 127, vol: 82 }) },
  { id: "bvint", model: "bass", kind: "eq", color: "#c8813a", name: "Vintage Low", ref: "estilo Aguilar Tone Hammer",
    desc: "Pré de estúdio: grave redondo e agudo macio.", params: pb({ comp: 3, bass: 80, mid: 60, treb: 50, boost: 30 }) },
  { id: "bscoop", model: "bass", kind: "eq", color: "#9aa3ad", name: "Modern Scoop", ref: "estilo Markbass VLE",
    desc: "Médio cavado, grave e agudo em evidência.", params: pb({ comp: 3, bass: 90, mid: 40, treb: 85, boost: 20 }) },
  { id: "bhall", model: "bass", kind: "space", color: "#5b2a86", name: "Low Hall", ref: "estilo Holy Grail",
    desc: "Ambiência para post-rock e worship.", params: pb({ comp: 3, bass: 70, mid: 60, space: 22, time: 50 }) },
  { id: "bebs", model: "bass", kind: "comp", color: "#3a5a7a", name: "Studio Squash", ref: "estilo EBS MultiComp",
    desc: "Compressão de estúdio, macia e transparente.", params: pb({ comp: 5, bass: 68, mid: 62, treb: 70, boost: 12 }) },
  { id: "bm80", model: "bass", kind: "drive", color: "#c23a3a", name: "Bass DI Plus", ref: "estilo MXR M-80",
    desc: "Pré com drive misturado ao limpo, rock e metal.", params: pb({ comp: 3, bass: 78, mid: 72, treb: 78, boost: 80 }) },
  { id: "bscr", model: "bass", kind: "drive", color: "#2b2b2b", name: "Studio Grit", ref: "estilo Ampeg SCR-DI",
    desc: "Valvulado de estúdio, grave gordo e médio redondo.", params: pb({ comp: 3, bass: 84, mid: 70, treb: 60, boost: 60 }) },
  { id: "bwool", model: "bass", kind: "fuzz", color: "#6a5c3a", name: "Wool Fuzz", ref: "estilo Woolly Mammoth",
    desc: "Fuzz de baixo com muito grave e boost no máximo.", params: pb({ comp: 2, bass: 100, mid: 48, treb: 58, boost: 127, vol: 80 }) },
  { id: "bjazz", model: "bass", kind: "eq", color: "#3c3c40", name: "Jazz Warmth", ref: "estilo Sadowsky preamp",
    desc: "Grave encorpado e brilho discreto, som de estúdio.", params: pb({ comp: 3, bass: 78, mid: 66, treb: 62, boost: 20 }) },
  { id: "broom", model: "bass", kind: "space", color: "#556b8a", name: "Small Room", ref: "estilo reverb de sala curta",
    desc: "Ambiência curta que não embola o grave.", params: pb({ comp: 3, bass: 70, mid: 62, space: 10, time: 20 }) },
  { id: "blim", model: "bass", kind: "comp", color: "#2f3b4a", name: "Hard Limit", ref: "estilo Boss LMB-3",
    desc: "Limitador no máximo: nenhuma nota passa do teto, ótimo para slap e palheta.", params: pb({ comp: 8, bass: 66, mid: 64, treb: 70 }) },
  { id: "bopt", model: "bass", kind: "comp", color: "#d9d4c4", name: "Opto Smooth", ref: "estilo compressor óptico",
    desc: "Compressão lenta e macia que só segura os picos, para dedo.", params: pb({ comp: 3, bass: 74, mid: 66, treb: 60, boost: 6 }) },
  { id: "bgeb", model: "bass", kind: "eq", color: "#e9e6de", name: "Graphic Punch", ref: "estilo Boss GEB-7",
    desc: "EQ com grave e médio-agudo realçados: o baixo aparece na banda.", params: pb({ comp: 2, bass: 76, mid: 74, treb: 72, boost: 10 }) },
  { id: "bobp", model: "bass", kind: "eq", color: "#1d1f24", name: "Hi-Fi Pre", ref: "estilo Aguilar OBP-3",
    desc: "Pré ativo: grave fundo e agudo aberto, som de baixo moderno.", params: pb({ comp: 3, bass: 84, mid: 62, treb: 82, boost: 15 }) },
  { id: "bboost", model: "bass", kind: "boost", color: "#e8c547", name: "Clean Boost", ref: "estilo Xotic Bass RC Booster",
    desc: "Mais volume e corpo para o solo, sem sujar o som.", params: pb({ comp: 2, bass: 72, mid: 68, treb: 68, boost: 40, vol: 100 }) },
  { id: "bvint2", model: "bass", kind: "drive", color: "#6b4a2b", name: "Vintage Grind", ref: "estilo Darkglass Microtubes Vintage",
    desc: "Drive valvulado suave que só aparece quando você ataca forte.", params: pb({ comp: 3, bass: 80, mid: 74, treb: 66, boost: 75 }) },
  { id: "bplate", model: "bass", kind: "space", color: "#3d6f73", name: "Plate Low", ref: "estilo reverb de placa",
    desc: "Placa curta e escura para baladas, sem embolar o grave.", params: pb({ comp: 3, bass: 68, mid: 62, treb: 58, space: 16, time: 70 }) },
  // violão (CUBE Baby AC): ANTI FB, COMP e EQ; ambiência no SPACE
  { id: "venue", model: "acoustic", kind: "eq", color: "#2a2a2a", name: "Stage DI", ref: "estilo LR Baggs Venue DI",
    desc: "Pré de palco: médio claro e corte de microfonia.", params: pa({ antifb: 4, comp: 3, bass: 56, mid: 66, treb: 70 }) },
  { id: "aura", model: "acoustic", kind: "eq", color: "#8a5a2b", name: "Body Image", ref: "estilo Fishman Aura",
    desc: "Corpo de violão microfonado, grave mais natural.", params: pa({ comp: 2, bass: 68, mid: 62, treb: 66, cab: 3 }) },
  { id: "plat", model: "acoustic", kind: "comp", color: "#1e5b8a", name: "Strum Comp", ref: "estilo Fishman Platinum Pro",
    desc: "Compressão para batida, volume sempre igual.", params: pa({ comp: 6, bass: 58, mid: 62, treb: 74 }) },
  { id: "ad2", model: "acoustic", kind: "eq", color: "#c03030", name: "Feedback Guard", ref: "estilo Boss AD-2",
    desc: "Anti-feedback no máximo para palco barulhento.", params: pa({ antifb: 8, comp: 3, bass: 50, mid: 64, treb: 64 }) },
  { id: "ahall", model: "acoustic", kind: "space", color: "#7a2f4a", name: "Wood Hall", ref: "estilo TC Hall of Fame",
    desc: "Sala grande para dedilhado e voz e violão.", params: pa({ comp: 3, bass: 62, mid: 62, treb: 68, space: 20, time: 60 }) },
  { id: "aparadi", model: "acoustic", kind: "eq", color: "#3b3f46", name: "Para Pre", ref: "estilo LR Baggs Para DI",
    desc: "Corta o médio anasalado do captador e deixa o violão mais aberto.", params: pa({ antifb: 3, comp: 2, bass: 62, mid: 52, treb: 70 }) },
  { id: "anylon", model: "acoustic", kind: "eq", color: "#b98a52", name: "Nylon Warm", ref: "estilo pré de violão de nylon",
    desc: "Grave redondo e agudo macio para bossa e MPB no nylon.", params: pa({ comp: 2, bass: 68, mid: 60, treb: 54 }) },
  { id: "abright", model: "acoustic", kind: "eq", color: "#d8dde3", name: "Bright Strum", ref: "estilo Fishman ToneDEQ",
    desc: "Agudo cristalino para batida de aço que precisa cortar a banda.", params: pa({ antifb: 3, comp: 4, bass: 56, mid: 62, treb: 80 }) },
  { id: "a12", model: "acoustic", kind: "eq", color: "#7fa7c9", name: "Twelve Sparkle", ref: "estilo violão de 12 cordas",
    desc: "Brilho e pouco grave, o som cheio e cintilante de 12 cordas.", params: pa({ antifb: 3, comp: 3, bass: 52, mid: 60, treb: 84 }) },
  { id: "afinger", model: "acoustic", kind: "comp", color: "#2f6e5a", name: "Finger Comp", ref: "estilo Keeley Compressor Plus",
    desc: "Compressão leve para fingerstyle: as notas fracas aparecem.", params: pa({ comp: 4, bass: 62, mid: 64, treb: 68 }) },
  { id: "astage", model: "acoustic", kind: "comp", color: "#8c2f2f", name: "Live Squeeze", ref: "estilo compressor de palco",
    desc: "Compressão firme e anti-microfonia alto, para tocar com banda.", params: pa({ antifb: 6, comp: 6, bass: 54, mid: 66, treb: 70 }) },
  { id: "aroom", model: "acoustic", kind: "space", color: "#9a7b56", name: "Folk Room", ref: "estilo reverb de sala pequena",
    desc: "Sala curta de madeira, deixa o violão gravado natural.", params: pa({ comp: 2, bass: 62, mid: 62, treb: 66, space: 8, time: 25 }) },
  { id: "aplate", model: "acoustic", kind: "space", color: "#4a4f8a", name: "Church Plate", ref: "estilo reverb de placa",
    desc: "Placa longa para worship e voz e violão.", params: pa({ comp: 3, bass: 60, mid: 62, treb: 70, space: 18, time: 80 }) },
];
