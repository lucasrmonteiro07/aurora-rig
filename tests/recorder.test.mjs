// Gravador: WAV de 16 bits e corte de silêncio (a parte que não depende do navegador).
import assert from "node:assert/strict";
import { wavFromChannels, trimBuffer } from "../web/recorder.js";

const sr = 48000;
const L = new Float32Array(sr), R = new Float32Array(sr);
for (let i = 12000; i < 36000; i++) { L[i] = 0.5 * Math.sin(i / 10); R[i] = -L[i]; }
const [tl, tr] = trimBuffer([L, R], sr);
assert.ok(Math.abs(tl.length - (24000 + 2 * 2400)) < 30, `corta o silêncio deixando 50 ms (${tl.length})`);
assert.equal(tl.length, tr.length);

const w = wavFromChannels([tl, tr], sr);
const v = new DataView(w.buffer);
assert.equal(String.fromCharCode(...w.subarray(0, 4)), "RIFF");
assert.equal(v.getUint16(22, true), 2);
assert.equal(v.getUint32(24, true), sr);
assert.equal(v.getUint32(40, true), tl.length * 4);
assert.equal(w.length, 44 + tl.length * 4);
const i = 2400 + 100; // dentro do som
assert.ok(Math.abs(v.getInt16(44 + i * 4, true) / 32767 - tl[i]) < 1e-3);
assert.ok(Math.abs(v.getInt16(46 + i * 4, true) / 32768 - tr[i]) < 1e-3);
assert.equal(trimBuffer([new Float32Array(10)], sr)[0].length, 10, "silêncio total fica como está");
console.log("ok — gravador: WAV estéreo de 16 bits e corte de silêncio");
