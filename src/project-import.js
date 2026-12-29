const MAX_TEXT = 1_000_000;
const MAX_TOKEN = 60_000;
export function parseProjectJson(input) {
  let text = String(input ?? '').replace(/^\uFEFF/, '').trim();
  const fence = text.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  if (fence) text = fence[1].trim();
  if (text.length > MAX_TEXT) throw new Error('El JSON es demasiado grande.');
  return JSON.parse(text);
}
export function parseProjectText(input) {
  const p = parseProjectJson(input);
  if (!p || typeof p !== 'object' || Array.isArray(p) ||
      !Array.isArray(p.characters) || !p.characters.length ||
      !Array.isArray(p.captions) || !p.captions.length ||
      !Number.isFinite(Number(p.duration))) {
    throw new Error('Faltan duración, personajes o escenas de M2.');
  }
  return p;
}
export async function decodeProjectHash(hash) {
  const token = new URLSearchParams(String(hash).replace(/^#/, '')).get('m2');
  if (!token) return null;
  if (token.length > MAX_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) throw new Error('Enlace de proyecto inválido.');
  const b64 = token.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(b64.padEnd(Math.ceil(b64.length/4)*4, '=')), c => c.charCodeAt(0));
  if (typeof DecompressionStream !== 'function') throw new Error('Este navegador no puede abrir el enlace. Usa Pegar JSON.');
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const decoder = new TextDecoder();
  let size = 0, text = '';
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > MAX_TEXT) throw new Error('Proyecto demasiado grande.');
      text += decoder.decode(value, {stream:true});
    }
    text += decoder.decode();
    return parseProjectText(text);
  } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
}
