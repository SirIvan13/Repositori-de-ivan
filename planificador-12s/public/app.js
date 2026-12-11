import {
  MAX_METAS_ANUALES,
  MAX_TAREAS_DIARIAS,
  agregarTareaDiaria,
  calcularCumplimiento,
  calcularSemanaActualMeta,
  cambiarEstadoTarea,
  crearHabito,
  estadoDia,
  estadoPlan,
  evaluarAdaptacion,
  inferirTrimestre,
  marcarHighlight,
  moverTareaANoHacer,
  obtenerTareasActivas,
  progresoPaso,
  progresoSemana,
  rachaFlexible,
  validarMeta12S,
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

const STORAGE_KEY = 'planificador12s_sync_v1';
const TOKEN_KEY = 'planificador12s_sync_token';
const RING_CIRCUMFERENCE = 2 * Math.PI * 32;

function formatoFechaISO(d = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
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

// Íconos de navegación, cabecera y botones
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
];

async function sincronizar() {
  actualizarEstadoRed();
  const token = leerToken();
  actualizarVisibilidadToken();
  if (!token) {
    setSyncEstado('falta token');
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
        setSyncEstado('token inválido');
        mostrarErrorSync('Token de sincronización inválido (401).');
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
        setSyncEstado('token inválido');
        mostrarErrorSync('Token de sincronización inválido (401).');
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
  vistaActual = nombre;
  for (const [k, sec] of Object.entries(vistas)) {
    sec.classList.toggle('hidden', k !== nombre);
  }
  for (const [k, btn] of Object.entries(tabs)) {
    btn.classList.toggle('active', k === nombre);
  }
  tituloVista.textContent = titulos[nombre] || 'Hoy';
  btnFab.classList.toggle('hidden', nombre === 'ajustes');
}

for (const [k, btn] of Object.entries(tabs)) {
  btn.addEventListener('click', () => mostrarVista(k));
}

// FAB "+" -> Captura rápida en Inbox
const inlineInbox = document.getElementById('inline-inbox');
const inputInbox = document.getElementById('input-inbox');
const inboxMsg = document.getElementById('inbox-msg');

btnFab.addEventListener('click', () => {
  inlineInbox.classList.remove('hidden');
  inboxMsg.textContent = '';
  inlineInbox.scrollIntoView({ behavior: 'smooth', block: 'center' });
  inputInbox.focus();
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
  const item = {
    id: crypto.randomUUID(),
    texto,
    procesado: false,
    updatedAt: Date.now(),
    deleted: false,
  };
  state.inbox = mergeLWWLocal(state.inbox, [item]);
  state.pendientes.inbox[item.id] = item;
  inputInbox.value = '';
  inboxMsg.textContent = 'Guardado en Inbox para el domingo.';
  guardarEstado();
  sincronizar();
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
  const f = fechaHoy();
  const prev = obtenerRegistroDiaHoy();
  const nuevoDiaDificil = !(prev && prev.diaDificil);
  const tareasHoy = obtenerTareasDelDia(f);
  const habitosHoy = obtenerHabitosDelDia(f);
  const nuevoEstado = estadoDia({
    fecha: f,
    hoy: f,
    tareasDia: tareasHoy,
    habitosDia: habitosHoy,
    registroDia: { ...(prev || {}), diaDificil: nuevoDiaDificil },
  });
  const reg = {
    id: prev?.id || f,
    fecha: f,
    estado: nuevoEstado,
    diaDificil: nuevoDiaDificil,
    updatedAt: Date.now(),
    deleted: false,
  };
  state.registrosDias = mergeLWWLocal(state.registrosDias, [reg]);
  state.pendientes.registrosDias[reg.id] = reg;
  guardarEstado();
  render();
  sincronizar();
});

// Toast Deshacer (4s)
function mostrarToastDeshacer(texto, onUndo) {
  const toast = document.getElementById('toast-undo');
  document.getElementById('toast-texto').textContent = texto;
  undoAction = onUndo;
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

function renderProgreso(cumplimiento) {
  const ringFg = document.getElementById('ring-fg');
  const ringText = document.getElementById('ring-text');
  const progPrincipal = document.getElementById('prog-principal');
  const progDesglose = document.getElementById('prog-desglose');

  if (cumplimiento.porcentaje === null) {
    ringFg.style.strokeDashoffset = String(RING_CIRCUMFERENCE);
    ringText.textContent = '—';
    progPrincipal.textContent = 'sin datos';
    progDesglose.textContent = 'Agrega tareas o hábitos';
  } else {
    const offset = RING_CIRCUMFERENCE * (1 - cumplimiento.porcentaje / 100);
    ringFg.style.strokeDashoffset = String(offset.toFixed(2));
    ringText.textContent = `${cumplimiento.porcentaje}%`;
    progPrincipal.textContent = `Tareas ${cumplimiento.tareasHechas}/${cumplimiento.tareasPlanificadas}`;
    progDesglose.textContent = `Hábitos ${cumplimiento.habitosHechos}/${cumplimiento.habitosPlanificados}`;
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
  const trimActual = inferirTrimestre(fechaHoy());
  const metaActual =
    metasActivas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimActual) ||
    metasActivas[0] ||
    null;
  if (!metaActual) return { meta: null, paso: null, semana: 1 };

  const semana = calcularSemanaActualMeta(metaActual.fechaFin);
  const pasosMeta = state.pasosRuta.filter((p) => !p.deleted && p.estado !== 'movido' && p.metaId === metaActual.id);
  const paso =
    pasosMeta.find((p) => Number(p.semana) === semana && p.estado === 'pendiente') ||
    pasosMeta.find((p) => Number(p.semana) === semana) ||
    pasosMeta.find((p) => p.estado === 'pendiente') ||
    null;
  return { meta: metaActual, paso, semana };
}

function registrarDecisionPropuesta(propuesta, aceptada) {
  const ajuste = {
    id: crypto.randomUUID(),
    fecha: fechaHoy(),
    tipo: aceptada ? `aceptada:${propuesta.tipo}` : `descartada:${propuesta.tipo}`,
    propuestaId: propuesta.id,
    detalle: propuesta.titulo,
    updatedAt: Date.now(),
    deleted: false,
  };
  state.historialAjustes = mergeLWWLocal(state.historialAjustes, [ajuste]);
  state.pendientes.historialAjustes[ajuste.id] = ajuste;
  guardarEstado();
  render();
  sincronizar();
}

function renderPropuestaHoy(semanaActual) {
  const box = document.getElementById('hoy-propuesta');
  const ahora = new Date();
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
  });

  const resueltas = new Set(
    state.historialAjustes
      .filter((h) => !h.deleted && h.fecha === fechaHoy() && h.propuestaId)
      .map((h) => h.propuestaId)
  );
  const pendiente = propuestas.find((p) => !resueltas.has(p.id)) || null;

  if (!pendiente) {
    box.classList.add('hidden');
    return;
  }
  box.classList.remove('hidden');
  document.getElementById('propuesta-titulo').textContent = pendiente.titulo;
  document.getElementById('propuesta-desc').textContent = pendiente.descripcion;
  document.getElementById('btn-aceptar-propuesta').onclick = () => registrarDecisionPropuesta(pendiente, true);
  document.getElementById('btn-descartar-propuesta').onclick = () => registrarDecisionPropuesta(pendiente, false);
}

function renderCaminoHoy(meta, paso, semana) {
  const cont = document.getElementById('hoy-camino');
  cont.innerHTML = '';
  const row = document.createElement('div');
  row.className = 'row-main';
  const ico = document.createElement('span');
  ico.className = 'row-icon';
  ico.innerHTML = ICON_ROUTE;

  const text = document.createElement('div');
  text.className = 'row-text';

  if (!meta || !paso) {
    const title = document.createElement('div');
    title.className = 'muted';
    title.textContent = meta
      ? `Meta "${meta.titulo}" · Semana ${semana}/12 sin paso activo.`
      : 'Sin meta trimestral ni ruta activa todavía.';
    text.appendChild(title);
    const btn = crearBotonSimple(meta ? 'Ver Trimestre' : 'Ir a Trimestre', () => mostrarVista('trimestre'));
    row.append(ico, text, btn);
  } else {
    const prog = progresoPaso(paso, state.tareas);
    const title = document.createElement('div');
    title.className = 'item-title';
    const varianteTxt = paso.variante ? ` (${paso.variante})` : '';
    title.textContent = `Semana ${paso.semana} · ${paso.titulo}${varianteTxt}`;
    const sub = document.createElement('div');
    sub.className = 'habito-regla';
    sub.textContent = `${meta.titulo} · ${prog.hechas}/${prog.total} (${prog.porcentaje}%)`;
    text.append(title, sub);
    row.append(ico, text);
  }
  cont.appendChild(row);
}

// Render principal
function render() {
  const hoy = fechaHoy();
  document.getElementById('fecha-hoy').textContent = hoy;

  const tareasHoy = obtenerTareasDelDia(hoy);
  const habitosHoy = obtenerHabitosDelDia(hoy);
  const regDia = obtenerRegistroDiaHoy();
  const esDiaDificil = Boolean(regDia && regDia.diaDificil);

  const btnDif = document.getElementById('btn-dia-dificil');
  btnDif.setAttribute('aria-pressed', esDiaDificil ? 'true' : 'false');

  const cumplimiento = calcularCumplimiento({ tareas: tareasHoy, habitos: habitosHoy });
  renderProgreso(cumplimiento);

  const { meta, paso, semana } = obtenerMetaYCaminoActual();
  renderPropuestaHoy(semana);
  renderCaminoHoy(meta, paso, semana);

  const activas = obtenerTareasActivas(tareasHoy);
  const noHacer = tareasHoy.filter((t) => t.estado === 'no_hacer');
  document.getElementById('contador-tareas').textContent = `${activas.length}/${MAX_TAREAS_DIARIAS}`;
  document.getElementById('btn-abrir-tarea').classList.toggle('hidden', activas.length >= MAX_TAREAS_DIARIAS);

  // En Día Difícil: mostrar solo Highlight (o si no hay, la lista normal)
  const visibles = esDiaDificil
    ? activas.filter((t) => t.esHighlight || t.estado === 'hecha')
    : activas;

  const ordenadas = [...visibles].sort((a, b) => {
    const aHecha = a.estado === 'hecha' ? 1 : 0;
    const bHecha = b.estado === 'hecha' ? 1 : 0;
    if (aHecha !== bHecha) return aHecha - bHecha;
    if (a.esHighlight !== b.esHighlight) return a.esHighlight ? -1 : 1;
    return 0;
  });

  const listaTareas = document.getElementById('lista-tareas');
  listaTareas.innerHTML = '';

  const tieneHighlight = activas.some((t) => t.esHighlight);
  if (!tieneHighlight) {
    const emptyHl = document.createElement('article');
    emptyHl.className = 'row-card highlight-row';
    const btnHl = document.createElement('button');
    btnHl.type = 'button';
    btnHl.className = 'secondary';
    btnHl.style.width = '100%';
    btnHl.textContent = '+ Definir Highlight';
    btnHl.addEventListener('click', () => {
      if (activas.length > 0) {
        expandedRowKey = `t:${ordenadas[0].id}`;
        render();
      } else {
        abrirNuevaTareaInline();
      }
    });
    emptyHl.appendChild(btnHl);
    listaTareas.appendChild(emptyHl);
  }

  for (const t of ordenadas) {
    const key = `t:${t.id}`;
    const card = document.createElement('article');
    card.className = `row-card ${t.esHighlight ? 'highlight-row' : ''} ${t.estado === 'hecha' ? 'done-row' : ''}`;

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

    if (esDiaDificil && t.esHighlight) {
      const tmvTag = document.createElement('div');
      tmvTag.className = 'habito-regla';
      tmvTag.textContent = 'Regla 5 min (TMV)';
      textCol.appendChild(tmvTag);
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
      if (next === 'hecha') navigator.vibrate?.(10);
      actualizarEstadoTarea(t.id, next);
      if (next === 'hecha') {
        mostrarToastDeshacer('Hecha', () => actualizarEstadoTarea(t.id, prev));
      }
    });

    mainRow.append(textCol, checkBtn);
    card.appendChild(mainRow);

    if (expandedRowKey === key) {
      const drawer = document.createElement('div');
      drawer.className = 'row-drawer';
      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(
        crearBotonSimple('No hecha', () => actualizarEstadoTarea(t.id, t.estado === 'no_hecha' ? 'pendiente' : 'no_hecha'), t.estado === 'no_hecha' ? 'miss-active' : ''),
        crearBotonSimple('Highlight', () => aplicarCambioTareas(marcarHighlight(tareasHoy, t.id)), t.esHighlight ? 'star-active' : ''),
        crearBotonSimple('Editar', () => {
          const nuevo = prompt('Editar tarea:', t.titulo);
          if (nuevo && nuevo.trim()) {
            guardarTareasModificadas([{ ...t, titulo: nuevo.trim(), updatedAt: Date.now() }]);
          }
        }),
        crearBotonSimple('No hacer', () => {
          expandedRowKey = null;
          aplicarCambioTareas(moverTareaANoHacer(tareasHoy, t.id));
        })
      );
      drawer.appendChild(actions);
      card.appendChild(drawer);
    }

    listaTareas.appendChild(card);
  }

  // Racha flexible (RN006)
  const rachaInfo = rachaFlexible(
    state.registrosDias.filter((r) => !r.deleted)
  );
  const rachaBar = document.getElementById('racha-resumen');
  rachaBar.innerHTML = '';
  const pill = document.createElement('span');
  pill.className = 'racha-pill';
  pill.textContent = `Racha flexible: ${rachaInfo.rachaActual} d`;
  rachaBar.appendChild(pill);
  for (const f of rachaInfo.diasFallados.slice(-3)) {
    const fPill = document.createElement('span');
    fPill.className = 'fallo-pill';
    fPill.textContent = `Fallo ${f.slice(5)}`;
    rachaBar.appendChild(fPill);
  }

  // Hábitos (hechos al final)
  const habitosOrdenados = [...habitosHoy].sort((a, b) => (a.estadoHoy === 'hecho' ? 1 : 0) - (b.estadoHoy === 'hecho' ? 1 : 0));
  const listaHabitos = document.getElementById('lista-habitos');
  listaHabitos.innerHTML = '';

  if (habitosOrdenados.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Aún no hay hábitos configurados.';
    listaHabitos.appendChild(empty);
  } else {
    for (const h of habitosOrdenados) {
      const key = `h:${h.id}`;
      const card = document.createElement('article');
      card.className = `row-card ${h.estadoHoy === 'hecho' ? 'done-row' : ''}`;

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
      title.textContent = h.nombre;

      const regla = document.createElement('div');
      regla.className = 'habito-regla';
      regla.textContent = esDiaDificil
        ? `TMV: ${h.versionMinima || h.accion}`
        : h.reglaSiEntonces;

      textCol.append(title, regla);

      const checkBtn = crearBotonCheck(h.estadoHoy === 'hecho', `Marcar hábito "${h.nombre}" como hecho`, () => {
        const prev = h.estadoHoy;
        const next = prev === 'hecho' ? 'pendiente' : 'hecho';
        if (next === 'hecho') navigator.vibrate?.(10);
        actualizarEstadoHabito(h.id, next);
        if (next === 'hecho') {
          mostrarToastDeshacer('Hecha', () => actualizarEstadoHabito(h.id, prev));
        }
      });

      mainRow.append(ico, textCol, checkBtn);
      card.appendChild(mainRow);

      if (expandedRowKey === key) {
        const drawer = document.createElement('div');
        drawer.className = 'row-drawer';
        const previo = document.createElement('div');
        previo.className = 'habito-previo';
        previo.textContent = `Hábito previo: ${h.habitoPrevio} · TMV: ${h.versionMinima || h.accion}`;
        const actions = document.createElement('div');
        actions.className = 'actions';
        actions.append(
          crearBotonSimple('No hecho', () => actualizarEstadoHabito(h.id, h.estadoHoy === 'no_hecho' ? 'pendiente' : 'no_hecho'), h.estadoHoy === 'no_hecho' ? 'miss-active' : '')
        );
        drawer.append(previo, actions);
        card.appendChild(drawer);
      }

      listaHabitos.appendChild(card);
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
      guardarTareasModificadas([{ ...t, estado: 'pendiente', updatedAt: Date.now() }]);
    });
    row.append(span, reactivar);
    card.appendChild(row);
    listaNoHacer.appendChild(card);
  }

  // Estado del plan en badge
  const planActivo = state.planesAnuales.find((p) => !p.deleted) || null;
  const estPlan = estadoPlan({
    planAnual: planActivo,
    metas: state.metas,
    cierresSemanales: state.cierresSemanales,
  });
  document.getElementById('plan-estado-badge').textContent = estPlan;

  renderSelectMetasYPasos();
  renderMetas();
}

