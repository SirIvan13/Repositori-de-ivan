import {
  CONFIG_NOTIF_DEFAULT,
  MAX_TAREAS_DIARIAS,
  agregarTareaDiaria,
  aplicarPropuestaAdaptativa,
  calcularCumplimiento,
  cambiarEstadoTarea,
  crearHabito,
  esHabitoCopiaDeMeta,
  estadoDia,
  estadoPlan,
  evaluarAdaptacion,
  eventosCelebracion,
  inferirTrimestre,
  marcarHighlight,
  moverTareaANoHacer,
  obtenerTareasActivas,
  ordenSeccionesHoy,
  progresoAutomatizacion,
  progresoMeta,
  progresoSemana,
  rachaFlexible,
  segmentosAnilloPorMeta,
  semanaDelTrimestre,
  timeBlockActivo,
  trimestreDetallable,
} from '/domain/reglas.js';
import {
  ICON_AJUSTES,
  ICON_ANIO,
  ICON_BOLT,
  ICON_CHECK,
  ICON_CLOCK,
  ICON_FLAME,
  ICON_HABIT,
  ICON_HOY,
  ICON_METAS,
  ICON_MORE,
  ICON_PLAN,
  ICON_PLUS,
  ICON_SEMANA,
  ICON_TARGET,
  iconoMetaSVG,
} from '/icons.js';
import { abrirEditorPlan, renderPlan } from '/views/plan.js';
import { renderSemana } from '/views/semana.js';
import { renderTrimestre, seleccionarTrimestre } from '/views/trimestre.js';
import { renderAnio } from '/views/anio.js';
import {
  COLOR_META_BG15,
  COLOR_META_CSS,
  abrirBottomSheet,
  animarCheck,
  aplicarPreferenciaAnimaciones,
  cerrarBottomSheet,
  esMovimientoReducido,
  getPrefAnimReducidas,
  mostrarCelebracionLottie,
  mostrarCelebracionRacha,
  renderAnilloSegmentadoSVG,
  setMovimientoReducido,
  setSonidosActivos,
  sonidosActivos,
  volarAInbox,
} from '/fx.js';

const TAB_ORDEN = ['plan', 'hoy', 'semana', 'trimestre', 'anio'];
let ultimoPctMostrado = null;
let ultimaRachaMostrada = null;
let celebracionTimer = null;
let syncPendiente = false;
let servidorRequiereToken = false;
let primerSyncCompletado = false;
let habitoDestacadoId = new URLSearchParams(window.location.search).get('habito') || '';
let diaSeleccionadoHoy = null;

const STORAGE_KEY = 'planificador12s_sync_v1';
const TOKEN_KEY = 'planificador12s_sync_token';
const RING_CIRCUMFERENCE = 2 * Math.PI * 32;

export function formatoFechaISO(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function lunesDeSemana(fechaStr) {
  const d = new Date(`${fechaStr}T12:00:00`);
  const dow = d.getDay();
  const diff = dow === 0 ? -6 : 1 - dow;
  d.setDate(d.getDate() + diff);
  return formatoFechaISO(d);
}

function leerToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

function guardarToken(token) {
  localStorage.setItem(TOKEN_KEY, token.trim());
}

function cargarEstado() {
  const base = {
    lastSync: 0,
    tareas: [],
    habitos: [],
    registrosHabitos: [],
    metas: [],
    planesAnuales: [],
    pasosRuta: [],
    registrosDias: [],
    inbox: [],
    cierresSemanales: [],
    historialAjustes: [],
    configNotificaciones: [],
    pendientes: {
      tareas: {},
      habitos: {},
      registrosHabitos: {},
      metas: {},
      planesAnuales: {},
      pasosRuta: {},
      registrosDias: {},
      inbox: {},
      cierresSemanales: {},
      historialAjustes: {},
      configNotificaciones: {},
    },
  };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw);
    return {
      ...base,
      ...parsed,
      pendientes: { ...base.pendientes, ...(parsed.pendientes || {}) },
    };
  } catch {
    return base;
  }
}

let state = cargarEstado();
let vistaActual = 'hoy';
let expandedRowKey = null;
let tareaPendienteNoHacer = '';
let sincronizando = false;
let undoAction = null;
let undoTimer = null;

document.getElementById('ico-plan').innerHTML = ICON_PLAN;
document.getElementById('ico-hoy').innerHTML = ICON_HOY;
document.getElementById('ico-semana').innerHTML = ICON_SEMANA;
document.getElementById('ico-trimestre').innerHTML = ICON_METAS;
document.getElementById('ico-anio').innerHTML = ICON_ANIO;
document.getElementById('ico-ajustes').innerHTML = ICON_AJUSTES;
const btnTopbarInbox = document.getElementById('btn-topbar-inbox');
if (btnTopbarInbox) btnTopbarInbox.innerHTML = ICON_PLUS;

function guardarEstado() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function fechaHoy() {
  return formatoFechaISO();
}

function obtenerTareasDelDia(fecha = fechaHoy()) {
  return state.tareas.filter((t) => !t.deleted && t.fecha === fecha);
}

function obtenerHabitosDelDia(fecha = fechaHoy()) {
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const registros = new Map(
    state.registrosHabitos
      .filter((r) => !r.deleted && r.fecha === fecha)
      .map((r) => [r.habitoId, r.estado])
  );
  return state.habitos
    .filter((h) => !h.deleted && !esHabitoCopiaDeMeta(h, metasActivas))
    .map((h) => ({ ...h, estadoHoy: registros.get(h.id) || 'pendiente' }));
}

function obtenerRegistroDiaHoy() {
  const f = fechaHoy();
  return state.registrosDias.find((r) => !r.deleted && r.fecha === f) || null;
}

function mergeLWWLocal(actuales, entrantes) {
  const mapa = new Map(actuales.map((x) => [x.id, x]));
  for (const item of entrantes || []) {
    const prev = mapa.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      mapa.set(item.id, item);
    }
  }
  return Array.from(mapa.values());
}

function guardarEnColeccion(col, registros) {
  const ahora = Date.now();
  const lista = Array.isArray(registros) ? registros : [registros];
  const conMeta = lista.map((r) => ({
    ...r,
    updatedAt: r.updatedAt || ahora,
    deleted: Boolean(r.deleted),
  }));
  state[col] = mergeLWWLocal(state[col], conMeta);
  for (const r of conMeta) {
    state.pendientes[col][r.id] = r;
  }
  guardarEstado();
  render();
  sincronizar();
}

function setSyncEstado(texto) {
  const el = document.getElementById('sync-estado');
  if (el) el.textContent = texto;
}

function actualizarEstadoRed() {
  document.getElementById('badge-offline').classList.toggle('hidden', navigator.onLine);
}

function mostrarErrorSync(texto) {
  const box = document.getElementById('sync-error-box');
  const msg = document.getElementById('sync-error-texto');
  if (!texto) {
    box.classList.add('hidden');
    return;
  }
  msg.textContent = texto;
  box.classList.remove('hidden');
}

function actualizarVisibilidadToken() {
  const token = leerToken();
  const mostrarAviso = servidorRequiereToken && !token;
  document.getElementById('ajustes-dot').classList.toggle('hidden', !mostrarAviso);
  document.getElementById('token-aviso-ajustes').classList.toggle('hidden', !mostrarAviso);
  const inputAj = document.getElementById('input-token-ajustes');
  if (inputAj && !inputAj.value && token) inputAj.value = token;
}

const COLECCIONES = [
  'tareas',
  'habitos',
  'registrosHabitos',
  'metas',
  'planesAnuales',
  'pasosRuta',
  'registrosDias',
  'inbox',
  'cierresSemanales',
  'historialAjustes',
  'configNotificaciones',
];

async function enviarTokenASW(token) {
  if (!('serviceWorker' in navigator) || !token) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const sw = navigator.serviceWorker.controller || reg?.active;
    if (sw) sw.postMessage({ type: 'SET_SYNC_TOKEN', token });
  } catch {
    // ignore SW messaging errors
  }
}

function obtenerConfigNotif() {
  const saved = (state.configNotificaciones || []).find((c) => !c.deleted) || {};
  return {
    ...CONFIG_NOTIF_DEFAULT,
    ...saved,
    bloqueRoca: { ...CONFIG_NOTIF_DEFAULT.bloqueRoca, ...(saved.bloqueRoca || {}) },
    horaCorte: { ...CONFIG_NOTIF_DEFAULT.horaCorte, ...(saved.horaCorte || {}) },
    domingo: { ...CONFIG_NOTIF_DEFAULT.domingo, ...(saved.domingo || {}) },
  };
}

function actualizarRegistroDiaCampos(campos, fecha = fechaHoy()) {
  const prev = state.registrosDias.find((r) => !r.deleted && r.fecha === fecha) || null;
  const tareasDia = obtenerTareasDelDia(fecha);
  const habitosDia = obtenerHabitosDelDia(fecha);
  const base = { ...(prev || {}), ...campos, fecha, id: prev?.id || fecha };
  const est = estadoDia({
    fecha,
    hoy: fechaHoy(),
    tareasDia,
    habitosDia,
    registroDia: base,
  });
  guardarEnColeccion('registrosDias', {
    ...base,
    estado: est,
    diaDificil: Boolean(base.diaDificil),
  });
}

