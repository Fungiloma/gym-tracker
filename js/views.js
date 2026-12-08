// Render de pantallas. Todo el texto variable entra con textContent; no se inserta HTML como texto
// con datos ni se interpolan identificadores en JS. Las acciones se declaran con
// data-action y las resuelve la delegación de app.js.
import { BADGE, getPlanSession, planSessions, libraryExercises, routineExercise } from './plan.js';
import { draftStats, formatPrevious, formatPreviousShort, formatSeriesLine, fieldsForExerciseId } from './data.js';
import { sessionVolume, fmtKg } from './stats.js';
import { formatRest, formatRemaining, ringOffset } from './timers.js';
import { kgToDisplay, fmtWeightNum, unitLabel } from './units.js';
import { icon } from './icons.js';

// Crea un elemento. attrs: class, dataset ({...}) y atributos planos. children: nodos o texto.
export function h(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'dataset') Object.assign(node.dataset, v);
    else node.setAttribute(k, String(v));
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined || c === false) continue;
    node.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return node;
}

// ==================== HOME ====================
export function renderNotices(container, notices) {
  container.replaceChildren(...notices.map(n => h('div', { class: 'notice notice-' + n.kind, role: 'note' }, n.text)));
}

// home = { week: { sessions, volume }, streak: semanas seguidas, nextId: rutina sugerida o null }
export function renderHome(container, draft, home = {}) {
  const items = [];
  const current = draft && getPlanSession(draft.planSessionId);
  if (current) {
    const started = new Date(draft.startedAt).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
    const { filled, total } = draftStats(draft);
    items.push(h('button', { class: 'resume-card', dataset: { action: 'resume-session' } },
      h('div', { class: 'resume-card-main' },
        h('div', { class: 'resume-card-label' }, 'Continuar entreno'),
        h('div', { class: 'resume-card-title' }, current.name),
        h('div', { class: 'resume-card-info' }, `Empezada a las ${started} · ${filled}/${total} series apuntadas`),
      ),
      h('span', { class: 'resume-card-cta' }, icon('play')),
    ));
  }
  if (home.week) items.push(weekCard(home.week, home.streak || 0));
  const list = planSessions();
  if (list.length) items.push(h('h2', { class: 'section-title' }, 'Rutinas'));
  if (!list.length) {
    items.push(h('div', { class: 'empty-state' },
      h('div', { class: 'empty-state-emoji' }, '🗂️'),
      h('div', { class: 'empty-state-title' }, 'No hay rutinas'),
      h('div', { class: 'empty-state-text' }, 'Crea una en la pestaña Rutinas'),
    ));
  }
  list.forEach(p => {
    const inProgress = !!current && current.id === p.id;
    const next = !current && home.nextId === p.id;
    items.push(h('button', {
      class: 'session-btn' + (inProgress ? ' in-progress' : '') + (next ? ' next' : ''),
      dataset: { action: 'start-session', planId: p.id },
    },
      h('div', { class: 'session-btn-emoji' }, p.emoji || '🏋️'),
      h('div', { class: 'session-btn-content' },
        next ? h('div', { class: 'session-btn-tag' }, 'Siguiente') : null,
        inProgress ? h('div', { class: 'session-btn-tag' }, 'En curso') : null,
        h('div', { class: 'session-btn-title' }, p.name),
        h('div', { class: 'session-btn-info' }, `${p.exercises.length} ejercicios` + (p.duration ? ` · ${p.duration} min` : '')),
      ),
      h('div', { class: 'session-btn-arrow' }, icon('chevronRight')),
    ));
  });
  container.replaceChildren(...items);
}

