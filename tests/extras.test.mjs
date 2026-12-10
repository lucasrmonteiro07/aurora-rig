// node tests/extras.test.mjs — repertório, versão nova, delay no andamento, captura de IR, "quero este som" e looper
import assert from "node:assert/strict";
import { normalizeStage, songStep, songInfo } from "../web/setlist.js";
import { newer, parseVersion, checkLatest } from "../web/update.js";
import { noteMs, fitPoints, stepFor, rangeMs } from "../web/delaysync.js";
import { makeSweep, deconvolve } from "../web/capture.js";
import { analyze, suggest, balanceOf, driveOf } from "../web/match.js";
import { loopSeconds, mixLayers } from "../web/looper.js";
import { CABS, makeIr } from "../web/cablib.js";
import * as IR from "../web/ir.js";
import * as P from "../web/protocol.js";
import { KEY_NAMES } from "../web/pad.js";

// ---- repertório
const cleanScenes = (l) => l.filter((x) => x && x.params).map((x, i) => ({ id: String(x.id || `c${i}`), name: x.name, params: x.params, key: x.key || "" }));
{
  const old = { scenes: [{ id: "a", name: "Intro", params: {} }, { id: "b", name: "Solo", params: {} }], next: "KeyN", prev: "" };
  const st = normalizeStage(old, cleanScenes);
  assert.equal(st.songs.length, 1, "o palco antigo vira uma música");
  assert.equal(st.songs[0].scenes.length, 2);
  assert.equal(st.next, "KeyN");
  assert.equal(st.prev, "", "sem tecla continua sem tecla");
  assert.equal(st.songNext, "", "música sem tecla por padrão");
  assert.equal(st.cur, st.songs[0].id);
}
{
  const st = normalizeStage({ songs: [
    { id: "x", name: "Oceans", bpm: 64.4, meter: "6/8", key: 2, scenes: [{ id: "c0", name: "A", params: {} }] },
    { id: "x", name: "  ", bpm: 999, meter: "9/8", key: 14, scenes: [{ id: "c0", name: "B", params: {} }] },
  ], cur: "nada" }, cleanScenes);
  assert.equal(st.songs[0].bpm, 64);
  assert.equal(st.songs[1].id, "xx", "ids de música únicos");
  assert.equal(st.songs[1].name, "Música 2");
  assert.equal(st.songs[1].bpm, null);
  assert.equal(st.songs[1].meter, null);
  assert.equal(st.songs[1].key, null);
  assert.notEqual(st.songs[0].scenes[0].id, st.songs[1].scenes[0].id, "ids de cena únicos no repertório");
  assert.equal(st.cur, "x");
  assert.equal(songStep(st.songs, "x", 1).id, "xx");
  assert.equal(songStep(st.songs, "x", -1).id, "xx");
  assert.equal(songInfo(st.songs[0], KEY_NAMES), "64 BPM · 6/8 · Ré");
  assert.equal(normalizeStage(null, cleanScenes).songs.length, 1, "vazio ganha uma música");
}
console.log("ok  repertório");

// ---- versão nova
assert.deepEqual(parseVersion("v1.10.2"), [1, 10, 2]);
assert.equal(parseVersion("abc"), null);
assert.ok(newer("1.10.0", "1.9.9"));
assert.ok(!newer("1.7.0", "1.7.0"));
assert.ok(!newer("1.6.9", "1.7.0"));
assert.ok(newer("v2.0", "1.99.99"));
{
  const fake = (body, ok = true) => async () => ({ ok, json: async () => body });
  assert.deepEqual(await checkLatest("1.7.0", fake({ tag_name: "v1.8.0", html_url: "https://github.com/lucasrmonteiro07/aurora-rig/releases/tag/v1.8.0", name: "v1.8.0" })), { version: "1.8.0", url: "https://github.com/lucasrmonteiro07/aurora-rig/releases/tag/v1.8.0", notes: "v1.8.0" });
  assert.deepEqual(await checkLatest("1.8.0", fake({ tag_name: "v1.8.0" })), { upToDate: true });
  assert.deepEqual(await checkLatest("1.7.0", fake({ tag_name: "v1.9.0", prerelease: true })), { upToDate: true });
  assert.equal(await checkLatest("1.7.0", fake({}, false)), null, "GitHub fora do ar");
  assert.equal((await checkLatest("1.7.0", fake({ tag_name: "v1.9.0", html_url: "https://evil.example/x" }))).url, "https://github.com/lucasrmonteiro07/aurora-rig/releases/latest", "link só do GitHub");
  assert.equal(await checkLatest("1.7.0", async () => { throw new Error("offline"); }), null);
}
console.log("ok  versão nova");