async function sincronizar() {
  actualizarEstadoRed();
  const token = leerToken();
  actualizarVisibilidadToken();
  if (!navigator.onLine) {
    setSyncEstado('sin conexión');
    return;
  }
  if (sincronizando) {
    syncPendiente = true;
    return;
  }
  sincronizando = true;
  mostrarErrorSync('');
  setSyncEstado('guardando...');

  try {
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    const bodyPush = {};
    let hayPendientes = false;
    for (const col of COLECCIONES) {
      const vals = Object.values(state.pendientes[col] || {});
      if (vals.length > 0) {
        bodyPush[col] = vals;
        hayPendientes = true;
      }
    }

    if (hayPendientes) {
      const respPush = await fetch('/api/sync', {
        method: 'POST',
        headers,
        body: JSON.stringify(bodyPush),
      });
      if (respPush.status === 401) {
        servidorRequiereToken = true;
        actualizarVisibilidadToken();
        setSyncEstado(token ? 'código inválido' : 'requiere código');
        mostrarErrorSync('El servidor requiere código de sincronización (401).');
        return;
      }
      const dataPush = await respPush.json();
      if (!respPush.ok) throw new Error(dataPush.error || 'Error al sincronizar');

      for (const col of COLECCIONES) {
        state[col] = mergeLWWLocal(state[col], dataPush[col]);
        state.pendientes[col] = {};
      }
      state.lastSync = dataPush.serverTime || Date.now();
    } else {
      const respPull = await fetch(`/api/state?since=${state.lastSync}`, { headers });
      if (respPull.status === 401) {
        servidorRequiereToken = true;
        actualizarVisibilidadToken();
        setSyncEstado(token ? 'código inválido' : 'requiere código');
        mostrarErrorSync('El servidor requiere código de sincronización (401).');
        return;
      }
      const dataPull = await respPull.json();
      if (!respPull.ok) throw new Error(dataPull.error || 'Error al consultar estado');

      for (const col of COLECCIONES) {
        state[col] = mergeLWWLocal(state[col], dataPull[col]);
      }
      state.lastSync = dataPull.serverTime || Date.now();
    }

    servidorRequiereToken = false;
    actualizarVisibilidadToken();
    guardarEstado();

    const primerArranque = !primerSyncCompletado;
    primerSyncCompletado = true;
    const planAct = state.planesAnuales.find((p) => !p.deleted);
    if (primerArranque && (!planAct || planAct.armando) && vistaActual === 'hoy') {
      mostrarVista('plan');
    } else {
      render();
    }
    setSyncEstado('guardado');
  } catch (err) {
    setSyncEstado('pendiente');
    mostrarErrorSync(`No se pudo sincronizar: ${err.message}`);
  } finally {
    sincronizando = false;
    if (syncPendiente) {
      syncPendiente = false;
      sincronizar();
    }
  }
}

// Navegación
const vistas = {
  plan: document.getElementById('vista-plan'),
  hoy: document.getElementById('vista-hoy'),
  semana: document.getElementById('vista-semana'),
  trimestre: document.getElementById('vista-trimestre'),
  anio: document.getElementById('vista-anio'),
  ajustes: document.getElementById('vista-ajustes'),
};
const tabs = {
  plan: document.getElementById('tab-plan'),
  hoy: document.getElementById('tab-hoy'),
  semana: document.getElementById('tab-semana'),
  trimestre: document.getElementById('tab-trimestre'),
  anio: document.getElementById('tab-anio'),
  ajustes: document.getElementById('tab-ajustes'),
};
const titulos = {
  plan: 'Plan',
  hoy: 'Hoy',
  semana: 'Semana',
  trimestre: 'Trimestre',
  anio: 'Año',
  ajustes: 'Ajustes',
};
const tituloVista = document.getElementById('titulo-vista');

function mostrarVista(nombre) {
  const idxAntes = TAB_ORDEN.indexOf(vistaActual);
  const idxDesp = TAB_ORDEN.indexOf(nombre);
  const dir = idxAntes !== -1 && idxDesp !== -1 && idxDesp !== idxAntes
    ? idxDesp > idxAntes
      ? 'view-slide-left'
      : 'view-slide-right'
    : '';

  if (typeof inlineInbox !== 'undefined' && inlineInbox) {
    inlineInbox.classList.add('hidden');
  }

  vistaActual = nombre;
  for (const [k, sec] of Object.entries(vistas)) {
    sec.classList.toggle('hidden', k !== nombre);
    sec.classList.remove('view-slide-left', 'view-slide-right');
    if (k === nombre && dir && !esMovimientoReducido()) {
      sec.classList.add(dir);
    }
  }
  for (const [k, btn] of Object.entries(tabs)) {
    btn.classList.toggle('active', k === nombre);
  }
  const tit = titulos[nombre] || 'Hoy';
  tituloVista.textContent = tit;
  document.title = `Planificador 12S — ${tit}`;
  render();
}

for (const [k, btn] of Object.entries(tabs)) {
  btn.addEventListener('click', () => mostrarVista(k));
}

// "+" en barra superior -> Captura rápida en Inbox
const inlineInbox = document.getElementById('inline-inbox');
const inputInbox = document.getElementById('input-inbox');
const inboxMsg = document.getElementById('inbox-msg');

btnTopbarInbox?.addEventListener('click', () => {
  const abriendo = inlineInbox.classList.contains('hidden');
  inlineInbox.classList.toggle('hidden', !abriendo);
  inboxMsg.textContent = '';
  if (abriendo) {
    inlineInbox.scrollIntoView({ behavior: esMovimientoReducido() ? 'auto' : 'smooth', block: 'center' });
    inputInbox.focus();
  }
});

document.getElementById('btn-cerrar-inbox').addEventListener('click', () => {
  inlineInbox.classList.add('hidden');
  inboxMsg.textContent = '';
});

document.getElementById('form-inbox').addEventListener('submit', (e) => {
  e.preventDefault();
  const texto = inputInbox.value.trim();
  if (!texto) {
    inboxMsg.textContent = 'Escribe un pendiente antes de guardar.';
    return;
  }
  volarAInbox(inputInbox, document.getElementById('tab-plan'));
  const item = {
    id: crypto.randomUUID(),
    texto,
    procesado: false,
    updatedAt: Date.now(),
    deleted: false,
  };
  inputInbox.value = '';
  inboxMsg.textContent = 'Guardado en Inbox.';
  guardarEnColeccion('inbox', item);
});

