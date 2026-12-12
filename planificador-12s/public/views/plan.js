import {
  MAX_ACCIONES_SEMANALES_META,
  MAX_TAREAS_DIARIAS,
  agregarTareaDiaria,
  calcularRecordsPersonales,
  cerrarSemana,
  crearHabito,
  esHabitoCopiaDeMeta,
  esTimeBlockEditable,
  eventosCelebracion,
  inferirTrimestre,
  insightSemanal,
  marcarHighlight,
  moverPaso,
  obtenerTareasActivas,
  progresoAnio,
  progresoMeta,
  semanaDelTrimestre,
  trimestreDetallable,
  trimestresConsecutivos,
  validarMeta12S,
  validarPasoRuta,
  validarTimeBlocks,
  valorActualDerivadoMeta,
} from '/domain/reglas.js';
import {
  COLOR_META_BG15,
  COLOR_META_CSS,
  abrirBottomSheet,
  esMovimientoReducido,
  mostrarCelebracionLottie,
  reproducirLottie,
  renderAnilloSegmentadoSVG,
  tocarSonido,
} from '/fx.js';
import {
  ICON_BOOK,
  ICON_BRIEFCASE,
  ICON_CLOCK,
  ICON_DUMBBELL,
  ICON_EDIT,
  ICON_HEART,
  ICON_TARGET,
  ICON_WALLET,
  iconoMetaSVG,
} from '/icons.js';

const AREAS_BASE = [
  { key: 'trabajo', label: 'Trabajo', icon: ICON_BRIEFCASE },
  { key: 'salud', label: 'Salud', icon: ICON_DUMBBELL },
  { key: 'relaciones', label: 'Relaciones', icon: ICON_HEART },
  { key: 'crecimiento', label: 'Crecimiento', icon: ICON_BOOK },
  { key: 'finanzas', label: 'Finanzas', icon: ICON_WALLET },
];

const HABITOS_REALES_SUGERIDOS = [
  {
    key: 'agua',
    nombre: 'Hidratación',
    habitoPrevio: 'Dejar botella llena en la mesa',
    disparadorRutina: 'termino de desayunar',
    accion: 'Tomar un vaso de agua',
    versionMinima: 'Tomar medio vaso de agua',
  },
  {
    key: 'caminar',
    nombre: 'Caminar 20 min',
    habitoPrevio: 'Dejar zapatillas a la vista',
    disparadorRutina: 'cierro la computadora',
    accion: 'Salir a caminar 20 minutos',
    versionMinima: 'Caminar 5 minutos',
  },
  {
    key: 'leer',
    nombre: 'Lectura diaria',
    habitoPrevio: 'Dejar el libro sobre la almohada',
    disparadorRutina: 'me acuesto a dormir',
    accion: 'Leer 10 páginas',
    versionMinima: 'Leer 1 página',
  },
  {
    key: 'orden',
    nombre: 'Ordenar espacio',
    habitoPrevio: 'Dejar escritorio despejado',
    disparadorRutina: 'termino el día',
    accion: 'Ordenar en 5 minutos',
    versionMinima: 'Guardar lo urgente en 1 minuto',
  },
];

const TIMEBLOCKS_DEFAULT = [
  {
    id: 'tb_manana',
    titulo: 'Enfoque de mañana',
    diasSemana: [1, 2, 3, 4, 5],
    horaInicio: '09:00',
    horaFin: '11:00',
    duracionPomodoroMin: 25,
  },
  {
    id: 'tb_tarde',
    titulo: 'Bloque de tarde',
    diasSemana: [1, 2, 3, 4, 5],
    horaInicio: '15:00',
    horaFin: '16:30',
    duracionPomodoroMin: 25,
  },
];

const DRAFT_KEY = 'p12s_wizard_draft_v1';

const PLANTILLAS_METAS = [
  {
    key: 'trabajo',
    titulo: 'Conseguir trabajo estable',
    icono: '💼',
    color: 'blue',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 5,
    resultadoFinal: 'Conseguir trabajo estable',
    checkpoints: ['Armar CV', 'Enviar CVs', 'Ir a entrevistas', 'Que me acepten', 'Mantenerme 3 semanas'],
    actividadesInicio: ['Revisar y actualizar mi CV', 'Buscar 5 ofertas laborales acordes', 'Preparar mi presentación breve'],
    hitos: ['Armar CV base', 'Postularme activamente', 'Cerrar entrevistas'],
  },
  {
    key: 'gym',
    titulo: 'Entrenar en el Gym',
    icono: '💪',
    color: 'orange',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 4,
    resultadoFinal: 'Hábito firme de entrenamiento',
    checkpoints: ['Elegir e inscribirme al gym', 'Armar rutina de 3 días', 'Completar 4 semanas seguidas', 'Subir carga o ritmo'],
    actividadesInicio: ['Averiguar horarios del gimnasio', 'Preparar bolso y ropa', 'Hacer la primera sesión'],
    hitos: ['Inscribirme al gym', 'Ir 3×/semana', 'Rutina fija consolidada'],
  },
  {
    key: 'ingles',
    titulo: 'Mejorar mi Inglés',
    icono: '🗣️',
    color: 'purple',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 4,
    resultadoFinal: 'Conversar con fluidez',
    checkpoints: ['Elegir método o profesor', 'Practicar escucha 2 semanas', 'Escribir y hablar en voz alta', 'Tener una charla real'],
    actividadesInicio: ['Elegir un podcast o curso corto', 'Practicar 15 min de escucha', 'Anotar 10 frases útiles'],
    hitos: ['Elegir recurso diario', 'Práctica constante', 'Primera charla en inglés'],
  },
  {
    key: 'pareja',
    titulo: 'Cuidar tiempo en pareja',
    icono: '❤️',
    color: 'pink',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 3,
    resultadoFinal: 'Vínculo más cercano',
    checkpoints: ['Acordar noche semanal juntos', 'Planear una salida distinta', 'Sostener 4 semanas sin pantallas'],
    actividadesInicio: ['Proponer un momento tranquilo esta semana', 'Dejar el celular aparte durante la cena', 'Planear el fin de semana'],
    hitos: ['Definir noche semanal', 'Planear salida distinta', 'Evaluar juntos el mes'],
  },
  {
    key: 'estudio',
    titulo: 'Avanzar en mi estudio',
    icono: '📚',
    color: 'teal',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 4,
    resultadoFinal: 'Rendir materias al día',
    checkpoints: ['Ordenar programa y fechas', 'Resumir unidad 1 y 2', 'Resolver exámenes de práctica', 'Rendir el examen'],
    actividadesInicio: ['Armar lista de temas pendientes', 'Estudiar el primer bloque de 45 min', 'Hacer resumen breve'],
    hitos: ['Ordenar programa', 'Primer parcial resuelto', 'Simulacro final'],
  },
  {
    key: 'ahorro',
    titulo: 'Fondo de ahorro',
    icono: '💰',
    color: 'green',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 3,
    resultadoFinal: 'Colchón financiero trimestral',
    checkpoints: ['Separar cuenta de ahorro', 'Definir monto fijo mensual', 'Completar 3 aportes seguidos'],
    actividadesInicio: ['Revisar gastos fijos del mes', 'Abrir o separar cuenta de ahorro', 'Hacer el primer aporte'],
    hitos: ['Separar cuenta de ahorro', 'Primer mes en objetivo', 'Revisar presupuesto'],
  },
  {
    key: 'mudanza',
    titulo: 'Planificar mudanza',
    icono: '📦',
    color: 'blue',
    metricaDefault: 'Checkpoints cumplidos',
    unidad: 'pasos',
    cantSem: 4,
    resultadoFinal: 'Mudarme tranquilo',
    checkpoints: ['Definir presupuesto y zonas', 'Visitar 5 opciones', 'Cerrar contrato', 'Embajalar y mudarme'],
    actividadesInicio: ['Definir presupuesto máximo mensual', 'Guardar 3 opciones posibles', 'Coordinar primera visita'],
    hitos: ['Definir presupuesto y zona', 'Visitar opciones', 'Cerrar contrato y cajas'],
  },
];

let modoForzado = null; // null | 'asistente' | 'editor_ruta' | 'agenda_domingo' | 'cierre_trimestre'
let editandoPlanExistente = false;
let checkpointMetaIdx = 0;
let rutaMetaIdActiva = null;
let pasoEditandoId = null;
let pasoDomingo = 1;
let obstaculoDomingo = '';
let diaPlanIdx = 0;
let msgPlanDomingo = '';
let mostrandoAnimCierre = false;
let animCierreTexto = 'Semana cerrada';
let animCierreSub = '';
let dragMetaIdx = null;

const SECCION_A_PASO = {
  enfoque: 1,
  horarios: 2,
  metas: 3,
  checkpoints: 4,
  actividades: 5,
};

export function abrirEditorPlan(seccion = 'enfoque', metaId = null, ctx = null) {
  modoForzado = 'asistente';
  editandoPlanExistente = true;
  const paso = SECCION_A_PASO[seccion] || 1;
  if (ctx) {
    const draft = construirDraftDesdeEstado(ctx);
    draft.paso = paso;
    if (metaId) {
      const idx = draft.seleccionadas.findIndex((m) => m.metaId === metaId);
      if (idx >= 0) checkpointMetaIdx = idx;
    }
    guardarDraftWizard(draft);
  }
}

