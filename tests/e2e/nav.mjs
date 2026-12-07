// E2E navegación inferior: cuatro pestañas raíz, barra oculta en los flujos, botón atrás de Android
// (history.back) desde cada pestaña y desde los flujos, pila del historial acotada, teclado,
// reanudación tras recarga con la tarjeta "Continuar entreno", atajo ?session=N, consola y CSP limpias.
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const port = Number(process.env.E2E_PORT || 8146);
const base = `http://127.0.0.1:${port}/index.html`;

const server = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1'], { cwd: root, stdio: 'ignore' });

async function waitServer() {
  for (let i = 0; i < 50; i++) {
    try { if ((await fetch(base)).ok) return; } catch {}
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('servidor local no arrancó');
}

const TABS = [['home', 'Hoy'], ['routines', 'Rutinas'], ['history', 'Progreso'], ['settings', 'Ajustes']];
const problems = [];
let browser;

async function open(url = base) {
  const context = await browser.newContext({ ...devices['Pixel 7'] });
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
  await page.goto(url);
  await page.waitForSelector('#screen-home .session-btn', { state: 'attached' });
  return { context, page };
}

async function finish(page) {
  assert.deepEqual(await page.evaluate(() => window.__csp), [], 'sin violaciones CSP');
}

const tabbarVisible = page => page.locator('#tabbar').isVisible();
const historyLength = page => page.evaluate(() => history.length);
async function expectTab(page, name) {
  await page.waitForSelector(`#screen-${name}.active`);
  assert.equal(await tabbarVisible(page), true, `barra visible en ${name}`);
  assert.equal(await page.locator(`#tab-${name}`).getAttribute('aria-selected'), 'true', `${name} seleccionada`);
  assert.equal(await page.locator('#tabbar [aria-selected="true"]').count(), 1, 'una sola pestaña seleccionada');
}

try {
  await waitServer();
  browser = await chromium.launch();

  // 1. Las cuatro pestañas se ven, con icono y etiqueta, objetivos ≥48 px, y navegan.
  {
    const { context, page } = await open();
    assert.equal(await page.locator('#tabbar[aria-label]').count(), 1, 'nav con nombre');
    assert.equal(await page.locator('#tabbar [role="tablist"] [role="tab"]').count(), 4);
    for (const [name, label] of TABS) {
      const tab = page.locator(`#tab-${name}`);
      assert.equal(await tab.isVisible(), true, `pestaña ${label} visible`);
      assert.equal((await tab.textContent()).trim(), label);
      assert.equal(await tab.locator('svg.icon').count(), 1, `icono SVG en ${label}`);
      const box = await tab.boundingBox();
      assert.ok(box.height >= 48 && box.width >= 48, `objetivo táctil de ${label}: ${box.width}×${box.height}`);
    }
    await expectTab(page, 'home');
    assert.equal(await page.locator('#screen-home h1').textContent(), 'Hoy');
    assert.equal(await page.locator('#screen-home [data-screen]').count(), 0, 'la home ya no tiene los botones grandes');
    const start = await historyLength(page);
    for (const [name] of [...TABS.slice(1), ...TABS.slice(1).reverse(), ['history']]) {
      await page.locator(`#tab-${name}`).click();
      await expectTab(page, name);
      assert.equal(await page.locator(`#screen-${name} [data-action="go-back"]`).count(), 0, `${name} no lleva botón atrás`);
    }
    assert.ok(await historyLength(page) <= start + 1, `cambiar de pestaña no apila entradas (${start} → ${await historyLength(page)})`);
    assert.equal(await page.locator('#screen-history h1').textContent(), 'Progreso');

    // 2. Atrás de Android desde una pestaña distinta de Hoy vuelve a Hoy; desde Hoy sale de la app.
    for (const [name] of TABS.slice(1)) {
      await page.locator(`#tab-${name}`).click();
      await expectTab(page, name);
      await page.goBack();
      await expectTab(page, 'home');
    }
    await page.locator('#tab-settings').click();
    await expectTab(page, 'settings');
    await page.locator('#tab-home').click();
    await expectTab(page, 'home');
    assert.equal(await page.evaluate(() => history.state.depth), 0, 'Hoy es la base de la pila');
    await page.goBack();
    await page.waitForURL(u => !String(u).startsWith(base), { timeout: 5000 });
    assert.ok(!page.url().startsWith(base), `atrás desde Hoy sale de la app (${page.url()})`);
    await context.close();
  }

  // 3. Teclado: flechas, Inicio y Fin cambian de pestaña y mueven el foco (tabindex itinerante).
  {
    const { context, page } = await open();
    await page.locator('#tab-home').focus();
    await page.keyboard.press('ArrowRight');
    await expectTab(page, 'routines');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'tab-routines');
    await page.keyboard.press('End');
    await expectTab(page, 'settings');
    await page.keyboard.press('ArrowRight');
    await expectTab(page, 'home');
    await page.keyboard.press('ArrowLeft');
    await expectTab(page, 'settings');
    await page.keyboard.press('Home');
    await expectTab(page, 'home');
    assert.deepEqual(await page.locator('#tabbar [role="tab"]').evaluateAll(t => t.map(x => x.tabIndex)), [0, -1, -1, -1]);
    await finish(page);
    await context.close();
  }

  // 4. Flujos a pantalla completa: sin barra, con atrás en la cabecera, y atrás vuelve a la pestaña de origen.
  {
    const { context, page } = await open();
    await page.locator('#tab-settings').click();
    await page.locator('#screen-settings [data-action="open-plates"]').click();
    await page.waitForSelector('#screen-plates.active');
    assert.equal(await tabbarVisible(page), false, 'sin barra en la calculadora');
    await page.goBack();
    await expectTab(page, 'settings');

    await page.locator('#tab-routines').click();
    await page.locator('#screen-routines [data-action="routine-edit"]').first().click();
    await page.waitForSelector('#screen-routine.active');
    assert.equal(await tabbarVisible(page), false, 'sin barra en el editor');
    await page.locator('#screen-routine [data-screen="library"]').click();
    await page.waitForSelector('#screen-library.active');
    assert.equal(await tabbarVisible(page), false, 'sin barra en la biblioteca');
    await page.locator('#screen-library [data-action="go-back"]').click();
    await page.waitForSelector('#screen-routine.active');
    await page.locator('#screen-routine [data-action="go-back"]').click();
    await expectTab(page, 'routines');
    await page.goBack();
    await expectTab(page, 'home');

    // Sesión: la barra se oculta y vuelve al salir; Hoy muestra "Continuar entreno".
    await page.locator('#sessions-list .session-btn').first().click();
    await page.waitForSelector('#screen-session.active .kg-input');
    assert.equal(await tabbarVisible(page), false, 'sin barra en la sesión');
    assert.equal(await page.locator('#screen-session .btn-back').getAttribute('aria-label'), 'Volver');
    await page.goBack();
    await expectTab(page, 'home');
    const resume = page.locator('#screen-home .resume-card');
    assert.match(await resume.textContent(), /Continuar entreno/);
    const card = await resume.boundingBox();
    assert.ok(card.y < 200, `la tarjeta de continuar está arriba (${card.y}px)`);

    // Resumen → "Ver progreso" cambia de pestaña sin apilar: atrás vuelve a Hoy.
    await resume.click();
    await page.waitForSelector('#screen-session.active');
    const kg = page.locator('#screen-session .kg-input[data-field="weight"]').first();
    await kg.fill('50');
    await kg.dispatchEvent('change');
    await page.locator('#screen-session [data-action="complete-session"]').click();
    await page.waitForSelector('#screen-summary.active');
    assert.equal(await tabbarVisible(page), false, 'sin barra en el resumen');
    await page.locator('#screen-summary [data-screen="history"]').click();
    await expectTab(page, 'history');
    await page.goBack();
    await expectTab(page, 'home');
    assert.equal(await page.locator('#screen-home .resume-card').count(), 0, 'sin sesión en curso tras guardar');
    await finish(page);
    await context.close();
  }

  // 5. Recarga con sesión en curso: reabre la sesión; atrás lleva a Hoy con "Continuar entreno" y la barra.
  {
    const { context, page } = await open();
    await page.locator('#sessions-list .session-btn').nth(1).click();
    await page.waitForSelector('#screen-session.active .kg-input');
    await page.reload();
    await page.waitForSelector('#screen-session.active .kg-input');
    assert.equal(await tabbarVisible(page), false, 'sin barra al reanudar');
    await page.locator('#screen-session [data-action="go-back"]').click();
    await expectTab(page, 'home');
    assert.match(await page.locator('#screen-home .resume-card').textContent(), /Continuar entreno[\s\S]*Sesión 2: Pierna/);
    // Una pestaña con sesión en curso y vuelta a Hoy: la tarjeta sigue ahí.
    await page.locator('#tab-history').click();
    await expectTab(page, 'history');
    await page.locator('#tab-home').click();
    await expectTab(page, 'home');
    assert.equal(await page.locator('#screen-home .resume-card').count(), 1);
    await finish(page);
    await context.close();
  }

  // 6. Atajo ?session=N: abre la rutina; atrás vuelve a Hoy con la barra.
  {
    const { context, page } = await open(`${base}?session=3`);
    await page.waitForSelector('#screen-session.active .kg-input');
    assert.equal(await page.locator('#session-header-title').textContent(), 'Sesión 3: Espalda + Bíceps');
    assert.equal(await tabbarVisible(page), false);
    await page.goBack();
    await expectTab(page, 'home');
    await finish(page);
    await context.close();
  }

  // 7. Doble toque en atrás desde un flujo apilado sobre una pestaña: vuelve a la pestaña, no más atrás.
  {
    const { context, page } = await open();
    await page.locator('#tab-routines').click();
    await page.locator('#screen-routines [data-action="routine-edit"]').first().click();
    await page.waitForSelector('#screen-routine.active');
    await page.evaluate(() => {
      const b = document.querySelector('#screen-routine [data-action="go-back"]');
      b.click();
      b.click();
    });
    await page.waitForTimeout(700);
    await expectTab(page, 'routines');
    await finish(page);
    await context.close();
  }

  assert.deepEqual(problems, [], `errores de consola:\n${problems.join('\n')}`);
  console.log('e2e nav: ok (4 pestañas, barra oculta en flujos, atrás desde cada pestaña y flujo, pila acotada, teclado, recarga con Continuar, atajo, CSP sin violaciones, viewport Pixel 7)');
} catch (e) {
  console.error(e);
  if (problems.length) console.error(problems.join('\n'));
  process.exitCode = 1;
} finally {
  await browser?.close();
  server.kill();
}