function sumarDiasISO(fechaStr, dias) {
  const d = new Date(`${fechaStr}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return formatoFechaISO(d);
}

function toggleDiaDificilHoy(fecha = fechaHoy()) {
  const prev = state.registrosDias.find((r) => !r.deleted && r.fecha === fecha) || null;
  actualizarRegistroDiaCampos({ diaDificil: !(prev && prev.diaDificil) }, fecha);
}

// Toast Deshacer / Aviso (4s)
function mostrarToastDeshacer(texto, onUndo) {
  const toast = document.getElementById('toast-undo');
  const btn = document.getElementById('btn-deshacer');
  document.getElementById('toast-texto').textContent = texto;
  undoAction = typeof onUndo === 'function' ? onUndo : null;
  btn.classList.toggle('hidden', !undoAction);
  toast.classList.remove('hidden');
  if (undoTimer) clearTimeout(undoTimer);
  undoTimer = setTimeout(() => {
    toast.classList.add('hidden');
    undoAction = null;
  }, 4000);
}

document.getElementById('btn-deshacer').addEventListener('click', () => {
  if (undoAction) {
    const fn = undoAction;
    undoAction = null;
    if (undoTimer) clearTimeout(undoTimer);
    document.getElementById('toast-undo').classList.add('hidden');
    fn();
  }
});

function calcularProgresoSemanalHoy(hoy, semana) {
  const progP = progresoSemana({ semana, pasos: state.pasosRuta, tareas: state.tareas });
  if (progP.porcentaje !== null) return progP.porcentaje;
  const lunes = lunesDeSemana(hoy);
  const habitosBase = state.habitos.filter((h) => !h.deleted);
  const tareasS = [];
  const habsS = [];
  for (let i = 0; i < 7; i++) {
    const f = sumarDiasISO(lunes, i);
    if (f > hoy) break;
    tareasS.push(...state.tareas.filter((t) => !t.deleted && t.fecha === f));
    const regs = new Map(
      state.registrosHabitos.filter((r) => !r.deleted && r.fecha === f).map((r) => [r.habitoId, r.estado])
    );
    habsS.push(...habitosBase.map((h) => ({ ...h, estadoHoy: regs.get(h.id) || 'pendiente' })));
  }
  const c = calcularCumplimiento({ tareas: tareasS, habitos: habsS });
  return c.porcentaje;
}

function renderProgreso(cumplimiento, segmentosHoy = [], heroInfo = {}) {
  const ringWrap = document.getElementById('hoy-ring-wrap');
  const leftEl = document.getElementById('hoy-hero-left');
  const rightEl = document.getElementById('hoy-hero-right');
  const card = document.getElementById('hoy-progress-card');
  const { meta, rachaInfo, activas = [], fechaSel = fechaHoy(), semana = 1, esDiaDificil = false } = heroInfo;

  if (ringWrap) {
    ringWrap.innerHTML = renderAnilloSegmentadoSVG({
      size: 108,
      strokeWidth: 11,
      porcentaje: cumplimiento.porcentaje,
      segmentos: segmentosHoy,
    });
  }

  ultimoPctMostrado = cumplimiento.porcentaje;
  card?.classList.toggle('completo', cumplimiento.porcentaje === 100);

  if (leftEl) {
    const rachaVal = `${rachaInfo?.rachaActual || 0} d`;
    const pctSem = calcularProgresoSemanalHoy(fechaSel, semana);
    const pctTrim = meta ? progresoMeta(meta, state.pasosRuta, state.tareas).porcentaje : null;

    leftEl.innerHTML = `
      <div class="hero-stat-pill" title="Racha activa">
        <span class="svg-circle-badge" style="background:rgba(245,158,11,0.16);color:#F59E0B;">${ICON_FLAME}</span>
        <span class="hero-stat-val">${rachaVal}</span>
      </div>
      <div class="hero-stat-pill" title="Progreso de la semana">
        <span class="svg-circle-badge" style="background:rgba(16,185,129,0.16);color:#10B981;">${ICON_BOLT}</span>
        <span class="hero-stat-val">${pctSem !== null ? `${pctSem}%` : '—'}</span>
      </div>
      <div class="hero-stat-pill" title="Progreso del trimestre">
        <span class="svg-circle-badge" style="background:rgba(59,130,246,0.16);color:#3B82F6;">${ICON_TARGET}</span>
        <span class="hero-stat-val">${pctTrim !== null ? `${pctTrim}%` : '—'}</span>
      </div>
    `;
  }

  if (rightEl) {
    rightEl.innerHTML = '';
    const tareasDia = obtenerTareasDelDia(fechaSel);
    const visibles = (esDiaDificil
      ? activas.filter((t) => t.esHighlight || t.estado === 'hecha')
      : activas
    ).slice(0, 3);

    for (const t of visibles) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `hero-mini-task ${t.estado === 'hecha' ? 'hecha' : ''}`;
      btn.setAttribute('aria-pressed', t.estado === 'hecha' ? 'true' : 'false');
      btn.innerHTML = `<span class="hero-mini-dot">${t.estado === 'hecha' ? '✓' : ''}</span><span class="hero-mini-title">${t.titulo}</span>`;
      btn.addEventListener('click', () => {
        const next = t.estado === 'hecha' ? 'pendiente' : 'hecha';
        const dot = btn.querySelector('.hero-mini-dot');
        if (dot) animarCheck(dot, next === 'hecha');
        actualizarEstadoTarea(t.id, next, fechaSel);
      });
      rightEl.appendChild(btn);
    }

    const acts = document.createElement('div');
    acts.className = 'hero-right-acts';
    if (activas.length < MAX_TAREAS_DIARIAS) {
      const bAdd = crearBotonSimple('+', () => abrirFormNuevaTareaSheet(fechaSel, activas.length === 0));
      bAdd.classList.add('hero-mini-add');
      bAdd.setAttribute('aria-label', 'Agregar actividad');
      acts.appendChild(bAdd);
    }
    if (activas.length > 0) {
      const bMore = document.createElement('button');
      bMore.type = 'button';
      bMore.className = 'btn-sm hero-mini-add';
      bMore.innerHTML = ICON_MORE;
      bMore.setAttribute('aria-label', 'Editar actividades');
      bMore.addEventListener('click', () => {
        if (activas.length === 1) {
          abrirDetalleTareaSheet(activas[0], tareasDia, esDiaDificil, fechaSel);
          return;
        }
        abrirBottomSheet({
          titulo: 'Actividades de hoy',
          renderBody: (body, cerrar) => {
            const list = document.createElement('div');
            list.className = 'stack';
            for (const itemT of activas) {
              const rowBtn = crearBotonSimple(`${itemT.esHighlight ? '★ ' : ''}${itemT.titulo}`, () => {
                cerrar();
                abrirDetalleTareaSheet(itemT, tareasDia, esDiaDificil, fechaSel);
              });
              rowBtn.style.textAlign = 'left';
              list.appendChild(rowBtn);
            }
            list.appendChild(
              crearBotonSimple(esDiaDificil ? 'Quitar Día difícil' : 'Activar Día difícil', () => {
                cerrar();
                toggleDiaDificilHoy(fechaSel);
              })
            );
            body.appendChild(list);
          },
        });
      });
      acts.appendChild(bMore);
    }
    if (acts.children.length > 0) rightEl.appendChild(acts);
  }
}

function renderWeekStripHoy(hoy, fechaSel) {
  const cont = document.getElementById('hoy-week-strip');
  if (!cont) return;
  cont.innerHTML = '';
  const lunes = lunesDeSemana(hoy);
  const letras = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const habitosBase = state.habitos.filter((h) => !h.deleted);

  for (let i = 0; i < 7; i++) {
    const f = sumarDiasISO(lunes, i);
    const tDia = state.tareas.filter((t) => !t.deleted && t.fecha === f);
    const regsMap = new Map(
      state.registrosHabitos.filter((r) => !r.deleted && r.fecha === f).map((r) => [r.habitoId, r.estado])
    );
    const hDia = habitosBase.map((h) => ({ ...h, estadoHoy: regsMap.get(h.id) || 'pendiente' }));
    const regD = state.registrosDias.find((r) => !r.deleted && r.fecha === f) || null;
    const est = estadoDia({ fecha: f, hoy, tareasDia: tDia, habitosDia: hDia, registroDia: regD });

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `day-pill ${f === hoy ? 'today' : ''} ${f === fechaSel ? 'selected' : ''}`;
    btn.setAttribute('aria-pressed', f === fechaSel ? 'true' : 'false');
    btn.setAttribute('aria-label', `${letras[i]} ${f}`);
    const numDia = Number(f.slice(8, 10));
    btn.innerHTML = `<span>${letras[i]}</span><span class="day-num">${numDia}</span><span class="day-dot ${est}"></span>`;
    btn.addEventListener('click', () => {
      diaSeleccionadoHoy = f;
      render();
    });
    cont.appendChild(btn);
  }
}

function renderTarjetaCentralHoy(hoy) {
  const card = document.getElementById('hoy-heatmap-card');
  if (!card) return;
  const plan = state.planesAnuales.find((p) => !p.deleted) || null;
  const tbActivo = timeBlockActivo(plan?.timeBlocks || [], new Date());

  if (tbActivo) {
    card.className = 'timeblock-card';
    card.setAttribute('aria-label', 'Bloque de foco activo');
    card.innerHTML = `
      <div class="section-head" style="margin-bottom:4px;">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;">
          <span class="svg-circle-badge" style="width:32px;height:32px;background:var(--accent-soft);color:var(--accent);">${ICON_CLOCK}</span>
          <span class="section-label" style="color:var(--text);">${tbActivo.bloque.titulo}</span>
        </div>
        <span class="pill acc">Hasta ${tbActivo.horaFin}</span>
      </div>
      <div class="timeblock-timer">${tbActivo.minutosRestantes} min</div>
      <div class="bar" style="margin:6px 0;"><div class="bar-fill" style="width:${tbActivo.progresoPct}%;"></div></div>
      <div class="muted">En curso (fijo por horario) · marcá las actividades que completes</div>
    `;
    return;
  }

  card.className = 'heatmap-card';
  card.setAttribute('aria-label', 'Constancia');
  const lunesAct = lunesDeSemana(hoy);
  const inicio = sumarDiasISO(lunesAct, -13 * 7);
  const fin = sumarDiasISO(lunesAct, 6);
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const habitosBase = state.habitos.filter((h) => !h.deleted && !esHabitoCopiaDeMeta(h, metasActivas));

  const grid = document.createElement('div');
  grid.className = 'heatmap-grid';
  for (let i = 0; i < 98; i++) {
    const f = sumarDiasISO(inicio, i);
    const cell = document.createElement('span');
    cell.className = 'heatmap-cell';
    if (f <= hoy) {
      const tDia = state.tareas.filter((t) => !t.deleted && t.fecha === f);
      const regsMap = new Map(
        state.registrosHabitos.filter((r) => !r.deleted && r.fecha === f).map((r) => [r.habitoId, r.estado])
      );
      const hDia = habitosBase.map((h) => ({ ...h, estadoHoy: regsMap.get(h.id) || 'pendiente' }));
      const regD = state.registrosDias.find((r) => !r.deleted && r.fecha === f) || null;
      const comp = calcularCumplimiento({ tareas: tDia, habitos: hDia });
      const est = estadoDia({ fecha: f, hoy, tareasDia: tDia, habitosDia: hDia, registroDia: regD });
      if (est === 'tmv') {
        cell.style.background = 'var(--streak)';
        cell.style.opacity = '0.85';
      } else if (comp.porcentaje !== null && comp.porcentaje > 0) {
        cell.style.background = 'var(--done)';
        cell.style.opacity = (0.3 + 0.7 * (comp.porcentaje / 100)).toFixed(2);
      }
    } else {
      cell.style.opacity = '0.35';
    }
    grid.appendChild(cell);
  }

  card.innerHTML = `<div class="section-head" style="margin-bottom:4px;"><h2 class="section-label">Constancia</h2><span class="muted">${inicio.slice(5)} – ${fin.slice(5)}</span></div>`;
  card.appendChild(grid);
}

function crearBotonCheck(activo, ariaLabel, onClick) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn-check ${activo ? 'done-active' : ''}`;
  btn.innerHTML = ICON_CHECK;
  btn.setAttribute('aria-label', ariaLabel);
  btn.setAttribute('aria-pressed', activo ? 'true' : 'false');
  btn.addEventListener('click', onClick);
  return btn;
}

function crearBotonSimple(texto, onClick, claseExtra = '') {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn-sm ${claseExtra}`.trim();
  btn.textContent = texto;
  btn.addEventListener('click', onClick);
  return btn;
}

function toggleAcordeon(key) {
  expandedRowKey = expandedRowKey === key ? null : key;
  render();
}

function obtenerMetaYCaminoActual() {
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const trimObjetivo = trimestreDetallable(new Date());
  const semInfo = semanaDelTrimestre(new Date());

  const metaActual =
    metasActivas.find((m) => {
      const mT = m.trimestre || inferirTrimestre(m.fechaFin);
      const mA = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : trimObjetivo.anio));
      return mT === trimObjetivo.trimestre && mA === trimObjetivo.anio;
    }) ||
    metasActivas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimObjetivo.trimestre) ||
    metasActivas[0] ||
    null;

  if (!metaActual) {
    return {
      meta: null,
      paso: null,
      semana: semInfo.semana,
      esRevision: semInfo.esRevision,
    };
  }

  const pasosMeta = state.pasosRuta.filter(
    (p) => !p.deleted && p.tipo !== 'evento' && p.estado !== 'movido' && p.metaId === metaActual.id
  );
  const paso =
    pasosMeta.find((p) => p.tipo === 'checkpoint' && p.estado === 'pendiente') ||
    pasosMeta.find((p) => Number(p.semana) === semInfo.semana && p.estado === 'pendiente') ||
    pasosMeta.find((p) => p.estado === 'pendiente') ||
    null;

  return {
    meta: metaActual,
    paso,
    semana: semInfo.semana,
    esRevision: semInfo.esRevision,
  };
}

function aceptarODescartarPropuesta(propuesta, aceptada, metaId, semanaActual) {
  const f = fechaHoy();
  const now = Date.now();
  if (!aceptada) {
    guardarEnColeccion('historialAjustes', {
      id: crypto.randomUUID(),
      fecha: f,
      tipo: `descartada:${propuesta.tipo}`,
      propuestaId: propuesta.id,
      detalle: propuesta.titulo,
      updatedAt: now,
    });
    return { ok: true, descartada: true };
  }

  const res = aplicarPropuestaAdaptativa({
    propuesta,
    pasos: state.pasosRuta,
    metaId,
    semanaActual,
    hoyFecha: f,
    registroDiaHoy: obtenerRegistroDiaHoy(),
  });
  if (res.pasosModificados.length > 0) {
    const modSync = res.pasosModificados.map((p) => ({ ...p, updatedAt: now, deleted: false }));
    state.pasosRuta = mergeLWWLocal(state.pasosRuta, modSync);
    for (const p of modSync) {
      state.pendientes.pasosRuta[p.id] = p;
    }
  }
  if (res.registroDiaActualizado) {
    const rd = { ...res.registroDiaActualizado, updatedAt: now, deleted: false };
    state.registrosDias = mergeLWWLocal(state.registrosDias, [rd]);
    state.pendientes.registrosDias[rd.id] = rd;
  }
  const histSync = { ...res.historial, updatedAt: now };
  state.historialAjustes = mergeLWWLocal(state.historialAjustes, [histSync]);
  state.pendientes.historialAjustes[histSync.id] = histSync;
  guardarEstado();
  render();
  if (propuesta.tipo === 'revision_mensual') {
    mostrarCelebracionLottie({
      nombre: 'fin-mes',
      titulo: 'Revisión mensual lista',
      subtitulo: propuesta.titulo || '',
    });
  }
  if (res.desborda12Semanas) {
    mostrarToastDeshacer('Reajuste aplicado: algunos pasos quedaron en S12 (no se toca S13).', null);
  }
  sincronizar();
  return res;
}

function obtenerPropuestasHoy(semanaActual, enPretemporada = false) {
  const ahora = new Date();
  const plan = state.planesAnuales.find((p) => !p.deleted) || null;
  const progSem = progresoSemana({
    semana: semanaActual,
    pasos: state.pasosRuta,
    tareas: state.tareas,
  });
  const propuestas = evaluarAdaptacion({
    hoyFecha: fechaHoy(),
    diaSemana: ahora.getDay(),
    diaDelMes: ahora.getDate(),
    semanaActual,
    progresoSemanaActual: progSem.porcentaje,
    pasos: state.pasosRuta,
    cierresSemanales: state.cierresSemanales,
    planCreadoEn: plan?.creadoEn || plan?.updatedAt || null,
    enPretemporada,
    trimestreIniciado: !enPretemporada,
  });
  const resueltas = new Set(
    state.historialAjustes
      .filter((h) => !h.deleted && h.fecha === fechaHoy() && h.propuestaId)
      .map((h) => h.propuestaId)
  );
  return propuestas.filter((p) => !resueltas.has(p.id));
}

function renderPropuestaHoy(metaId, semanaActual, enPretemporada = false) {
  const box = document.getElementById('hoy-propuesta');
  const pendiente = obtenerPropuestasHoy(semanaActual, enPretemporada)[0] || null;
  if (!pendiente) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  document.getElementById('propuesta-titulo').textContent = pendiente.titulo;
  document.getElementById('propuesta-desc').textContent = pendiente.descripcion;
  document.getElementById('btn-aceptar-propuesta').onclick = () =>
    aceptarODescartarPropuesta(pendiente, true, metaId, semanaActual);
  document.getElementById('btn-descartar-propuesta').onclick = () =>
    aceptarODescartarPropuesta(pendiente, false, metaId, semanaActual);
}

function abrirFormNuevaTareaSheet(fecha = diaSeleccionadoHoy || fechaHoy(), forzarHighlight = false) {
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const pasosDisp = state.pasosRuta.filter((p) => !p.deleted && p.estado !== 'movido');
  abrirBottomSheet({
    titulo: forzarHighlight ? 'Actividad principal' : 'Nueva actividad',
    renderBody: (body, cerrar) => {
      const f = document.createElement('form');
      f.className = 'stack';
      f.innerHTML = `
        <input name="tit" type="text" placeholder="Ej. Revisar CV o preparar entrevista" maxlength="120" required />
        <input name="cant" type="number" min="1" value="1" placeholder="Cantidad" />
        ${metasActivas.length > 0 ? `<select name="meta"><option value="">Sin meta</option>${metasActivas.map((m) => `<option value="${m.id}">${m.titulo}</option>`).join('')}</select>` : ''}
        ${pasosDisp.length > 0 ? `<select name="paso"><option value="">Sin checkpoint</option>${pasosDisp.map((p) => `<option value="${p.id}">${p.titulo}</option>`).join('')}</select>` : ''}
        <div class="msg" data-msg></div>
        <button class="primary" type="submit">Agregar</button>
      `;
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const tareasDia = obtenerTareasDelDia(fecha);
        const esPrimera = forzarHighlight || obtenerTareasActivas(tareasDia).length === 0;
        const r = agregarTareaDiaria(tareasDia, {
          titulo: f.tit.value,
          cantidad: Math.max(1, Number(f.cant.value) || 1),
          metaId: f.meta?.value || null,
          pasoId: f.paso?.value || null,
          esHighlight: esPrimera,
        });
        if (!r.ok) {
          f.querySelector('[data-msg]').textContent = r.error;
          return;
        }
        cerrar();
        guardarEnColeccion('tareas', { ...r.tarea, fecha });
      });
      body.appendChild(f);
    },
  });
}

function abrirFormNuevoHabitoSheet() {
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  abrirBottomSheet({
    titulo: 'Nuevo hábito',
    renderBody: (body, cerrar) => {
      const f = document.createElement('form');
      f.className = 'stack';
      f.innerHTML = `
        <input name="nombre" type="text" placeholder="Nombre (ej. Hidratación)" required />
        <input name="previo" type="text" placeholder="Preparación previa (ej. Dejar botella lista)" required />
        <input name="disp" type="text" placeholder="Después de… (ej. termino de desayunar)" required />
        <input name="accion" type="text" placeholder="Acción diaria (ej. tomar un vaso de agua)" required />
        <input name="tmv" type="text" placeholder="Versión breve para días cargados (opcional)" />
        <label class="field"><span class="field-label">Recordatorio silencioso (opcional)</span><input name="hora" type="time" /></label>
        ${metasActivas.length > 0 ? `<select name="meta"><option value="">Sin meta</option>${metasActivas.map((m) => `<option value="${m.id}">${m.titulo}</option>`).join('')}</select>` : ''}
        <div class="msg" data-msg></div>
        <button class="primary" type="submit">Guardar hábito</button>
      `;
      f.addEventListener('submit', (e) => {
        e.preventDefault();
        const r = crearHabito({
          nombre: f.nombre.value,
          habitoPrevio: f.previo.value,
          disparadorRutina: f.disp.value,
          accion: f.accion.value,
          versionMinima: f.tmv.value,
          horaRecordatorio: f.hora.value || null,
          metaId: f.meta?.value || null,
        });
        if (!r.ok) {
          f.querySelector('[data-msg]').textContent = r.error;
          return;
        }
        if (esHabitoCopiaDeMeta(r.habito, metasActivas)) {
          f.querySelector('[data-msg]').textContent = 'Ese nombre coincide con una meta del trimestre. Creá un hábito concreto distinto.';
          return;
        }
        const habSync = { ...r.habito };
        delete habSync.estadoHoy;
        cerrar();
        guardarEnColeccion('habitos', habSync);
      });
      body.appendChild(f);
    },
  });
}

function abrirDetalleTareaSheet(t, tareasDia, esDiaDificil, fecha) {
  const metaAsoc = t.metaId ? state.metas.find((m) => !m.deleted && m.id === t.metaId) : null;
  abrirBottomSheet({
    titulo: t.titulo,
    renderBody: (body, cerrar) => {
      const wrap = document.createElement('div');
      wrap.className = 'stack';
      if (metaAsoc) {
        const mInfo = document.createElement('div');
        mInfo.className = 'muted';
        mInfo.textContent = metaAsoc.titulo;
        wrap.appendChild(mInfo);
      }

      const acts = document.createElement('div');
      acts.className = 'actions';
      acts.append(
        crearBotonSimple(t.estado === 'hecha' ? 'Reabrir' : 'Marcar hecha', () => {
          cerrar();
          actualizarEstadoTarea(t.id, t.estado === 'hecha' ? 'pendiente' : 'hecha', fecha);
        }),
        crearBotonSimple(esDiaDificil ? 'Quitar modo liviano' : 'Día liviano', () => {
          cerrar();
          toggleDiaDificilHoy(fecha);
        }),
        crearBotonSimple('Marcar principal', () => {
          cerrar();
          aplicarCambioTareas(marcarHighlight(tareasDia, t.id), fecha);
        }),
        crearBotonSimple('No hecha', () => {
          cerrar();
          actualizarEstadoTarea(t.id, t.estado === 'no_hecha' ? 'pendiente' : 'no_hecha', fecha);
        }),
        crearBotonSimple('No hacer hoy', () => {
          cerrar();
          aplicarCambioTareas(moverTareaANoHacer(tareasDia, t.id), fecha);
        })
      );

      const fEdit = document.createElement('form');
      fEdit.className = 'row-form';
      fEdit.innerHTML = `<input name="tit" type="text" value="${t.titulo}" maxlength="120" required /><button class="primary" type="submit">Renombrar</button>`;
      fEdit.addEventListener('submit', (e) => {
        e.preventDefault();
        const nv = fEdit.tit.value.trim();
        if (!nv) return;
        cerrar();
        guardarEnColeccion('tareas', { ...t, titulo: nv });
      });

      wrap.append(acts, fEdit);
      if (Array.isArray(t.submetas) && t.submetas.length > 0) {
        const subList = document.createElement('div');
        subList.className = 'submeta-list';
        t.submetas.forEach((s, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `submeta-btn ${s.hecha ? 'hecha' : ''}`;
          btn.textContent = `${s.hecha ? '✓' : '○'} ${s.titulo}`;
          btn.addEventListener('click', () => {
            const nuevas = t.submetas.map((item, j) => (j === idx ? { ...item, hecha: !item.hecha } : item));
            t.submetas = nuevas;
            btn.classList.toggle('hecha', nuevas[idx].hecha);
            btn.textContent = `${nuevas[idx].hecha ? '✓' : '○'} ${s.titulo}`;
            guardarEnColeccion('tareas', { ...t, submetas: nuevas });
          });
          subList.appendChild(btn);
        });
        wrap.appendChild(subList);
      }
      body.appendChild(wrap);
    },
  });
}

function abrirDetalleHabitoSheet(h, autoInfo, esDiaDificil, fecha) {
  abrirBottomSheet({
    titulo: h.nombre,
    renderBody: (body, cerrar) => {
      const wrap = document.createElement('div');
      wrap.className = 'stack';
      wrap.innerHTML = `
        <div class="habito-regla">${h.reglaSiEntonces}</div>
        <div class="muted">Preparación previa: ${h.habitoPrevio}</div>
        <div class="muted">Versión breve: ${h.versionMinima || h.accion}</div>
        ${h.horaRecordatorio ? `<div class="muted">Recordatorio: ${h.horaRecordatorio}</div>` : ''}
        <div class="habito-auto-wrap">
          <div class="habito-auto-bar"><div class="habito-auto-fill" style="width:${autoInfo.porcentaje}%"></div></div>
          <span class="muted">${autoInfo.dias}/${autoInfo.objetivo} d</span>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'actions';
      acts.append(
        crearBotonSimple(esDiaDificil ? 'Quitar modo liviano' : 'Día liviano', () => {
          cerrar();
          toggleDiaDificilHoy(fecha);
        }),
        crearBotonSimple('No hecho', () => {
          cerrar();
          actualizarEstadoHabito(h.id, h.estadoHoy === 'no_hecho' ? 'pendiente' : 'no_hecho', fecha);
        }, h.estadoHoy === 'no_hecho' ? 'miss-active' : '')
      );
      wrap.appendChild(acts);
      body.appendChild(wrap);
    },
  });
}