function sumarDiasISO(fechaStr, dias) {
  const d = new Date(`${fechaStr}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

function finTrimestreISO(anio, trim) {
  const mesFin = trim * 3;
  const ultimoDia = new Date(Date.UTC(anio, mesFin, 0)).getUTCDate();
  return `${anio}-${String(mesFin).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`;
}

function obtenerPlanActual(state) {
  return state.planesAnuales.find((p) => !p.deleted) || null;
}

function crearStepper(actual, total) {
  const wrap = document.createElement('div');
  wrap.className = 'stepper';
  for (let i = 1; i <= total; i++) {
    const seg = document.createElement('span');
    seg.className = `stepper-seg ${i <= actual ? 'on' : ''}`;
    wrap.appendChild(seg);
  }
  return wrap;
}

function renderRingHTML(pct, size = 72) {
  const sw = 7;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const val = pct === null || pct === undefined ? 0 : Math.min(100, Math.max(0, pct));
  const offset = c * (1 - val / 100);
  return `
    <div class="ring-sm" style="width:${size}px;height:${size}px;">
      <svg class="ring-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" />
        <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
      </svg>
      <span class="ring-text">${pct === null ? '—' : `${val}%`}</span>
    </div>
  `;
}

export function renderEditorRuta(root, ctx, metaInicialId = null, onVolver = null) {
  const metas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const trimDet = trimestreDetallable();
  if (!rutaMetaIdActiva || !metas.some((m) => m.id === rutaMetaIdActiva)) {
    const metaDef =
      (metaInicialId && metas.find((m) => m.id === metaInicialId)) ||
      metas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimDet.trimestre) ||
      metas[0] ||
      null;
    rutaMetaIdActiva = metaDef?.id || null;
  }

  const card = document.createElement('article');
  card.className = 'card';

  const head = document.createElement('div');
  head.className = 'section-head';
  const h2 = document.createElement('h2');
  h2.textContent = 'Editor de ruta';
  head.appendChild(h2);
  if (onVolver) {
    head.appendChild(ctx.crearBotonSimple('Volver', onVolver));
  }
  card.appendChild(head);

  if (metas.length === 0) {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = 'Primero crea al menos una meta trimestral en el asistente.';
    card.appendChild(p);
    root.appendChild(card);
    return;
  }

  const selMeta = document.createElement('select');
  selMeta.setAttribute('aria-label', 'Meta de la ruta');
  for (const m of metas) {
    const opt = document.createElement('option');
    opt.value = m.id;
    opt.textContent = `Q${m.trimestre || inferirTrimestre(m.fechaFin)} · ${m.titulo}`;
    selMeta.appendChild(opt);
  }
  selMeta.value = rutaMetaIdActiva;
  selMeta.addEventListener('change', () => {
    rutaMetaIdActiva = selMeta.value;
    pasoEditandoId = null;
    ctx.render();
  });
  card.appendChild(selMeta);

  const metaSelObj = metas.find((m) => m.id === rutaMetaIdActiva) || metas[0];
  const iaRutaWrap = document.createElement('div');
  iaRutaWrap.className = 'stack';
  const btnSugRuta = ctx.crearBotonSimple('Sugerir ruta', async () => {
    btnSugRuta.disabled = true;
    iaRutaBox.innerHTML = '<div class="muted">Consultando sugerencia...</div>';
    const r = await ctx.pedirSugerenciaIA('sugerir_ruta', {
      metaId: metaSelObj.id,
      titulo: metaSelObj.titulo,
      resultadoFinal: metaSelObj.resultadoFinal,
      metricaNombre: metaSelObj.metricaNombre,
      valorObjetivo: metaSelObj.valorObjetivo,
    });
    btnSugRuta.disabled = false;
    iaRutaBox.innerHTML = '';
    if (!r.ok) {
      iaRutaBox.innerHTML = `<div class="muted">${r.error}</div>`;
      return;
    }
    const listaTxt = r.data.pasos
      .map((p) => `${p.tipo === 'evento' ? 'Evento' : `S${p.semana}`} · ${p.titulo} (${p.cantidadObjetivo})`)
      .join(' | ');
    iaRutaBox.innerHTML = `<div class="row-card"><div class="item-title">Borrador sugerido (${r.data.pasos.length} pasos)</div><div class="muted">${listaTxt}</div></div>`;
    const acts = document.createElement('div');
    acts.className = 'actions';
    acts.style.marginTop = '8px';
    acts.append(
      ctx.crearBotonSimple('Aplicar sugerencia', () => {
        let basePasos = [...ctx.state.pasosRuta];
        const nuevos = [];
        for (const p of r.data.pasos) {
          const check = validarPasoRuta(basePasos, { ...p, metaId: metaSelObj.id });
          if (check.ok) {
            basePasos.push(check.paso);
            nuevos.push(check.paso);
          }
        }
        iaRutaBox.innerHTML = '';
        if (nuevos.length > 0) ctx.guardarEnColeccion('pasosRuta', nuevos);
      }, 'primary'),
      ctx.crearBotonSimple('Descartar', () => {
        iaRutaBox.innerHTML = '';
      })
    );
    iaRutaBox.querySelector('.row-card').appendChild(acts);
  });
  const iaRutaBox = document.createElement('div');
  iaRutaWrap.append(btnSugRuta, iaRutaBox);
  card.appendChild(iaRutaWrap);

  const pasosMeta = ctx.state.pasosRuta
    .filter((p) => !p.deleted && p.metaId === rutaMetaIdActiva)
    .sort((a, b) => {
      if (a.tipo === 'checkpoint' && b.tipo === 'checkpoint') {
        return (a.orden || 99) - (b.orden || 99);
      }
      if (a.tipo === 'evento' && b.tipo !== 'evento') return 1;
      if (a.tipo !== 'evento' && b.tipo === 'evento') return -1;
      return (a.orden || a.semana || 99) - (b.orden || b.semana || 99);
    });

  const pasoEditando = pasoEditandoId ? pasosMeta.find((p) => p.id === pasoEditandoId) : null;

  const form = document.createElement('form');
  form.className = 'stack';
  form.innerHTML = `
    <div class="row-form" style="margin-top:8px;">
      <select id="ruta-tipo" aria-label="Tipo de checkpoint">
        <option value="checkpoint">Checkpoint libre</option>
        <option value="evento">Evento puntual</option>
        <option value="semanal">Paso por semana</option>
      </select>
      <input id="ruta-semana" type="number" min="1" max="12" value="1" aria-label="Semana 1 a 12" placeholder="Sem 1–12" />
    </div>
    <input id="ruta-titulo" type="text" aria-label="Título del checkpoint" placeholder="Título (ej. Armar CV o Enviar CVs)" />
    <div class="row-form" style="margin-top:0;">
      <input id="ruta-cantidad" type="number" min="1" value="1" aria-label="Cantidad objetivo" placeholder="Cantidad" />
      <input id="ruta-unidad" type="text" aria-label="Unidad" placeholder="Unidad (ej. pasos)" value="pasos" />
    </div>
    <input id="ruta-submetas" type="text" aria-label="Subpasos separados por coma" placeholder="Subpasos opcionales máx. 5 (separados por coma)" />
    <div class="actions">
      <button class="primary" type="submit">${pasoEditando ? 'Actualizar checkpoint' : 'Agregar checkpoint'}</button>
      ${pasoEditando ? '<button id="btn-cancel-paso" class="secondary" type="button">Cancelar</button>' : ''}
    </div>
    <div id="ruta-msg" class="msg"></div>
  `;

  card.appendChild(form);

  const tipoEl = form.querySelector('#ruta-tipo');
  const semEl = form.querySelector('#ruta-semana');
  const titEl = form.querySelector('#ruta-titulo');
  const cantEl = form.querySelector('#ruta-cantidad');
  const uniEl = form.querySelector('#ruta-unidad');
  const subEl = form.querySelector('#ruta-submetas');
  const msgEl = form.querySelector('#ruta-msg');

  if (pasoEditando) {
    tipoEl.value = pasoEditando.tipo || 'checkpoint';
    semEl.value = String(pasoEditando.semana || 1);
    titEl.value = pasoEditando.titulo;
    cantEl.value = String(pasoEditando.cantidadObjetivo || 1);
    uniEl.value = pasoEditando.unidad || 'pasos';
    subEl.value = (pasoEditando.submetas || []).map((s) => s.titulo).join(', ');
  }

  const syncTipo = () => {
    semEl.classList.toggle('hidden', tipoEl.value !== 'semanal');
  };
  tipoEl.addEventListener('change', syncTipo);
  syncTipo();

  const btnCancel = form.querySelector('#btn-cancel-paso');
  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      pasoEditandoId = null;
      ctx.render();
    });
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    msgEl.textContent = '';
    const submetas = subEl.value
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .map((titulo) => ({ titulo, hecha: false }));

    const r = validarPasoRuta(ctx.state.pasosRuta, {
      id: pasoEditando?.id,
      metaId: rutaMetaIdActiva,
      tipo: tipoEl.value,
      semana: tipoEl.value === 'semanal' ? semEl.value : null,
      orden: pasoEditando?.orden || null,
      origenSemana: pasoEditando?.origenSemana || null,
      titulo: titEl.value,
      cantidadObjetivo: cantEl.value,
      unidad: uniEl.value,
      submetas,
      estado: pasoEditando?.estado || 'pendiente',
    });
    if (!r.ok) {
      msgEl.textContent = r.error;
      return;
    }
    pasoEditandoId = null;
    ctx.guardarEnColeccion('pasosRuta', r.paso);
  });

  // Listado de checkpoints existentes
  const lista = document.createElement('div');
  lista.className = 'cards-stack';
  lista.style.marginTop = '16px';
  if (pasosMeta.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Sin checkpoints cargados todavía.';
    lista.appendChild(empty);
  } else {
    pasosMeta.forEach((p, idxP) => {
      const row = document.createElement('div');
      row.className = 'row-card';
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = p.tipo === 'checkpoint'
        ? `${p.orden || idxP + 1}. ${p.titulo}`
        : p.tipo === 'evento'
        ? `${p.titulo} (${p.cantidadObjetivo} ${p.unidad})`
        : `Semana ${p.semana} · ${p.titulo}`;
      const sub = document.createElement('div');
      sub.className = 'muted';
      const subTxt = (p.submetas || []).map((s) => s.titulo).join(' · ');
      sub.textContent = subTxt || '';

      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(
        ctx.crearBotonSimple('Editar', () => {
          pasoEditandoId = p.id;
          ctx.render();
        })
      );
      if (p.tipo === 'semanal') {
        actions.append(
          ctx.crearBotonSimple('Mover +1 sem', () => {
            const mv = moverPaso({
              pasos: ctx.state.pasosRuta,
              tareas: ctx.state.tareas,
              pasoId: p.id,
              nuevaSemana: Number(p.semana) + 1,
            });
            if (!mv.ok) {
              msgEl.textContent = mv.error;
              return;
            }
            const movido = mv.pasos.find((x) => x.id === p.id);
            ctx.guardarEnColeccion('pasosRuta', movido);
          })
        );
      }
      actions.append(
        ctx.crearBotonSimple('Borrar', () => {
          ctx.guardarEnColeccion('pasosRuta', { ...p, deleted: true });
        })
      );
      row.append(title);
      if (sub.textContent) row.append(sub);
      row.append(actions);
      lista.appendChild(row);
    });
  }
  card.appendChild(lista);
  root.appendChild(card);
}

function crearBorradorInicial() {
  const inicio = trimestreDetallable(new Date());
  const mBase = PLANTILLAS_METAS.slice(0, 4).map((p) => ({
    key: p.key,
    titulo: p.titulo,
    color: p.color,
    metricaNombre: p.metricaDefault,
    unidad: p.unidad,
    resultadoFinal: p.resultadoFinal,
    checkpoints: [...p.checkpoints],
    hitos: [...p.hitos],
  }));
  const firstTpl = PLANTILLAS_METAS[0];
  return {
    anio: inicio.anio,
    inicio,
    paso: 1,
    mision: 'Avanzar con foco y tranquilidad',
    evaluacionAreas: { trabajo: 6, salud: 6, relaciones: 7, crecimiento: 6, finanzas: 5 },
    timeBlocks: TIMEBLOCKS_DEFAULT.map((b) => ({ ...b })),
    seleccionadas: mBase,
    actividadesSemana: [...firstTpl.actividadesInicio],
    habitosElegidos: ['agua'],
    habitosCustom: [],
    esDemo: false,
  };
}

function crearBorradorEjemplo() {
  const inicio = trimestreDetallable(new Date());
  const defs = ['trabajo', 'gym', 'ingles', 'pareja'].map((k) => PLANTILLAS_METAS.find((p) => p.key === k));
  return {
    anio: inicio.anio,
    inicio,
    paso: 1,
    mision: 'Construir estabilidad y cuidar mi salud',
    evaluacionAreas: { trabajo: 5, salud: 6, relaciones: 7, crecimiento: 6, finanzas: 5 },
    timeBlocks: TIMEBLOCKS_DEFAULT.map((b) => ({ ...b })),
    seleccionadas: defs.map((p) => ({
      key: p.key,
      titulo: p.titulo,
      color: p.color,
      metricaNombre: p.metricaDefault,
      unidad: p.unidad,
      resultadoFinal: p.resultadoFinal,
      checkpoints: [...p.checkpoints],
      hitos: [...p.hitos],
    })),
    actividadesSemana: ['Actualizar mi CV base', 'Enviar 3 postulaciones claras', 'Preparar una presentación breve'],
    habitosElegidos: ['agua', 'caminar'],
    habitosCustom: [],
    esDemo: true,
  };
}

function construirDraftDesdeEstado(ctx) {
  const base = crearBorradorInicial();
  const plan = obtenerPlanActual(ctx.state);
  const inicio = plan?.inicio || trimestreDetallable(new Date());
  const slots = trimestresConsecutivos(inicio);
  const metasActivas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const seleccionadas = [];

  for (const slot of slots) {
    const m = metasActivas.find(
      (x) => (x.trimestre || inferirTrimestre(x.fechaFin)) === slot.trimestre && Number(x.anio || slot.anio) === slot.anio
    ) || metasActivas.find((x) => (x.trimestre || inferirTrimestre(x.fechaFin)) === slot.trimestre);
    if (!m) continue;
    const tpl = PLANTILLAS_METAS.find((p) => p.titulo.toLowerCase() === String(m.titulo || '').toLowerCase());
    const pasosM = ctx.state.pasosRuta
      .filter((p) => !p.deleted && p.metaId === m.id && p.estado !== 'movido')
      .sort((a, b) => (a.orden || a.semana || 99) - (b.orden || b.semana || 99));
    seleccionadas.push({
      metaId: m.id,
      key: tpl?.key || `saved_${m.id}`,
      titulo: m.titulo,
      color: m.color || tpl?.color || 'blue',
      metricaNombre: m.metricaNombre || 'Checkpoints cumplidos',
      unidad: 'pasos',
      resultadoFinal: m.resultadoFinal || m.titulo,
      checkpoints: pasosM.length > 0 ? pasosM.map((p) => p.titulo) : [...(tpl?.checkpoints || ['Primer paso', 'Avance medio', 'Cierre'])],
      hitos: Array.isArray(m.hitos) && m.hitos.length > 0 ? m.hitos.map((h) => h.titulo) : [...(tpl?.hitos || [])],
    });
  }

  const hoyISO = ctx.hoy();
  const tareasHoy = obtenerTareasActivas(
    ctx.state.tareas.filter((t) => !t.deleted && t.fecha === hoyISO)
  ).slice(0, MAX_TAREAS_DIARIAS);
  const habitosReales = ctx.state.habitos.filter(
    (h) => !h.deleted && !esHabitoCopiaDeMeta(h, metasActivas)
  );
  const elegidos = [];
  const custom = [];
  for (const h of habitosReales) {
    const match = HABITOS_REALES_SUGERIDOS.find((s) => s.nombre.toLowerCase() === h.nombre.toLowerCase());
    if (match) elegidos.push(match.key);
    else custom.push(h);
  }

  return {
    ...base,
    anio: plan?.anio || inicio.anio,
    inicio,
    mision: plan?.mision || base.mision,
    evaluacionAreas: plan?.evaluacionAreas || base.evaluacionAreas,
    timeBlocks: Array.isArray(plan?.timeBlocks) && plan.timeBlocks.length > 0
      ? plan.timeBlocks.map((b) => ({ ...b }))
      : base.timeBlocks,
    seleccionadas: seleccionadas.length > 0 ? seleccionadas : base.seleccionadas,
    actividadesSemana: tareasHoy.length > 0 ? tareasHoy.map((t) => t.titulo) : base.actividadesSemana,
    habitosElegidos: elegidos,
    habitosCustom: custom,
  };
}

function cargarDraftWizard() {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return crearBorradorInicial();
    return { ...crearBorradorInicial(), ...JSON.parse(raw) };
  } catch {
    return crearBorradorInicial();
  }
}

function guardarDraftWizard(draft, ctx = null) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // ignore storage limits
  }
  if (ctx) {
    const planExistente = obtenerPlanActual(ctx.state);
    if (!draft.esDemo && planExistente && !editandoPlanExistente) {
      ctx.state.planesAnuales = ctx.mergeLWWLocal(ctx.state.planesAnuales, [{
        ...planExistente,
        mision: draft.mision || planExistente.mision,
        evaluacionAreas: draft.evaluacionAreas,
        timeBlocks: draft.timeBlocks,
        armando: true,
        pasoAsistente: draft.paso,
        updatedAt: Date.now(),
      }]);
      ctx.guardarEstado();
    }
  }
}

function renderAsistente(root, ctx) {
  const draft = cargarDraftWizard();
  const paso = Math.min(5, Math.max(1, Number(draft.paso) || 1));

  const screen = document.createElement('div');
  screen.className = 'wizard-screen view-slide-left';

  const topRow = document.createElement('div');
  topRow.className = 'wizard-top';
  topRow.appendChild(crearStepper(paso, 5));
  topRow.appendChild(
    ctx.crearBotonSimple(editandoPlanExistente ? 'Volver' : 'Salir', () => {
      const eraEdicion = editandoPlanExistente;
      editandoPlanExistente = false;
      modoForzado = null;
      ctx.mostrarVista(eraEdicion ? 'plan' : 'hoy');
    })
  );
  screen.appendChild(topRow);

  const body = document.createElement('div');
  body.className = 'wizard-body';
  const msg = document.createElement('div');
  msg.className = 'msg';

  const avanzar = (siguiente) => {
    draft.paso = siguiente;
    guardarDraftWizard(draft, ctx);
    tocarSonido('pop');
    ctx.render();
  };

  const footer = document.createElement('div');
  footer.className = 'wizard-footer';

  let guardandoIntro = false;
  const finalizarIntro = async () => {
    if (guardandoIntro) return;
    msg.textContent = '';

    const tbCheck = validarTimeBlocks(draft.timeBlocks || []);
    if (!tbCheck.ok) {
      msg.textContent = tbCheck.error;
      return;
    }

    guardandoIntro = true;
    const now = Date.now();
    const inicioCiclo = draft.inicio || trimestreDetallable(new Date());
    const slots = trimestresConsecutivos(inicioCiclo);
    const planExistente = obtenerPlanActual(ctx.state);
    const planId = planExistente?.id || `plan_${inicioCiclo.anio}`;

    const planObj = {
      id: planId,
      anio: inicioCiclo.anio,
      inicio: inicioCiclo,
      creadoEn: planExistente?.creadoEn || now,
      mision: (draft.mision || '').trim() || 'Avanzar con foco y tranquilidad',
      areas: Object.keys(draft.evaluacionAreas || { trabajo: 6, salud: 6, relaciones: 7 }),
      evaluacionAreas: draft.evaluacionAreas || { trabajo: 6, salud: 6, relaciones: 7 },
      timeBlocks: tbCheck.timeBlocks,
      armando: false,
      pasoAsistente: 5,
      updatedAt: now,
      deleted: false,
    };
    ctx.state.planesAnuales = ctx.mergeLWWLocal(ctx.state.planesAnuales, [planObj]);
    ctx.state.pendientes.planesAnuales[planObj.id] = planObj;

    // Archivar metas y pasos previos de los mismos slots para evitar duplicados al editar
    const prevMetasSlot = ctx.state.metas.filter(
      (m) =>
        !m.deleted &&
        slots.some((s) => (m.trimestre || inferirTrimestre(m.fechaFin)) === s.trimestre && Number(m.anio || inicioCiclo.anio) === s.anio)
    );
    const prevCheckpointsMap = new Map();
    for (const p of ctx.state.pasosRuta) {
      if (!p.deleted) prevCheckpointsMap.set(`${p.metaId}::${p.titulo.trim().toLowerCase()}`, p);
    }

    if (prevMetasSlot.length > 0) {
      const borradasM = prevMetasSlot.map((m) => ({ ...m, activa: false, deleted: true, updatedAt: now }));
      ctx.state.metas = ctx.mergeLWWLocal(ctx.state.metas, borradasM);
      for (const bm of borradasM) ctx.state.pendientes.metas[bm.id] = bm;
      const prevIds = new Set(prevMetasSlot.map((m) => m.id));
      const borradosP = ctx.state.pasosRuta
        .filter((p) => !p.deleted && prevIds.has(p.metaId))
        .map((p) => ({ ...p, deleted: true, updatedAt: now }));
      if (borradosP.length > 0) {
        ctx.state.pasosRuta = ctx.mergeLWWLocal(ctx.state.pasosRuta, borradosP);
        for (const bp of borradosP) ctx.state.pendientes.pasosRuta[bp.id] = bp;
      }
    }

    const metasNuevas = [];
    const pasosNuevos = [];
    const acumMetas = [];
    draft.seleccionadas.forEach((m, idx) => {
      const slot = slots[idx] || { anio: inicioCiclo.anio, trimestre: idx + 1, fechaFin: finTrimestreISO(inicioCiclo.anio, idx + 1) };
      const listaCk = (m.checkpoints || []).map((c) => String(c || '').trim()).filter(Boolean);
      const cantObjetivo = Math.max(1, listaCk.length || (m.hitos || []).filter(Boolean).length || 3);
      const rM = validarMeta12S(acumMetas, {
        id: m.metaId || `meta_${slot.anio}_q${slot.trimestre}_${now}`,
        titulo: m.titulo,
        metricaNombre: m.metricaNombre || 'Checkpoints cumplidos',
        valorActual: 0,
        valorObjetivo: cantObjetivo,
        fechaFin: slot.fechaFin,
        anio: slot.anio,
        trimestre: slot.trimestre,
        metaAnualId: planId,
        resultadoFinal: m.resultadoFinal || m.titulo,
        hitos: (m.hitos || listaCk).filter(Boolean).slice(0, 3).map((h) => ({ titulo: h, completado: false })),
        color: m.color || null,
        icono: m.icono || null,
        eslabon: m.eslabon || '',
        identidad: '',
        woop: null,
        activa: true,
      });
      if (rM.ok) {
        acumMetas.push(rM.meta);
        const syncM = { ...rM.meta, updatedAt: now + idx + 1, deleted: false };
        metasNuevas.push(syncM);

        let baseP = [];
        listaCk.forEach((ckTitulo, ordIdx) => {
          const prevMatch = m.metaId ? prevCheckpointsMap.get(`${m.metaId}::${ckTitulo.toLowerCase()}`) : null;
          const rP = validarPasoRuta(baseP, {
            id: prevMatch?.id || `${syncM.id}_ck_${ordIdx + 1}`,
            metaId: syncM.id,
            tipo: 'checkpoint',
            orden: ordIdx + 1,
            titulo: ckTitulo,
            cantidadObjetivo: 1,
            unidad: 'pasos',
            estado: prevMatch?.estado === 'hecho' ? 'hecho' : 'pendiente',
          });
          if (rP.ok) {
            baseP.push(rP.paso);
            pasosNuevos.push({ ...rP.paso, updatedAt: now + ordIdx + 1, deleted: false });
          }
        });
      }
    });

    if (metasNuevas.length > 0) {
      ctx.state.metas = ctx.mergeLWWLocal(ctx.state.metas, metasNuevas);
      for (const m of metasNuevas) ctx.state.pendientes.metas[m.id] = m;
    }
    if (pasosNuevos.length > 0) {
      ctx.state.pasosRuta = ctx.mergeLWWLocal(ctx.state.pasosRuta, pasosNuevos);
      for (const p of pasosNuevos) ctx.state.pendientes.pasosRuta[p.id] = p;
    }

    // Actividades iniciales de la semana (hoy, máx. 3 según RN001)
    const hoyISO = ctx.hoy();
    const actsLimpias = (draft.actividadesSemana || []).map((a) => String(a || '').trim()).filter(Boolean).slice(0, MAX_TAREAS_DIARIAS);
    const tareasHoyActuales = obtenerTareasActivas(ctx.state.tareas.filter((t) => !t.deleted && t.fecha === hoyISO));
    if (actsLimpias.length > 0 && (!editandoPlanExistente || tareasHoyActuales.length === 0)) {
      let baseT = [...tareasHoyActuales];
      const nuevasT = [];
      actsLimpias.forEach((tit, i) => {
        if (baseT.some((t) => t.titulo.trim().toLowerCase() === tit.toLowerCase())) return;
        const rt = agregarTareaDiaria(baseT, {
          titulo: tit,
          metaId: metasNuevas[0]?.id || null,
          esHighlight: i === 0 && !baseT.some((x) => x.esHighlight),
        });
        if (rt.ok) {
          const tSync = { ...rt.tarea, fecha: hoyISO, updatedAt: now + i + 1, deleted: false };
          baseT.push(tSync);
          nuevasT.push(tSync);
        }
      });
      if (nuevasT.length > 0) {
        ctx.state.tareas = ctx.mergeLWWLocal(ctx.state.tareas, nuevasT);
        for (const t of nuevasT) ctx.state.pendientes.tareas[t.id] = t;
      }
    }

    // Hábitos diarios reales opcionales — NUNCA se crea una MetaTrimestral como hábito (17.3 / 18.3)
    const metasActivasTodas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
    const habitosNuevos = [];
    for (const key of draft.habitosElegidos || []) {
      const sug = HABITOS_REALES_SUGERIDOS.find((h) => h.key === key);
      if (!sug) continue;
      const yaExiste = ctx.state.habitos.some((h) => !h.deleted && h.nombre.trim().toLowerCase() === sug.nombre.toLowerCase());
      if (yaExiste) continue;
      const rh = crearHabito({
        nombre: sug.nombre,
        habitoPrevio: sug.habitoPrevio,
        disparadorRutina: sug.disparadorRutina,
        accion: sug.accion,
        versionMinima: sug.versionMinima,
      });
      if (rh.ok && !esHabitoCopiaDeMeta(rh.habito, metasActivasTodas)) {
        const hs = { ...rh.habito, updatedAt: now, deleted: false };
        delete hs.estadoHoy;
        habitosNuevos.push(hs);
      }
    }
    for (const ch of draft.habitosCustom || []) {
      if (!ch || !ch.nombre) continue;
      const yaExiste = ctx.state.habitos.some((h) => !h.deleted && h.nombre.trim().toLowerCase() === ch.nombre.trim().toLowerCase());
      if (yaExiste || esHabitoCopiaDeMeta(ch, metasActivasTodas)) continue;
      const rh = crearHabito(ch);
      if (rh.ok) {
        const hs = { ...rh.habito, updatedAt: now, deleted: false };
        delete hs.estadoHoy;
        habitosNuevos.push(hs);
      }
    }
    if (habitosNuevos.length > 0) {
      ctx.state.habitos = ctx.mergeLWWLocal(ctx.state.habitos, habitosNuevos);
      for (const h of habitosNuevos) ctx.state.pendientes.habitos[h.id] = h;
    }

    const eraEdicion = editandoPlanExistente;
    editandoPlanExistente = false;
    try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
    modoForzado = null;
    ctx.guardarEstado();
    await ctx.sincronizar();
    if (!eraEdicion && !esMovimientoReducido()) {
      mostrarCelebracionLottie({
        nombre: 'fin-anio',
        titulo: '¡Tu plan está listo!',
        subtitulo: 'Ya podés arrancar hoy.',
      });
    }
    ctx.mostrarVista(eraEdicion ? 'plan' : 'hoy');
  };

  if (paso === 1) {
    const ENFOQUES = [
      'Avanzar con foco y tranquilidad',
      'Construir estabilidad y cuidar mi salud',
      'Crecer profesionalmente sin descuidar mi vida',
    ];
    body.innerHTML = `
      <div class="wizard-header">
        <h2>Tu enfoque del año</h2>
        <div class="muted">Opcional: elegí o escribí una frase guía y puntuá tus áreas.</div>
      </div>
      <label class="field">
        <span class="field-label">Frase del año</span>
        <input id="wiz-mision" type="text" maxlength="120" value="${draft.mision || ''}" placeholder="Ej. Avanzar con foco y tranquilidad" />
      </label>
    `;
    const inpMis = body.querySelector('#wiz-mision');
    inpMis.addEventListener('input', () => {
      draft.mision = inpMis.value;
      guardarDraftWizard(draft);
    });

    const chips = document.createElement('div');
    chips.className = 'chips-grid';
    for (const fr of ENFOQUES) {
      const c = document.createElement('button');
      c.type = 'button';
      c.className = `chip-btn ${draft.mision === fr ? 'selected' : ''}`;
      c.textContent = fr;
      c.addEventListener('click', () => {
        draft.mision = fr;
        guardarDraftWizard(draft);
        ctx.render();
      });
      chips.appendChild(c);
    }

    const areasTitle = document.createElement('div');
    areasTitle.className = 'section-label';
    areasTitle.style.marginTop = '12px';
    areasTitle.textContent = 'Áreas de vida (1 al 10)';

    const areasBox = document.createElement('div');
    areasBox.className = 'stack';
    for (const a of AREAS_BASE) {
      const val = Number(draft.evaluacionAreas?.[a.key] || 6);
      const row = document.createElement('div');
      row.className = 'tb-editor-row';
      row.innerHTML = `
        <div class="section-head" style="margin-bottom:0;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="row-icon" style="color:var(--accent);">${a.icon}</span>
            <span class="item-title">${a.label}</span>
          </div>
          <span class="pill" data-val>${val}/10</span>
        </div>
        <input type="range" min="1" max="10" value="${val}" aria-label="${a.label} del 1 al 10" />
      `;
      const rng = row.querySelector('input[type="range"]');
      const pillVal = row.querySelector('[data-val]');
      rng.addEventListener('input', () => {
        draft.evaluacionAreas = { ...(draft.evaluacionAreas || {}), [a.key]: Number(rng.value) };
        pillVal.textContent = `${rng.value}/10`;
        guardarDraftWizard(draft);
      });
      areasBox.appendChild(row);
    }

    const demoBtn = document.createElement('button');
    demoBtn.type = 'button';
    demoBtn.className = 'link-discreto';
    demoBtn.textContent = 'Cargar ejemplo';
    demoBtn.addEventListener('click', () => {
      const ej = crearBorradorEjemplo();
      ej.paso = 2;
      guardarDraftWizard(ej);
      ctx.render();
    });

    body.append(chips, areasTitle, areasBox, demoBtn, msg);
    footer.append(ctx.crearBotonSimple('Continuar', () => avanzar(2), 'primary pill-cta'));
  } else if (paso === 2) {
    body.innerHTML = `
      <div class="wizard-header">
        <h2>Tus horarios y bloques de foco</h2>
        <div class="muted">En esos horarios la pantalla Hoy activa tu temporizador automáticamente.</div>
      </div>
    `;
    const list = document.createElement('div');
    list.className = 'stack';

    const PRESETS_DIAS = [
      { lbl: 'Lun a Vie', dias: [1, 2, 3, 4, 5] },
      { lbl: 'Todos los días', dias: [1, 2, 3, 4, 5, 6, 7] },
      { lbl: 'Sáb y Dom', dias: [6, 7] },
    ];

    (draft.timeBlocks || []).forEach((tb, idxTb) => {
      const editable = esTimeBlockEditable(tb, new Date());
      const box = document.createElement('div');
      box.className = 'tb-editor-row';
      box.innerHTML = `
        <div class="section-head" style="margin-bottom:0;">
          <div style="display:flex;align-items:center;gap:8px;flex:1;min-width:0;">
            <span class="row-icon" style="color:var(--accent);">${ICON_CLOCK}</span>
            <input type="text" value="${tb.titulo}" aria-label="Nombre del bloque horario" ${editable ? '' : 'disabled'} />
          </div>
          ${!editable ? '<span class="pill acc">En curso ahora</span>' : ''}
        </div>
        <div class="row-form" style="margin-top:0;">
          <label class="field" style="flex:1;"><span class="muted">Inicio</span><input type="time" value="${tb.horaInicio}" ${editable ? '' : 'disabled'} /></label>
          <label class="field" style="flex:1;"><span class="muted">Fin</span><input type="time" value="${tb.horaFin}" ${editable ? '' : 'disabled'} /></label>
        </div>
      `;
      const [inpTit, inpIni, inpFin] = box.querySelectorAll('input');
      inpTit.addEventListener('input', () => {
        tb.titulo = inpTit.value;
        guardarDraftWizard(draft);
      });
      inpIni.addEventListener('change', () => {
        tb.horaInicio = inpIni.value;
        guardarDraftWizard(draft);
      });
      inpFin.addEventListener('change', () => {
        tb.horaFin = inpFin.value;
        guardarDraftWizard(draft);
      });

      const diasChips = document.createElement('div');
      diasChips.className = 'chips-grid';
      const diasTxt = JSON.stringify([...(tb.diasSemana || [])].sort((a, z) => a - z));
      for (const pr of PRESETS_DIAS) {
        const bD = document.createElement('button');
        bD.type = 'button';
        bD.disabled = !editable;
        bD.className = `chip-btn ${diasTxt === JSON.stringify(pr.dias) ? 'selected' : ''}`;
        bD.textContent = pr.lbl;
        bD.addEventListener('click', () => {
          tb.diasSemana = [...pr.dias];
          guardarDraftWizard(draft);
          ctx.render();
        });
        diasChips.appendChild(bD);
      }
      box.appendChild(diasChips);

      if (editable && draft.timeBlocks.length > 1) {
        const btnDel = ctx.crearBotonSimple('Quitar bloque', () => {
          draft.timeBlocks.splice(idxTb, 1);
          guardarDraftWizard(draft);
          ctx.render();
        });
        box.appendChild(btnDel);
      }
      list.appendChild(box);
    });

    const addTbBtn = ctx.crearBotonSimple('+ Agregar bloque horario', () => {
      draft.timeBlocks.push({
        id: `tb_${Date.now()}`,
        titulo: 'Bloque personal',
        diasSemana: [1, 2, 3, 4, 5],
        horaInicio: '18:00',
        horaFin: '19:30',
        duracionPomodoroMin: 25,
      });
      guardarDraftWizard(draft);
      ctx.render();
    }, 'secondary');

    body.append(list, addTbBtn, msg);
    footer.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(1), 'pill-cta'),
      ctx.crearBotonSimple('Continuar', () => {
        const chk = validarTimeBlocks(draft.timeBlocks || []);
        if (!chk.ok) {
          msg.textContent = chk.error;
          return;
        }
        avanzar(3);
      }, 'primary pill-cta')
    );
  } else if (paso === 3) {
    body.innerHTML = `
      <div class="wizard-header">
        <h2>Tus 4 metas del año</h2>
        <div class="muted">Una por trimestre. Tocá para elegir y ordená cuál va primero.</div>
      </div>
    `;
    const list = document.createElement('div');
    list.className = 'stack';
    for (const p of PLANTILLAS_METAS) {
      const sel = draft.seleccionadas.some((x) => x.key === p.key || x.titulo.toLowerCase() === p.titulo.toLowerCase());
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `goal-card-btn full ${sel ? 'selected' : ''}`;
      b.innerHTML = `<span class="svg-circle-badge" style="width:36px;height:36px;background:${COLOR_META_BG15[p.color]};color:${COLOR_META_CSS[p.color]};">${iconoMetaSVG(p)}</span><span class="item-title">${p.titulo}</span>`;
      b.addEventListener('click', () => {
        if (sel) {
          draft.seleccionadas = draft.seleccionadas.filter((x) => x.key !== p.key && x.titulo.toLowerCase() !== p.titulo.toLowerCase());
        } else {
          if (draft.seleccionadas.length >= 4) draft.seleccionadas.shift();
          draft.seleccionadas.push({
            key: p.key,
            titulo: p.titulo,
            color: p.color,
            metricaNombre: p.metricaDefault,
            unidad: p.unidad,
            resultadoFinal: p.resultadoFinal,
            checkpoints: [...p.checkpoints],
            hitos: [...p.hitos],
          });
        }
        guardarDraftWizard(draft);
        ctx.render();
      });
      list.appendChild(b);
    }

    const otraBtn = document.createElement('button');
    otraBtn.type = 'button';
    otraBtn.className = 'goal-card-btn full';
    otraBtn.innerHTML = '<span class="pill">+</span><span class="item-title">Agregar otra meta</span>';
    otraBtn.addEventListener('click', () => {
      abrirBottomSheet({
        titulo: 'Nueva meta',
        renderBody: (sBody, cerrar) => {
          const f = document.createElement('form');
          f.className = 'stack';
          f.innerHTML = `
            <input name="tit" type="text" placeholder="Título de la meta" required />
            <input name="ck1" type="text" placeholder="Primer checkpoint (opcional)" />
            <button class="primary" type="submit">Agregar</button>
          `;
          f.addEventListener('submit', (e) => {
            e.preventDefault();
            const tit = f.tit.value.trim();
            const ck1 = f.ck1.value.trim() || 'Primer paso';
            if (!tit) return;
            if (draft.seleccionadas.length >= 4) draft.seleccionadas.shift();
            draft.seleccionadas.push({
              key: `custom_${Date.now()}`,
              titulo: tit,
              color: 'teal',
              metricaNombre: 'Checkpoints cumplidos',
              unidad: 'pasos',
              resultadoFinal: tit,
              checkpoints: [ck1, 'Avance intermedio', 'Meta lograda'],
              hitos: [ck1, 'Avance intermedio', 'Meta lograda'],
            });
            guardarDraftWizard(draft);
            cerrar();
            ctx.render();
          });
          sBody.appendChild(f);
        },
      });
    });
    list.appendChild(otraBtn);

    const ordenTit = document.createElement('div');
    ordenTit.className = 'section-label';
    ordenTit.style.marginTop = '12px';
    ordenTit.textContent = 'Orden por trimestre';

    const ordenList = document.createElement('div');
    ordenList.className = 'stack';
    const slotsDraft = trimestresConsecutivos(draft.inicio || trimestreDetallable(new Date()));
    draft.seleccionadas.forEach((m, idx) => {
      const slotD = slotsDraft[idx] || { trimestre: idx + 1, anio: draft.anio };
      const row = document.createElement('div');
      row.className = 'row-card';
      const headRow = document.createElement('div');
      headRow.className = 'section-head';
      headRow.style.marginBottom = '0';
      headRow.innerHTML = `
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          <span class="svg-circle-badge" style="width:28px;height:28px;background:${COLOR_META_BG15[m.color || 'blue']};color:${COLOR_META_CSS[m.color || 'blue']};">${iconoMetaSVG(m)}</span>
          <span class="pill">T${slotD.trimestre}</span>
          <span class="item-title">${m.titulo}</span>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'actions-nowrap';
      if (idx > 0) {
        acts.appendChild(ctx.crearBotonSimple('↑', () => {
          [draft.seleccionadas[idx - 1], draft.seleccionadas[idx]] = [draft.seleccionadas[idx], draft.seleccionadas[idx - 1]];
          guardarDraftWizard(draft);
          ctx.render();
        }));
      }
      if (idx < draft.seleccionadas.length - 1) {
        acts.appendChild(ctx.crearBotonSimple('↓', () => {
          [draft.seleccionadas[idx], draft.seleccionadas[idx + 1]] = [draft.seleccionadas[idx + 1], draft.seleccionadas[idx]];
          guardarDraftWizard(draft);
          ctx.render();
        }));
      }
      headRow.appendChild(acts);
      row.appendChild(headRow);
      ordenList.appendChild(row);
    });

    body.append(list, ordenTit, ordenList, msg);
    footer.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(2), 'pill-cta'),
      ctx.crearBotonSimple('Continuar', () => {
        if (draft.seleccionadas.length === 0) {
          msg.textContent = 'Elegí al menos 1 meta.';
          return;
        }
        avanzar(4);
      }, 'primary pill-cta')
    );
  } else if (paso === 4) {
    if (checkpointMetaIdx >= draft.seleccionadas.length) checkpointMetaIdx = 0;
    const metaSel = draft.seleccionadas[checkpointMetaIdx] || draft.seleccionadas[0];
    if (!Array.isArray(metaSel.checkpoints) || metaSel.checkpoints.length === 0) {
      metaSel.checkpoints = ['Primer paso', 'Avance medio', 'Meta lograda'];
    }

    body.innerHTML = `
      <div class="wizard-header">
        <h2>Tus checkpoints</h2>
        <div class="muted">Pasos libres a tu ritmo, sin depender de semanas fijas.</div>
      </div>
    `;

    if (draft.seleccionadas.length > 1) {
      const mTabs = document.createElement('div');
      mTabs.className = 'chips-grid';
      draft.seleccionadas.forEach((m, idx) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = `chip-btn ${idx === checkpointMetaIdx ? 'selected' : ''}`;
        b.textContent = m.titulo;
        b.addEventListener('click', () => {
          checkpointMetaIdx = idx;
          ctx.render();
        });
        mTabs.appendChild(b);
      });
      body.appendChild(mTabs);
    }

    const ckList = document.createElement('div');
    ckList.className = 'stack';
    metaSel.checkpoints.forEach((ckTxt, idx) => {
      const row = document.createElement('div');
      row.className = 'tb-editor-row';
      const line = document.createElement('div');
      line.className = 'row-main';
      const num = document.createElement('span');
      num.className = 'pill';
      num.textContent = String(idx + 1);
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.value = ckTxt;
      inp.setAttribute('aria-label', `Checkpoint ${idx + 1}`);
      inp.addEventListener('input', () => {
        metaSel.checkpoints[idx] = inp.value;
        guardarDraftWizard(draft);
      });
      const acts = document.createElement('div');
      acts.className = 'actions-nowrap';
      if (idx > 0) {
        acts.appendChild(ctx.crearBotonSimple('↑', () => {
          [metaSel.checkpoints[idx - 1], metaSel.checkpoints[idx]] = [metaSel.checkpoints[idx], metaSel.checkpoints[idx - 1]];
          guardarDraftWizard(draft);
          ctx.render();
        }));
      }
      if (idx < metaSel.checkpoints.length - 1) {
        acts.appendChild(ctx.crearBotonSimple('↓', () => {
          [metaSel.checkpoints[idx], metaSel.checkpoints[idx + 1]] = [metaSel.checkpoints[idx + 1], metaSel.checkpoints[idx]];
          guardarDraftWizard(draft);
          ctx.render();
        }));
      }
      if (metaSel.checkpoints.length > 1) {
        acts.appendChild(ctx.crearBotonSimple('✕', () => {
          metaSel.checkpoints.splice(idx, 1);
          guardarDraftWizard(draft);
          ctx.render();
        }));
      }
      line.append(num, inp, acts);
      row.appendChild(line);
      ckList.appendChild(row);
    });

    const fAddCk = document.createElement('form');
    fAddCk.className = 'row-form';
    fAddCk.innerHTML = `
      <input type="text" placeholder="Nuevo checkpoint (ej. Que me acepten)" aria-label="Nuevo checkpoint" />
      <button class="secondary" type="submit">+ Agregar</button>
    `;
    fAddCk.addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = fAddCk.querySelector('input');
      const v = inp.value.trim();
      if (!v) return;
      metaSel.checkpoints.push(v);
      guardarDraftWizard(draft);
      ctx.render();
    });

    body.append(ckList, fAddCk, msg);
    footer.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(3), 'pill-cta'),
      ctx.crearBotonSimple('Continuar', () => avanzar(5), 'primary pill-cta')
    );
  } else {
    body.innerHTML = `
      <div class="wizard-header">
        <h2>Tus 3 actividades iniciales</h2>
        <div class="muted">Lo concreto para empezar esta semana y hábitos opcionales.</div>
      </div>
    `;

    const actList = document.createElement('div');
    actList.className = 'stack';
    const acts = Array.isArray(draft.actividadesSemana) ? draft.actividadesSemana : ['', '', ''];
    while (acts.length < 3) acts.push('');
    for (let i = 0; i < 3; i++) {
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.maxLength = 120;
      inp.value = acts[i] || '';
      inp.placeholder = i === 0 ? 'Actividad principal de hoy' : `Actividad ${i + 1} (opcional)`;
      inp.setAttribute('aria-label', `Actividad ${i + 1}`);
      inp.addEventListener('input', () => {
        acts[i] = inp.value;
        draft.actividadesSemana = acts;
        guardarDraftWizard(draft);
      });
      actList.appendChild(inp);
    }

    const habLbl = document.createElement('div');
    habLbl.className = 'section-label';
    habLbl.style.marginTop = '12px';
    habLbl.textContent = 'Hábitos diarios opcionales (nunca son metas)';

    const habChips = document.createElement('div');
    habChips.className = 'chips-grid';
    for (const h of HABITOS_REALES_SUGERIDOS) {
      const on = (draft.habitosElegidos || []).includes(h.key);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `chip-btn ${on ? 'selected' : ''}`;
      b.textContent = `${h.nombre}`;
      b.addEventListener('click', () => {
        const listH = new Set(draft.habitosElegidos || []);
        if (on) listH.delete(h.key);
        else listH.add(h.key);
        draft.habitosElegidos = Array.from(listH);
        guardarDraftWizard(draft);
        ctx.render();
      });
      habChips.appendChild(b);
    }

    body.append(actList, habLbl, habChips, msg);
    footer.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(4), 'pill-cta'),
      ctx.crearBotonSimple(editandoPlanExistente ? 'Guardar cambios' : 'Empezar', finalizarIntro, 'primary pill-cta')
    );
  }

  screen.append(body, footer);
  root.appendChild(screen);
}

