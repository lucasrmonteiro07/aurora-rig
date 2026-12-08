// IR dos gabinetes: formato do setor, bloco ao vivo, WAV e reamostragem (sem arquivos externos).
import assert from "node:assert/strict";
import * as IR from "../web/ir.js";
import { decodeEnvelope } from "../web/protocol.js";

// endereços: gabinete 1 = 0x69000, gabinete 8 = 0x70000
assert.equal(IR.irAddress(1), 0x69000);
assert.equal(IR.irAddress(8), 0x70000);
assert.throws(() => IR.irAddress(0));
assert.throws(() => IR.irAddress(9));

// setor: 4 bytes de presença + float32 volume + 512 float32, resto em zero
const imp = new Float32Array(512).map((_, i) => Math.exp(-i / 40) * Math.cos(i / 3));
const rebuilt = IR.buildSector(imp, { presence: [1, 0, 0, 0], volume: 0.5 });
assert.equal(rebuilt.length, 4096);
const dv = new DataView(rebuilt.buffer);
assert.deepEqual(Array.from(rebuilt.subarray(0, 4)), [1, 0, 0, 0]);
assert.equal(dv.getFloat32(4, true), 0.5);
assert.equal(dv.getFloat32(8, true), Math.fround(imp[0]));
assert.equal(dv.getFloat32(8 + 511 * 4, true), Math.fround(imp[511]));
assert.ok(rebuilt.subarray(IR.IR_PAYLOAD).every((b) => b === 0), "resto do setor em zero (nunca 0xFF)");
const parsed = IR.parseSector(rebuilt);
assert.equal(parsed.volume, 0.5);
assert.deepEqual(parsed.presence, [1, 0, 0, 0]);
assert.equal(parsed.bad, 0);
assert.ok(IR.sameBytes(IR.buildSector(parsed.samples, parsed), rebuilt), "ler e remontar dá os mesmos bytes");

// RAM: o bloco ao vivo é o setor sem os 4 bytes de presença
assert.ok(IR.sameBytes(IR.livePayload(parsed.samples, parsed.volume), rebuilt.subarray(4, IR.IR_PAYLOAD)), "bloco ao vivo = volume + amostras");

// pedidos: erase e register no envelope certo
const er = decodeEnvelope(IR.eraseRequest(0, 0x70000));
assert.equal(er.type, 0x21); assert.deepEqual(Array.from(er.content), [0, 0x00, 0x00, 0x07, 0x00]); assert.ok(er.checksumValid);
const rg = decodeEnvelope(IR.registerRequest(4, 0x768, 2052));
assert.equal(rg.type, 0x24); assert.deepEqual(Array.from(rg.content), [4, 0x68, 0x07, 0, 0, 0x04, 0x08, 0, 0]);

// WAV → 512 amostras a 48 kHz com pico 1,0
const dec = IR.decodeWav(IR.encodeWav(imp));
assert.equal(dec.sampleRate, 48000);
const prep = IR.prepareIr(dec);
assert.equal(prep.samples.length, 512);
assert.ok(Math.abs(Math.max(...prep.samples.map(Math.abs)) - 1) < 1e-6);