function renderSelectMetasYPasos() {
  const selectMeta = document.getElementById('select-meta-tarea');
  const selectPaso = document.getElementById('select-paso-tarea');
  const metasActivas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  if (metasActivas.length === 0) {
    selectMeta.classList.add('hidden');
    selectPaso.classList.add('hidden');
    selectMeta.innerHTML = '';
    selectPaso.innerHTML = '';
    return;
  }
  const prevMeta = selectMeta.value;
  selectMeta.classList.remove('hidden');
  selectMeta.innerHTML = '<option value="">Sin meta asociada</option>';
  for (const m of metasActivas) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `T${m.trimestre || inferirTrimestre(m.fechaFin)} · ${m.titulo}`;
    selectMeta.appendChild(opt);
  }
  if (metasActivas.some((m) => m.id === prevMeta)) selectMeta.value = prevMeta;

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
      opt.textContent = `S${p.semana} · ${p.titulo}`;
      selectPaso.appendChild(opt);
    }
    if (pasosDisp.some((p) => p.id === prevPaso)) selectPaso.value = prevPaso;
  }
}

document.getElementById('select-meta-tarea').addEventListener('change', renderSelectMetasYPasos);

function fechaEn12Semanas() {
  return formatoFechaISO(new Date(Date.now() + 84 * 86_400_000));
}

