// Builds preview/brhma-preview.html: the shop front in one file. Run: npm run preview:html
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const at = (...p) => path.join(root, ...p);

const swap = {
  name: 'preview-swaps',
  setup(b) {
    b.onResolve({ filter: /(^\.\/client$|components\/store\/client$)/ }, () => ({ path: at('preview/demo-client.js') }));
    b.onResolve({ filter: /^next\/navigation$/ }, () => ({ path: at('preview/next-navigation.js') }));
    b.onLoad({ filter: /\.css$/ }, () => ({ contents: '', loader: 'js' }));
  },
};
const js = (await build({
  entryPoints: [at('preview/main.jsx')], bundle: true, minify: true, write: false, format: 'iife', jsx: 'automatic',
  alias: { '@': root }, plugins: [swap], loader: { '.js': 'jsx' }, define: { 'process.env.NODE_ENV': '"production"' }, legalComments: 'none',
})).outputFiles[0].text;

// Photos are shrunk and stored inside the file. The name after "#" keeps cropping rules working.
const photos = JSON.parse(execFileSync('python3', ['-I', '-c', `
import base64, io, json, os, sys
from PIL import Image
out = {}
for folder, width, quality in (('products', 900, 72), ('banners', 1600, 76)):
    for f in sorted(os.listdir(os.path.join(sys.argv[1], folder))):
        if f.endswith('.jpg'):
            im = Image.open(os.path.join(sys.argv[1], folder, f)).convert('RGB')
            w = min(width, im.width)
            im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
            b = io.BytesIO(); im.save(b, 'WEBP', quality=quality, method=6)
            out['/' + folder + '/' + f] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode() + '#/' + f
print(json.dumps(out))
`, at('public')], { maxBuffer: 1 << 28 }).toString());

const fontDir = at('node_modules/@fontsource/poppins/files');
const ranges = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2122,U+2190-2193,U+2212', 'latin-ext': 'U+0100-02BA,U+20A0-20C0,U+2C60-2C7F', devanagari: 'U+0900-097F,U+1CD0-1CF9,U+200C-200D,U+20A8,U+20B9,U+25CC,U+A830-A839,U+A8E0-A8FF' };
const have = new Set(readdirSync(fontDir));
const fonts = [200, 300, 400, 500, 600, 900].flatMap((w) => Object.entries(ranges).map(([set, range]) => {
  const f = `poppins-${set}-${w}-normal.woff2`;
  return have.has(f) ? `@font-face{font-family:'Poppins';font-style:normal;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${readFileSync(path.join(fontDir, f)).toString('base64')}) format('woff2');unicode-range:${range}}` : '';
})).join('\n');

const css = ['app/theme.css', 'components/pages/site.css', 'components/store/store.css'].map((f) => readFileSync(at(f), 'utf8')).join('\n')
  + '\n.s-checkout .s-body::before,.s-checkpage .s-form::before{content:"Preview only. No real order, payment or WhatsApp message.";display:block;margin:0 0 12px;padding:8px 14px;border-radius:12px;background:#FFF1C9;color:#4A3500;font-size:12px}.p-note{padding:10px 14px;border-radius:12px;background:#FFF1C9;color:#4A3500;font-size:13px}';

const safe = (s) => s.replace(/<\/(script|style)/gi, '<\\/$1');
const html = `<!DOCTYPE html>
<html lang="en-IN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>BRHMA preview</title>
<style>${fonts}\n${safe(css)}</style></head>
<body><div id="root"></div>
<noscript>Open this file in Chrome or Safari to see the preview.</noscript>
<script>window.__PHOTOS=${JSON.stringify(photos)}</script>
<script>${safe(js)}</script>
</body></html>`;
writeFileSync(at('preview/brhma-preview.html'), html);
console.log('brhma-preview.html', (html.length / 1e6).toFixed(1), 'MB');