// Resumen de la semana en curso: sesiones, volumen y racha de semanas seguidas.
function weekCard(week, streak) {
  const stat = (value, label) => h('div', { class: 'week-stat' },
    h('div', { class: 'week-stat-value' }, value),
    h('div', { class: 'week-stat-label' }, label));
  return h('section', { class: 'week-card', 'aria-label': 'Esta semana' },
    h('div', { class: 'week-card-title' }, 'Esta semana'),
    h('div', { class: 'week-stats' },
      stat(String(week.sessions), week.sessions === 1 ? 'sesión' : 'sesiones'),
      stat(fmtKg(week.volume), `${unitLabel()} de volumen`),
      stat(String(streak), streak === 1 ? 'semana seguida' : 'semanas seguidas'),
    ),
  );
}

// ==================== SESSION ====================
// ctx = { routineId: rutina del borrador, previous: Map id → series de la última sesión, restOf(ex) → segundos de descanso mostrados,
//         substituting: índice del ejercicio con el formulario abierto o null,
//         suggest(ex) → sugerencia de sobrecarga o null, guided: índice del ejercicio visible o null (modo guiado) }
export function renderSession(container, draft, ctx) {
  const names = libraryExercises().map(e => e.name);
  const guided = Number.isInteger(ctx.guided) ? Math.min(Math.max(ctx.guided, 0), draft.exercises.length - 1) : null;
  const count = draft.exercises.length;
  // Una fila arriba: notas de la sesión (se abren debajo) y el cambio de vista. La pista solo sale
  // mientras no hay ninguna serie hecha.
  const started = draftStats(draft).filled > 0;
  container.replaceChildren(...[
    h('div', { class: 'session-top' },
      guided === null || guided === 0 ? h('details', { class: 'note-box', open: draft.notes ? 'open' : null },
        h('summary', {}, icon('note', 'icon-sm'), 'Notas de la sesión'),
        h('textarea', {
          class: 'note-input', maxlength: '2000', rows: '2', placeholder: 'Cómo te has sentido, molestias…',
          'aria-label': 'Notas de la sesión', dataset: { note: 'session' },
        }, draft.notes),
      ) : null,
      h('button', { class: 'tool-btn view-toggle', dataset: { action: 'toggle-guided' }, 'aria-pressed': String(guided !== null) },
        icon(guided !== null ? 'list' : 'play', 'icon-sm'), guided !== null ? 'Ver lista' : 'Modo guiado'),
    ),
    guided !== null ? guidedNav(draft, guided, 'top') : null,
    started ? null : h('div', { class: 'hint' }, 'Toca ✓ en una serie vacía para copiar la anterior, o la columna "Anterior" para repetir la última sesión.'),
    guided !== null
      ? [buildExerciseBlock(draft.exercises[guided], guided, count, ctx), guidedNav(draft, guided, 'bottom')]
      : draft.exercises.map((ex, exIdx) => buildExerciseBlock(ex, exIdx, count, ctx)),
    h('datalist', { id: 'exercise-options' }, names.map(n => h('option', { value: n }))),
  ].flat().filter(Boolean));
}

function guidedNav(draft, idx, where) {
  const ex = draft.exercises[idx];
  const last = idx === draft.exercises.length - 1;
  const allDone = ex.series.every(x => x.done);
  return h('div', { class: 'guided-nav', dataset: { where } },
    h('button', { class: 'btn btn-secondary', dataset: { action: 'guided-step', delta: '-1' }, disabled: idx === 0 ? 'disabled' : null, 'aria-label': 'Ejercicio anterior' }, '‹ Anterior'),
    h('div', { class: 'guided-count', 'aria-live': 'polite' }, `Ejercicio ${idx + 1} de ${draft.exercises.length}`),
    h('button', {
      class: 'btn ' + (allDone && !last ? 'btn-primary' : 'btn-secondary'), dataset: { action: 'guided-step', delta: '1' },
      disabled: last ? 'disabled' : null, 'aria-label': 'Ejercicio siguiente',
    }, 'Siguiente ›'),
  );
}