// ---- delay no andamento
assert.equal(noteMs(120, "1/4"), 500);
assert.equal(noteMs(120, "1/8."), 375);
{
  const fit = fitPoints([{ step: 10, ms: 330 }, { step: 20, ms: 630 }]); // reta de mentira: 30 ms por passo + 30
  assert.ok(Math.abs(fit.a - 30) < 1e-9 && Math.abs(fit.b - 30) < 1e-9);
  assert.equal(stepFor(500, fit), 16);
  assert.equal(stepFor(5000, fit), null, "fora da faixa do pedal");
  assert.deepEqual(rangeMs(fit), [30, 960]);
  assert.equal(fitPoints([{ step: 10, ms: 300 }]), null, "um ponto só não basta");
  assert.equal(fitPoints([{ step: 10, ms: 300 }, { step: 20, ms: 200 }]), null, "TIME maior não pode dar eco menor");
}
console.log("ok  delay no andamento");

// ---- captura de IR: um gabinete conhecido, tocado pelo sweep e gravado com ruído, tem de voltar igual
{
  const sr = 48000, sweep = makeSweep(sr, { seconds: 1.5 });
  const cab = makeIr(CABS.find((c) => c.model === "guitar").curve);
  const delay = 1234, rec = new Float32Array(sweep.length + delay + sr);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  for (let i = 0; i < sweep.length; i++) for (let k = 0; k < cab.length; k++) if (i + k < sweep.length + cab.length) rec[delay + i + k] += sweep[i] * cab[k] * 0.05;
  for (let i = 0; i < rec.length; i++) rec[i] += rnd() * 1e-4;
  const r = deconvolve(rec, sweep, sr, { ms: 20 });
  assert.ok(r.snrDb > 40, `SNR ${r.snrDb.toFixed(1)} dB`);
  assert.ok(Math.abs(r.peakAt - delay) < 60, "acha o atraso da caixa");
  // mesma resposta em frequência (formato), comparando o equilíbrio de bandas
  const prep = IR.prepareIr({ samples: r.ir, sampleRate: sr, channels: 1 }, { minPhase: true });
  const b1 = balanceOf(IR.response(prep.samples, 48)), b0 = balanceOf(IR.response(cab, 48));
  b1.forEach((v, i) => assert.ok(Math.abs(v - b0[i]) < 2, `banda ${i}: ${v.toFixed(1)} × ${b0[i].toFixed(1)} dB`));
  assert.ok(!r.clipped);
}
console.log("ok  captura de IR (sweep + deconvolução)");

// ---- "quero este som": ruído rosa passado por um gabinete tem de achar o mesmo gabinete
{
  const sr = 48000, n = sr * 3;
  let seed = 3; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  let b0 = 0, b1 = 0, b2 = 0;
  const pink = new Float32Array(n);
  for (let i = 0; i < n; i++) { const w = rnd(); b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; pink[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
  const list = CABS.filter((c) => c.model === "guitar");
  const target = list[7], ir = makeIr(target.curve);
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < ir.length && k <= i; k++) s += pink[i - k] * ir[k]; x[i] = s; }
  const a = analyze(x, sr);
  const cabs = list.map((c, i) => ({ cab: i + 1, name: c.name, balance: balanceOf(IR.response(makeIr(c.curve), 48)) }));
  const s = suggest("guitar", a, cabs, { amps: P.MODELS.guitar.amps, max: { gain: 7, tone: 15 }, current: { type: 0 } });
  assert.equal(s.name, target.name, `achou ${s.name}`);
  assert.ok(s.params.tone >= 0 && s.params.tone <= 15);
  assert.equal(driveOf(5), "distorcido");
  assert.equal(driveOf(14), "limpo");
  const sb = suggest("bass", a, cabs, { max: P.MODELS.bass.max });
  for (const k of ["modulation", "tone", "gain", "type"]) assert.ok(sb.params[k] >= 0 && sb.params[k] <= 127, k);
  const sa = suggest("acoustic", a, cabs, { max: P.MODELS.acoustic.max });
  for (const k of ["tone", "gain", "type"]) assert.ok(sa.params[k] >= 0 && sa.params[k] <= 127, k);
  assert.throws(() => analyze(new Float32Array(100), sr), /curto/);
}
console.log("ok  quero este som");