function renderAnimacionCierre(root, mensaje, subtitulo, onDone, nombreLottie = 'fin-semana') {
  const reduce = esMovimientoReducido();

  const card = document.createElement('article');
  card.className = 'card cierre-anim';
  card.innerHTML = `
    <div class="muted" style="margin-bottom:8px;">${subtitulo || '¡Bien ahí! Todo guardado para la próxima semana.'}</div>
    <div class="lottie-box"></div>
    <h2>${mensaje}</h2>
  `;
  const btn = ctxBotonContinuar(onDone);
  card.appendChild(btn);
  root.appendChild(card);

  const lottieBox = card.querySelector('.lottie-box');
  reproducirLottie({ container: lottieBox, nombre: nombreLottie, loop: false });

  setTimeout(onDone, reduce ? 500 : 1500);
}

function ctxBotonContinuar(onDone) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'primary';
  b.textContent = 'Continuar';
  b.addEventListener('click', onDone);
  return b;
}

function obtenerSemanaDatos(ctx, lunesISO) {
  const domingoISO = sumarDiasISO(lunesISO, 6);
  const tareasSemana = ctx.state.tareas.filter(
    (t) => !t.deleted && t.fecha >= lunesISO && t.fecha <= domingoISO
  );
  const habitosActivos = ctx.state.habitos.filter((h) => !h.deleted);
  const habitosRegistrosSemana = [];
  for (let i = 0; i < 7; i++) {
    const f = sumarDiasISO(lunesISO, i);
    for (const h of habitosActivos) {
      const reg = ctx.state.registrosHabitos.find(
        (r) => !r.deleted && r.habitoId === h.id && r.fecha === f
      );
      if (reg) {
        habitosRegistrosSemana.push(reg);
      } else {
        habitosRegistrosSemana.push({
          id: `${h.id}_${f}`,
          habitoId: h.id,
          fecha: f,
          estado: 'pendiente',
          deleted: false,
        });
      }
    }
  }
  return { lunesISO, domingoISO, tareasSemana, habitosRegistrosSemana };
}