function aplicarOrdenHoy() {
  const ahora = new Date();
  const cfg = obtenerConfigNotif();
  const { franja, etiqueta, orden } = ordenSeccionesHoy(ahora.getHours());
  const cont = document.getElementById('hoy-sections');
  const secCierre = document.getElementById('sec-cierre');
  const [ch, cm] = String(cfg.horaCorte?.hora || '20:00').split(':').map(Number);
  const minsAhora = ahora.getHours() * 60 + ahora.getMinutes();
  const minsCorte = (Number.isFinite(ch) ? ch : 20) * 60 + (Number.isFinite(cm) ? cm : 0);
  const esNocheSuave = cfg.horaCorte?.activo !== false && minsAhora >= minsCorte;
  document.body.classList.toggle('modo-noche-suave', vistaActual === 'hoy' && esNocheSuave);
  secCierre.classList.toggle('hidden', !esNocheSuave && franja !== 'noche');
  orden.forEach((clave, idx) => {
    const sec = cont.querySelector(`[data-sec="${clave}"]`);
    if (sec) sec.style.order = String(idx);
  });
  return { franja, etiqueta, esNocheSuave };
}

function formatoFechaApple(fechaStr) {
  try {
    return new Intl.DateTimeFormat('es-AR', { weekday: 'short', day: 'numeric', month: 'short' })
      .format(new Date(`${fechaStr}T12:00:00`))
      .toUpperCase()
      .replace(/\./g, '');
  } catch {
    return fechaStr;
  }
}