// Sugerencia de sobrecarga progresiva (regla explicada, no asesoramiento). s = resultado de suggestOverload.
function suggestionBox(s, exIdx) {
  const reps = s.reps.join(', ');
  const last = `Última vez (${new Date(s.date).toLocaleDateString('es-ES')}): ${fmtWeightNum(s.weight)} ${unitLabel()} × ${reps} reps.`;
  if (s.status === 'increase') {
    return h('div', { class: 'suggest suggest-up', dataset: { suggest: 'increase' } },
      h('details', {},
        h('summary', { class: 'suggest-title' }, icon('bulb', 'icon-sm'), h('span', {}, `Sugerencia: prueba ${fmtWeightNum(s.next)} ${unitLabel()}`), icon('chevronDown', 'icon-sm suggest-chevron')),
        h('div', { class: 'suggest-why' }, `${last} Llegaste a ${s.range.max} reps en las ${s.planned} series; con el tope del rango ${s.range.min}-${s.range.max} en todas, se sugiere subir un escalón.`),
      ),
      h('button', { class: 'tool-btn suggest-apply', dataset: { action: 'apply-suggestion', ex: String(exIdx) } }, 'Poner en las series vacías'),
    );
  }
  const missing = s.done < s.planned
    ? `solo se hicieron ${s.done} de ${s.planned} series`
    : `no todas las series llegaron a ${s.range.max} reps`;
  return h('div', { class: 'suggest', dataset: { suggest: 'hold' } },
    h('details', {},
      h('summary', { class: 'suggest-title' }, icon('bulb', 'icon-sm'), h('span', {}, `Objetivo: ${s.range.max} reps en las ${s.planned} series con ${fmtWeightNum(s.weight)} ${unitLabel()}`), icon('chevronDown', 'icon-sm suggest-chevron')),
      h('div', { class: 'suggest-why' }, `${last} Aún ${missing}; al conseguirlo se sugiere subir la carga.`),
    ),
  );
}

function exerciseButton(action, exIdx, label, text, extra = {}) {
  return h('button', {
    class: 'tool-btn', 'aria-label': label, disabled: extra.disabled ? 'disabled' : null,
    dataset: { action, ex: String(exIdx), ...(extra.data || {}) },
  }, text);
}

function buildExerciseBlock(ex, exIdx, count, ctx) {
  const planEx = routineExercise(ctx.routineId, ex.id);
  const type = planEx ? planEx.type : 'traditional';
  const badge = BADGE[type];
  const fields = fieldsForExerciseId(ex.id);
  const prevSeries = ctx.previous.get(ex.id) || [];
  const rest = ctx.restOf(ex);
  const note = ex.substituteFor ? `Sustituye a ${ex.substituteFor}` : (planEx ? planEx.note : '');
  const suggestion = ctx.suggest ? ctx.suggest(ex) : null;
  return h('div', { class: 'exercise-block', dataset: { ex: String(exIdx) } },
    h('div', { class: 'exercise-header' },
      h('div', { class: 'exercise-header-left' },
        h('div', { class: 'exercise-name-main' }, ex.name),
        h('div', { class: 'exercise-note' }, note),
      ),
      h('span', { class: 'badge badge-' + type }, badge ? badge.label : ''),
    ),
    h('div', { class: 'exercise-tools' },
      exerciseButton('move-exercise', exIdx, 'Subir ejercicio', icon('arrowUp'), { disabled: exIdx === 0, data: { dir: '-1' } }),
      exerciseButton('move-exercise', exIdx, 'Bajar ejercicio', icon('arrowDown'), { disabled: exIdx === count - 1, data: { dir: '1' } }),
      exerciseButton('open-substitute', exIdx, 'Sustituir ejercicio', [icon('swap', 'icon-sm'), 'Sustituir']),
      fields.some(f => f.unit === 'kg') ? exerciseButton('open-plates', exIdx, 'Calculadora de discos', [icon('calculator', 'icon-sm'), 'Discos']) : null,
    ),
    suggestion ? suggestionBox(suggestion, exIdx) : null,
    ctx.substituting === exIdx ? buildSubstituteBox(exIdx) : null,
    h('div', { class: 'series-head', 'aria-hidden': 'true' },
      h('span', {}, 'Anterior'),
      h('span', {}, fields.map(f => (f.unit === 'kg' && f.label === 'kg' ? unitLabel() : f.label)).join(' × ')),
      h('span', {}, '✓'),
    ),
    ex.series.map((s, seriesIdx) => buildSeriesRow(ex, exIdx, s, seriesIdx, fields, prevSeries[seriesIdx])),
    h('div', { class: 'exercise-footer' },
      exerciseButton('add-series', exIdx, 'Añadir serie', [icon('plus', 'icon-sm'), 'Serie']),
      exerciseButton('remove-series', exIdx, 'Quitar la última serie', [icon('minus', 'icon-sm'), 'Serie'], { disabled: ex.series.length <= 1 }),
      h('div', { class: 'rest-step', role: 'group', 'aria-label': 'Descanso de este ejercicio' },
        exerciseButton('rest-step', exIdx, 'Restar 15 segundos al descanso', icon('minus'), { data: { delta: '-15' } }),
        h('span', { class: 'rest-step-value' }, rest > 0 ? '⏱ ' + formatRest(rest) : '⏱ sin descanso'),
        exerciseButton('rest-step', exIdx, 'Sumar 15 segundos al descanso', icon('plus'), { data: { delta: '15' } }),
      ),
    ),
    h('details', { class: 'note-box', open: ex.notes ? 'open' : null },
      h('summary', {}, icon('note', 'icon-sm'), 'Nota del ejercicio'),
      h('textarea', {
        class: 'note-input', maxlength: '2000', rows: '2', placeholder: 'Ajuste de máquina, sensaciones…',
        'aria-label': `Nota de ${ex.name}`, dataset: { note: 'exercise', ex: String(exIdx) },
      }, ex.notes),
    ),
  );
}