function renderAgendaDomingo(root, ctx) {
  if (mostrandoAnimCierre) {
    renderAnimacionCierre(root, animCierreTexto, animCierreSub, () => {
      mostrandoAnimCierre = false;
      pasoDomingo = 1;
      modoForzado = null;
      ctx.render();
    });
    return;
  }

  const card = document.createElement('article');
  card.className = 'card';
  card.insertAdjacentHTML('beforeend', '<div class="muted" style="margin-bottom:8px;">Momento de cerrar y dejar lista la próxima semana.</div>');

  const head = document.createElement('div');
  head.className = 'section-head';
  head.innerHTML = `<div><h2>Agenda del domingo</h2><div class="muted">Paso ${pasoDomingo} de 5</div></div>`;
  head.appendChild(
    ctx.crearBotonSimple('Salir', () => {
      modoForzado = null;
      msgPlanDomingo = '';
      ctx.render();
    })
  );
  card.append(head, crearStepper(pasoDomingo, 5));

  const hoyISO = ctx.hoy();
  const lunesActual = ctx.lunesDeSemana(hoyISO);
  const { tareasSemana, habitosRegistrosSemana } = obtenerSemanaDatos(ctx, lunesActual);
  const metasActivas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const trimDet = trimestreDetallable();
  const semInfo = semanaDelTrimestre(new Date());

  if (pasoDomingo === 1) {
    const preview = cerrarSemana({
      semanaInicio: lunesActual,
      tareasSemana,
      habitosRegistrosSemana,
      obstaculoPrincipal: obstaculoDomingo,
    });
    const c = preview.cumplimiento;
    const pctTxt = c.porcentaje === null ? 'sin datos' : `${c.porcentaje}%`;
    const insight = insightSemanal({
      registrosDias: ctx.state.registrosDias || [],
      cierresSemanales: ctx.state.cierresSemanales || [],
      semanaActual: semInfo.semana,
    });
    const records = calcularRecordsPersonales({
      cierresSemanales: ctx.state.cierresSemanales || [],
      registrosDias: ctx.state.registrosDias || [],
      tareas: ctx.state.tareas || [],
    });
    const recordsHtml = `
      <div class="row-card">
        <div class="item-title" style="margin-bottom:4px;">Tus récords personales</div>
        <div class="muted">
          Mejor semana: ${records.mejorSemanaPct !== null ? `${records.mejorSemanaPct}%` : 'sin datos'}
          · Racha más larga: ${records.rachaMasLarga} días
          ${records.masUnidadesEnUnDia ? `· Más unidades en un día: ${records.masUnidadesEnUnDia.unidades}` : ''}
        </div>
      </div>
      ${insight.disponible ? `<div class="row-card"><div class="item-title">Observación semanal</div><div class="muted">${insight.texto}</div></div>` : ''}
    `;
    const box = document.createElement('div');
    box.className = 'stack';
    box.innerHTML = `
      <div class="item-title">1. Cierre de semana (${lunesActual})</div>
      <div class="row-card">
        <div class="section-head" style="margin-bottom:0;">
          <b>Cumplimiento: ${pctTxt}</b>
          <span class="pill">Tareas ${c.tareasHechas}/${c.tareasPlanificadas} · Hábitos ${c.habitosHechos}/${c.habitosPlanificados}</span>
        </div>
        <div class="muted">Lo que quede sin marcar al cerrar cuenta como no hecho.</div>
      </div>
      ${recordsHtml}
      <label class="field">
        <span class="field-label">Obstáculo principal de la semana</span>
        <input id="dom-obstaculo" type="text" placeholder="Ej. Me faltó tiempo por imprevistos a la tarde" value="${obstaculoDomingo}" />
      </label>
    `;
    const inpObs = box.querySelector('#dom-obstaculo');
    inpObs.addEventListener('input', () => {
      obstaculoDomingo = inpObs.value;
    });
    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.appendChild(
      ctx.crearBotonSimple('Siguiente: Actualizar metas', () => {
        pasoDomingo = 2;
        ctx.render();
      }, 'primary')
    );
    card.append(box, nav);
  } else if (pasoDomingo === 2) {
    const title = document.createElement('div');
    title.className = 'item-title';
    title.style.marginBottom = '8px';
    title.textContent = '2. Actualizar avance de metas';
    card.appendChild(title);

    if (metasActivas.length === 0) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Todavía no hay metas activas.';
      card.appendChild(p);
    } else {
      for (const m of metasActivas) {
        const derivado = valorActualDerivadoMeta(m, ctx.state.pasosRuta, ctx.state.tareas);
        const ajusteActual = Number(m.ajusteManual) || 0;
        const row = document.createElement('div');
        row.className = 'row-card';
        row.style.marginBottom = '8px';
        row.innerHTML = `
          <div class="section-head">
            <b>Q${m.trimestre || inferirTrimestre(m.fechaFin)} ${m.anio || ''} · ${m.titulo}</b>
            <span class="pill">${derivado}/${m.valorObjetivo} ${m.metricaNombre}</span>
          </div>
          <div class="muted">Derivado de tu camino (ajustes manuales como corrección)</div>
        `;
        const acts = document.createElement('div');
        acts.className = 'actions';
        const inp = document.createElement('input');
        inp.type = 'number';
        inp.min = '0';
        inp.step = 'any';
        inp.style.maxWidth = '100px';
        inp.value = String(derivado);
        inp.setAttribute('aria-label', `Valor actual de ${m.titulo}`);
        acts.append(
          ctx.crearBotonSimple('-1 corrección', () => {
            const nuevoAj = ajusteActual - 1;
            ctx.guardarEnColeccion('metas', {
              ...m,
              ajusteManual: nuevoAj,
              valorActual: Math.max(0, derivado - 1),
            });
          }),
          ctx.crearBotonSimple('+1 corrección', () => {
            const nuevoAj = ajusteActual + 1;
            ctx.guardarEnColeccion('metas', {
              ...m,
              ajusteManual: nuevoAj,
              valorActual: derivado + 1,
            });
          }),
          inp,
          ctx.crearBotonSimple('Guardar', () => {
            const val = Number(inp.value);
            if (!Number.isFinite(val) || val < 0) return;
            const delta = val - derivado;
            ctx.guardarEnColeccion('metas', { ...m, ajusteManual: ajusteActual + delta, valorActual: val });
          })
        );
        row.appendChild(acts);
        card.appendChild(row);
      }
    }

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '12px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => {
        pasoDomingo = 1;
        ctx.render();
      }),
      ctx.crearBotonSimple('Siguiente: Procesar Inbox', () => {
        pasoDomingo = 3;
        ctx.render();
      }, 'primary')
    );
    card.appendChild(nav);
  } else if (pasoDomingo === 3) {
    const pendientesInbox = ctx.state.inbox.filter((i) => !i.deleted && !i.procesado);
    const title = document.createElement('div');
    title.className = 'item-title';
    title.style.marginBottom = '8px';
    title.textContent = `3. Procesar Inbox (${pendientesInbox.length} pendientes)`;
    card.appendChild(title);

    const msgBox = document.createElement('div');
    msgBox.className = 'muted';
    msgBox.textContent = msgPlanDomingo;

    const lunesProx = sumarDiasISO(lunesActual, 7);
    if (pendientesInbox.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Inbox al día. No quedan ideas sin procesar.';
      card.appendChild(empty);
    } else {
      for (const item of pendientesInbox) {
        const row = document.createElement('div');
        row.className = 'row-card';
        row.style.marginBottom = '8px';
        row.innerHTML = `<div class="item-title">${item.texto}</div>`;
        const acts = document.createElement('div');
        acts.className = 'actions';
        acts.append(
          ctx.crearBotonSimple('A semana', () => {
            let fechaDestino = null;
            for (let d = 0; d < 7; d++) {
              const f = sumarDiasISO(lunesProx, d);
              const tDia = ctx.state.tareas.filter((t) => !t.deleted && t.fecha === f);
              const res = agregarTareaDiaria(tDia, { titulo: item.texto });
              if (res.ok) {
                fechaDestino = f;
                ctx.guardarEnColeccion('tareas', { ...res.tarea, fecha: f });
                break;
              }
            }
            if (!fechaDestino) {
              msgPlanDomingo = 'Todos los días de la próxima semana ya tienen 3 tareas activas. Usa "No hacer" o libera un cupo.';
              ctx.render();
              return;
            }
            msgPlanDomingo = `Programada para ${fechaDestino}.`;
            ctx.guardarEnColeccion('inbox', { ...item, procesado: true, destino: 'semana' });
          }, 'primary'),
          ctx.crearBotonSimple('No hacer', () => {
            const tDia = ctx.state.tareas.filter((t) => !t.deleted && t.fecha === lunesProx);
            const res = agregarTareaDiaria(tDia, { titulo: item.texto, forzarNoHacer: true });
            if (res.ok) ctx.guardarEnColeccion('tareas', { ...res.tarea, fecha: lunesProx });
            msgPlanDomingo = 'Movida a No hacer.';
            ctx.guardarEnColeccion('inbox', { ...item, procesado: true, destino: 'no_hacer' });
          }),
          ctx.crearBotonSimple('Descartar', () => {
            msgPlanDomingo = '';
            ctx.guardarEnColeccion('inbox', { ...item, procesado: true, destino: 'descartado' });
          })
        );
        row.appendChild(acts);
        card.appendChild(row);
      }
    }

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '12px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => {
        pasoDomingo = 2;
        msgPlanDomingo = '';
        ctx.render();
      }),
      ctx.crearBotonSimple('Siguiente: Planificar semana', () => {
        pasoDomingo = 4;
        msgPlanDomingo = '';
        ctx.render();
      }, 'primary')
    );
    card.append(msgBox, nav);
  } else if (pasoDomingo === 4) {
    const title = document.createElement('div');
    title.className = 'item-title';
    title.style.marginBottom = '8px';
    title.textContent = '4. Planificar próxima semana';
    card.appendChild(title);

    const metaAct =
      metasActivas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimDet.trimestre) ||
      metasActivas[0] ||
      null;
    const proxSemanaNum = Math.min(12, Math.max(1, semInfo.semana + (semInfo.esRevision ? 0 : 1)));
    const pasosProx = metaAct
      ? ctx.state.pasosRuta.filter(
          (p) => !p.deleted && p.metaId === metaAct.id && p.tipo !== 'evento' && Number(p.semana) === proxSemanaNum
        )
      : [];

    if (metaAct) {
      const boxMeta = document.createElement('div');
      boxMeta.className = 'row-card';
      boxMeta.style.marginBottom = '8px';
      boxMeta.innerHTML = `
        <div class="section-head">
          <b>${metaAct.titulo} · S${proxSemanaNum}</b>
          <span class="pill">${pasosProx.length}/${MAX_ACCIONES_SEMANALES_META} acciones</span>
        </div>
        <div class="muted">${pasosProx.map((p) => p.titulo).join(' · ') || 'Sin pasos asignados aún para esta semana.'}</div>
      `;
      boxMeta.appendChild(
        ctx.crearBotonSimple('Editar ruta', () => {
          rutaMetaIdActiva = metaAct.id;
          modoForzado = 'editor_ruta';
          ctx.render();
        })
      );
      card.appendChild(boxMeta);
    }

    // Reparto por día (lun–dom siguiente) respetando RN001 y Highlight
    const lunesProx = sumarDiasISO(lunesActual, 7);
    const nombres = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
    const selector = document.createElement('div');
    selector.className = 'actions';
    selector.style.marginBottom = '8px';
    for (let i = 0; i < 7; i++) {
      const f = sumarDiasISO(lunesProx, i);
      const tCount = ctx.state.tareas.filter(
        (t) => !t.deleted && t.fecha === f && t.estado !== 'no_hacer'
      ).length;
      selector.appendChild(
        ctx.crearBotonSimple(`${nombres[i]} (${tCount}/3)`, () => {
          diaPlanIdx = i;
          ctx.render();
        }, i === diaPlanIdx ? 'primary' : '')
      );
    }
    card.appendChild(selector);

    const fechaSel = sumarDiasISO(lunesProx, diaPlanIdx);
    const tareasDia = ctx.state.tareas.filter((t) => !t.deleted && t.fecha === fechaSel);
    const activasDia = tareasDia.filter((t) => t.estado !== 'no_hacer');

    const msgD = document.createElement('div');
    msgD.className = 'field-error';

    const fAdd = document.createElement('form');
    fAdd.className = 'inline-form';
    const inpT = document.createElement('input');
    inpT.type = 'text';
    inpT.placeholder = `Nueva tarea para ${nombres[diaPlanIdx]} (${fechaSel})…`;
    inpT.setAttribute('aria-label', 'Nueva tarea de próxima semana');
    const selPaso = document.createElement('select');
    selPaso.innerHTML = `<option value="">Paso opcional</option>`;
    for (const p of pasosProx) {
      const o = document.createElement('option');
      o.value = p.id;
      o.textContent = p.titulo;
      selPaso.appendChild(o);
    }
    const btnAdd = ctx.crearBotonSimple('Agregar', null, 'primary');
    btnAdd.type = 'submit';
    fAdd.append(inpT, selPaso, btnAdd);
    fAdd.addEventListener('submit', (e) => {
      e.preventDefault();
      msgD.textContent = '';
      const r = agregarTareaDiaria(tareasDia, {
        titulo: inpT.value,
        metaId: metaAct?.id || null,
        pasoId: selPaso.value || null,
      });
      if (!r.ok) {
        msgD.textContent = r.error;
        return;
      }
      ctx.guardarEnColeccion('tareas', { ...r.tarea, fecha: fechaSel });
    });
    card.append(fAdd, msgD);

    for (const t of activasDia) {
      const rCard = document.createElement('div');
      rCard.className = `row-card ${t.esHighlight ? 'highlight-row' : ''}`;
      rCard.style.marginTop = '8px';
      const headT = document.createElement('div');
      headT.className = 'section-head';
      headT.style.marginBottom = '0';
      headT.innerHTML = `<span class="item-title">${t.esHighlight ? '★ Principal · ' : ''}${t.titulo}</span>`;
      const actsT = document.createElement('div');
      actsT.className = 'actions';
      if (!t.esHighlight) {
        actsT.appendChild(
          ctx.crearBotonSimple('Hacer principal', () => {
            const mod = marcarHighlight(tareasDia, t.id);
            const now = Date.now();
            for (const x of mod) {
              ctx.state.tareas = ctx.mergeLWWLocal(ctx.state.tareas, [{ ...x, updatedAt: now }]);
              ctx.state.pendientes.tareas[x.id] = { ...x, updatedAt: now };
            }
            ctx.guardarEstado();
            ctx.render();
            ctx.sincronizar();
          })
        );
      }
      actsT.appendChild(
        ctx.crearBotonSimple('Quitar', () => {
          ctx.guardarEnColeccion('tareas', { ...t, deleted: true });
        })
      );
      headT.appendChild(actsT);
      rCard.appendChild(headT);
      card.appendChild(rCard);
    }

    const adap = renderBloqueAdaptativo(ctx, metaAct?.id || null, semInfo.semana, false);
    if (adap.children.length > 0) card.appendChild(adap);

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '12px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => {
        pasoDomingo = 3;
        ctx.render();
      }),
      ctx.crearBotonSimple('Siguiente: Hábitos y cierre', () => {
        pasoDomingo = 5;
        ctx.render();
      }, 'primary')
    );
    card.appendChild(nav);
  } else {
    const title = document.createElement('div');
    title.className = 'item-title';
    title.style.marginBottom = '8px';
    title.textContent = '5. Revisar hábitos y cerrar semana';
    card.appendChild(title);

    const habitos = ctx.state.habitos.filter((h) => !h.deleted);
    if (habitos.length === 0) {
      const p = document.createElement('p');
      p.className = 'muted';
      p.textContent = 'Sin hábitos configurados todavía.';
      card.appendChild(p);
    } else {
      for (const h of habitos) {
        const row = document.createElement('div');
        row.className = 'row-card';
        row.style.marginBottom = '8px';
        row.innerHTML = `
          <div class="item-title">${h.nombre}</div>
          <div class="muted">Si ${h.disparadorRutina}, entonces ${h.accion}</div>
          <div class="muted">Versión breve: ${h.versionMinima || h.accion}</div>
        `;
        const acts = document.createElement('div');
        acts.className = 'actions';
        acts.appendChild(
          ctx.crearBotonSimple('Pausar / Quitar', () => {
            ctx.guardarEnColeccion('habitos', { ...h, deleted: true });
          })
        );
        row.appendChild(acts);
        card.appendChild(row);
      }
    }

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '12px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => {
        pasoDomingo = 4;
        ctx.render();
      }),
      ctx.crearBotonSimple('Cerrar semana', () => {
        const res = cerrarSemana({
          semanaInicio: lunesActual,
          tareasSemana,
          habitosRegistrosSemana,
          obstaculoPrincipal: obstaculoDomingo,
        });
        const now = Date.now();
        for (const t of res.tareasCerradas) {
          const orig = tareasSemana.find((x) => x.id === t.id);
          if (orig && orig.estado !== t.estado) {
            const act = { ...t, updatedAt: now };
            ctx.state.tareas = ctx.mergeLWWLocal(ctx.state.tareas, [act]);
            ctx.state.pendientes.tareas[act.id] = act;
          }
        }
        for (const r of res.registrosCerrados) {
          const act = { ...r, updatedAt: now, deleted: false };
          ctx.state.registrosHabitos = ctx.mergeLWWLocal(ctx.state.registrosHabitos, [act]);
          ctx.state.pendientes.registrosHabitos[act.id] = act;
        }
        const cierreSync = { ...res.cierre, updatedAt: now, deleted: false };
        ctx.state.cierresSemanales = ctx.mergeLWWLocal(ctx.state.cierresSemanales, [cierreSync]);
        ctx.state.pendientes.cierresSemanales[cierreSync.id] = cierreSync;
        ctx.guardarEstado();
        ctx.sincronizar();

        obstaculoDomingo = '';
        const evCierre = eventosCelebracion(
          { semanaCerrada: false },
          { semanaCerrada: true, cumplimientoPct: res.cierre.cumplimientoPct }
        );
        animCierreTexto = `Semana cerrada (${res.cierre.cumplimientoPct}%)`;
        animCierreSub = evCierre[0]?.frase || '¡Semana cerrada!';
        mostrandoAnimCierre = true;
        ctx.render();
      }, 'primary')
    );
    card.appendChild(nav);
  }

  root.appendChild(card);
}