// Render principal
function render() {
  const hoy = fechaHoy();
  if (!diaSeleccionadoHoy) diaSeleccionadoHoy = hoy;
  const fechaSel = diaSeleccionadoHoy;
  aplicarOrdenHoy();
  const { meta, semana } = obtenerMetaYCaminoActual();

  const rachaInfo = rachaFlexible(state.registrosDias.filter((r) => !r.deleted));
  ultimaRachaMostrada = rachaInfo.rachaActual;
  const topbarFecha = document.getElementById('topbar-fecha');
  if (topbarFecha) {
    topbarFecha.textContent = formatoFechaApple(vistaActual === 'hoy' ? fechaSel : hoy);
  }

  if (vistaActual === 'hoy') {
    renderWeekStripHoy(hoy, fechaSel);
    const tareasHoy = obtenerTareasDelDia(fechaSel);
    const habitosHoy = obtenerHabitosDelDia(fechaSel);
    const regDia = state.registrosDias.find((r) => !r.deleted && r.fecha === fechaSel) || null;
    const esDiaDificil = Boolean(regDia && regDia.diaDificil);

    const activas = obtenerTareasActivas(tareasHoy);
    const noHacer = tareasHoy.filter((t) => t.estado === 'no_hacer');
    const rocaTask = activas.find((t) => t.esHighlight) || null;

    const cumplimiento = calcularCumplimiento({ tareas: tareasHoy, habitos: habitosHoy });
    const segsHoy = segmentosAnilloPorMeta({
      metas: state.metas,
      tareas: tareasHoy,
      habitos: habitosHoy,
      pasos: state.pasosRuta,
    });
    renderProgreso(cumplimiento, segsHoy.segmentos, { meta, rocaTask, rachaInfo, activas, esDiaDificil, fechaSel, semana });
    renderTarjetaCentralHoy(hoy);
    renderPropuestaHoy(meta?.id || null, semana, false);

    // Actividades principales del día (máx. 3, sin Pomodoro pegado a tareas)
    const btnAggAct = document.getElementById('btn-agregar-actividad');
    if (btnAggAct) {
      btnAggAct.classList.toggle('hidden', activas.length >= MAX_TAREAS_DIARIAS || activas.length === 0);
      btnAggAct.onclick = () => abrirFormNuevaTareaSheet(fechaSel, activas.length === 0);
    }
    const listaRoca = document.getElementById('lista-roca');
    listaRoca.innerHTML = '';
    if (activas.length === 0) {
      const btnEmptyT = document.createElement('button');
      btnEmptyT.type = 'button';
      btnEmptyT.className = 'secondary';
      btnEmptyT.textContent = '+ Agregar actividad de hoy';
      btnEmptyT.addEventListener('click', () => abrirFormNuevaTareaSheet(fechaSel, true));
      listaRoca.appendChild(btnEmptyT);
    } else {
      const ordenadas = [...activas].sort((a, b) => (a.estado === 'hecha' ? 1 : 0) - (b.estado === 'hecha' ? 1 : 0));
      for (const t of ordenadas) {
        const metaT = (t.metaId && state.metas.find((m) => !m.deleted && m.id === t.metaId)) || meta;
        const colorKeyT = metaT?.color || 'blue';
        const row = document.createElement('article');
        row.className = `row-card ${t.estado === 'hecha' ? 'done-row' : ''}`;

        const mainRow = document.createElement('div');
        mainRow.className = 'row-main';

        const icoT = document.createElement('span');
        icoT.className = 'svg-circle-badge';
        icoT.style.width = '36px';
        icoT.style.height = '36px';
        icoT.style.background = COLOR_META_BG15[colorKeyT] || 'rgba(59,130,246,0.16)';
        icoT.style.color = COLOR_META_CSS[colorKeyT] || 'var(--accent)';
        icoT.innerHTML = iconoMetaSVG(metaT);

        const textCol = document.createElement('div');
        textCol.className = 'row-text';
        textCol.setAttribute('role', 'button');
        textCol.tabIndex = 0;
        textCol.addEventListener('click', () => abrirDetalleTareaSheet(t, tareasHoy, esDiaDificil, fechaSel));
        textCol.addEventListener('keydown', (e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            abrirDetalleTareaSheet(t, tareasHoy, esDiaDificil, fechaSel);
          }
        });

        const titT = document.createElement('div');
        titT.className = `item-title ${t.estado === 'hecha' ? 'hecha' : t.estado === 'no_hecha' ? 'no_hecha' : ''}`;
        titT.textContent = t.titulo;
        textCol.appendChild(titT);
        if (t.esHighlight) {
          const badgeP = document.createElement('div');
          badgeP.className = 'muted';
          badgeP.textContent = 'Principal';
          textCol.appendChild(badgeP);
        }

        const chk = crearBotonCheck(t.estado === 'hecha', `Marcar actividad "${t.titulo}"`, () => {
          const next = t.estado === 'hecha' ? 'pendiente' : 'hecha';
          animarCheck(chk, next === 'hecha');
          actualizarEstadoTarea(t.id, next, fechaSel);
          if (next === 'hecha') {
            mostrarToastDeshacer('Hecha', () => actualizarEstadoTarea(t.id, t.estado, fechaSel));
          }
        });
        chk.classList.add('btn-check-sq');

        mainRow.append(icoT, textCol, chk);
        row.appendChild(mainRow);
        listaRoca.appendChild(row);
      }
    }

    // Cierre nocturno (iconografía simple + Prepará mañana)
    const pendientesHoy = activas.filter((t) => t.estado === 'pendiente').length + habitosHoy.filter((h) => h.estadoHoy === 'pendiente').length;
    document.getElementById('hoy-cierre-resumen').textContent =
      pendientesHoy === 0
        ? 'Día al día.'
        : `${pendientesHoy} pendientes`;
    renderCierreNocturnoHoy(regDia);

    // Hábitos (ícono SVG en círculo al 15% + nombre + ✓ cuadrado; detalle en bottom sheet)
    const btnAggHab = document.getElementById('btn-agregar-habito');
    const habitosOrdenados = [...habitosHoy].sort((a, b) => (a.estadoHoy === 'hecho' ? 1 : 0) - (b.estadoHoy === 'hecho' ? 1 : 0));
    const listaHabitos = document.getElementById('lista-habitos');
    const listaGraduados = document.getElementById('lista-habitos-graduados');
    const detailsGraduados = document.getElementById('details-habitos-graduados');
    const summaryGraduados = document.getElementById('summary-habitos-graduados');
    listaHabitos.innerHTML = '';
    if (listaGraduados) listaGraduados.innerHTML = '';

    const renderHabitoCard = (h, autoInfo) => {
      const metaHab = h.metaId ? state.metas.find((m) => !m.deleted && m.id === h.metaId) : null;
      const colorKeyH = metaHab?.color || 'blue';
      const colorHab = COLOR_META_CSS[colorKeyH] || 'var(--accent)';
      const bgHab = COLOR_META_BG15[colorKeyH] || 'rgba(59,130,246,0.15)';

      const card = document.createElement('article');
      card.dataset.habitoId = h.id;
      card.className = `row-card ${h.estadoHoy === 'hecho' ? 'done-row' : ''} ${habitoDestacadoId === h.id ? 'habito-destacado' : ''}`;

      const mainRow = document.createElement('div');
      mainRow.className = 'row-main';

      const ico = document.createElement('span');
      ico.className = 'svg-circle-badge';
      ico.style.width = '36px';
      ico.style.height = '36px';
      ico.style.background = bgHab;
      ico.style.color = colorHab;
      ico.innerHTML = metaHab ? iconoMetaSVG(metaHab) : ICON_HABIT;

      const textCol = document.createElement('div');
      textCol.className = 'row-text';
      textCol.setAttribute('role', 'button');
      textCol.tabIndex = 0;
      textCol.addEventListener('click', () => abrirDetalleHabitoSheet(h, autoInfo, esDiaDificil, fechaSel));
      textCol.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          abrirDetalleHabitoSheet(h, autoInfo, esDiaDificil, fechaSel);
        }
      });

      const title = document.createElement('div');
      title.className = `item-title ${h.estadoHoy === 'hecho' ? 'hecha' : h.estadoHoy === 'no_hecho' ? 'no_hecha' : ''}`;
      title.textContent = h.nombre;
      textCol.appendChild(title);

      const checkBtn = crearBotonCheck(h.estadoHoy === 'hecho', `Marcar hábito "${h.nombre}"`, () => {
        const prev = h.estadoHoy;
        const next = prev === 'hecho' ? 'pendiente' : 'hecho';
        animarCheck(checkBtn, next === 'hecho');
        actualizarEstadoHabito(h.id, next, fechaSel);
        if (next === 'hecho') {
          mostrarToastDeshacer('Hecho', () => actualizarEstadoHabito(h.id, prev, fechaSel));
        }
      });
      checkBtn.classList.add('btn-check-sq');

      mainRow.append(ico, textCol, checkBtn);
      card.appendChild(mainRow);
      return card;
    };

    const habitosActivos = [];
    const habitosGraduados = [];
    for (const h of habitosOrdenados) {
      const auto = progresoAutomatizacion(h, state.registrosHabitos);
      if (auto.graduado || h.graduadoEn) habitosGraduados.push({ h, auto });
      else habitosActivos.push({ h, auto });
    }

    if (btnAggHab) {
      btnAggHab.classList.toggle('hidden', habitosActivos.length === 0);
      btnAggHab.onclick = abrirFormNuevoHabitoSheet;
    }

    if (habitosActivos.length === 0 && habitosGraduados.length === 0) {
      const btnEmptyH = document.createElement('button');
      btnEmptyH.type = 'button';
      btnEmptyH.className = 'secondary';
      btnEmptyH.textContent = '+ Agregar';
      btnEmptyH.addEventListener('click', abrirFormNuevoHabitoSheet);
      listaHabitos.appendChild(btnEmptyH);
    } else {
      for (const item of habitosActivos) {
        listaHabitos.appendChild(renderHabitoCard(item.h, item.auto));
      }
      if (detailsGraduados && summaryGraduados && listaGraduados) {
        detailsGraduados.classList.toggle('hidden', habitosGraduados.length === 0);
        summaryGraduados.textContent = `Hábitos graduados (${habitosGraduados.length})`;
        for (const item of habitosGraduados) {
          listaGraduados.appendChild(renderHabitoCard(item.h, item.auto));
        }
      }
      if (habitoDestacadoId) {
        const elDest = document.querySelector(`[data-habito-id="${habitoDestacadoId}"]`);
        if (elDest) {
          elDest.scrollIntoView({ behavior: esMovimientoReducido() ? 'auto' : 'smooth', block: 'center' });
        }
      }
    }

    // No hacer / Pospuestas (oculto si 0 ítems)
    const secNoHacer = document.getElementById('sec-no-hacer');
    if (secNoHacer) secNoHacer.classList.toggle('hidden', noHacer.length === 0);
    document.getElementById('summary-no-hacer').textContent = `Pospuestas (${noHacer.length})`;
    const listaNoHacer = document.getElementById('lista-no-hacer');
    listaNoHacer.innerHTML = '';
    for (const t of noHacer) {
      const card = document.createElement('article');
      card.className = 'row-card';
      const row = document.createElement('div');
      row.className = 'row-main';
      const span = document.createElement('span');
      span.className = 'row-text muted item-recesivo';
      span.textContent = t.titulo;
      const reactivar = crearBotonSimple('Volver a hoy', () => {
        if (obtenerTareasActivas(tareasHoy).length >= MAX_TAREAS_DIARIAS) {
          mostrarToastDeshacer('Ya hay 3 tareas activas hoy.', null);
          return;
        }
        guardarEnColeccion('tareas', { ...t, estado: 'pendiente' });
      });
      row.append(span, reactivar);
      card.appendChild(row);
      listaNoHacer.appendChild(card);
    }
  }

  const ctx = crearContextoVistas();
  if (vistaActual === 'plan') renderPlan(ctx);
  if (vistaActual === 'semana') renderSemana(ctx);
  if (vistaActual === 'trimestre') renderTrimestre(ctx);
  if (vistaActual === 'anio') renderAnio(ctx);
  if (vistaActual === 'ajustes') cargarInputsNotif();

  // B1: animar solo transform con fill:'none' (nunca dejar contenido en opacity: 0)
  if (!esMovimientoReducido()) {
    const visibleSec = vistas[vistaActual];
    if (visibleSec) {
      visibleSec.querySelectorAll('.card, .row-card').forEach((el, idx) => {
        el.style.opacity = '1';
        if (typeof el.animate === 'function' && idx < 6) {
          el.animate(
            [{ transform: 'translateY(6px)' }, { transform: 'translateY(0)' }],
            { duration: 180, delay: idx * 30, fill: 'none', easing: 'ease-out' }
          );
        }
      });
    }
  }
}

