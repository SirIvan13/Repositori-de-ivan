import {
  CONFIG_NOTIF_DEFAULT,
  MAX_TAREAS_DIARIAS,
  agregarTareaDiaria,
  aplicarPropuestaAdaptativa,
  calcularCumplimiento,
  cambiarEstadoTarea,
  completarBloqueFoco,
  crearHabito,
  estadoDia,
  estadoPlan,
  estadoPretemporada,
  evaluarAdaptacion,
  eventosCelebracion,
  inferirTrimestre,
  iniciarBloqueFoco,
  interrumpirBloqueFoco,
  marcarHighlight,
  moverTareaANoHacer,
  obtenerTareasActivas,
  ordenSeccionesHoy,
  progresoAutomatizacion,
  progresoPaso,
  progresoSemana,
  rachaFlexible,
  registrarUnidadPaso,
  segmentosAnilloPorMeta,
  semanaDelTrimestre,
  sugerirRocaHoy,
  trimestreDetallable,
} from '/domain/reglas.js';
import {
  ICON_AJUSTES,
  ICON_ANIO,
  ICON_CHECK,
  ICON_HABIT,
  ICON_HOY,
  ICON_METAS,
  ICON_PLAN,
  ICON_PLUS,
  ICON_ROUTE,
  ICON_SEMANA,
  ICON_SHIELD,
  ICON_STAR,
} from '/icons.js';
import { renderPlan } from '/views/plan.js';
import { renderSemana } from '/views/semana.js';
import { renderTrimestre } from '/views/trimestre.js';
import { renderAnio } from '/views/anio.js';
import {
  abrirBottomSheet,
  animarCheck,
  animarNumero,
  aplicarPreferenciaAnimaciones,
  cerrarBottomSheet,
  esMovimientoReducido,
  getPrefAnimReducidas,
  iconoEscudoSVG,
  iconoLlamaSVG,
  lanzarConfeti,
  mostrarCelebracionLottie,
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
let focoDuracionMin = 25;
let focoActivo = null;
let focoInterval = null;
let habitoDestacadoId = new URLSearchParams(window.location.search).get('habito') || '';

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
document.getElementById('ico-shield').innerHTML = ICON_SHIELD;
document.getElementById('btn-fab').innerHTML = ICON_PLUS;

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
  const registros = new Map(
    state.registrosHabitos
      .filter((r) => !r.deleted && r.fecha === fecha)
      .map((r) => [r.habitoId, r.estado])
  );
  return state.habitos
    .filter((h) => !h.deleted)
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
  document.getElementById('ajustes-dot').classList.toggle('hidden', Boolean(token));
  document.getElementById('token-aviso-ajustes').classList.toggle('hidden', Boolean(token));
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
  if (!token) {
    setSyncEstado('falta código');
    return;
  }
  if (!navigator.onLine) {
    setSyncEstado('sin conexión');
    return;
  }
  if (sincronizando) return;
  sincronizando = true;
  mostrarErrorSync('');
  setSyncEstado('sincronizando...');

  try {
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    };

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
        setSyncEstado('código inválido');
        mostrarErrorSync('Código de sincronización inválido (401).');
        sincronizando = false;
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
        setSyncEstado('código inválido');
        mostrarErrorSync('Código de sincronización inválido (401).');
        sincronizando = false;
        return;
      }
      const dataPull = await respPull.json();
      if (!respPull.ok) throw new Error(dataPull.error || 'Error al consultar estado');

      for (const col of COLECCIONES) {
        state[col] = mergeLWWLocal(state[col], dataPull[col]);
      }
      state.lastSync = dataPull.serverTime || Date.now();
    }

    guardarEstado();
    render();
    setSyncEstado('sincronizado');
  } catch (err) {
    setSyncEstado('pendiente');
    mostrarErrorSync(`No se pudo sincronizar: ${err.message}`);
  } finally {
    sincronizando = false;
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
const btnFab = document.getElementById('btn-fab');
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
    btnFab?.classList.remove('open');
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
  btnFab.classList.toggle('hidden', nombre === 'ajustes');
  btnFab.classList.remove('fab-hidden');
  render();
}

for (const [k, btn] of Object.entries(tabs)) {
  btn.addEventListener('click', () => mostrarVista(k));
}

// FAB "+" -> Captura rápida en Inbox (rota a ×)
const inlineInbox = document.getElementById('inline-inbox');
const inputInbox = document.getElementById('input-inbox');
const inboxMsg = document.getElementById('inbox-msg');

btnFab.addEventListener('click', () => {
  const abriendo = inlineInbox.classList.contains('hidden');
  inlineInbox.classList.toggle('hidden', !abriendo);
  btnFab.classList.toggle('open', abriendo);
  inboxMsg.textContent = '';
  if (abriendo) {
    inlineInbox.scrollIntoView({ behavior: esMovimientoReducido() ? 'auto' : 'smooth', block: 'center' });
    inputInbox.focus();
  }
});

document.getElementById('btn-cerrar-inbox').addEventListener('click', () => {
  inlineInbox.classList.add('hidden');
  btnFab.classList.remove('open');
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
  inboxMsg.textContent = 'Guardado en Inbox para el domingo.';
  guardarEnColeccion('inbox', item);
});

// Alta de tarea inline en Hoy
function abrirNuevaTareaInline() {
  const box = document.getElementById('inline-nueva-tarea');
  box.classList.remove('hidden');
  const input = document.getElementById('input-tarea');
  input.scrollIntoView({ behavior: 'smooth', block: 'center' });
  input.focus();
}