// reamostragem: 1 s de 96 kHz estéreo vira 512 pontos, cortado com final suave
const n = 96000, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
const asc = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
asc(0, "RIFF"); v.setUint32(4, 36 + n * 4, true); asc(8, "WAVE"); asc(12, "fmt "); v.setUint32(16, 16, true);
v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 96000, true); v.setUint32(28, 96000 * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
asc(36, "data"); v.setUint32(40, n * 2 * 2, true);
for (let i = 0; i < n / 2; i++) { const s = Math.round(Math.exp(-i / 300) * 20000); v.setInt16(44 + i * 4, s, true); v.setInt16(46 + i * 4, s, true); }
const p2 = IR.prepareIr(IR.decodeWav(new Uint8Array(buf)));
assert.equal(p2.cut, true);
assert.equal(p2.channels, 2);
assert.ok(Math.abs(p2.samples[511]) < 1e-3, "final suave");
assert.ok(p2.keptPct > 80 && p2.keptPct <= 100);

// WAV de saída lê de volta igual
const back = IR.decodeWav(IR.encodeWav(parsed.samples));
assert.ok(back.samples.every((s, i) => s === parsed.samples[i]));

// base64 ida e volta
assert.ok(IR.sameBytes(IR.fromB64(IR.toB64(rebuilt)), rebuilt));

assert.throws(() => IR.decodeWav(new Uint8Array(60)), /WAV/);
console.log("ok — IR: setor, bloco ao vivo, WAV, reamostragem e corte conferidos");

// ---- revisão de 07/12: WAV com NaN/Inf, IR pouco maior que 512 e cabeçalho com lixo
{
  const IRm = await import("../web/ir.js");
  const s = new Float32Array(600); s[0] = 1; s[3] = NaN; s[5] = Infinity; s[519] = 0.5;
  const wav = IRm.encodeWav(s.subarray(0, 520));
  const dec = IRm.decodeWav(wav);
  if (!dec.samples.every(Number.isFinite)) throw new Error("NaN/Inf passaram pelo decodeWav");
  const prep = IRm.prepareIr(dec);
  if (!prep.samples.every(Number.isFinite)) throw new Error("prepareIr devolveu NaN");
  if (!prep.cut) throw new Error("IR de 520 amostras deveria ser marcada como cortada");
  if (Math.abs(prep.samples[511]) > 1e-6) throw new Error("corte sem suavização");
  let threw = false; try { IRm.buildSector(new Float32Array(512).fill(NaN)); } catch { threw = true; }
  if (!threw) throw new Error("buildSector aceitou NaN");
  const lixo = new Uint8Array(4096).fill(0x7f); lixo.set([9, 9, 9, 9], 0);
  const ps = IRm.parseSector(lixo);
  if (ps.volume !== 0.5 || ps.presence.join() !== "1,0,0,0") throw new Error("cabeçalho com lixo foi aceito");
  console.log("ok — IR: NaN/Inf, corte de IR pouco maior e cabeçalho com lixo");
}

// fase mínima, silêncio no início, reamostragem e canal
{
  const sr = 48000, n = 4800; // IR longa (100 ms) com o pico atrasado: a fase linear perde energia no corte
  const x = new Float32Array(n);
  for (let i = 0; i < n; i++) { const t = i - 300; x[i] = t < 0 ? 0 : Math.exp(-t / 1200) * Math.sin(t / 7); }
  const lin = IR.prepareIr({ samples: x, sampleRate: sr, channels: 1 }, { trimSilence: false });
  const mp = IR.prepareIr({ samples: x, sampleRate: sr, channels: 1 }, { trimSilence: false, minPhase: true });
  assert.ok(mp.keptPct > lin.keptPct, `fase mínima deveria guardar mais energia (${mp.keptPct} vs ${lin.keptPct})`);
  assert.equal(mp.keptLinear, lin.keptPct);
  const trimmed = IR.prepareIr({ samples: x, sampleRate: sr, channels: 1 });
  assert.ok(trimmed.trimmedMs > 6 && trimmed.trimmedMs < 6.4, `silêncio cortado: ${trimmed.trimmedMs} ms`);
  assert.ok(trimmed.samples.every(Number.isFinite) && mp.samples.every(Number.isFinite));

  // seno de 1 kHz a 44,1 kHz continua 1 kHz a 48 kHz, com a mesma amplitude
  const s44 = new Float32Array(4410).map((_, i) => 0.5 * Math.sin((2 * Math.PI * 1000 * i) / 44100));
  const r = IR.resample(s44, 44100);
  assert.ok(Math.abs(r.length - 4800) <= 1);
  let err = 0;
  for (let i = 200; i < 4600; i++) err = Math.max(err, Math.abs(r[i] - 0.5 * Math.sin((2 * Math.PI * 1000 * i) / 48000)));
  assert.ok(err < 0.01, `reamostragem distorceu o seno (erro ${err})`);

  // WAV estéreo: canal esquerdo, direito ou misturado
  const L = new Float32Array(64).fill(0.25), R = new Float32Array(64).fill(-0.75);
  const pcm = new Uint8Array(44 + 64 * 4);
  const v = new DataView(pcm.buffer);
  const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  w(0, "RIFF"); v.setUint32(4, 36 + 256, true); w(8, "WAVE"); w(12, "fmt "); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, 48000, true); v.setUint32(28, 48000 * 4, true);
  v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, "data"); v.setUint32(40, 256, true);
  for (let i = 0; i < 64; i++) { v.setInt16(44 + i * 4, L[i] * 32767, true); v.setInt16(46 + i * 4, R[i] * 32767, true); }
  const near = (a, b) => Math.abs(a - b) < 1e-3;
  assert.ok(near(IR.decodeWav(pcm, { channel: "left" }).samples[10], 0.25));
  assert.ok(near(IR.decodeWav(pcm, { channel: "right" }).samples[10], -0.75));
  assert.ok(near(IR.decodeWav(pcm).samples[10], -0.25));
  assert.equal(IR.decodeWav(pcm).channels, 2);

  // cauda FF: só os 2056 bytes vão para o pedal; cauda zero: o setor inteiro
  const ff = IR.buildSector(new Float32Array(512).fill(0.1), { presence: [1, 0, 0, 0], tail: 0xff });
  assert.equal(IR.writeLength(ff), 2056);
  assert.equal(IR.tailOf(ff), 0xff);
  assert.equal(IR.tailOf(IR.buildSector(new Float32Array(512).fill(0.1))), 0);
  console.log("ok — IR: fase mínima, silêncio, reamostragem, canais e cauda");
}