async function pedirSugerenciaIA(accion, datos = {}) {
  const token = leerToken();
  if (!token) {
    return {
      ok: false,
      fallback: true,
      error: 'Configurá tu Código de sincronización en Ajustes para usar sugerencias opcionales de IA.',
    };
  }
  try {
    const resp = await fetch('/api/ia/sugerir', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ accion, datos }),
    });
    if (resp.status === 401) {
      return { ok: false, fallback: true, error: 'Código inválido para IA; continúa con reglas locales.' };
    }
    const data = await resp.json();
    return data;
  } catch (err) {
    return { ok: false, fallback: true, error: `Sin conexión con IA (${err.message}); continúa con reglas.` };
  }
}

function crearContextoVistas() {
  return {
    state,
    hoy: fechaHoy,
    lunesDeSemana,
    guardarEnColeccion,
    mergeLWWLocal,
    guardarEstado,
    sincronizar,
    mostrarVista,
    render,
    crearBotonCheck,
    crearBotonSimple,
    actualizarEstadoTarea,
    actualizarEstadoHabito,
    obtenerPropuestasHoy,
    aceptarODescartarPropuesta,
    pedirSugerenciaIA,
    editarEnPlan: (seccion = 'enfoque', metaId = null) => {
      abrirEditorPlan(seccion, metaId, crearContextoVistas());
      mostrarVista('plan');
    },
    abrirTrimestre: (idx = 0) => {
      seleccionarTrimestre(idx);
      mostrarVista('trimestre');
    },
    estadoPlanActual: () =>
      estadoPlan({
        planAnual: state.planesAnuales.find((p) => !p.deleted) || null,
        metas: state.metas,
        cierresSemanales: state.cierresSemanales,
        semanaInicioActual: lunesDeSemana(fechaHoy()),
      }),
  };
}

function renderSelectMetasYPasos() {
  // Las metas y pasos se cargan dinámicamente en bottom sheets
}

function aplicarCambioTareas(resultado, fecha = fechaHoy()) {
  if (!resultado.ok) return;
  const prevMap = new Map(state.tareas.map((t) => [t.id, t]));
  const cambiadas = [];
  for (const t of resultado.tareas) {
    const prev = prevMap.get(t.id);
    if (!prev || prev.estado !== t.estado || prev.esHighlight !== t.esHighlight || prev.titulo !== t.titulo) {
      cambiadas.push({ ...t, fecha: t.fecha || fecha });
    }
  }
  if (cambiadas.length > 0) {
    guardarEnColeccion('tareas', cambiadas);
  }
}

function capturarSnapshotHoy(fecha = fechaHoy()) {
  const tareasHoy = obtenerTareasDelDia(fecha);
  const habitosHoy = obtenerHabitosDelDia(fecha);
  const comp = calcularCumplimiento({ tareas: tareasHoy, habitos: habitosHoy });
  const racha = rachaFlexible(state.registrosDias.filter((r) => !r.deleted));
  const pasosDone = state.pasosRuta
    .filter((p) => !p.deleted && p.estado === 'hecho')
    .map((p) => p.id);
  return {
    tareasHoy,
    habitosHoy,
    cumplimientoPct: comp.porcentaje,
    rachaActual: racha.rachaActual,
    pasoCompletadoIds: pasosDone,
  };
}

function obtenerSemanaEstados(fecha = fechaHoy()) {
  const hoy = fechaHoy();
  const lunes = lunesDeSemana(fecha);
  const habitosBase = state.habitos.filter((h) => !h.deleted);
  const diasSemana = [];
  let diaHoyIdx = 0;
  for (let i = 0; i < 7; i++) {
    const f = sumarDiasISO(lunes, i);
    if (f === fecha) diaHoyIdx = i;
    const tDia = state.tareas.filter((t) => !t.deleted && t.fecha === f);
    const regsMap = new Map(
      state.registrosHabitos.filter((r) => !r.deleted && r.fecha === f).map((r) => [r.habitoId, r.estado])
    );
    const hDia = habitosBase.map((h) => ({ ...h, estadoHoy: regsMap.get(h.id) || 'pendiente' }));
    const regD = state.registrosDias.find((r) => !r.deleted && r.fecha === f) || null;
    diasSemana.push({ fecha: f, estado: estadoDia({ fecha: f, hoy, tareasDia: tDia, habitosDia: hDia, registroDia: regD }) });
  }
  return { diasSemana, diaHoyIdx };
}

function reaccionarCelebracion(antes, fecha = fechaHoy(), extraVoto = '') {
  const despues = capturarSnapshotHoy(fecha);
  const evs = eventosCelebracion(antes, despues);
  const principal = evs.find((e) => e.intensidad === 'alta') || evs.find((e) => e.intensidad === 'media') || evs[0];
  const rachaSubio = despues.rachaActual > (antes.rachaActual || 0);
  const rocaCompleta = evs.some((e) => e.intensidad === 'alta') || evs.some((e) => e.tipo === 'roca' || e.tipo === 'roca_hecha' || e.tipo === 'dia_100');

  if (rachaSubio || rocaCompleta) {
    const { diasSemana, diaHoyIdx } = obtenerSemanaEstados(fecha);
    const nRacha = Math.max(1, despues.rachaActual);
    const tit = rachaSubio
      ? nRacha === 1
        ? '¡Racha de 1 día!'
        : `¡Racha de ${nRacha} días!`
      : '¡Actividad principal cumplida!';
    mostrarCelebracionRacha({
      nombre: rachaSubio ? 'racha-llama' : 'roca-dia',
      titulo: tit,
      subtitulo: extraVoto || principal?.frase || '',
      diasSemana,
      diaHoyIdx,
    });
    return;
  }

  const banner = document.getElementById('celebracion-banner');
  const frase = [principal?.frase, extraVoto].filter(Boolean).join(' · ');
  if (banner && frase) {
    banner.textContent = frase;
    banner.classList.remove('hidden');
    if (celebracionTimer) clearTimeout(celebracionTimer);
    celebracionTimer = setTimeout(() => banner.classList.add('hidden'), 3400);
  }
}

