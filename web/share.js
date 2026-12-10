// Código de um timbre para mandar por mensagem (WhatsApp, e-mail, fórum): "aurora-rig:" + base64url
// de um JSON curto com a versão do pedal, o nome e os 13 valores. Quem recebe cola na Biblioteca.
import * as P from "./protocol.js";

export const PREFIX = "aurora-rig:";
const MODELS = ["guitar", "bass", "acoustic"];

const toB64u = (s) => {
  let bin = "";
  for (const b of new TextEncoder().encode(s)) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const fromB64u = (s) => {
  const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));
  return new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function encodePreset({ model, name, params }) {
  const m = MODELS.indexOf(model);
  if (m < 0) throw new Error("versão do pedal desconhecida");
  const p = P.clampParamsFor(params, model);
  return PREFIX + toB64u(JSON.stringify({ v: 1, m, n: String(name ?? "").trim().slice(0, 80), p: P.PARAMS.map((k) => p[k]) }));
}

/** Acha o código dentro de qualquer texto colado (a mensagem inteira serve) e devolve o timbre, já nos limites da versão. */
export function decodePreset(text) {
  const hit = String(text ?? "").match(/aurora-rig:([A-Za-z0-9_-]{8,4000})/);
  if (!hit) throw new Error("não há um código do Aurora RIG nesse texto");
  let d;
  try { d = JSON.parse(fromB64u(hit[1])); } catch { throw new Error("o código está cortado ou foi alterado"); }
  if (d?.v !== 1 || !Number.isInteger(d.m) || !MODELS[d.m] || !Array.isArray(d.p) || d.p.length !== P.PARAMS.length || !d.p.every((x) => Number.isInteger(x))) {
    throw new Error("o código não é de um timbre que esta versão do app entenda");
  }
  const model = MODELS[d.m];
  const params = P.clampParamsFor(Object.fromEntries(P.PARAMS.map((k, i) => [k, d.p[i]])), model);
  const name = String(d.n ?? "").replace(/[\u0000-\u001f]/g, "").trim().slice(0, 80) || "Timbre recebido";
  return { model, name, params };
}

/** A mensagem pronta para colar numa conversa. */
export function shareMessage(x) {
  const M = P.MODELS[x.model];
  return `Timbre “${String(x.name).trim() || "sem nome"}” para a ${M.name} (${M.label}).\nNo Aurora RIG: Biblioteca → Colar código.\n${encodePreset(x)}`;
}