function renderCierreTrimestre(root, ctx) {
  const semInfo = semanaDelTrimestre(new Date());
  const trimDet = trimestreDetallable();
  const metas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const metaSaliente =
    metas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === semInfo.trimestre) || null;
  const metaSig =
    metas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimDet.trimestre) || null;

  const card = document.createElement('article');
  card.className = 'card';
  const head = document.createElement('div');
  head.className = 'section-head';
  head.innerHTML = `<div><h2>Cierre de trimestre Q${semInfo.trimestre}</h2><div class="muted">Semana ${semInfo.semana} · Revisión</div></div>`;
  head.appendChild(
    ctx.crearBotonSimple('Volver', () => {
      modoForzado = null;
      ctx.render();
    })
  );
  card.appendChild(head);

  if (metaSaliente) {
    const pm = progresoMeta(metaSaliente, ctx.state.pasosRuta, ctx.state.tareas);
    const resumen = document.createElement('div');
    resumen.className = 'row-card';
    resumen.style.marginBottom = '12px';
    resumen.innerHTML = `
      <div class="section-head">
        <b>${metaSaliente.titulo}</b>
        <span class="pill acc">${pm.porcentaje}%</span>
      </div>
      <div class="bar ${pm.porcentaje >= 100 ? 'ok' : ''}"><div class="bar-fill" style="width:${pm.porcentaje}%"></div></div>
      <div class="muted">${metaSaliente.metricaNombre}: ${pm.valorActual}/${metaSaliente.valorObjetivo}</div>
    `;
    card.appendChild(resumen);
  } else {
    const p = document.createElement('p');
    p.className = 'muted';
    p.textContent = `No hay meta activa registrada para Q${semInfo.trimestre}.`;
    card.appendChild(p);
  }

  const ultimos = [...ctx.state.cierresSemanales]
    .filter((c) => !c.deleted)
    .sort((a, b) => String(b.semanaInicio).localeCompare(String(a.semanaInicio)))
    .slice(0, 4);
  if (ultimos.length > 0) {
    const sub = document.createElement('div');
    sub.className = 'stack';
    sub.innerHTML = `<div class="section-title">ÚLTIMOS CIERRES SEMANALES</div>`;
    for (const c of ultimos) {
      const r = document.createElement('div');
      r.className = 'row-card';
      r.innerHTML = `<div class="section-head" style="margin-bottom:0;"><span>Semana ${c.semanaInicio}</span><b>${c.cumplimientoPct}%</b></div>${c.obstaculoPrincipal ? `<div class="muted">Obstáculo: ${c.obstaculoPrincipal}</div>` : ''}`;
      sub.appendChild(r);
    }
    card.appendChild(sub);
  }

  const acts = document.createElement('div');
  acts.className = 'actions';
  acts.style.marginTop = '12px';
  acts.append(
    ctx.crearBotonSimple(`Detallar ruta Q${trimDet.trimestre}`, () => {
      mostrarCelebracionLottie({
        nombre: 'fin-trimestre',
        titulo: `Q${semInfo.trimestre} cerrado`,
        subtitulo: `Empezás a detallar Q${trimDet.trimestre}`,
      });
      if (metaSig) rutaMetaIdActiva = metaSig.id;
      modoForzado = 'editor_ruta';
      ctx.render();
    }, 'primary'),
    ctx.crearBotonSimple('Agenda del domingo', () => {
      pasoDomingo = 1;
      modoForzado = 'agenda_domingo';
      ctx.render();
    })
  );
  card.appendChild(acts);
  root.appendChild(card);
}

