// node tests/share.test.mjs — código de timbre, pedal MIDI de pé, medidor de entrada e versão
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { encodePreset, decodePreset, shareMessage, PREFIX } from "../web/share.js";
import { readMsg, sigOk, sigName, resolveAction } from "../web/footctl.js";
import { levelOf } from "../web/tuner.js";
import { VERSION } from "../web/version.js";
import { STARTER } from "../web/presets.js";
import * as P from "../web/protocol.js";

// ida e volta de todos os timbres prontos, nas três versões
for (const x of STARTER) {
  const back = decodePreset(encodePreset(x));
  assert.equal(back.model, x.model);
  assert.equal(back.name, x.name);
  assert.deepEqual(back.params, P.clampParamsFor(x.params, x.model), x.name);
}
console.log("ok  ida e volta de", STARTER.length, "timbres");

const g = STARTER.find((x) => x.model === "guitar");
const code = encodePreset(g);
assert.ok(code.startsWith(PREFIX) && /^[a-z-]+:[A-Za-z0-9_-]+$/.test(code), "só caracteres que sobrevivem a uma mensagem");
assert.ok(code.length < 200, `código curto (${code.length})`);
// a mensagem inteira colada, com texto em volta e quebra de linha
assert.deepEqual(decodePreset(`olha esse som!\n${shareMessage(g)}\nabs`).params, P.clampParamsFor(g.params, "guitar"));
assert.equal(decodePreset(encodePreset({ model: "guitar", name: "Solo çã “x” 🎸", params: g.params })).name, "Solo çã “x” 🎸");
console.log("ok  mensagem colada inteira e nome com acento");

// lixo, código cortado e valores fora da faixa
assert.throws(() => decodePreset("nada aqui"), /não há um código/);
assert.throws(() => decodePreset(code.slice(0, -9)), /cortado|não é de um timbre/);
assert.throws(() => decodePreset(PREFIX + Buffer.from(JSON.stringify({ v: 2, m: 0, n: "x", p: [] })).toString("base64url")), /não é de um timbre/);
const wild = PREFIX + Buffer.from(JSON.stringify({ v: 1, m: 0, n: "<b>x</b>", p: P.PARAMS.map(() => 9999) })).toString("base64url");
const w = decodePreset(wild);
P.PARAMS.forEach((n) => assert.ok(w.params[n] <= 127 && w.params[n] >= 0, n));
assert.equal(w.params.type, 8); assert.equal(w.params.irSection, 1);
assert.throws(() => encodePreset({ model: "piano", name: "x", params: {} }), /desconhecida/);
console.log("ok  código inválido recusado e valores limitados");

// pedal MIDI
assert.deepEqual(readMsg([0xc3, 5]), { sig: "pc:5", press: true });
assert.deepEqual(readMsg([0xb0, 80, 127]), { sig: "cc:80", press: true });
assert.deepEqual(readMsg([0xb0, 80, 0]), { sig: "cc:80", press: false });
assert.deepEqual(readMsg([0x90, 60, 0]), { sig: "note:60", press: false });
assert.deepEqual(readMsg([0x80, 60, 64]), { sig: "note:60", press: false });
assert.equal(readMsg([0xf8]), null); assert.equal(readMsg([0xe0, 0, 64]), null);
assert.ok(sigOk("pc:0") && sigOk("cc:127") && !sigOk("cc:128") && !sigOk("x:1") && !sigOk(null));
assert.equal(sigName("pc:0"), "Program 1"); assert.equal(sigName("cc:80"), "CC 80"); assert.equal(sigName("bad"), "");
const scenes = [{ id: "a", midi: "" }, { id: "b", midi: "cc:20" }, { id: "c", midi: "pc:0" }];
assert.deepEqual(resolveAction("pc:1", {}, scenes), { act: "scene", id: "b" }); // sem nada aprendido: Program 2 = cena 2
assert.deepEqual(resolveAction("pc:0", {}, scenes), { act: "scene", id: "c" }); // aprendido vence a posição
assert.deepEqual(resolveAction("cc:20", {}, scenes), { act: "scene", id: "b" });
assert.deepEqual(resolveAction("cc:20", { next: "cc:20" }, scenes), { act: "next" }); // ação vence cena
assert.equal(resolveAction("pc:9", {}, scenes), null);
assert.equal(resolveAction("cc:99", { pad: "cc:1" }, scenes), null);
console.log("ok  pedal MIDI: leitura e o que cada pisada faz");

// medidor
const sine = Float32Array.from({ length: 4096 }, (_, i) => 0.5 * Math.sin(i / 10));
const l = levelOf(sine);
assert.ok(Math.abs(l.db - -6.02) < 0.1 && Math.abs(l.rms - 0.3535) < 0.01 && !l.clip);
assert.equal(levelOf(new Float32Array(64)).db, -60);
assert.ok(levelOf(Float32Array.from([0, 1, -1, 0])).clip);
console.log("ok  medidor de entrada");

const win = JSON.parse(readFileSync(new URL("../winres/winres.json", import.meta.url), "utf8"));
assert.ok(JSON.stringify(win).includes(`"ProductVersion":"${VERSION}"`), "version.js = winres.json");
console.log("ok  versão", VERSION);