document.getElementById('btn-abrir-tarea').addEventListener('click', abrirNuevaTareaInline);
document.getElementById('btn-cerrar-inline-tarea').addEventListener('click', () => {
  document.getElementById('inline-nueva-tarea').classList.add('hidden');
  document.getElementById('tarea-msg').textContent = '';
  document.getElementById('btn-forzar-no-hacer').classList.add('hidden');
});

// Modo Día Difícil (TMV)
document.getElementById('btn-dia-dificil').addEventListener('click', () => {
  const prev = obtenerRegistroDiaHoy();
  actualizarRegistroDiaCampos({ diaDificil: !(prev && prev.diaDificil) });
});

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

function renderProgreso(cumplimiento, segmentosHoy = []) {
  const ringWrap = document.getElementById('hoy-ring-wrap');
  const progPrincipal = document.getElementById('prog-principal');
  const progDesglose = document.getElementById('prog-desglose');
  const card = document.getElementById('hoy-progress-card');

  if (ringWrap) {
    ringWrap.innerHTML = renderAnilloSegmentadoSVG({
      size: 80,
      strokeWidth: 7,
      porcentaje: cumplimiento.porcentaje,
      segmentos: segmentosHoy,
    });
  }

  if (cumplimiento.porcentaje === null) {
    progPrincipal.textContent = 'Sin actividad hoy';
    progDesglose.textContent = 'Sumá una tarea o marcá tu mínimo';
    card?.classList.remove('completo');
    ultimoPctMostrado = null;
  } else {
    ultimoPctMostrado = cumplimiento.porcentaje;
    progPrincipal.textContent = cumplimiento.porcentaje === 100 ? '¡Día completo!' : 'Progreso de hoy';
    progDesglose.textContent = `Tareas ${cumplimiento.tareasHechas}/${cumplimiento.tareasPlanificadas} · Hábitos ${cumplimiento.habitosHechos}/${cumplimiento.habitosPlanificados}`;
    card?.classList.toggle('completo', cumplimiento.porcentaje === 100);
  }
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
  const plan = state.planesAnuales.find((p) => !p.deleted) || null;
  const pre = estadoPretemporada(plan, new Date());
  const semInfo = semanaDelTrimestre(new Date());

  const trimObjetivo = pre.enPretemporada ? pre.inicio : trimestreDetallable(new Date());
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
      pretemporada: pre,
    };
  }

  const pasosMeta = state.pasosRuta.filter(
    (p) => !p.deleted && p.tipo !== 'evento' && p.estado !== 'movido' && p.metaId === metaActual.id
  );
  const paso = pre.enPretemporada
    ? pasosMeta.find((p) => Number(p.semana) === 1 && p.estado === 'pendiente') ||
      pasosMeta.find((p) => p.estado === 'pendiente') ||
      pasosMeta[0] ||
      null
    : pasosMeta.find((p) => Number(p.semana) === semInfo.semana && p.estado === 'pendiente') ||
      pasosMeta.find((p) => Number(p.semana) === semInfo.semana) ||
      pasosMeta.find((p) => p.estado === 'pendiente') ||
      null;

  return {
    meta: metaActual,
    paso,
    semana: pre.enPretemporada ? 1 : semInfo.semana,
    esRevision: pre.enPretemporada ? false : semInfo.esRevision,
    pretemporada: pre,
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

function renderCaminoHoy(meta, paso, semana, esRevision, pretemporada = null) {
  const cont = document.getElementById('hoy-camino');
  cont.innerHTML = '';
  const row = document.createElement('div');
  row.className = 'row-main';
  const ico = document.createElement('span');
  ico.className = 'row-icon';
  ico.innerHTML = ICON_ROUTE;

  const text = document.createElement('div');
  text.className = 'row-text';

  if (esRevision) {
    const title = document.createElement('div');
    title.className = 'item-title';
    title.textContent = `Semana ${semana} · Revisión de trimestre`;
    const sub = document.createElement('div');
    sub.className = 'muted';
    sub.textContent = 'Cierre del trimestre y detalle de la ruta siguiente.';
    text.append(title, sub);
    const btn = crearBotonSimple('Abrir Plan', () => mostrarVista('plan'));
    row.append(ico, text, btn);
  } else if (!meta || !paso) {
    const title = document.createElement('div');
    title.className = 'muted';
    title.textContent = pretemporada?.etiqueta
      ? pretemporada.etiqueta
      : meta
      ? `Meta "${meta.titulo}" · Semana ${semana}/12 sin paso activo.`
      : 'Sin meta trimestral ni ruta activa todavía.';
    text.appendChild(title);
    const btn = crearBotonSimple(meta ? 'Ver Trimestre' : 'Armar Plan', () =>
      mostrarVista(meta ? 'trimestre' : 'plan')
    );
    row.append(ico, text, btn);
  } else {
    const prog = progresoPaso(paso, state.tareas);
    const title = document.createElement('div');
    title.className = 'item-title';
    const varianteTxt = paso.variante ? ` (${paso.variante})` : '';
    const prefijo = pretemporada?.enPretemporada ? 'Pretemporada · ' : `Semana ${paso.semana} · `;
    title.textContent = `${prefijo}${paso.titulo}${varianteTxt}`;
    const sub = document.createElement('div');
    sub.className = 'habito-regla';
    sub.textContent = `${meta.titulo} · ${prog.hechas}/${prog.total} (${prog.porcentaje}%)`;
    text.append(title, sub);
    if (pretemporada?.etiqueta) {
      const tagPre = document.createElement('div');
      tagPre.className = 'muted';
      tagPre.textContent = pretemporada.etiqueta;
      text.appendChild(tagPre);
    }

    const unidadBtn = paso.unidad && paso.unidad !== 'tarea' ? paso.unidad : 'avance';
    const btnMas1 = document.createElement('button');
    btnMas1.type = 'button';
    btnMas1.className = 'primary';
    btnMas1.textContent = `+1 ${unidadBtn}`;
    btnMas1.addEventListener('click', () => {
      const antes = capturarSnapshotHoy();
      const act = registrarUnidadPaso(paso, 1);
      animarCheck(btnMas1, true);
      guardarEnColeccion('pasosRuta', act);
      reaccionarCelebracion(antes);
    });
    row.append(ico, text, btnMas1);
  }
  cont.appendChild(row);
}

function renderTarjetaTarea(t, tareasHoy, esDiaDificil, mostrarTagTMV) {
  const key = `t:${t.id}`;
  const card = document.createElement('article');
  card.className = `row-card ${t.esHighlight ? 'highlight-row roca-hero' : ''} ${t.estado === 'hecha' ? 'done-row' : ''}`;

  // Gesto deslizar derecha para completar rápido en celular
  let sx = null;
  let sy = null;
  card.addEventListener('touchstart', (e) => {
    if (e.touches && e.touches.length === 1) {
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    }
  }, { passive: true });
  card.addEventListener('touchend', (e) => {
    if (sx === null || !e.changedTouches || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - sx;
    const dy = Math.abs(e.changedTouches[0].clientY - sy);
    sx = null;
    if (dx > 60 && dy < 36 && t.estado !== 'hecha') {
      actualizarEstadoTarea(t.id, 'hecha');
      mostrarToastDeshacer('¡Hecha!', () => actualizarEstadoTarea(t.id, 'pendiente'));
    }
  }, { passive: true });

  const mainRow = document.createElement('div');
  mainRow.className = 'row-main';

  if (t.esHighlight) {
    const ico = document.createElement('span');
    ico.className = 'row-icon';
    ico.innerHTML = ICON_STAR;
    mainRow.appendChild(ico);
  }

  const textCol = document.createElement('div');
  textCol.className = 'row-text';
  textCol.setAttribute('role', 'button');
  textCol.tabIndex = 0;
  textCol.addEventListener('click', () => toggleAcordeon(key));
  textCol.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleAcordeon(key);
    }
  });

  const title = document.createElement('div');
  title.className = `item-title ${t.estado}`;
  title.textContent = t.titulo;
  textCol.appendChild(title);

  if (mostrarTagTMV && esDiaDificil && t.esHighlight) {
    const tmvTag = document.createElement('div');
    tmvTag.className = 'habito-regla';
    tmvTag.textContent = 'Tu mínimo (5 min)';
    textCol.appendChild(tmvTag);
  }
  if ((Number(t.cantidad) || 1) > 1) {
    const cTag = document.createElement('div');
    cTag.className = 'muted';
    cTag.textContent = `Suma ${Number(t.cantidad)} unidades al completar`;
    textCol.appendChild(cTag);
  }

  const metaAsociada = t.metaId
    ? state.metas.find((m) => !m.deleted && m.id === t.metaId)
    : null;
  if (metaAsociada) {
    const metaTag = document.createElement('div');
    metaTag.className = 'muted';
    metaTag.textContent = `Meta: ${metaAsociada.titulo}`;
    textCol.appendChild(metaTag);
  }

  const checkBtn = crearBotonCheck(t.estado === 'hecha', `Marcar tarea "${t.titulo}" como hecha`, () => {
    const prev = t.estado;
    const next = prev === 'hecha' ? 'pendiente' : 'hecha';
    animarCheck(checkBtn, next === 'hecha');
    actualizarEstadoTarea(t.id, next);
    if (next === 'hecha') {
      mostrarToastDeshacer('¡Bien ahí! Hecha', () => actualizarEstadoTarea(t.id, prev));
    }
  });

  mainRow.append(textCol, checkBtn);
  card.appendChild(mainRow);

  if (t.esHighlight && t.estado === 'pendiente') {
    const focoBar = document.createElement('div');
    focoBar.className = 'roca-foco-bar';
    const b25 = crearBotonSimple('25 min', () => {
      focoDuracionMin = 25;
      render();
    }, focoDuracionMin === 25 ? 'star-active' : '');
    const b50 = crearBotonSimple('50 min', () => {
      focoDuracionMin = 50;
      render();
    }, focoDuracionMin === 50 ? 'star-active' : '');
    const bStart = crearBotonSimple('Empezar Roca', () => iniciarFocoRoca(t, focoDuracionMin), 'primary');
    focoBar.append(b25, b50, bStart);
    card.appendChild(focoBar);
  }

  // V3.1: Submetas planas interactivas si la tarea tiene submetas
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
        guardarEnColeccion('tareas', { ...t, submetas: nuevas });
      });
      subList.appendChild(btn);
    });
    card.appendChild(subList);
  }

  if (expandedRowKey === key) {
    const drawer = document.createElement('div');
    drawer.className = 'row-drawer';
    const actions = document.createElement('div');
    actions.className = 'actions';
    actions.append(
      crearBotonSimple('No hecha', () => actualizarEstadoTarea(t.id, t.estado === 'no_hecha' ? 'pendiente' : 'no_hecha'), t.estado === 'no_hecha' ? 'miss-active' : ''),
      crearBotonSimple('Hacer Roca', () => aplicarCambioTareas(marcarHighlight(tareasHoy, t.id)), t.esHighlight ? 'star-active' : ''),
      crearBotonSimple('Editar', () => {
        abrirBottomSheet({
          titulo: 'Editar tarea',
          renderBody: (body, cerrar) => {
            const f = document.createElement('form');
            f.className = 'stack';
            f.innerHTML = `<input name="tit" type="text" value="${t.titulo}" maxlength="120" required /><button class="primary" type="submit">Guardar cambio</button>`;
            f.addEventListener('submit', (e) => {
              e.preventDefault();
              const nuevo = f.tit.value.trim();
              if (!nuevo) return;
              cerrar();
              guardarEnColeccion('tareas', { ...t, titulo: nuevo });
            });
            body.appendChild(f);
          },
        });
      }),
      crearBotonSimple('No hacer', () => {
        expandedRowKey = null;
        aplicarCambioTareas(moverTareaANoHacer(tareasHoy, t.id));
      })
    );
    drawer.appendChild(actions);
    card.appendChild(drawer);
  }

  return card;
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

