// Turns a CSS string from the page logic into a React style object.
export function css(text) {
  const out = {};
  let depth = 0; let cur = '';
  const push = () => {
    const i = cur.indexOf(':');
    if (i > 0) { let k = cur.slice(0, i).trim(); const v = cur.slice(i + 1).trim();
      if (!k.startsWith('--')) k = k.replace(/^-webkit-/, 'Webkit-').replace(/-([a-zA-Z])/g, (m, c) => c.toUpperCase());
      out[k] = v; }
    cur = '';
  };
  for (const ch of String(text || '')) { if (ch === '(') depth++; if (ch === ')') depth--; if (ch === ';' && !depth) push(); else cur += ch; }
  push();
  return out;
}