function guardarMetaModificada(meta) {
  const metaSync = { ...meta, updatedAt: Date.now(), deleted: Boolean(meta.deleted) };
  state.metas = mergeLWWLocal(state.metas, [metaSync]);
  state.pendientes.metas[metaSync.id] = metaSync;
  guardarEstado();
  render();
  sincronizar();
}

function renderMetas() {
  const activas = state.metas.filter((m) => !m.deleted && m.activa !== false);
  const archivadas = state.metas.filter((m) => !m.deleted && m.activa === false);
  document.getElementById('contador-metas').textContent = `${activas.length}/${MAX_METAS_ANUALES}`;

  const fechaFinInput = document.getElementById('meta-fecha-fin');
  if (!fechaFinInput.value) fechaFinInput.value = fechaEn12Semanas();

  const lista = document.getElementById('lista-metas');
  lista.innerHTML = '';
  if (activas.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Sin metas activas. Toca + Meta para crear una por trimestre.';
    lista.appendChild(empty);
  } else {
    for (const m of activas) {
      const card = document.createElement('article');
      card.className = 'row-card';
      const title = document.createElement('div');
      title.className = 'item-title';
      const tNum = m.trimestre || inferirTrimestre(m.fechaFin);
      title.textContent = `T${tNum} · ${m.titulo}`;

      const semana = calcularSemanaActualMeta(m.fechaFin);
      const info = document.createElement('div');
      info.className = 'habito-regla';
      info.textContent = `${m.valorActual} / ${m.valorObjetivo} ${m.metricaNombre} · Semana ${semana}/12`;

      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(
        crearBotonSimple('+1', () => guardarMetaModificada({ ...m, valorActual: Number(m.valorActual) + 1 })),
        crearBotonSimple('-1', () => guardarMetaModificada({ ...m, valorActual: Math.max(0, Number(m.valorActual) - 1) })),
        crearBotonSimple('Editar', () => {
          document.getElementById('meta-id').value = m.id;
          document.getElementById('meta-titulo').value = m.titulo;
          document.getElementById('meta-metrica').value = m.metricaNombre;
          document.getElementById('meta-actual').value = String(m.valorActual);
          document.getElementById('meta-objetivo').value = String(m.valorObjetivo);
          document.getElementById('meta-trimestre').value = String(tNum);
          document.getElementById('meta-fecha-fin').value = m.fechaFin;
          document.getElementById('titulo-form-meta').textContent = `Editando: ${m.titulo}`;
          document.getElementById('card-form-meta').classList.remove('hidden');
          document.getElementById('meta-titulo').focus();
        }),
        crearBotonSimple('Archivar', () => guardarMetaModificada({ ...m, activa: false }))
      );
      card.append(title, info, actions);
      lista.appendChild(card);
    }
  }

  document.getElementById('summary-metas-archivadas').textContent = `Metas archivadas (${archivadas.length})`;
  const listaArch = document.getElementById('lista-metas-archivadas');
  listaArch.innerHTML = '';
  for (const m of archivadas) {
    const card = document.createElement('article');
    card.className = 'row-card';
    const row = document.createElement('div');
    row.className = 'row-main';
    const span = document.createElement('span');
    span.className = 'row-text muted';
    span.textContent = `${m.titulo} (${m.valorActual}/${m.valorObjetivo} ${m.metricaNombre})`;
    const reactivar = crearBotonSimple('Reactivar', () => {
      const check = validarMeta12S(state.metas, { ...m, activa: true });
      if (!check.ok) {
        document.getElementById('card-form-meta').classList.remove('hidden');
        document.getElementById('meta-msg').textContent = check.error;
        return;
      }
      guardarMetaModificada({ ...m, activa: true });
    });
    row.append(span, reactivar);
    card.appendChild(row);
    listaArch.appendChild(card);
  }
}