function textoVotoIdentidad(metaId) {
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const meta = (metaId && metasActivas.find((m) => m.id === metaId)) || metasActivas.find((m) => m.identidad) || null;
  if (!meta || !meta.identidad) return '';
  const votosT = state.tareas.filter((t) => !t.deleted && t.estado === 'hecha' && (!t.metaId || t.metaId === meta.id)).length;
  const habIds = new Set(state.habitos.filter((h) => !h.deleted && (!h.metaId || h.metaId === meta.id)).map((h) => h.id));
  const votosH = state.registrosHabitos.filter((r) => !r.deleted && r.estado === 'hecho' && habIds.has(r.habitoId)).length;
  const total = votosT + votosH;
  return `+1 voto: ${meta.identidad} (${total})`;
}

function sincronizarRegistroDia(fecha = fechaHoy()) {
  const tareasDia = obtenerTareasDelDia(fecha);
  const habitosDia = obtenerHabitosDelDia(fecha);
  const prev = state.registrosDias.find((r) => !r.deleted && r.fecha === fecha) || null;
  const est = estadoDia({
    fecha,
    hoy: fechaHoy(),
    tareasDia,
    habitosDia,
    registroDia: prev,
  });
  const ahora = Date.now();
  const nuevoReg = {
    ...(prev || {}),
    id: prev?.id || fecha,
    fecha,
    estado: est,
    diaDificil: Boolean(prev?.diaDificil),
    updatedAt: ahora,
    deleted: false,
  };
  state.registrosDias = mergeLWWLocal(state.registrosDias, [nuevoReg]);
  state.pendientes.registrosDias[nuevoReg.id] = nuevoReg;
}

function actualizarEstadoTarea(id, nuevoEstado, fecha = fechaHoy()) {
  const antes = capturarSnapshotHoy(fecha);
  const tareasDia = obtenerTareasDelDia(fecha);
  const tareaObj = tareasDia.find((t) => t.id === id) || null;
  const r = cambiarEstadoTarea(tareasDia, id, nuevoEstado);
  if (r.ok) {
    const prevMap = new Map(tareasDia.map((t) => [t.id, t]));
    const now = Date.now();
    const cambiadas = [];
    for (const t of r.tareas) {
      const p = prevMap.get(t.id);
      if (!p || p.estado !== t.estado || p.esHighlight !== t.esHighlight || p.titulo !== t.titulo) {
        cambiadas.push({ ...t, fecha: t.fecha || fecha, updatedAt: now, deleted: false });
      }
    }
    if (cambiadas.length > 0) {
      state.tareas = mergeLWWLocal(state.tareas, cambiadas);
      for (const c of cambiadas) state.pendientes.tareas[c.id] = c;
    }
  }
  sincronizarRegistroDia(fecha);
  guardarEstado();
  render();
  const voto = nuevoEstado === 'hecha' ? textoVotoIdentidad(tareaObj?.metaId) : '';
  reaccionarCelebracion(antes, fecha, voto);
  sincronizar();
}

function actualizarEstadoHabito(id, nuevoEstado, fecha = fechaHoy()) {
  const antes = capturarSnapshotHoy(fecha);
  const existente = state.registrosHabitos.find((r) => r.habitoId === id && r.fecha === fecha);
  const habObj = state.habitos.find((h) => !h.deleted && h.id === id) || null;
  const now = Date.now();
  const reg = {
    id: existente?.id || `${id}_${fecha}`,
    habitoId: id,
    fecha,
    estado: nuevoEstado,
    updatedAt: now,
    deleted: false,
  };
  state.registrosHabitos = mergeLWWLocal(state.registrosHabitos, [reg]);
  state.pendientes.registrosHabitos[reg.id] = reg;
  if (habObj && nuevoEstado === 'hecho') {
    const auto = progresoAutomatizacion(habObj, state.registrosHabitos);
    const recienGraduado = auto.graduado && !habObj.graduadoEn;
    const habAct = {
      ...habObj,
      diasCumplidosTotal: auto.dias,
      graduadoEn: auto.graduado ? habObj.graduadoEn || fecha : habObj.graduadoEn || null,
      pospuestoHasta: null,
      updatedAt: now,
      deleted: false,
    };
    state.habitos = mergeLWWLocal(state.habitos, [habAct]);
    state.pendientes.habitos[habAct.id] = habAct;
    if (recienGraduado) {
      mostrarCelebracionLottie({
        nombre: 'habito-graduado',
        titulo: '¡Hábito automatizado!',
        subtitulo: `${habObj.nombre} · 66 días cumplidos.`,
      });
    }
  }
  sincronizarRegistroDia(fecha);
  guardarEstado();
  render();
  const voto = nuevoEstado === 'hecho' ? textoVotoIdentidad(habObj?.metaId) : '';
  reaccionarCelebracion(antes, fecha, voto);
  sincronizar();
}

