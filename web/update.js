// Aviso de versão nova: pergunta ao GitHub qual é a última versão publicada (uma vez por dia, no máximo).
// Nada do usuário vai junto: é a mesma consulta pública que qualquer visitante da página faz.

export const RELEASES_API = "https://api.github.com/repos/lucasrmonteiro07/aurora-rig/releases/latest";
export const RELEASES_PAGE = "https://github.com/lucasrmonteiro07/aurora-rig/releases/latest";
export const CHECK_EVERY = 24 * 3600 * 1000;

/** "v1.8.0" → [1, 8, 0]; texto que não é versão → null. */
export function parseVersion(v) {
  const m = /^v?(\d+)\.(\d+)(?:\.(\d+))?$/.exec(String(v ?? "").trim());
  return m ? [+m[1], +m[2], +(m[3] ?? 0)] : null;
}

/** a é mais nova que b? */
export function newer(a, b) {
  const x = parseVersion(a), y = parseVersion(b);
  if (!x || !y) return false;
  for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
  return false;
}

/**
 * Consulta a última versão. Devolve { version, url, notes } quando há uma mais nova que `current`,
 * { upToDate: true } quando não há, e null quando o GitHub não respondeu. `fetchFn` é trocável nos testes.
 */
export async function checkLatest(current, fetchFn = fetch) {
  try {
    const r = await fetchFn(RELEASES_API, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" });
    if (!r.ok) return null;
    const j = await r.json();
    if (j?.draft || j?.prerelease) return { upToDate: true };
    const v = String(j?.tag_name ?? "").replace(/^v/, "");
    if (!parseVersion(v)) return null;
    if (!newer(v, current)) return { upToDate: true };
    const url = typeof j.html_url === "string" && j.html_url.startsWith("https://github.com/lucasrmonteiro07/aurora-rig/") ? j.html_url : RELEASES_PAGE;
    return { version: v, url, notes: typeof j.name === "string" ? j.name.slice(0, 120) : "" };
  } catch { return null; }
}