// Render principal
function render() {
  const hoy = fechaHoy();
  const { etiqueta } = aplicarOrdenHoy();
  const semInfo = semanaDelTrimestre(new Date());
  const { meta, paso, semana, esRevision, pretemporada } = obtenerMetaYCaminoActual();
  document.getElementById('fecha-hoy').textContent = pretemporada?.etiqueta
    ? `${hoy} · ${pretemporada.etiqueta}`
    : `${hoy} · ${etiqueta} · Sem ${semInfo.semana}`;

  if (vistaActual === 'hoy') {
    const tareasHoy = obtenerTareasDelDia(hoy);
    const habitosHoy = obtenerHabitosDelDia(hoy);
    const regDia = obtenerRegistroDiaHoy();
    const esDiaDificil = Boolean(regDia && regDia.diaDificil);

    document.getElementById('btn-dia-dificil').setAttribute('aria-pressed', esDiaDificil ? 'true' : 'false');

    const cumplimiento = calcularCumplimiento({ tareas: tareasHoy, habitos: habitosHoy });
    const segsHoy = segmentosAnilloPorMeta({
      metas: state.metas,
      tareas: tareasHoy,
      habitos: habitosHoy,
      pasos: state.pasosRuta,
    });
    renderProgreso(cumplimiento, segsHoy.segmentos);

    renderPropuestaHoy(meta?.id || null, semana, Boolean(pretemporada?.enPretemporada));
    renderCaminoHoy(meta, paso, semana, esRevision, pretemporada);

    const activas = obtenerTareasActivas(tareasHoy);
    const noHacer = tareasHoy.filter((t) => t.estado === 'no_hacer');
    document.getElementById('contador-tareas').textContent = `${activas.length}/${MAX_TAREAS_DIARIAS}`;
    document.getElementById('btn-abrir-tarea').classList.toggle('hidden', activas.length >= MAX_TAREAS_DIARIAS);

    const rocaTask = activas.find((t) => t.esHighlight) || null;
    const huboNoHechaHoy =
      activas.some((t) => t.estado === 'no_hecha') ||
      habitosHoy.some((h) => h.estadoHoy === 'no_hecho');
    let woopBox = document.getElementById('hoy-woop-tip');
    if (!woopBox) {
      woopBox = document.createElement('div');
      woopBox.id = 'hoy-woop-tip';
      woopBox.className = 'row-card hidden';
      document.getElementById('hoy-progress-card')?.insertAdjacentElement('afterend', woopBox);
    }
    if ((esDiaDificil || huboNoHechaHoy) && meta?.woop?.planSiEntonces) {
      woopBox.classList.remove('hidden');
      const porqueTxt = Array.isArray(meta.porques) && meta.porques[0] ? ` · Por qué: ${meta.porques[0]}` : '';
      woopBox.innerHTML = `<div class="item-title">Plan ante obstáculo</div><div class="muted">${meta.woop.planSiEntonces}${porqueTxt}</div>`;
    } else {
      woopBox.classList.add('hidden');
    }
    const tardeTasks = (esDiaDificil
      ? activas.filter((t) => !t.esHighlight && t.estado === 'hecha')
      : activas.filter((t) => !t.esHighlight)
    ).sort((a, b) => (a.estado === 'hecha' ? 1 : 0) - (b.estado === 'hecha' ? 1 : 0));

    const listaRoca = document.getElementById('lista-roca');
    listaRoca.innerHTML = '';
    if (!rocaTask) {
      const sug = sugerirRocaHoy({ paso, tareas: state.tareas, diaSemana: new Date().getDay() });
      const emptyHl = document.createElement('article');
      emptyHl.className = 'row-card highlight-row';
      if (sug) {
        emptyHl.innerHTML = `
          <div class="section-head" style="margin-bottom:4px;">
            <b>Roca sugerida: ${sug.titulo}</b>
            <span class="pill acc">${sug.restante} en ${sug.diasRestantes}d</span>
          </div>
          <div class="muted">Según lo que falta de "${paso.titulo}" esta semana.</div>
        `;
        const actsSug = document.createElement('div');
        actsSug.className = 'actions';
        const btnUsar = document.createElement('button');
        btnUsar.type = 'button';
        btnUsar.className = 'primary';
        btnUsar.textContent = `Usar como Roca: ${sug.titulo}`;
        btnUsar.addEventListener('click', () => {
          const r = agregarTareaDiaria(obtenerTareasDelDia(), {
            titulo: sug.titulo,
            cantidad: sug.cantidad,
            esHighlight: true,
            metaId: sug.metaId,
            pasoId: sug.pasoId,
          });
          if (r.ok) guardarEnColeccion('tareas', { ...r.tarea, fecha: fechaHoy() });
        });
        actsSug.append(
          btnUsar,
          crearBotonSimple('Elegir otra', () => {
            if (activas.length > 0) {
              expandedRowKey = `t:${activas[0].id}`;
              render();
            } else {
              abrirNuevaTareaInline();
            }
          })
        );
        emptyHl.appendChild(actsSug);
      } else {
        const btnHl = document.createElement('button');
        btnHl.type = 'button';
        btnHl.className = 'secondary';
        btnHl.style.width = '100%';
        btnHl.textContent = '+ Elegir Roca de hoy';
        btnHl.addEventListener('click', () => {
          if (activas.length > 0) {
            expandedRowKey = `t:${activas[0].id}`;
            render();
          } else {
            abrirNuevaTareaInline();
          }
        });
        emptyHl.appendChild(btnHl);
      }
      listaRoca.appendChild(emptyHl);
    } else {
      listaRoca.appendChild(renderTarjetaTarea(rocaTask, tareasHoy, esDiaDificil, true));
    }

    const listaTareas = document.getElementById('lista-tareas');
    listaTareas.innerHTML = '';
    if (tardeTasks.length === 0) {
      const emptyT = document.createElement('div');
      emptyT.className = 'muted';
      emptyT.textContent = esDiaDificil
        ? 'Modo Día Difícil activo: enfócate solo en la Roca y tu mínimo.'
        : 'Sin tareas adicionales en el bloque tarde.';
      listaTareas.appendChild(emptyT);
    } else {
      for (const t of tardeTasks) {
        listaTareas.appendChild(renderTarjetaTarea(t, tareasHoy, esDiaDificil, false));
      }
    }

    // Cierre nocturno (iconografía simple + Prepará mañana)
    const pendientesHoy = activas.filter((t) => t.estado === 'pendiente').length + habitosHoy.filter((h) => h.estadoHoy === 'pendiente').length;
    document.getElementById('hoy-cierre-resumen').textContent =
      pendientesHoy === 0
        ? 'Día completo al día. Podés revisar tu avance.'
        : `Quedan ${pendientesHoy} acciones pendientes por marcar o completar en Tu mínimo.`;
    renderCierreNocturnoHoy(regDia);

    // Racha flexible (RN006) con llama y escudo
    const rachaInfo = rachaFlexible(state.registrosDias.filter((r) => !r.deleted));
    const subioRacha = ultimaRachaMostrada !== null && rachaInfo.rachaActual > ultimaRachaMostrada;
    ultimaRachaMostrada = rachaInfo.rachaActual;
    const rachaBar = document.getElementById('racha-resumen');
    rachaBar.innerHTML = '';
    const pill = document.createElement('span');
    pill.className = 'racha-pill streak-hot';
    pill.innerHTML = `${iconoLlamaSVG(subioRacha)} <span>${rachaInfo.rachaActual} d de racha</span>`;
    rachaBar.appendChild(pill);
    if (rachaInfo.diasFallados.length > 0) {
      const esc = document.createElement('span');
      esc.className = 'fallo-pill';
      esc.style.display = 'inline-flex';
      esc.style.alignItems = 'center';
      esc.style.gap = '4px';
      esc.innerHTML = `${iconoEscudoSVG()} <span>Gracia (${rachaInfo.diasFallados.slice(-1)[0].slice(5)})</span>`;
      rachaBar.appendChild(esc);
    }

    // Hábitos (activos vs graduados >= 66 días)
    const habitosOrdenados = [...habitosHoy].sort((a, b) => (a.estadoHoy === 'hecho' ? 1 : 0) - (b.estadoHoy === 'hecho' ? 1 : 0));
    const listaHabitos = document.getElementById('lista-habitos');
    const listaGraduados = document.getElementById('lista-habitos-graduados');
    const detailsGraduados = document.getElementById('details-habitos-graduados');
    const summaryGraduados = document.getElementById('summary-habitos-graduados');
    listaHabitos.innerHTML = '';
    if (listaGraduados) listaGraduados.innerHTML = '';

    const trimAct = trimestreDetallable().trimestre;
    const renderHabitoCard = (h, autoInfo) => {
      const key = `h:${h.id}`;
      const metaHab = h.metaId ? state.metas.find((m) => !m.deleted && m.id === h.metaId) : null;
      const esOtroTrim = Boolean(metaHab && (metaHab.trimestre || inferirTrimestre(metaHab.fechaFin)) !== trimAct);

      const card = document.createElement('article');
      card.dataset.habitoId = h.id;
      card.className = `row-card ${h.estadoHoy === 'hecho' ? 'done-row' : ''} ${habitoDestacadoId === h.id ? 'habito-destacado' : ''}`;

      const mainRow = document.createElement('div');
      mainRow.className = 'row-main';

      const ico = document.createElement('span');
      ico.className = 'row-icon';
      ico.innerHTML = ICON_HABIT;

      const textCol = document.createElement('div');
      textCol.className = 'row-text';
      textCol.setAttribute('role', 'button');
      textCol.tabIndex = 0;
      textCol.addEventListener('click', () => toggleAcordeon(key));
      textCol.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleAcordeon(key);
        }
      });

      const title = document.createElement('div');
      title.className = `item-title ${h.estadoHoy === 'hecho' ? 'hecha' : h.estadoHoy === 'no_hecho' ? 'no_hecha' : ''}`;
      const horaTag = h.horaRecordatorio ? ` · ${h.horaRecordatorio}` : '';
      title.textContent = `${metaHab ? `${h.nombre} · Q${metaHab.trimestre || inferirTrimestre(metaHab.fechaFin)}` : h.nombre}${horaTag}`;

      const regla = document.createElement('div');
      regla.className = 'habito-regla';
      regla.textContent = (esDiaDificil || esOtroTrim)
        ? `Tu mínimo: ${h.versionMinima || h.accion}`
        : h.reglaSiEntonces;

      const autoWrap = document.createElement('div');
      autoWrap.className = 'habito-auto-wrap';
      autoWrap.innerHTML = `<div class="habito-auto-bar" aria-label="Automatización ${autoInfo.dias} de ${autoInfo.objetivo} días"><div class="habito-auto-fill" style="width:${autoInfo.porcentaje}%"></div></div><span class="muted">${autoInfo.dias}/${autoInfo.objetivo}d</span>`;

      textCol.append(title, regla, autoWrap);

      const checkBtn = crearBotonCheck(h.estadoHoy === 'hecho', `Marcar hábito "${h.nombre}" como hecho`, () => {
        const prev = h.estadoHoy;
        const next = prev === 'hecho' ? 'pendiente' : 'hecho';
        animarCheck(checkBtn, next === 'hecho');
        actualizarEstadoHabito(h.id, next);
        if (next === 'hecho') {
          mostrarToastDeshacer('¡Bien ahí! Hábito cumplido', () => actualizarEstadoHabito(h.id, prev));
        }
      });

      mainRow.append(ico, textCol, checkBtn);
      card.appendChild(mainRow);

      if (expandedRowKey === key) {
        const drawer = document.createElement('div');
        drawer.className = 'row-drawer';
        const previo = document.createElement('div');
        previo.className = 'habito-previo';
        previo.textContent = `${h.reglaSiEntonces} · Previo: ${h.habitoPrevio} · Tu mínimo (versión más chica para días difíciles): ${h.versionMinima || h.accion}`;
        const actions = document.createElement('div');
        actions.className = 'actions';
        actions.append(
          crearBotonSimple('No hecho', () => actualizarEstadoHabito(h.id, h.estadoHoy === 'no_hecho' ? 'pendiente' : 'no_hecho'), h.estadoHoy === 'no_hecho' ? 'miss-active' : '')
        );
        drawer.append(previo, actions);
        card.appendChild(drawer);
      }

      return card;
    };

    const habitosActivos = [];
    const habitosGraduados = [];
    for (const h of habitosOrdenados) {
      const auto = progresoAutomatizacion(h, state.registrosHabitos);
      if (auto.graduado || h.graduadoEn) habitosGraduados.push({ h, auto });
      else habitosActivos.push({ h, auto });
    }

    if (habitosActivos.length === 0 && habitosGraduados.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'Aún no hay hábitos configurados.';
      listaHabitos.appendChild(empty);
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

    // No hacer / Pospuestas
    document.getElementById('summary-no-hacer').textContent = `No hacer / Pospuestas (${noHacer.length})`;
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
          abrirNuevaTareaInline();
          document.getElementById('tarea-msg').textContent =
            'Ya hay 3 tareas activas hoy. Mueve una a "No hacer" antes de reactivar otra.';
          return;
        }
        guardarEnColeccion('tareas', { ...t, estado: 'pendiente' });
      });
      row.append(span, reactivar);
      card.appendChild(row);
      listaNoHacer.appendChild(card);
    }

    renderSelectMetasYPasos();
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
  const selectMeta = document.getElementById('select-meta-tarea');
  const selectPaso = document.getElementById('select-paso-tarea');
  const selectHabMeta = document.getElementById('hab-meta');
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);

  if (metasActivas.length === 0) {
    selectMeta.classList.add('hidden');
    selectPaso.classList.add('hidden');
    selectHabMeta.classList.add('hidden');
    selectMeta.innerHTML = '';
    selectPaso.innerHTML = '';
    selectHabMeta.innerHTML = '';
    return;
  }

  const poblarMetas = (sel, emptyLabel) => {
    const prev = sel.value;
    sel.classList.remove('hidden');
    sel.innerHTML = `<option value="">${emptyLabel}</option>`;
    for (const m of metasActivas) {
      const opt = document.createElement('option');
      opt.value = m.id;
      opt.textContent = `Q${m.trimestre || inferirTrimestre(m.fechaFin)} · ${m.titulo}`;
      sel.appendChild(opt);
    }
    if (metasActivas.some((m) => m.id === prev)) sel.value = prev;
  };

  poblarMetas(selectMeta, 'Sin meta asociada');
  poblarMetas(selectHabMeta, 'Sin meta vinculada (opcional)');

  const pasosDisp = state.pasosRuta.filter(
    (p) => !p.deleted && p.estado !== 'movido' && (!selectMeta.value || p.metaId === selectMeta.value)
  );
  if (pasosDisp.length === 0) {
    selectPaso.classList.add('hidden');
    selectPaso.innerHTML = '';
  } else {
    const prevPaso = selectPaso.value;
    selectPaso.classList.remove('hidden');
    selectPaso.innerHTML = '<option value="">Sin paso de ruta</option>';
    for (const p of pasosDisp) {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = p.tipo === 'evento' ? `⚡ ${p.titulo}` : `S${p.semana} · ${p.titulo}`;
      selectPaso.appendChild(opt);
    }
    if (pasosDisp.some((p) => p.id === prevPaso)) selectPaso.value = prevPaso;
  }
}