function renderBloqueAdaptativo(ctx, metaId, semanaActual, incluirHistorial = false) {
  const wrap = document.createElement('div');
  wrap.className = 'stack';
  wrap.style.marginTop = '12px';

  const propuestas = ctx.obtenerPropuestasHoy(semanaActual);
  if (propuestas.length > 0) {
    const tit = document.createElement('div');
    tit.className = 'section-title';
    tit.textContent = 'PROPUESTAS ADAPTATIVAS';
    wrap.appendChild(tit);

    for (const p of propuestas) {
      const box = document.createElement('div');
      box.className = 'row-card';
      box.innerHTML = `<div class="item-title">${p.titulo}</div><div class="muted">${p.descripcion}</div>`;
      const acts = document.createElement('div');
      acts.className = 'actions';
      acts.append(
        ctx.crearBotonSimple('Aceptar', () => ctx.aceptarODescartarPropuesta(p, true, metaId, semanaActual), 'primary'),
        ctx.crearBotonSimple('Descartar', () => ctx.aceptarODescartarPropuesta(p, false, metaId, semanaActual))
      );
      box.appendChild(acts);
      wrap.appendChild(box);
    }
  }

  if (incluirHistorial) {
    const hist = [...(ctx.state.historialAjustes || [])]
      .filter((h) => !h.deleted)
      .sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
      .slice(0, 8);
    const det = document.createElement('details');
    det.className = 'collapsible';
    det.innerHTML = `<summary>Historial de ajustes (${hist.length})</summary>`;
    const list = document.createElement('div');
    list.className = 'stack';
    list.style.marginTop = '8px';
    if (hist.length === 0) {
      const em = document.createElement('p');
      em.className = 'muted';
      em.textContent = 'Todavía no hay ajustes registrados.';
      list.appendChild(em);
    } else {
      for (const h of hist) {
        const item = document.createElement('div');
        item.className = 'row-card';
        item.innerHTML = `<div class="section-head" style="margin-bottom:0;"><span class="item-title">${h.detalle || h.tipo}</span><span class="pill">${h.fecha}</span></div><div class="muted">${h.tipo}</div>`;
        list.appendChild(item);
      }
    }
    det.appendChild(list);
    wrap.appendChild(det);

    const chkBox = document.createElement('div');
    const btnChk = ctx.crearBotonSimple('Resumen del checkpoint', async () => {
      btnChk.disabled = true;
      chkBox.innerHTML = '<div class="muted">Generando resumen...</div>';
      const pend = ctx.state.pasosRuta
        .filter((p) => !p.deleted && p.estado === 'pendiente' && Number(p.semana) === Number(semanaActual))
        .map((p) => p.titulo);
      const r = await ctx.pedirSugerenciaIA('resumen_checkpoint', {
        semana: semanaActual,
        pendientes: pend,
      });
      btnChk.disabled = false;
      chkBox.innerHTML = '';
      if (!r.ok) {
        chkBox.innerHTML = `<div class="muted">${r.error}</div>`;
        return;
      }
      const sugs = r.data.sugerencias.map((s) => `<li>${s}</li>`).join('');
      chkBox.innerHTML = `<div class="row-card"><div class="item-title">Resumen IA (solo informativo)</div><div class="muted">${r.data.resumen}</div>${sugs ? `<ul>${sugs}</ul>` : ''}</div>`;
    });
    wrap.append(btnChk, chkBox);
  }

  return wrap;
}

