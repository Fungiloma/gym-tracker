// Sistema de diseño: lee los tokens de css/app.css y comprueba contrastes WCAG 2.x
// (texto ≥4,5:1, controles y bordes de control ≥3:1) en los temas oscuro y claro,
// que no quedan colores sueltos fuera de los tokens y que no vuelve el morado/índigo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CARD_COLORS } from '../js/share.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(root, 'css', 'app.css'), 'utf8');

// Primer bloque { … } que sigue a `selector` (los bloques de tokens no anidan llaves).
function block(selector, from = 0) {
  const i = css.indexOf(selector, from);
  assert.ok(i >= 0, `no está el bloque ${selector}`);
  const open = css.indexOf('{', i);
  return css.slice(open + 1, css.indexOf('}', open));
}

function tokens(body) {
  const out = {};
  for (const m of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const dark = tokens(block(':root {'));
const lightForced = tokens(block(':root[data-theme="light"] {'));
const lightAuto = tokens(block(':root[data-theme="auto"] {', css.indexOf('@media (prefers-color-scheme: light)')));
const light = { ...dark, ...lightForced };

function luminance(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  assert.ok(m, `color no hex de 6 dígitos: ${hex}`);
  const [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16) / 255)
    .map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

// [primer plano, fondo]: texto sobre superficies y sobre rellenos.
const TEXT_PAIRS = [
  ['text', 'bg'], ['text', 'surface'], ['text', 'surface-2'], ['text', 'error-bg'],
  ['text-2', 'bg'], ['text-2', 'surface'], ['text-2', 'surface-2'],
  ['accent-text', 'bg'], ['accent-text', 'surface'], ['accent-text', 'surface-2'],
  ['on-accent', 'accent'], ['on-success', 'success'],
  ['success-text', 'surface'], ['success-text', 'surface-2'],
  ['danger-text', 'bg'], ['danger-text', 'surface'], ['danger-text', 'surface-2'],
  ['warning-text', 'surface'], ['warning-text', 'surface-2'],
];
// Controles: relleno del acento, bordes de inputs/botones y colores de estado sobre la superficie.
const CONTROL_PAIRS = [
  ['accent', 'bg'], ['accent', 'surface'], ['accent', 'surface-2'],
  ['control-border', 'bg'], ['control-border', 'surface'], ['control-border', 'surface-2'],
  ['success', 'surface'], ['danger', 'surface'], ['warning', 'surface'],
];

for (const [name, theme] of [['oscuro', dark], ['claro', light]]) {
  test(`contraste de texto ≥4,5:1 en el tema ${name}`, () => {
    for (const [fg, bg] of TEXT_PAIRS) {
      const r = contrast(theme[fg], theme[bg]);
      assert.ok(r >= 4.5, `${name}: --${fg} (${theme[fg]}) sobre --${bg} (${theme[bg]}) = ${r.toFixed(2)}:1`);
    }
  });
  test(`contraste de controles ≥3:1 en el tema ${name}`, () => {
    for (const [fg, bg] of CONTROL_PAIRS) {
      const r = contrast(theme[fg], theme[bg]);
      assert.ok(r >= 3, `${name}: --${fg} (${theme[fg]}) sobre --${bg} (${theme[bg]}) = ${r.toFixed(2)}:1`);
    }
  });
}

test('paleta acordada: naranja cálido sobre negro y blanco roto en claro', () => {
  assert.equal(dark.bg, '#0D0D0D');
  assert.equal(dark.surface, '#1A1A1A');
  assert.equal(dark['surface-2'], '#232323');
  assert.equal(dark.border, '#2C2C2C');
  assert.equal(dark.accent, '#FF5A1F');
  assert.equal(dark.text, '#F5F5F5');
  assert.equal(dark.success, '#34C759');
  assert.equal(dark.danger, '#FF3B30');
  assert.equal(light.bg, '#F6F4F2');
  assert.equal(light.surface, '#FFFFFF');
  assert.equal(light.accent, '#D93F00');
  assert.equal(light.text, '#151515');
});

test('el tema claro forzado y el automático (sistema en claro) son idénticos', () => {
  assert.deepEqual(lightAuto, lightForced);
});

test('fuera de los bloques de tokens el CSS no tiene colores sueltos', () => {
  const tokenBlocks = [block(':root {'), block(':root[data-theme="light"] {'),
    block(':root[data-theme="auto"] {', css.indexOf('@media (prefers-color-scheme: light)'))];
  let rest = css;
  for (const b of tokenBlocks) rest = rest.replace(b, '');
  const loose = rest.match(/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|\b(white|black)\b(?!-)/gi) || [];
  assert.deepEqual(loose, [], `colores fuera de tokens: ${loose.join(', ')}`);
});

test('la tarjeta de compartir usa los tokens del tema oscuro', () => {
  assert.equal(CARD_COLORS.bg, dark.bg);
  assert.equal(CARD_COLORS.surface, dark.surface);
  assert.equal(CARD_COLORS.text, dark.text);
  assert.equal(CARD_COLORS.text2, dark['text-2']);
  assert.equal(CARD_COLORS.accent, dark.accent);
  assert.equal(CARD_COLORS.warning, dark.warning);
});

// Morado/índigo: tono entre 230° y 320° con saturación apreciable (el índigo anterior era #6366f1, 239°).
function isPurple(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d < 0.15) return false;
  let hue;
  if (max === r) hue = 60 * (((g - b) / d) % 6);
  else if (max === g) hue = 60 * ((b - r) / d + 2);
  else hue = 60 * ((r - g) / d + 4);
  if (hue < 0) hue += 360;
  return hue >= 230 && hue <= 320;
}

test('ningún morado/índigo en CSS, JS, HTML, manifest ni iconos fuente', () => {
  const files = [
    'css/app.css', 'index.html', 'manifest.json', 'icons/src/icon.svg', 'icons/src/icon-maskable.svg',
    ...readdirSync(join(root, 'js')).map(f => `js/${f}`),
  ];
  for (const f of files) {
    const src = readFileSync(join(root, f), 'utf8');
    for (const [hex] of src.matchAll(/#[0-9a-f]{6}\b/gi)) {
      assert.ok(!isPurple(hex), `${f}: color morado/índigo ${hex}`);
    }
  }
});