function guardarTareasModificadas(modificadas) {
  const hoy = fechaHoy();
  const ahora = Date.now();
  const conMeta = modificadas.map((t) => ({
    ...t,
    fecha: t.fecha || hoy,
    updatedAt: t.updatedAt || ahora,
    deleted: Boolean(t.deleted),
  }));
  state.tareas = mergeLWWLocal(state.tareas, conMeta);
  for (const t of conMeta) {
    state.pendientes.tareas[t.id] = t;
  }
  guardarEstado();
  render();
  sincronizar();
}

function aplicarCambioTareas(resultado) {
  if (!resultado.ok) return;
  const hoy = fechaHoy();
  const ahora = Date.now();
  const prevMap = new Map(state.tareas.map((t) => [t.id, t]));
  const cambiadas = [];
  for (const t of resultado.tareas) {
    const prev = prevMap.get(t.id);
    if (!prev || prev.estado !== t.estado || prev.esHighlight !== t.esHighlight || prev.titulo !== t.titulo) {
      cambiadas.push({ ...t, fecha: t.fecha || hoy, updatedAt: ahora, deleted: false });
    }
  }
  if (cambiadas.length > 0) {
    guardarTareasModificadas(cambiadas);
  }
}

function actualizarEstadoTarea(id, nuevoEstado) {
  const r = cambiarEstadoTarea(obtenerTareasDelDia(), id, nuevoEstado);
  aplicarCambioTareas(r);
}