// Cierre del día (solo íconos + Prepará mañana)
const RITUAL_OPCIONES = [
  { id: 'meditar', label: 'Meditar', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="5" r="2"/><path d="M5 19c2-4 5-6 7-6s5 2 7 6"/><path d="M9 14l3-4 3 4"/></svg>' },
  { id: 'journaling', label: 'Escribir', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>' },
  { id: 'lectura', label: 'Lectura', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>' },
  { id: 'nada', label: 'Ninguno', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>' },
];

function svgAnimo(nivel) {
  const bocas = {
    1: '<path d="M8 16s1.5-2 4-2 4 2 4 2"/>',
    2: '<path d="M9 15.5c1-.8 2-.8 6 0"/>',
    3: '<path d="M9 15h6"/>',
    4: '<path d="M8.5 14.5c1 1.5 2.5 2 3.5 2s2.5-.5 3.5-2"/>',
    5: '<path d="M8 14c1.2 2 2.8 2.5 4 2.5s2.8-.5 4-2.5"/>',
  };
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M9 9.5h.01M15 9.5h.01"/>${bocas[nivel] || bocas[3]}</svg>`;
}

function svgEnergia(nivel) {
  const bars = Array.from({ length: nivel }, (_, i) => {
    const h = 4 + i * 4;
    const x = 6 + i * 5;
    return `<rect x="${x}" y="${18 - h}" width="3" height="${h}" rx="1" fill="currentColor" stroke="none"/>`;
  }).join('');
  return `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">${bars}</svg>`;
}

function renderCierreNocturnoHoy(regDia) {
  const animoEl = document.getElementById('cierre-animo');
  const energiaEl = document.getElementById('cierre-energia');
  const ritualEl = document.getElementById('cierre-ritual');
  const mananaEl = document.getElementById('cierre-manana');
  if (!animoEl || !energiaEl || !ritualEl || !mananaEl) return;

  animoEl.innerHTML = '';
  for (let n = 1; n <= 5; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `icon-choice ${regDia?.animo === n ? 'selected' : ''}`;
    b.setAttribute('aria-label', `Ánimo ${n} de 5`);
    b.setAttribute('aria-pressed', regDia?.animo === n ? 'true' : 'false');
    b.innerHTML = svgAnimo(n);
    b.addEventListener('click', () => actualizarRegistroDiaCampos({ animo: regDia?.animo === n ? null : n }));
    animoEl.appendChild(b);
  }

  energiaEl.innerHTML = '';
  for (let n = 1; n <= 3; n++) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `icon-choice ${regDia?.energia === n ? 'selected' : ''}`;
    b.setAttribute('aria-label', `Energía ${n} de 3`);
    b.setAttribute('aria-pressed', regDia?.energia === n ? 'true' : 'false');
    b.innerHTML = svgEnergia(n);
    b.addEventListener('click', () => actualizarRegistroDiaCampos({ energia: regDia?.energia === n ? null : n }));
    energiaEl.appendChild(b);
  }

  ritualEl.innerHTML = '';
  for (const r of RITUAL_OPCIONES) {
    const activo = regDia?.ritualNocturno === r.id;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `icon-choice ${activo ? 'selected' : ''}`;
    b.setAttribute('aria-label', r.label);
    b.setAttribute('aria-pressed', activo ? 'true' : 'false');
    b.innerHTML = r.svg;
    b.addEventListener('click', () => actualizarRegistroDiaCampos({ ritualNocturno: activo ? null : r.id }));
    ritualEl.appendChild(b);
  }

  mananaEl.innerHTML = '';
  const items = Array.isArray(regDia?.preparadoManana) ? regDia.preparadoManana : [];
  items.forEach((texto, idx) => {
    const row = document.createElement('div');
    row.className = 'row-card';
    row.innerHTML = `<div class="section-head" style="margin-bottom:0;"><span>${texto}</span></div>`;
    row.querySelector('.section-head').appendChild(
      crearBotonSimple('×', () => {
        const next = items.filter((_, j) => j !== idx);
        actualizarRegistroDiaCampos({ preparadoManana: next });
      })
    );
    mananaEl.appendChild(row);
  });
}

document.getElementById('form-manana')?.addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = document.getElementById('manana-input');
  const txt = inp?.value.trim();
  if (!txt) return;
  const regDia = obtenerRegistroDiaHoy();
  const actual = Array.isArray(regDia?.preparadoManana) ? regDia.preparadoManana : [];
  if (actual.length >= 3) return;
  inp.value = '';
  actualizarRegistroDiaCampos({ preparadoManana: [...actual, txt] });
});

const AYUDA_POR_VISTA = {
  hoy: {
    titulo: 'Ayuda · Hoy',
    items: [
      ['Anillo de colores', 'Cada color muestra cuánto avanzaste en esa meta hoy.'],
      ['Bloque de foco automático', 'Cuando estás dentro de uno de tus horarios configurados, Constancia se reemplaza automáticamente por el temporizador fijo del bloque. Marcá tus actividades a medida que las completes.'],
      ['Racha flexible', 'Tenés 1 día de gracia por semana para que un imprevisto no corte tu constancia. En un día liviano alcanza con tu versión breve.'],
      ['Hábitos y 66 días', 'Cada hábito suma días hacia su automatización (~66 días). Al llegar pasa a Hábitos graduados.'],
      ['Cierre nocturno', 'Después de tu hora de corte podés registrar ánimo, energía, ritual nocturno y hasta 3 preparativos para mañana.'],
    ],
  },
  semana: {
    titulo: 'Ayuda · Semana',
    items: [
      ['Indicadores diarios', '● Día cumplido · ◐ Día liviano cumplido · ○ Pendiente.'],
      ['Hábitos de la semana', 'Los 7 círculos muestran de lunes a domingo qué días cumpliste cada hábito.'],
    ],
  },
  trimestre: {
    titulo: 'Ayuda · Trimestre',
    items: [
      ['Checkpoints libres', 'Cada meta se divide en los checkpoints que definiste en tu orden propio, sin depender de semanas fijas.'],
      ['Planilla mensual', 'Cada día muestra puntos de color según tu cumplimiento en las metas activas.'],
    ],
  },
  anio: {
    titulo: 'Ayuda · Año',
    items: [
      ['Anillo anual', 'Resume el avance de los 4 trimestres del ciclo, cada uno con el color de su meta.'],
      ['Editar metas', 'Tocá el botón Editar para ajustar metas o checkpoints en Plan.'],
    ],
  },
  plan: {
    titulo: 'Ayuda · Plan',
    items: [
      ['Resumen del plan', 'Muestra tu enfoque del año, tus áreas de vida, horarios configurados y las 4 metas trimestrales en grilla.'],
      ['Editar mi plan', 'El botón inferior te permite volver a cualquier sección (enfoque, horarios, metas, checkpoints o actividades).'],
    ],
  },
  ajustes: {
    titulo: 'Ayuda · Ajustes',
    items: [
      ['Guardado automático', 'En esta PC tus datos se guardan automáticamente sin necesitar código. Si conectás otro dispositivo, pegá aquí tu código de sincronización.'],
      ['Notificaciones y cierre', 'Elegí tus horarios de aviso y la hora de corte para el modo noche suave.'],
      ['iPhone (iOS 16.4+)', 'Para recibir notificaciones en iPhone tocá Compartir y "Agregar a pantalla de inicio", y abrí la app desde ahí.'],
    ],
  },
};

document.getElementById('btn-ayuda-vista')?.addEventListener('click', () => {
  const info = AYUDA_POR_VISTA[vistaActual] || AYUDA_POR_VISTA.hoy;
  abrirBottomSheet({
    titulo: info.titulo,
    renderBody: (body) => {
      const wrap = document.createElement('div');
      wrap.className = 'ayuda-lista';
      for (const [tit, desc] of info.items) {
        const it = document.createElement('div');
        it.className = 'ayuda-item';
        it.innerHTML = `<div class="item-title">${tit}</div><div class="muted">${desc}</div>`;
        wrap.appendChild(it);
      }
      body.appendChild(wrap);
    },
  });
});

// Web Push (UC-01) & NLM
const estadoEl = document.getElementById('estado');
const horaEl = document.getElementById('nlm-roca-hora');
const iosAviso = document.getElementById('ios-aviso');

function cargarInputsNotif() {
  const cfg = obtenerConfigNotif();
  const setVal = (id, prop, val) => {
    const el = document.getElementById(id);
    if (el) el[prop] = val;
  };
  setVal('nlm-roca-activo', 'checked', cfg.bloqueRoca.activo !== false);
  setVal('nlm-roca-hora', 'value', cfg.bloqueRoca.hora || '08:30');
  setVal('nlm-corte-activo', 'checked', cfg.horaCorte.activo !== false);
  setVal('nlm-corte-hora', 'value', cfg.horaCorte.hora || '20:00');
  setVal('nlm-domingo-activo', 'checked', cfg.domingo.activo !== false);
  setVal('nlm-domingo-hora', 'value', cfg.domingo.hora || '19:00');
}

function guardarInputsNotif() {
  const cfg = obtenerConfigNotif();
  const actualizado = {
    ...cfg,
    id: cfg.id || 'default',
    bloqueRoca: {
      activo: Boolean(document.getElementById('nlm-roca-activo')?.checked),
      hora: document.getElementById('nlm-roca-hora')?.value || '08:30',
    },
    horaCorte: {
      activo: Boolean(document.getElementById('nlm-corte-activo')?.checked),
      hora: document.getElementById('nlm-corte-hora')?.value || '20:00',
    },
    domingo: {
      activo: Boolean(document.getElementById('nlm-domingo-activo')?.checked),
      hora: document.getElementById('nlm-domingo-hora')?.value || '19:00',
    },
    updatedAt: Date.now(),
    deleted: false,
  };
  guardarEnColeccion('configNotificaciones', actualizado);
  if (estadoEl) estadoEl.textContent = 'Horarios de notificación guardados.';
}

for (const id of [
  'nlm-roca-activo',
  'nlm-roca-hora',
  'nlm-corte-activo',
  'nlm-corte-hora',
  'nlm-domingo-activo',
  'nlm-domingo-hora',
]) {
  document.getElementById(id)?.addEventListener('change', guardarInputsNotif);
}
cargarInputsNotif();

const esIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const enStandalone =
  window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;

if (esIOS && !enStandalone) {
  iosAviso.classList.remove('hidden');
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  return Uint8Array.from([...rawData].map((c) => c.charCodeAt(0)));
}

document.getElementById('btn-suscribir').addEventListener('click', async () => {
  try {
    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      estadoEl.textContent =
        'Este navegador no soporta Web Push (en iPhone requiere iOS 16.4+ instalada en pantalla de inicio).';
      return;
    }
    const reg = await navigator.serviceWorker.register('/sw.js');
    await navigator.serviceWorker.ready;
    await enviarTokenASW(leerToken());

    const permiso = await Notification.requestPermission();
    if (permiso !== 'granted') {
      estadoEl.textContent = 'Permiso de notificaciones denegado. Puedes continuar usando la app sin avisos.';
      return;
    }

    const { publicKey } = await fetch('/api/push/vapid-public-key').then((r) => r.json());
    const subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(publicKey),
    });

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Argentina/Buenos_Aires';
    const resp = await fetch('/api/push/subscribe', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${leerToken()}`,
      },
      body: JSON.stringify({ subscription, horaDiaria: horaEl.value, timezone }),
    });
    const data = await resp.json();
    if (!resp.ok) throw new Error(data.error || 'Error al guardar suscripción');

    estadoEl.textContent = `Notificación diaria activada a las ${data.horaDiaria} (${data.timezone}).`;
  } catch (err) {
    estadoEl.textContent = `No se pudo activar: ${err.message}`;
  }
});

document.getElementById('btn-probar').addEventListener('click', async () => {
  estadoEl.textContent = 'Enviando notificación de prueba...';
  const resp = await fetch('/api/push/test', {
    method: 'POST',
    headers: { Authorization: `Bearer ${leerToken()}` },
  });
  const data = await resp.json();
  if (!resp.ok) {
    estadoEl.textContent = `Error: ${data.error}`;
    return;
  }
  estadoEl.textContent = `Enviada. Cuerpo:\n${data.payload.body}`;
});

document.getElementById('btn-guardar-token-ajustes').addEventListener('click', () => {
  const val = document.getElementById('input-token-ajustes').value;
  if (val.trim()) {
    guardarToken(val);
    enviarTokenASW(val.trim());
    sincronizar();
  }
});

document.getElementById('btn-sync-ahora').addEventListener('click', sincronizar);
document.getElementById('btn-reintentar-sync').addEventListener('click', sincronizar);

window.addEventListener('focus', sincronizar);
window.addEventListener('online', sincronizar);
window.addEventListener('offline', actualizarEstadoRed);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') sincronizar();
});

// Ajustes de experiencia & Bottom sheet & swipe horizontal entre pestañas
aplicarPreferenciaAnimaciones();
const toggleAnimEl = document.getElementById('toggle-anim-reducidas');
const toggleSonEl = document.getElementById('toggle-sonidos');
if (toggleAnimEl) {
  toggleAnimEl.checked = getPrefAnimReducidas();
  toggleAnimEl.addEventListener('change', () => {
    setMovimientoReducido(toggleAnimEl.checked);
  });
}
if (toggleSonEl) {
  toggleSonEl.checked = sonidosActivos();
  toggleSonEl.addEventListener('change', () => {
    setSonidosActivos(toggleSonEl.checked);
  });
}

document.getElementById('btn-cerrar-sheet')?.addEventListener('click', cerrarBottomSheet);
document.getElementById('bottom-sheet-backdrop')?.addEventListener('click', (e) => {
  if (e.target.id === 'bottom-sheet-backdrop') cerrarBottomSheet();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') cerrarBottomSheet();
});

// Gesto horizontal sobre <main> para cambiar entre pestañas
let tabSwipeX = null;
let tabSwipeY = null;
const mainEl = document.querySelector('main');
if (mainEl) {
  mainEl.addEventListener('touchstart', (e) => {
    const tag = e.target?.tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.target.closest?.('.row-card')) return;
    if (e.touches?.length === 1) {
      tabSwipeX = e.touches[0].clientX;
      tabSwipeY = e.touches[0].clientY;
    }
  }, { passive: true });
  mainEl.addEventListener('touchend', (e) => {
    if (tabSwipeX === null || !e.changedTouches?.length) return;
    const dx = e.changedTouches[0].clientX - tabSwipeX;
    const dy = Math.abs(e.changedTouches[0].clientY - tabSwipeY);
    tabSwipeX = null;
    if (Math.abs(dx) > 72 && dy < 40) {
      const idx = TAB_ORDEN.indexOf(vistaActual);
      if (idx !== -1) {
        const nextIdx = dx < 0 ? Math.min(TAB_ORDEN.length - 1, idx + 1) : Math.max(0, idx - 1);
        if (nextIdx !== idx) mostrarVista(TAB_ORDEN[nextIdx]);
      }
    }
  }, { passive: true });
}

mostrarVista('hoy');
actualizarEstadoRed();
actualizarVisibilidadToken();
if (leerToken()) enviarTokenASW(leerToken());
sincronizar();
setInterval(() => {
  if (vistaActual === 'hoy') renderTarjetaCentralHoy(fechaHoy());
}, 30_000);