function buildSubstituteBox(exIdx) {
  return h('div', { class: 'substitute-box' },
    h('input', {
      type: 'text', id: 'substitute-input', class: 'text-input', list: 'exercise-options', maxlength: '120',
      placeholder: 'Nombre del ejercicio', autocomplete: 'off', 'aria-label': 'Ejercicio que lo sustituye',
    }),
    h('div', { class: 'substitute-actions' },
      h('button', { class: 'btn btn-primary', dataset: { action: 'confirm-substitute', ex: String(exIdx) } }, 'Sustituir'),
      h('button', { class: 'btn btn-secondary', dataset: { action: 'cancel-substitute' } }, 'Cancelar'),
    ),
  );
}

function valueInput(className, field, value, exIdx, seriesIdx) {
  const isKg = field.unit === 'kg';
  const unit = isKg ? unitLabel() : field.unit;
  const label = field.label === field.unit ? unit : `${field.label} (${unit})`;
  const input = h('input', {
    type: 'text',
    class: className + ' kg-input',
    inputmode: isKg ? 'decimal' : 'numeric',
    pattern: isKg ? '[0-9]*[.,]?[0-9]*' : '[0-9]*',
    enterkeyhint: 'next',
    autocomplete: 'off',
    placeholder: unit,
    'aria-label': `${label}, serie ${seriesIdx + 1}`,
    dataset: { ex: String(exIdx), series: String(seriesIdx), field: field.key },
  });
  input.value = value === null || value === undefined ? '' : String(isKg ? kgToDisplay(value) : value);
  return input;
}

// Fila de una serie, para repintarla sin tocar el resto de la lista.
export function renderSeriesRow(draft, exIdx, seriesIdx, previous) {
  const ex = draft.exercises[exIdx];
  const prev = (previous.get(ex.id) || [])[seriesIdx];
  return buildSeriesRow(ex, exIdx, ex.series[seriesIdx], seriesIdx, fieldsForExerciseId(ex.id), prev);
}

