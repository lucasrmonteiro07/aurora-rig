// Repertório do Palco: cada música tem as suas cenas (timbres), o andamento, o compasso e o tom.
// Antes da 1.8 o Palco tinha uma lista só de cenas: ela vira a primeira música, sem perder nada.

export const SONG_MAX = 60;
export const SCENE_MAX = 12;
export const BPM_MIN = 30, BPM_MAX = 250;
export const METERS = ["2/4", "3/4", "4/4", "5/4", "6/8", "7/8"];

const cleanId = (v, fb) => String(v ?? "").replace(/[^a-z0-9]/gi, "").slice(0, 16) || fb;
const bpmOf = (v) => (Number.isFinite(v) && v >= BPM_MIN && v <= BPM_MAX ? Math.round(v) : null);
const keyOf = (v) => (Number.isInteger(v) && v >= 0 && v <= 11 ? v : null);

/**
 * Limpa o que veio do armazenamento ou de arquivo e devolve { songs, cur, next, prev, songNext, songPrev }.
 * cleanScenes(lista) limpa as cenas de uma música (ids, teclas, valores) e é dado pelo app.
 * okKey(código) diz se uma tecla serve. Ids de música e de cena ficam únicos no repertório inteiro.
 */
export function normalizeStage(raw, cleanScenes, okKey = () => true) {
  const s = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  let list = Array.isArray(s.songs) ? s.songs : Array.isArray(s.scenes) ? [{ id: "s1", name: "Meu palco", scenes: s.scenes }] : [];
  list = list.filter((x) => x && typeof x === "object").slice(0, SONG_MAX);
  const seen = new Set(), sceneSeen = new Set();
  const songs = list.map((x, i) => {
    let id = cleanId(x.id, `s${i + 1}`);
    while (seen.has(id)) id += "x";
    seen.add(id);
    const scenes = cleanScenes(Array.isArray(x.scenes) ? x.scenes : []).slice(0, SCENE_MAX);
    for (const sc of scenes) { while (sceneSeen.has(sc.id)) sc.id += "y"; sceneSeen.add(sc.id); }
    return {
      id,
      name: (typeof x.name === "string" && x.name.trim() ? x.name.trim() : `Música ${i + 1}`).slice(0, 50),
      bpm: bpmOf(x.bpm),
      meter: METERS.includes(x.meter) ? x.meter : null,
      key: keyOf(x.key),
      scenes,
    };
  });
  if (!songs.length) songs.push({ id: "s1", name: "Meu palco", bpm: null, meter: null, key: null, scenes: [] });
  const k = (v, d) => (v === "" ? "" : typeof v === "string" && okKey(v) ? v : d);
  return {
    songs,
    cur: songs.some((x) => x.id === s.cur) ? s.cur : songs[0].id,
    next: k(s.next, "PageDown"),
    prev: k(s.prev, "PageUp"),
    songNext: k(s.songNext, ""),
    songPrev: k(s.songPrev, ""),
  };
}

/** A música vizinha (dir = 1 próxima, -1 anterior), dando a volta no fim da lista. */
export function songStep(songs, cur, dir) {
  if (!songs.length) return null;
  const i = songs.findIndex((x) => x.id === cur);
  if (i < 0) return songs[0];
  return songs[(i + dir + songs.length) % songs.length];
}

/** Texto curto de uma música: "92 BPM · 6/8 · Ré". */
export function songInfo(x, keyNames) {
  return [x.bpm ? `${x.bpm} BPM` : "", x.meter || "", x.key !== null && x.key !== undefined ? keyNames[x.key] : ""].filter(Boolean).join(" · ");
}
