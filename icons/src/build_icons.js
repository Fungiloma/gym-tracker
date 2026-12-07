// Renderiza los SVG fuente a PNG cuadrados con Chromium (Playwright) y empaqueta favicon.ico (16/32/48).
// Uso: node icons/src/build_icons.js  (desde la raíz del repo, con las dependencias instaladas)
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const src = dirname(fileURLToPath(import.meta.url));
const out = join(src, '..');
const jobs = [
  ['icon.svg', 'icon-192.png', 192], ['icon.svg', 'icon-512.png', 512],
  ['icon-maskable.svg', 'icon-512-maskable.png', 512],
  ['icon.svg', 'apple-touch-icon.png', 180], ['icon.svg', 'favicon-32.png', 32],
];
const ICO_SIZES = [16, 32, 48];

async function render(browser, svgFile, n) {
  const p = await browser.newPage({ viewport: { width: n, height: n }, deviceScaleFactor: 1 });
  const svg = readFileSync(join(src, svgFile), 'utf8');
  await p.setContent(`<style>html,body{margin:0}svg{display:block;width:${n}px;height:${n}px}</style>${svg}`);
  const png = await p.screenshot({ omitBackground: false });
  await p.close();
  return png;
}

// ICO con entradas PNG: cabecera de 6 bytes, 16 por entrada y los PNG seguidos.
function ico(pngs) {
  const head = Buffer.alloc(6);
  head.writeUInt16LE(1, 2);
  head.writeUInt16LE(pngs.length, 4);
  let offset = 6 + 16 * pngs.length;
  const dir = pngs.map(([n, data]) => {
    const e = Buffer.alloc(16);
    e.writeUInt8(n, 0);
    e.writeUInt8(n, 1);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(data.length, 8);
    e.writeUInt32LE(offset, 12);
    offset += data.length;
    return e;
  });
  return Buffer.concat([head, ...dir, ...pngs.map(([, data]) => data)]);
}

const browser = await chromium.launch();
try {
  for (const [svg, file, n] of jobs) writeFileSync(join(out, file), await render(browser, svg, n));
  const pngs = [];
  for (const n of ICO_SIZES) pngs.push([n, await render(browser, 'icon.svg', n)]);
  writeFileSync(join(out, 'favicon.ico'), ico(pngs));
} finally {
  await browser.close();
}