function buildSeriesRow(ex, exIdx, s, seriesIdx, fields, prev) {
  const superset = fields.length === 2 && fields.every(f => f.label !== f.unit);
  const at = { ex: String(exIdx), series: String(seriesIdx) };

  const inputs = h('div', { class: 'series-inputs' });
  fields.forEach((f, i) => {
    if (i > 0) inputs.append(h('span', { class: 'superset-plus' }, superset ? '+' : '×'));
    const cls = superset ? 'input-superset' : (f.unit === 'kg' ? 'input-kg' : 'input-reps');
    inputs.append(valueInput(cls, f, s[f.key], exIdx, seriesIdx));
  });

  const previousText = formatPreviousShort(prev, fields);
  const prevCell = previousText
    ? h('button', {
      class: 'prev-btn', dataset: { action: 'fill-previous', ...at },
      'aria-label': `Usar el valor anterior de la serie ${seriesIdx + 1}: ${formatPrevious(prev, fields)}`,
    }, previousText)
    : h('span', { class: 'prev-empty', 'aria-label': 'Sin valor anterior' }, '—');

  return h('div', {
    class: 'series-block' + (s.type === 'drop' ? ' drop' : '') + (s.done ? ' done' : ''),
    dataset: at,
  },
    h('div', { class: 'series-meta' },
      h('span', { class: 'series-number' }, String(seriesIdx + 1)),
      s.target ? h('span', { class: 'series-reps' }, s.target.includes('reps') ? s.target : `obj. ${s.target}`) : null,
    ),
    h('div', { class: 'series-main' },
      prevCell,
      inputs,
      h('button', {
        class: 'check-btn' + (s.done ? ' on' : ''), 'aria-pressed': String(!!s.done),
        'aria-label': `Serie ${seriesIdx + 1} hecha`, dataset: { action: 'toggle-series', ...at },
      }, icon('check')),
    ),
  );
}

// ==================== DESCANSO (barra fija) ====================
// La barra existe en index.html; aquí solo se actualiza su contenido.
export function renderRestBar(bar, timer) {
  bar.hidden = !timer;
  document.getElementById('app').classList.toggle('has-rest', !!timer);
  if (!timer) return;
  bar.querySelector('#rest-label').textContent = timer.label || 'Descanso';
  updateRestBar(bar, timer.remaining, timer.duration);
  const toggle = bar.querySelector('#rest-toggle');
  toggle.replaceChildren(icon(timer.paused ? 'play' : 'pause'));
  toggle.dataset.state = timer.paused ? 'paused' : 'running';
  toggle.setAttribute('aria-label', timer.paused ? 'Reanudar descanso' : 'Pausar descanso');
}

export function updateRestBar(bar, remaining, duration) {
  bar.querySelector('#rest-time').textContent = formatRemaining(remaining);
  bar.querySelector('.timer-progress').setAttribute('stroke-dashoffset', ringOffset(remaining, duration));
  bar.classList.toggle('warning', remaining <= 10);
}

// ==================== HISTORY ====================
export function formatDate(ts) {
  return new Date(ts).toLocaleDateString('es-ES');
}

export const HISTORY_PAGE = 50;

function sessionCard(session, expanded) {
  const id = session.id;
  const volume = sessionVolume(session);
  return h('div', { class: 'session-card' + (expanded ? ' expanded' : ''), dataset: { id } },
    h('div', { class: 'session-header', dataset: { action: 'toggle-expand', id } },
      h('div', { class: 'session-info' },
        h('div', { class: 'session-title' }, session.name),
        h('div', { class: 'session-date' }, formatDate(session.startedAt)),
        volume > 0 ? h('div', { class: 'session-volume' }, `${fmtKg(volume)} ${unitLabel()} de volumen`) : null,
      ),
      h('div', { class: 'session-actions' },
        h('button', { class: 'btn-delete', title: 'Borrar sesión', 'aria-label': 'Borrar sesión', dataset: { action: 'delete-session', id } }, icon('trash')),
        h('button', { class: 'btn-expand', 'aria-label': 'Ver detalle' }, icon('chevronDown')),
      ),
    ),
    h('div', { class: 'session-details' },
      session.notes ? h('div', { class: 'session-notes' }, session.notes) : null,
      session.exercises.map(ex => {
        const fields = fieldsForExerciseId(ex.id);
        return h('div', { class: 'exercise-item' },
          h('div', { class: 'exercise-name' }, ex.name),
          ex.notes ? h('div', { class: 'exercise-notes' }, ex.notes) : null,
          ex.series.map((s, i) => h('div', { class: 'series-line' }, formatSeriesLine(s, i, fields))),
        );
      }),
    ),
  );
}