{ // microfone: centro mais brilhante, borda mais escura, mesma energia; ambiente soma reflexões
  const ir = new Float32Array(512);
  let seed = 1; // ruído com decaimento: espectro largo, como um gabinete
  for (let i = 0; i < 512; i++) { seed = (seed * 16807) % 2147483647; ir[i] = Math.exp(-i / 30) * ((seed / 2147483647) * 2 - 1); }
  const tilt = (s) => { const p = IR.response(s, 64), m = (a) => a.reduce((t, x) => t + x.db, 0) / a.length; return m(p.filter((x) => x.f > 5000)) - m(p.filter((x) => x.f < 800)); };
  const energy = (s) => s.reduce((a, x) => a + x * x, 0);
  const same = IR.micShape(ir, { pos: 50, room: 0 });
  assert.ok(same.every((x, i) => Math.abs(x - ir[i]) < 1e-4), "no meio e seco fica como veio");
  const center = IR.micShape(ir, { pos: 0 }), edge = IR.micShape(ir, { pos: 100 });
  assert.ok(tilt(center) > tilt(same) + 3 && tilt(edge) < tilt(same) - 8, "centro brilha, borda escurece");
  for (const s of [center, edge, IR.micShape(ir, { room: 100 })]) {
    assert.equal(s.length, 512);
    assert.ok(s.every(Number.isFinite) && Math.max(...s.map(Math.abs)) <= 1 + 1e-6);
    assert.ok(Math.abs(energy(s) / energy(ir) - 1) < 0.05 || Math.max(...s.map(Math.abs)) >= 0.999, "mesma energia (ou pico limitado)");
  }
  const roomy = IR.micShape(ir, { room: 100 });
  assert.ok(roomy.some((x, i) => i > 90 && Math.abs(x - ir[i]) > 1e-3), "ambiente soma reflexões depois de ~1,9 ms");
  console.log("ok — microfone: posição no cone e ambiente");
}