function renderVistaResumen(root, ctx) {
  const plan = obtenerPlanActual(ctx.state);
  const inicioCiclo = plan?.inicio || trimestreDetallable(new Date());
  const slots = trimestresConsecutivos(inicioCiclo);
  const metasAll = (ctx.state.metas || []).filter((m) => !m.deleted);
  const pasosAll = (ctx.state.pasosRuta || []).filter((p) => !p.deleted);
  const tareasAll = (ctx.state.tareas || []).filter((t) => !t.deleted);
  const anio = progresoAnio(metasAll, pasosAll, tareasAll, inicioCiclo);
  const tituloAnios = slots[0].anio === slots[3].anio ? `${slots[0].anio}` : `${slots[0].anio}–${slots[3].anio}`;

  const segsAnio = (anio.porTrimestre || [])
    .filter((pt) => pt.porcentaje > 0)
    .map((pt) => {
      const m = pt.metaId ? metasAll.find((x) => x.id === pt.metaId) : null;
      return { color: m?.color || 'blue', fraccion: Number(pt.porcentaje) / 400 };
    });

  // 1. Tarjeta superior PLAN ANUAL: anillo + frase + Áreas de Vida con íconos finos
  const cardTop = document.createElement('article');
  cardTop.className = 'card';
  cardTop.innerHTML = `
    <div class="section-head">
      <span class="section-label">PLAN ANUAL</span>
      <span class="muted">${tituloAnios}</span>
    </div>
    <div class="row-main" style="margin-bottom:14px;">
      <div class="ring-sm" style="width:76px;height:76px;">
        ${renderAnilloSegmentadoSVG({
          size: 76,
          strokeWidth: 7,
          porcentaje: anio.porcentaje,
          segmentos: segsAnio,
        })}
      </div>
      <div class="progress-meta">
        <div class="item-title" style="font-weight:600;">${plan?.mision || 'Tu enfoque del año'}</div>
        <div class="muted">Progreso general del ciclo</div>
      </div>
    </div>
  `;

  if (plan?.evaluacionAreas) {
    const areasDiv = document.createElement('div');
    areasDiv.className = 'stack';
    for (const [k, val] of Object.entries(plan.evaluacionAreas)) {
      const metaArea = AREAS_BASE.find((a) => a.key === k);
      const pct = Math.min(100, Math.max(0, Math.round((Number(val) / 10) * 100)));
      const row = document.createElement('div');
      row.className = 'area-row';
      row.innerHTML = `
        <span class="area-name" style="display:inline-flex;align-items:center;gap:6px;width:118px;text-transform:capitalize;">
          <span style="color:var(--muted);display:inline-flex;">${metaArea?.icon || ICON_TARGET}</span>
          <span>${metaArea?.label || k}</span>
        </span>
        <div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>
        <span class="muted" style="min-width:34px;text-align:right;">${val}/10</span>
      `;
      areasDiv.appendChild(row);
    }
    cardTop.appendChild(areasDiv);
  }

  const tbs = Array.isArray(plan?.timeBlocks) ? plan.timeBlocks : [];
  if (tbs.length > 0) {
    const tbWrap = document.createElement('div');
    tbWrap.className = 'chips-grid';
    tbWrap.style.marginTop = '12px';
    for (const b of tbs) {
      const chip = document.createElement('span');
      chip.className = 'pill';
      chip.style.display = 'inline-flex';
      chip.style.alignItems = 'center';
      chip.style.gap = '6px';
      chip.innerHTML = `${ICON_CLOCK}<span>${b.horaInicio}–${b.horaFin} ${b.titulo}</span>`;
      tbWrap.appendChild(chip);
    }
    cardTop.appendChild(tbWrap);
  }
  root.appendChild(cardTop);

  // 2. Grilla 2x2 de las 4 metas trimestrales
  const grid2x2 = document.createElement('div');
  grid2x2.className = 'plan-goals-grid';

  for (const slot of slots) {
    const q = slot.trimestre;
    const matchSlot = (m) => {
      const mTrim = m.trimestre || inferirTrimestre(m.fechaFin);
      if (mTrim !== q) return false;
      const mAnio = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : slot.anio));
      return mAnio === slot.anio;
    };
    const meta =
      metasAll.find((m) => m.activa !== false && matchSlot(m)) ||
      metasAll.find((m) => m.activa !== false && (m.trimestre || inferirTrimestre(m.fechaFin)) === q && !m.anio) ||
      null;

    const pm = meta ? progresoMeta(meta, pasosAll, tareasAll) : { porcentaje: 0 };
    const colorKey = meta?.color || 'blue';
    const cardQ = document.createElement('button');
    cardQ.type = 'button';
    cardQ.className = 'plan-goal-card';
    cardQ.innerHTML = `
      <div class="plan-goal-top">
        <span class="svg-circle-badge" style="width:36px;height:36px;border-radius:12px;background:${COLOR_META_BG15[colorKey]};color:${COLOR_META_CSS[colorKey]};">${iconoMetaSVG(meta)}</span>
        <span class="pill">Q${q}</span>
      </div>
      <div class="plan-goal-title">${meta?.titulo || `Meta trimestre ${q}`}</div>
      <div class="plan-goal-foot">
        <div class="bar"><div class="bar-fill" style="width:${pm.porcentaje}%;background:${COLOR_META_CSS[colorKey]};"></div></div>
        <div class="plan-goal-pct">${pm.porcentaje}%</div>
      </div>
    `;
    cardQ.addEventListener('click', () => {
      if (typeof ctx.abrirTrimestre === 'function') ctx.abrirTrimestre(slot.indice - 1);
      else ctx.mostrarVista('trimestre');
    });
    grid2x2.appendChild(cardQ);
  }
  root.appendChild(grid2x2);

  // 3. Abajo de todo: botón claro para editar cualquier sección + revisión semanal / Inbox
  const btnEditarPlan = ctx.crearBotonSimple('Editar mi plan y configuración', () => {
    abrirBottomSheet({
      titulo: '¿Qué querés editar?',
      renderBody: (sBody, cerrar) => {
        const list = document.createElement('div');
        list.className = 'stack';
        const secciones = [
          ['enfoque', 'Enfoque del año y áreas de vida'],
          ['horarios', 'Horarios y bloques de foco'],
          ['metas', 'Tus 4 metas del año'],
          ['checkpoints', 'Checkpoints de cada meta'],
          ['actividades', 'Actividades principales y hábitos'],
        ];
        for (const [key, label] of secciones) {
          const b = ctx.crearBotonSimple(label, () => {
            cerrar();
            abrirEditorPlan(key, null, ctx);
            ctx.render();
          });
          b.style.textAlign = 'left';
          list.appendChild(b);
        }
        sBody.appendChild(list);
      },
    });
  }, 'primary');
  btnEditarPlan.style.width = '100%';
  btnEditarPlan.style.minHeight = '48px';

  const pendientesInbox = ctx.state.inbox.filter((i) => !i.deleted && !i.procesado).length;
  const subActs = document.createElement('div');
  subActs.className = 'actions';
  subActs.style.marginTop = '10px';
  subActs.append(
    ctx.crearBotonSimple('Revisión semanal', () => {
      pasoDomingo = 1;
      modoForzado = 'agenda_domingo';
      ctx.render();
    }),
    ctx.crearBotonSimple(`Procesar Inbox (${pendientesInbox})`, () => {
      pasoDomingo = 3;
      modoForzado = 'agenda_domingo';
      ctx.render();
    })
  );
  if (pendientesInbox > 0) subActs.children[1].classList.add('star-active');

  const footWrap = document.createElement('div');
  footWrap.style.marginTop = '4px';
  footWrap.append(btnEditarPlan, subActs);
  root.appendChild(footWrap);
}

export function renderPlan(ctx) {
  const root = document.getElementById('plan-root');
  if (!root) return;
  root.innerHTML = '';

  if (modoForzado === 'editor_ruta') {
    renderEditorRuta(root, ctx, null, () => {
      modoForzado = null;
      ctx.render();
    });
    return;
  }

  const est = ctx.estadoPlanActual();
  if (modoForzado === 'asistente' || est === 'sin_plan' || est === 'armando') {
    renderAsistente(root, ctx);
    return;
  }
  if (modoForzado === 'cierre_trimestre' || est === 'cierre_trimestre') {
    renderCierreTrimestre(root, ctx);
    return;
  }
  if (modoForzado === 'agenda_domingo' || est === 'agenda_domingo') {
    renderAgendaDomingo(root, ctx);
    return;
  }

  renderVistaResumen(root, ctx, est);
}
