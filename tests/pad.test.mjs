import assert from "node:assert/strict";
import { padNotes, midiHz, cutoffFor, hallImpulse, KEYS, CHORDS, SOUNDS, DEFAULTS } from "../web/pad.js";

const near = (a, b, tol = 0.01) => Math.abs(a - b) <= tol * b;

// Lá: tônica do sub em Lá1 (55 Hz), acorde aberto em Lá2, Mi3, Lá3, Mi4
const a = padNotes(9, "aberto");
assert.equal(a.length, CHORDS.aberto.notes.length + 1);
assert.ok(near(a.at(-1), 55), `sub de Lá: ${a.at(-1)}`);
assert.ok(near(a[0], 110) && near(a[1], 164.81) && near(a[2], 220) && near(a[3], 329.63));
// Sol#: ainda grave (Sol#2 no sub), sem pular para a oitava de cima
assert.ok(near(padNotes(8).at(-1), 103.83), `sub de Sol#: ${padNotes(8).at(-1)}`);
// todos os tons ficam na mesma faixa: sub entre Lá1 e Sol#2
for (let k = 0; k < 12; k++) {
  const sub = padNotes(k).at(-1);
  assert.ok(sub >= 54.9 && sub <= 104, `${KEYS[k]}: sub ${sub}`);
}
// maior e menor: a terça certa
const C = padNotes(0, "maior"), Cm = padNotes(0, "menor");
assert.ok(C.some((f) => near(f, midiHz(36 + 12 + 16))) && Cm.some((f) => near(f, midiHz(36 + 12 + 15))));
// tom fora da faixa dá a volta (13 = C#) e acorde desconhecido vira aberto
assert.deepEqual(padNotes(13), padNotes(1));
assert.deepEqual(padNotes(0, "xyz"), padNotes(0, "aberto"));

// brilho: sobe com o knob, preso entre 180 Hz e 12 kHz
for (const s of Object.keys(SOUNDS)) {
  assert.ok(cutoffFor(s, 0) < cutoffFor(s, 50) && cutoffFor(s, 50) < cutoffFor(s, 100));
  assert.ok(cutoffFor(s, 0) >= 180 && cutoffFor(s, 100) <= 12000);
}
assert.ok(DEFAULTS.key >= 0 && SOUNDS[DEFAULTS.sound] && CHORDS[DEFAULTS.chord]);

// reverb: estéreo, decai, canais diferentes, sem NaN
const ir = hallImpulse(8000, 3);
assert.equal(ir.length, 2);
const rms = (x, a0, b0) => Math.sqrt(x.slice(a0, b0).reduce((s, v) => s + v * v, 0) / (b0 - a0));
assert.ok(rms(ir[0], 200, 2200) > rms(ir[0], 20000, 22000) * 10, "cauda decai");
assert.ok(ir[0].every(Number.isFinite) && ir[0].some((v, i) => v !== ir[1][i]));

console.log("ok — pad: notas por tom, terças, brilho e reverb");