document.getElementById('select-meta-tarea').addEventListener('change', renderSelectMetasYPasos);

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

function reaccionarCelebracion(antes, fecha = fechaHoy(), extraVoto = '') {
  const despues = capturarSnapshotHoy(fecha);
  const evs = eventosCelebracion(antes, despues);
  const principal = evs.find((e) => e.intensidad === 'alta') || evs.find((e) => e.intensidad === 'media') || evs[0];
  const banner = document.getElementById('celebracion-banner');
  const frase = [principal?.frase, extraVoto].filter(Boolean).join(' · ');
  if (banner && frase) {
    banner.textContent = frase;
    banner.classList.remove('hidden');
    if (celebracionTimer) clearTimeout(celebracionTimer);
    celebracionTimer = setTimeout(() => banner.classList.add('hidden'), 3400);
  }
  if (evs.some((e) => e.intensidad === 'alta')) {
    mostrarCelebracionLottie({
      nombre: 'roca-dia',
      titulo: principal?.frase || '¡Meta del día cumplida!',
      subtitulo: extraVoto || '',
    });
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

// Alta de tarea con cantidad
const formTarea = document.getElementById('form-tarea');
const inputTarea = document.getElementById('input-tarea');
const inputTareaCant = document.getElementById('input-tarea-cantidad');
const tareaMsg = document.getElementById('tarea-msg');
const btnForzarNoHacer = document.getElementById('btn-forzar-no-hacer');

inputTarea?.addEventListener('input', () => {
  const m = inputTarea.value.match(/\b(\d+)\b/);
  if (m && inputTareaCant) {
    const n = Number(m[1]);
    if (n >= 1 && n <= 99) inputTareaCant.value = String(n);
  }
});

formTarea.addEventListener('submit', (e) => {
  e.preventDefault();
  tareaMsg.textContent = '';
  btnForzarNoHacer.classList.add('hidden');

  const titulo = inputTarea.value;
  const cantidad = Math.max(1, Number(inputTareaCant?.value) || 1);
  const metaId = document.getElementById('select-meta-tarea').value || null;
  const pasoId = document.getElementById('select-paso-tarea').value || null;
  const esPrimera = obtenerTareasActivas(obtenerTareasDelDia()).length === 0;
  const r = agregarTareaDiaria(obtenerTareasDelDia(), { titulo, cantidad, metaId, pasoId, esHighlight: esPrimera });
  if (!r.ok) {
    tareaMsg.textContent = r.error;
    if (r.codigo === 'LIMITE_TAREAS') {
      tareaPendienteNoHacer = titulo;
      btnForzarNoHacer.classList.remove('hidden');
    }
    return;
  }
  inputTarea.value = '';
  if (inputTareaCant) inputTareaCant.value = '1';
  document.getElementById('inline-nueva-tarea').classList.add('hidden');
  guardarEnColeccion('tareas', { ...r.tarea, fecha: fechaHoy() });
});

btnForzarNoHacer.addEventListener('click', () => {
  if (!tareaPendienteNoHacer.trim()) return;
  const metaId = document.getElementById('select-meta-tarea').value || null;
  const pasoId = document.getElementById('select-paso-tarea').value || null;
  const r = agregarTareaDiaria(obtenerTareasDelDia(), {
    titulo: tareaPendienteNoHacer,
    forzarNoHacer: true,
    metaId,
    pasoId,
  });
  if (r.ok) {
    inputTarea.value = '';
    tareaPendienteNoHacer = '';
    tareaMsg.textContent = '';
    btnForzarNoHacer.classList.add('hidden');
    document.getElementById('inline-nueva-tarea').classList.add('hidden');
    guardarEnColeccion('tareas', { ...r.tarea, fecha: fechaHoy() });
  }
});

// Alta de hábito
const formHabito = document.getElementById('form-habito');
const habitoMsg = document.getElementById('habito-msg');

formHabito.addEventListener('submit', (e) => {
  e.preventDefault();
  habitoMsg.textContent = '';
  const r = crearHabito({
    nombre: document.getElementById('hab-nombre').value,
    habitoPrevio: document.getElementById('hab-previo').value,
    disparadorRutina: document.getElementById('hab-disparador').value,
    accion: document.getElementById('hab-accion').value,
    versionMinima: document.getElementById('hab-tmv').value,
    horaRecordatorio: document.getElementById('hab-hora')?.value || null,
    metaId: document.getElementById('hab-meta').value || null,
  });
  if (!r.ok) {
    habitoMsg.textContent = r.error;
    return;
  }
  const habitoSync = { ...r.habito };
  delete habitoSync.estadoHoy;
  formHabito.reset();
  document.getElementById('details-habito').open = false;
  guardarEnColeccion('habitos', habitoSync);
});

// Bloque de foco irrepetible en la Roca
const focoOverlayEl = document.getElementById('foco-overlay');
const focoTimerEl = document.getElementById('foco-timer');
const focoTandaEl = document.getElementById('foco-tanda');
const focoTituloEl = document.getElementById('foco-titulo');
const focoAccionesEl = document.getElementById('foco-acciones');
const focoResultadoEl = document.getElementById('foco-resultado');

function formatoTimerMMSS(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const ss = String(totalSec % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function detenerIntervalFoco() {
  if (focoInterval) {
    clearInterval(focoInterval);
    focoInterval = null;
  }
}

function cerrarFocoUI() {
  detenerIntervalFoco();
  focoActivo = null;
  focoOverlayEl?.classList.add('hidden');
}

function finalizarBloqueFocoActual() {
  if (!focoActivo) return;
  detenerIntervalFoco();
  const prev = obtenerRegistroDiaHoy();
  const res = completarBloqueFoco(prev?.bloquesFoco || [], focoActivo.bloqueId, { ahora: Date.now() });
  if (res.ok) actualizarRegistroDiaCampos({ bloquesFoco: res.bloques });
  focoAccionesEl?.classList.add('hidden');
  focoResultadoEl?.classList.remove('hidden');
}

function iniciarFocoRoca(tarea, duracionMin) {
  const prev = obtenerRegistroDiaHoy();
  const res = iniciarBloqueFoco(prev?.bloquesFoco || [], { duracionMin, ahora: Date.now() });
  if (!res.ok) return;
  actualizarRegistroDiaCampos({ bloquesFoco: res.bloques });
  focoActivo = {
    tareaId: tarea.id,
    bloqueId: res.bloque.id,
    finEn: Date.now() + res.bloque.duracionMin * 60 * 1000,
  };
  if (focoTandaEl) focoTandaEl.textContent = `Tanda ${res.bloque.tanda}`;
  if (focoTituloEl) focoTituloEl.textContent = tarea.titulo;
  focoAccionesEl?.classList.remove('hidden');
  focoResultadoEl?.classList.add('hidden');
  focoOverlayEl?.classList.remove('hidden');
  const tick = () => {
    if (!focoActivo) return;
    const rest = focoActivo.finEn - Date.now();
    if (focoTimerEl) focoTimerEl.textContent = formatoTimerMMSS(rest);
    if (rest <= 0) finalizarBloqueFocoActual();
  };
  tick();
  focoInterval = setInterval(tick, 1000);
}

document.getElementById('btn-foco-terminar')?.addEventListener('click', finalizarBloqueFocoActual);
document.getElementById('btn-foco-salir')?.addEventListener('click', () => {
  if (focoActivo) {
    const prev = obtenerRegistroDiaHoy();
    const res = interrumpirBloqueFoco(prev?.bloquesFoco || [], focoActivo.bloqueId, { ahora: Date.now() });
    if (res.ok) actualizarRegistroDiaCampos({ bloquesFoco: res.bloques });
  }
  cerrarFocoUI();
});
document.getElementById('btn-foco-roca-si')?.addEventListener('click', () => {
  const tId = focoActivo?.tareaId;
  cerrarFocoUI();
  if (tId) actualizarEstadoTarea(tId, 'hecha');
});
document.getElementById('btn-foco-roca-no')?.addEventListener('click', cerrarFocoUI);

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
      ['Anillo de colores', 'Cada color muestra cuánto avanzaste en esa meta hoy. Si avanzás en una sola meta, ves solo su color.'],
      ['Roca y Bloque de foco', 'La Roca es tu prioridad principal del día. Podés iniciar una tanda bloqueada de 25 o 50 min; si salís antes, la tanda se cierra y arrancás otra.'],
      ['Tu mínimo y racha flexible', 'En un día difícil usá tu versión mínima. Tenés 1 día de gracia por semana para no cortar la racha por un imprevisto.'],
      ['Hábitos y 66 días', 'Cada hábito suma días hacia la automatización (~66 días). Al llegar se guarda en Hábitos graduados.'],
      ['Modo noche y cierre', 'Después de tu hora de corte la pantalla atenúa colores y abre el cierre por íconos: ánimo (1–5), energía (1–3), ritual nocturno (meditar, escribir, lectura o ninguno) y hasta 3 preparativos para mañana.'],
    ],
  },
  semana: {
    titulo: 'Ayuda · Semana',
    items: [
      ['Indicadores diarios', '● Día cumplido · ◐ Cumplido con tu mínimo · ○ Pendiente · ┄ Día sin registro.'],
      ['Días pasados', 'Podés marcar acciones que quedaron pendientes, pero lo ya marcado queda bloqueado para cuidar el historial.'],
    ],
  },
  trimestre: {
    titulo: 'Ayuda · Trimestre',
    items: [
      ['Anillos mensuales', 'Muestran el avance del Mes 1 (S1–4), Mes 2 (S5–8) y Mes 3 (S9–12) con el color de tu meta.'],
      ['Planilla mensual', 'Cada día muestra hasta 3 puntos de color según las metas activas; cuanto mayor fue el cumplimiento, más brillante se ve el punto.'],
      ['Ruta vertical y revisión', 'La semana 13 es de revisión: cerrás el trimestre saliente y detallás el siguiente.'],
    ],
  },
  anio: {
    titulo: 'Ayuda · Año',
    items: [
      ['Anillo del ciclo', 'Combina el avance de los 4 trimestres consecutivos (Q1 a Q4), cada uno pintado con el color de su meta.'],
      ['Rueda de la vida', 'Podés ajustar del 1 al 10 cómo sentís cada área durante el año.'],
    ],
  },
  plan: {
    titulo: 'Ayuda · Plan',
    items: [
      ['Asistente del año', 'Define áreas, 4 metas encadenadas Q1→Q4, tu identidad ("Soy alguien que…"), plan ante obstáculos, ruta semanal y tu mínimo.'],
      ['Agenda del domingo', 'Ritual semanal de 5 pasos para cerrar la semana, procesar el Inbox (+) y repartir las acciones de la semana siguiente.'],
    ],
  },
  ajustes: {
    titulo: 'Ayuda · Ajustes',
    items: [
      ['Sincronización', 'Pegá tu código secreto para sincronizar celular y PC en segundo plano y habilitar las acciones desde la notificación.'],
      ['Notificaciones y modo noche', 'Elegí hasta 3 avisos de ritmo (Bloque de Roca, Hora de corte y Revisión del domingo). La hora de corte activa automáticamente el modo noche suave.'],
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

let ultimoScrollY = 0;
window.addEventListener('scroll', () => {
  const y = window.scrollY || 0;
  const inboxAbierto = !inlineInbox.classList.contains('hidden');
  if (y > ultimoScrollY && y > 48 && !inboxAbierto) {
    btnFab.classList.add('fab-hidden');
  } else if (y < ultimoScrollY || y <= 48) {
    btnFab.classList.remove('fab-hidden');
  }
  ultimoScrollY = y;
}, { passive: true });

mostrarVista('hoy');
actualizarEstadoRed();
actualizarVisibilidadToken();
if (leerToken()) enviarTokenASW(leerToken());
sincronizar();