function actualizarEstadoHabito(id, nuevoEstado) {
  const f = fechaHoy();
  const ahora = Date.now();
  const existente = state.registrosHabitos.find((r) => r.habitoId === id && r.fecha === f);
  const reg = {
    id: existente?.id || `${id}_${f}`,
    habitoId: id,
    fecha: f,
    estado: nuevoEstado,
    updatedAt: ahora,
    deleted: false,
  };
  state.registrosHabitos = mergeLWWLocal(state.registrosHabitos, [reg]);
  state.pendientes.registrosHabitos[reg.id] = reg;
  guardarEstado();
  render();
  sincronizar();
}

// Alta de tarea
const formTarea = document.getElementById('form-tarea');
const inputTarea = document.getElementById('input-tarea');
const tareaMsg = document.getElementById('tarea-msg');
const btnForzarNoHacer = document.getElementById('btn-forzar-no-hacer');

formTarea.addEventListener('submit', (e) => {
  e.preventDefault();
  tareaMsg.textContent = '';
  btnForzarNoHacer.classList.add('hidden');

  const titulo = inputTarea.value;
  const metaId = document.getElementById('select-meta-tarea').value || null;
  const pasoId = document.getElementById('select-paso-tarea').value || null;
  const esPrimera = obtenerTareasActivas(obtenerTareasDelDia()).length === 0;
  const r = agregarTareaDiaria(obtenerTareasDelDia(), { titulo, metaId, pasoId, esHighlight: esPrimera });
  if (!r.ok) {
    tareaMsg.textContent = r.error;
    if (r.codigo === 'LIMITE_TAREAS') {
      tareaPendienteNoHacer = titulo;
      btnForzarNoHacer.classList.remove('hidden');
    }
    return;
  }
  inputTarea.value = '';
  document.getElementById('inline-nueva-tarea').classList.add('hidden');
  guardarTareasModificadas([r.tarea]);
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
    guardarTareasModificadas([r.tarea]);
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
  });
  if (!r.ok) {
    habitoMsg.textContent = r.error;
    return;
  }
  const habitoSync = { ...r.habito, updatedAt: Date.now(), deleted: false };
  delete habitoSync.estadoHoy;
  state.habitos = mergeLWWLocal(state.habitos, [habitoSync]);
  state.pendientes.habitos[habitoSync.id] = habitoSync;
  formHabito.reset();
  document.getElementById('details-habito').open = false;
  guardarEstado();
  render();
  sincronizar();
});