// ---- looper
assert.equal(loopSeconds(120, 4, 2), 4);
{
  const m = mixLayers([{ data: Float32Array.from([0.5, 0.5]) }, { data: Float32Array.from([0.6, -0.1]), gain: 1 }, { data: Float32Array.from([1, 1]), muted: true }], 2);
  assert.ok(m[0] < 1 && m[0] > 0.8, "limitador suave");
  assert.ok(Math.abs(m[1] - 0.4) < 1e-6);
}
console.log("ok  looper");

// ---- revisão de 10/12/2026
import { readFileSync, readdirSync } from "node:fs";
import { decodePreset, PREFIX } from "../web/share.js";
import { Metronome } from "../web/metronome.js";
{ // limitador do looper: pico maior nunca sai mais baixo, e nada passa de 1
  let prev = 0;
  for (let v = 0; v <= 3; v += 0.01) {
    const o = mixLayers([{ data: Float32Array.from([v]) }], 1)[0];
    assert.ok(o >= prev - 1e-7 && o <= 1, `limitador sobe sem degrau (${v.toFixed(2)} → ${o})`);
    prev = o;
  }
  assert.ok(Math.abs(mixLayers([{ data: Float32Array.from([-2]) }], 1)[0] + mixLayers([{ data: Float32Array.from([2]) }], 1)[0]) < 1e-7, "simétrico");
}
{ // código de timbre com versão que não existe
  const code = (m) => PREFIX + Buffer.from(JSON.stringify({ v: 1, m, n: "x", p: P.PARAMS.map(() => 1) })).toString("base64url");
  for (const m of ["length", "constructor", 1.5, -1, 3]) assert.throws(() => decodePreset(code(m)), `m=${m} recusado`);
  assert.equal(decodePreset(code(1)).model, "bass");
}
{ // metrônomo atrasado: não toca no passado e mantém a grade
  const played = [];
  const m = new Metronome();
  m.ctx = { currentTime: 10.1 }; m.running = true; m.bpm = 120; m.next = 9.2; m.beat = 0; m.meter = "4/4";
  m.play = (t) => played.push(t); m.visual = [];
  m.tick();
  assert.ok(played.length && played.every((t) => t >= 10.1), "nenhum clique no passado");
  assert.ok(played.every((t) => Math.abs(((t - 9.2) / 0.5) - Math.round((t - 9.2) / 0.5)) < 1e-9), "mesma grade");
  m.visual.forEach(clearTimeout);
}
{ // service worker: todo arquivo do app está na lista para abrir sem internet
  const sw = readFileSync(new URL("../web/sw.js", import.meta.url), "utf8");
  const list = JSON.parse(sw.match(/const FILES = (\[[\s\S]*?\]);/)[1].replace(/,\s*\]$/, "]"));
  const web = new URL("../web/", import.meta.url);
  const want = [...readdirSync(web).filter((f) => /\.(js|css|html|png|svg|webmanifest)$/.test(f) && f !== "sw.js"), ...readdirSync(new URL("i18n/", web)).map((f) => `i18n/${f}`)];
  assert.deepEqual(want.filter((f) => !list.includes(f)), [], "arquivos fora da lista do service worker");
}
{ // IR: WAV longo é cortado antes de reamostrar; fase mínima não gera NaN
  const long = new Float32Array(44100 * 20); long[100] = 1; long[200] = -0.5;
  const t0 = Date.now();
  const r = IR.prepareIr({ samples: long, sampleRate: 44100, channels: 1 }, { minPhase: true });
  assert.ok(Date.now() - t0 < 4000, "WAV de 20 s não trava");
  assert.ok(r.samples.every(Number.isFinite));
  assert.equal(r.lengthMs, 20000, "a duração informada é a do arquivo");
  const lp = new DataView(IR.livePayload([NaN, 99, -99], 7).buffer);
  assert.equal(lp.getFloat32(0, true), 0.5); assert.equal(lp.getFloat32(4, true), 0); assert.equal(lp.getFloat32(8, true), 4); assert.equal(lp.getFloat32(12, true), -4);
}
console.log("ok  revisão (limitador, código, metrônomo, offline, IR)");