// filtered: hay búsqueda o filtro activo, así que una lista vacía no significa "sin historial".
// limit: tarjetas visibles (el resto, tras un botón "Ver más"): con miles de sesiones pintarlas todas
// bloquea el móvil.
export function renderHistory(container, sessions, expandedIds, filtered = false, limit = HISTORY_PAGE) {
  if (sessions.length === 0) {
    container.replaceChildren(h('div', { class: 'empty-state' },
      h('div', { class: 'empty-state-emoji' }, filtered ? '🔍' : '📋'),
      h('div', { class: 'empty-state-title' }, filtered ? 'Sin resultados' : 'Sin historial aún'),
      h('div', { class: 'empty-state-text' }, filtered ? 'Prueba con otra búsqueda o quita el filtro' : 'Completa una sesión para ver el historial'),
    ));
    return;
  }

  const sorted = [...sessions].sort((a, b) => b.startedAt - a.startedAt);
  const shown = sorted.slice(0, limit);
  const rest = sorted.length - shown.length;
  const expanded = new Set(expandedIds);
  container.replaceChildren(...shown.map(session => sessionCard(session, expanded.has(session.id))),
    ...(rest > 0 ? [h('button', { class: 'btn btn-secondary mt-10', id: 'history-more', dataset: { action: 'history-more' } },
      `Ver ${Math.min(HISTORY_PAGE, rest)} más (${shown.length} de ${sorted.length})`)] : []));
}

// ==================== IMPORT ====================
// preview: resultado de parseImport. Todo lo que viene del fichero entra como texto.
export function renderImportPreview(container, preview) {
  if (!preview) {
    container.replaceChildren();
    container.hidden = true;
    return;
  }
  container.hidden = false;
  if (!preview.ok) {
    container.replaceChildren(
      h('div', { class: 'import-title error' }, 'No se puede importar'),
      h('div', { class: 'import-line' }, preview.error),
      h('button', { class: 'btn btn-secondary mt-10', dataset: { action: 'import-cancel' } }, 'Cerrar'),
    );
    return;
  }
  const list = [...preview.fresh].sort((a, b) => b.startedAt - a.startedAt);
  const shown = list.slice(0, 10);
  container.replaceChildren(
    h('div', { class: 'import-title' }, 'Vista previa de la importación'),
    h('div', { class: 'import-line' }, `${preview.sessions.length} sesiones válidas en el fichero (formato ${preview.format})`),
    h('div', { class: 'import-line' }, `${preview.fresh.length} nuevas se añadirán`),
    h('div', { class: 'import-line' }, `${preview.duplicates} ya existen y se conservan como están`),
    preview.freshBody && preview.freshBody.length
      ? h('div', { class: 'import-line' }, `${preview.freshBody.length} medidas corporales nuevas se añadirán`)
      : null,
    preview.rejected.length
      ? h('div', { class: 'import-line warn' }, `${preview.rejected.length} rechazadas por datos inválidos`)
      : null,
    shown.length ? h('ul', { class: 'import-list' },
      shown.map(s => h('li', {}, `${formatDate(s.startedAt)} — ${s.name}`)),
      list.length > shown.length ? h('li', {}, `… y ${list.length - shown.length} más`) : null,
    ) : null,
    h('div', { class: 'import-actions' },
      h('button', { class: 'btn btn-primary', dataset: { action: 'import-confirm' }, disabled: preview.fresh.length === 0 && !(preview.freshBody && preview.freshBody.length) }, 'Importar'),
      h('button', { class: 'btn btn-secondary', dataset: { action: 'import-cancel' } }, 'Cancelar'),
    ),
  );
}