// Alta / edición de Meta Trimestral
const formMeta = document.getElementById('form-meta');
const metaMsg = document.getElementById('meta-msg');

function limpiarFormMeta() {
  formMeta.reset();
  metaMsg.textContent = '';
  document.getElementById('meta-id').value = '';
  document.getElementById('meta-actual').value = '0';
  document.getElementById('meta-trimestre').value = String(inferirTrimestre(fechaHoy()));
  document.getElementById('meta-fecha-fin').value = fechaEn12Semanas();
  document.getElementById('titulo-form-meta').textContent = 'Nueva meta trimestral';
}

document.getElementById('btn-nueva-meta').addEventListener('click', () => {
  limpiarFormMeta();
  document.getElementById('card-form-meta').classList.remove('hidden');
  document.getElementById('meta-titulo').focus();
});

document.getElementById('btn-cancelar-meta').addEventListener('click', () => {
  limpiarFormMeta();
  document.getElementById('card-form-meta').classList.add('hidden');
});

formMeta.addEventListener('submit', (e) => {
  e.preventDefault();
  metaMsg.textContent = '';
  const idExistente = document.getElementById('meta-id').value || undefined;
  const r = validarMeta12S(state.metas, {
    id: idExistente,
    titulo: document.getElementById('meta-titulo').value,
    metricaNombre: document.getElementById('meta-metrica').value,
    valorActual: document.getElementById('meta-actual').value,
    valorObjetivo: document.getElementById('meta-objetivo').value,
    trimestre: document.getElementById('meta-trimestre').value,
    fechaFin: document.getElementById('meta-fecha-fin').value,
    activa: true,
  });
  if (!r.ok) {
    metaMsg.textContent = r.error;
    return;
  }
  guardarMetaModificada(r.meta);
  limpiarFormMeta();
  document.getElementById('card-form-meta').classList.add('hidden');
});

// Web Push (UC-01)
const estadoEl = document.getElementById('estado');
const horaEl = document.getElementById('hora');
const iosAviso = document.getElementById('ios-aviso');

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

mostrarVista('hoy');
actualizarEstadoRed();
actualizarVisibilidadToken();
render();
sincronizar();
