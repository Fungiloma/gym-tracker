// E2E fase 11b: contenido de Hoy (semana, siguiente rutina, sin aviso del chat), copia de seguridad en
// Ajustes, interruptores reales, resumen con copiar arriba, Rutinas sin títulos duplicados y avisos que
// no tapan el final de la lista. Consola y CSP limpias.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const port = Number(process.env.E2E_PORT || 8147);
const base = `http://127.0.0.1:${port}/index.html`;

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });

async function waitServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('servidor local no arrancó');
}

const problems = [];
let browser;
try {
  await waitServer();
  browser = await chromium.launch();
  const context = await browser.newContext({ ...devices['Pixel 7'] });
  await context.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: `http://127.0.0.1:${port}` });
  const page = await context.newPage();
  page.on('console', m => {
    if (m.type() === 'error' || /Content Security Policy|Refused to/i.test(m.text())) problems.push(`console ${m.type()}: ${m.text()}`);
  });
  page.on('pageerror', e => problems.push(`pageerror: ${e.message}`));
  page.on('dialog', d => d.accept());
  await page.addInitScript(() => {
    window.__csp = [];
    document.addEventListener('securitypolicyviolation', e => window.__csp.push(`${e.violatedDirective} ${e.blockedURI}`));
  });
  await page.goto(base);
  await page.waitForSelector('#screen-home.active .session-btn');

  // 1. Hoy sin historial: semana a cero, la primera rutina como siguiente y sin el aviso del chat.
  const week = page.locator('#screen-home .week-card');
  assert.match(await week.textContent(), /Esta semana\s*0\s*sesiones\s*0\s*kg de volumen\s*0\s*semanas seguidas/);
  assert.equal(await page.locator('#screen-home .info-box').count(), 0, 'sin el aviso del chat en la portada');
  const next = page.locator('#screen-home .session-btn.next');
  assert.equal(await next.count(), 1);
  assert.match(await next.textContent(), /Siguiente[\s\S]*Sesión 1: Pecho \+ Hombro/);

  // 2. Sesión: pista visible al empezar; el modo guiado es un botón compacto en la fila de notas.
  await next.click();
  await page.waitForSelector('#screen-session.active .kg-input');
  assert.equal(await page.locator('#screen-session .hint').count(), 1, 'pista al empezar');
  const top = page.locator('#screen-session .session-top');
  assert.equal(await top.locator('details.note-box').count(), 1);
  assert.equal(await top.locator('[data-action="toggle-guided"]').count(), 1);
  const kg = page.locator('#screen-session .kg-input[data-field="weight"]').first();
  const reps = page.locator('#screen-session .kg-input[data-field="repsDone"]').first();
  await kg.fill('50');
  await kg.dispatchEvent('change');
  await reps.fill('10');
  await reps.dispatchEvent('change');
  await page.locator('#screen-session [data-action="toggle-series"][data-ex="0"][data-series="0"]').click();

  // 3. Resumen: copiar e imagen arriba, visibles sin desplazar; el texto debajo.
  await page.locator('#screen-session [data-action="complete-session"]').click();
  await page.waitForSelector('#screen-summary.active');
  const copy = await page.locator('#copy-btn').boundingBox();
  const text = await page.locator('#summary-text').boundingBox();
  const viewport = page.viewportSize();
  assert.ok(copy.y + copy.height <= viewport.height, 'copiar visible sin desplazar');
  assert.ok(copy.y < text.y, 'copiar va antes que el texto');
  assert.equal(await page.locator('#copy-btn').textContent(), 'Copiar resumen');
  await page.locator('#copy-btn').click();
  await page.waitForSelector('#copy-btn.copied');

  // 4. Hoy con una sesión guardada: la semana la cuenta y la siguiente rutina pasa a la 2.
  await page.locator('#screen-summary [data-action="go-back"]').click();
  await page.waitForSelector('#screen-home.active .week-card');
  assert.match(await week.textContent(), /1\s*sesión\s*500\s*kg de volumen\s*1\s*semana seguida/);
  assert.match(await page.locator('#screen-home .session-btn.next').textContent(), /Sesión 2: Pierna/);

  // 5. Un aviso con Deshacer no tapa la última rutina: se puede desplazar por encima. Con dos rutinas
  //    más la lista ya no cabe en pantalla y la última acabaría debajo del aviso.
  for (const name of ['Extra A', 'Extra B']) {
    await page.locator('#tab-routines').click();
    await page.fill('#new-routine-name', name);
    await page.locator('[data-action="routine-create"]').click();
    await page.waitForSelector('#screen-routine.active');
    await page.locator('#screen-routine [data-action="go-back"]').click();
    await page.waitForSelector('#screen-routines.active');
  }
  await page.locator('#tab-home').click();
  await page.waitForSelector('#screen-home.active');
  assert.equal(await page.locator('#screen-home .session-btn').count(), 6);
  await page.locator('#screen-home .session-btn').nth(1).click();
  await page.waitForSelector('#screen-session.active .kg-input');
  await page.locator('[data-action="remove-series"][data-ex="0"]').click();
  await page.locator('#screen-session [data-action="go-back"]').click();
  await page.waitForSelector('#screen-home.active');
  const toast = page.locator('#toast');
  assert.equal(await toast.isVisible(), true);
  const last = page.locator('#screen-home .session-btn').last();
  await page.locator('#screen-home .content').evaluate(e => { e.scrollTop = e.scrollHeight; });
  const lastBox = await last.boundingBox();
  const content = await page.locator('#screen-home .content').evaluate(e => e.scrollHeight > e.clientHeight);
  assert.ok(content, 'la lista desborda la pantalla');
  const toastBox = await toast.boundingBox();
  assert.ok(lastBox.y + lastBox.height <= toastBox.y + 1, `la última rutina queda por encima del aviso (${lastBox.y + lastBox.height} vs ${toastBox.y})`);
  await page.locator('#toast [data-action="toast-undo"]').click();

  // 6. Copia de seguridad en Ajustes, no en Progreso.
  await page.locator('#tab-history').click();
  await page.waitForSelector('#screen-history.active');
  assert.equal(await page.locator('#screen-history [data-action="export-json"]').count(), 0, 'Progreso ya no lleva la copia');
  await page.locator('#tab-settings').click();
  await page.waitForSelector('#screen-settings.active #backup-box');
  for (const action of ['export-json', 'export-csv', 'import-open']) {
    assert.equal(await page.locator(`#screen-settings #backup-box [data-action="${action}"]`).isVisible(), true, action);
  }

  // 7. Interruptores reales: sin texto Sí/No, estado en aria-checked, objetivo ≥48 px.
  const sw = page.locator('#settings-container [role="switch"][data-key="sound"]');
  assert.equal((await sw.textContent()).trim(), '', 'sin texto Sí/No');
  assert.equal(await sw.getAttribute('aria-label'), 'Sonido al acabar el descanso');
  const swBox = await sw.boundingBox();
  assert.ok(swBox.height >= 48 && swBox.width >= 48, `interruptor de ${swBox.width}×${swBox.height}`);
  const before = await sw.getAttribute('aria-checked');
  await sw.click();
  const after = await page.locator('#settings-container [role="switch"][data-key="sound"]').getAttribute('aria-checked');
  assert.notEqual(after, before, 'el interruptor cambia');
  await page.locator('#settings-container [role="switch"][data-key="sound"]').click();
  assert.equal(await page.locator('#settings-container [data-action="open-plates"]').count(), 1, 'calculadora en Herramientas');

  // 8. Rutinas: sin la tarjeta titulada "Rutinas" bajo el título grande; biblioteca como fila.
  await page.locator('#tab-routines').click();
  await page.waitForSelector('#screen-routines.active .editor-row');
  const boxTitles = await page.locator('#screen-routines .data-box-title').allTextContents();
  assert.ok(!boxTitles.includes('Rutinas'), `títulos: ${boxTitles.join(', ')}`);
  assert.equal(await page.locator('#screen-routines .list-row[data-screen="library"]').count(), 1);

  assert.deepEqual(await page.evaluate(() => window.__csp), [], 'sin violaciones CSP');
  assert.deepEqual(problems, [], `errores de consola:\n${problems.join('\n')}`);
  console.log('e2e polish: ok (semana y siguiente rutina en Hoy, sesión compacta, resumen con copiar arriba, aviso sin tapar la lista, copia en Ajustes, interruptores, Rutinas, CSP sin violaciones, viewport Pixel 7)');
} catch (e) {
  console.error(e);
  if (problems.length) console.error(problems.join('\n'));
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
