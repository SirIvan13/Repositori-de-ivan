import {
  MAX_ACCIONES_SEMANALES_META,
  agregarTareaDiaria,
  calcularRecordsPersonales,
  cerrarSemana,
  crearHabito,
  esMetricaControlable,
  estadoPretemporada,
  eventosCelebracion,
  generarRuta,
  inferirTrimestre,
  insightSemanal,
  marcarHighlight,
  moverPaso,
  progresoAnio,
  progresoMeta,
  semanaDelTrimestre,
  trimestreDetallable,
  trimestresConsecutivos,
  validarMeta12S,
  validarPasoRuta,
  valorActualDerivadoMeta,
} from '/domain/reglas.js';
import {
  abrirBottomSheet,
  esMovimientoReducido,
  mostrarCelebracionLottie,
  reproducirLottie,
  tocarSonido,
} from '/fx.js';

const AREAS_BASE = [
  { key: 'trabajo', label: '💼 Trabajo' },
  { key: 'salud', label: '💪 Salud' },
  { key: 'relaciones', label: '❤️ Relaciones' },
  { key: 'crecimiento', label: '🌱 Crecimiento (opc.)' },
  { key: 'familia', label: '🏡 Familia (opc.)' },
  { key: 'finanzas', label: '💰 Finanzas (opc.)' },
];

const DRAFT_KEY = 'p12s_wizard_draft_v1';

const PLANTILLAS_METAS = [
  {
    key: 'trabajo',
    titulo: 'Conseguir trabajo estable',
    icono: '💼',
    color: 'blue',
    metricaDefault: 'CV enviados',
    metricasSugeridas: ['CV enviados', 'Postulaciones', 'Entrevistas realizadas'],
    unidad: 'CV',
    cantSem: 10,
    resultadoFinal: 'Conseguir trabajo estable',
    tmv: 'Enviar 1 CV por internet',
    hitos: ['Armar CV base', 'Enviar 30 postulaciones', 'Practicar entrevistas'],
  },
  {
    key: 'gym',
    titulo: 'Entrenar en el Gym',
    icono: '💪',
    color: 'orange',
    metricaDefault: 'Sesiones de gym',
    metricasSugeridas: ['Sesiones de gym', 'Minutos activos'],
    unidad: 'sesiones',
    cantSem: 3,
    resultadoFinal: 'Hábito firme de entrenamiento',
    tmv: '10 minutos de movilidad en casa',
    hitos: ['Inscribirme al gym', 'Ir 3×/semana', 'Rutina fija consolidada'],
  },
  {
    key: 'ingles',
    titulo: 'Mejorar mi Inglés',
    icono: '🗣️',
    color: 'purple',
    metricaDefault: 'Sesiones de práctica',
    metricasSugeridas: ['Sesiones de práctica', 'Minutos de listening'],
    unidad: 'sesiones',
    cantSem: 5,
    resultadoFinal: 'Conversar con fluidez',
    tmv: '5 minutos de audio o vocabulario',
    hitos: ['Elegir recurso diario', '20 min diarios de escucha', 'Primera charla en inglés'],
  },
  {
    key: 'pareja',
    titulo: 'Cuidar tiempo en pareja',
    icono: '❤️',
    color: 'pink',
    metricaDefault: 'Citas o charlas sin pantallas',
    metricasSugeridas: ['Citas o charlas sin pantallas', 'Planes semanales'],
    unidad: 'encuentros',
    cantSem: 2,
    resultadoFinal: 'Vínculo más cercano',
    tmv: '10 minutos de charla atenta',
    hitos: ['Definir noche semanal', 'Planear salida distinta', 'Evaluar juntos el mes'],
  },
  {
    key: 'estudio',
    titulo: 'Avanzar en estudio / carrera',
    icono: '📚',
    color: 'teal',
    metricaDefault: 'Bloques de estudio',
    metricasSugeridas: ['Bloques de estudio', 'Temas resumidos'],
    unidad: 'bloques',
    cantSem: 6,
    resultadoFinal: 'Rendir materias al día',
    tmv: 'Leer 1 página o 10 min',
    hitos: ['Ordenar programa', 'Primer parcial resuelto', 'Simulacro final'],
  },
  {
    key: 'ahorro',
    titulo: 'Fondo de ahorro',
    icono: '💰',
    color: 'green',
    metricaDefault: 'Aportes semanales',
    metricasSugeridas: ['Aportes semanales', 'Días sin gastos extra'],
    unidad: 'aportes',
    cantSem: 1,
    resultadoFinal: 'Colchón financiero trimestral',
    tmv: 'Registrar gastos del día en 1 min',
    hitos: ['Separar cuenta de ahorro', 'Primer mes en objetivo', 'Revisar presupuesto'],
  },
  {
    key: 'mudanza',
    titulo: 'Planificar mudanza',
    icono: '📦',
    color: 'blue',
    metricaDefault: 'Gestiones completadas',
    metricasSugeridas: ['Visitas o búsquedas', 'Gestiones completadas'],
    unidad: 'gestiones',
    cantSem: 4,
    resultadoFinal: 'Mudarme tranquilo',
    tmv: 'Guardar o revisar 1 publicación',
    hitos: ['Definir presupuesto y zona', 'Visitar opciones', 'Cerrar contrato y cajas'],
  },
];

let modoForzado = null; // null | 'asistente' | 'editor_ruta' | 'agenda_domingo' | 'cierre_trimestre'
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
      if (a.tipo === 'evento' && b.tipo !== 'evento') return 1;
      if (a.tipo !== 'evento' && b.tipo === 'evento') return -1;
      return (a.semana || 99) - (b.semana || 99);
    });

  const pasoEditando = pasoEditandoId ? pasosMeta.find((p) => p.id === pasoEditandoId) : null;

  const form = document.createElement('form');
  form.className = 'stack';
  form.innerHTML = `
    <div class="row-form" style="margin-top:8px;">
      <select id="ruta-tipo" aria-label="Tipo de paso">
        <option value="semanal">Paso semanal (S1–S12)</option>
        <option value="evento">Evento (sin semana fija)</option>
      </select>
      <input id="ruta-semana" type="number" min="1" max="12" value="12" aria-label="Semana 1 a 12" placeholder="Sem 1–12" />
    </div>
    <input id="ruta-titulo" type="text" aria-label="Título del paso" placeholder="Título (ej. 10 CV web o Entrevista)" />
    <div class="row-form" style="margin-top:0;">
      <input id="ruta-cantidad" type="number" min="1" value="1" aria-label="Cantidad objetivo" placeholder="Cantidad" />
      <input id="ruta-unidad" type="text" aria-label="Unidad" placeholder="Unidad (ej. CV)" value="acciones" />
    </div>
    <input id="ruta-variante" type="text" aria-label="Variante opcional" placeholder="Variante opcional (ej. presencial)" />
    <input id="ruta-submetas" type="text" aria-label="Submetas separadas por coma" placeholder="Submetas máx. 5 (separadas por coma)" />
    <div class="actions">
      <button class="primary" type="submit">${pasoEditando ? 'Actualizar paso' : 'Agregar paso (en reversa)'}</button>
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
  const varEl = form.querySelector('#ruta-variante');
  const subEl = form.querySelector('#ruta-submetas');
  const msgEl = form.querySelector('#ruta-msg');

  if (pasoEditando) {
    tipoEl.value = pasoEditando.tipo || 'semanal';
    semEl.value = String(pasoEditando.semana || 1);
    titEl.value = pasoEditando.titulo;
    cantEl.value = String(pasoEditando.cantidadObjetivo || 1);
    uniEl.value = pasoEditando.unidad || 'acciones';
    varEl.value = pasoEditando.variante || '';
    subEl.value = (pasoEditando.submetas || []).map((s) => s.titulo).join(', ');
  }

  const syncTipo = () => {
    semEl.classList.toggle('hidden', tipoEl.value === 'evento');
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
      semana: tipoEl.value === 'evento' ? null : semEl.value,
      origenSemana: pasoEditando?.origenSemana || null,
      titulo: titEl.value,
      cantidadObjetivo: cantEl.value,
      unidad: uniEl.value,
      variante: varEl.value || null,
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

  // Listado de pasos existentes
  const lista = document.createElement('div');
  lista.className = 'cards-stack';
  lista.style.marginTop = '16px';
  if (pasosMeta.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Sin pasos cargados en esta ruta. Empieza desde la semana 12 hacia atrás.';
    lista.appendChild(empty);
  } else {
    for (const p of pasosMeta) {
      const row = document.createElement('div');
      row.className = 'row-card';
      const title = document.createElement('div');
      title.className = 'item-title';
      title.textContent = p.tipo === 'evento'
        ? `⚡ ${p.titulo} (${p.cantidadObjetivo} ${p.unidad})`
        : `S${p.semana} · ${p.titulo} (${p.cantidadObjetivo} ${p.unidad})`;
      const sub = document.createElement('div');
      sub.className = 'muted';
      const subTxt = (p.submetas || []).map((s) => s.titulo).join(' · ');
      sub.textContent = [p.variante ? `Variante: ${p.variante}` : '', subTxt ? `Submetas: ${subTxt}` : ''].filter(Boolean).join(' | ');

      const actions = document.createElement('div');
      actions.className = 'actions';
      actions.append(
        ctx.crearBotonSimple('Editar', () => {
          pasoEditandoId = p.id;
          ctx.render();
        })
      );
      if (p.tipo !== 'evento') {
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
    }
  }
  card.appendChild(lista);
  root.appendChild(card);
}

function crearBorradorInicial() {
  const inicio = trimestreDetallable(new Date());
  const mBase = PLANTILLAS_METAS.slice(0, 4).map((p, idx) => ({
    key: p.key,
    titulo: p.titulo,
    icono: p.icono,
    color: p.color,
    metricaNombre: p.metricaDefault,
    unidad: p.unidad,
    cantSem: p.cantSem,
    resultadoFinal: p.resultadoFinal,
    eslabon: idx === 0 ? '' : 'facilita el siguiente paso',
    hitos: [...p.hitos],
  }));
  return {
    anio: inicio.anio,
    inicio,
    paso: 1,
    mision: 'Progresar y volverme responsable',
    evaluacionAreas: { trabajo: 5, salud: 5, relaciones: 5 },
    seleccionadas: mBase,
    inicioRuta: 5,
    incrementoRuta: 5,
    semanaVariante: 4,
    semanaPreparacion: 'Armar CV base',
    eventoTitulo: 'Entrevista',
    eventoSubmetas: ['Aprender algo de la empresa', 'Explicar un proyecto', 'Defender un punto', 'Probar otra actitud'],
    pasosPreview: null,
    tmvQ1: 'Enviar 1 CV por internet',
    identidadQ1: '',
    woopQ1: { obstaculo: '', planSiEntonces: '' },
    avisoMetricaMostrado: false,
    esDemo: false,
  };
}

function crearBorradorEjemplo() {
  const inicio = trimestreDetallable(new Date());
  const defs = ['trabajo', 'gym', 'ingles', 'pareja'].map((k) => PLANTILLAS_METAS.find((p) => p.key === k));
  const eslabones = ['', 'pago el gym', 'con lo que sobra', 'mientras estudio inglés'];
  return {
    anio: inicio.anio,
    inicio,
    paso: 1,
    mision: 'Progresar y volverme responsable',
    evaluacionAreas: { trabajo: 5, salud: 5, relaciones: 5, crecimiento: 5 },
    seleccionadas: defs.map((p, idx) => ({
      key: p.key,
      titulo: p.titulo,
      icono: p.icono,
      color: p.color,
      metricaNombre: p.metricaDefault,
      unidad: p.unidad,
      cantSem: p.cantSem,
      resultadoFinal: p.resultadoFinal,
      eslabon: eslabones[idx] || '',
      hitos: [...p.hitos],
    })),
    inicioRuta: 5,
    incrementoRuta: 5,
    semanaVariante: 4,
    semanaPreparacion: 'Armar CV base',
    eventoTitulo: 'Entrevista',
    eventoSubmetas: ['Aprender algo de la empresa', 'Explicar un proyecto', 'Defender un punto', 'Probar otra actitud'],
    pasosPreview: null,
    tmvQ1: 'Enviar 1 CV por internet',
    identidadQ1: 'Una persona constante que avanza cada semana',
    woopQ1: {
      obstaculo: 'Llego cansado a la tarde',
      planSiEntonces: 'Si llego cansado, entonces hago mi mínimo de 1 CV antes de descansar',
    },
    avisoMetricaMostrado: false,
    esDemo: true,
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
    if (!draft.esDemo && planExistente) {
      ctx.state.planesAnuales = ctx.mergeLWWLocal(ctx.state.planesAnuales, [{
        ...planExistente,
        mision: draft.mision || planExistente.mision,
        evaluacionAreas: draft.evaluacionAreas,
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
  const paso = Math.min(9, Math.max(1, Number(draft.paso) || 1));

  const card = document.createElement('article');
  card.className = 'card view-slide-left';
  card.appendChild(crearStepper(paso, 9));

  const head = document.createElement('div');
  head.className = 'section-head';
  head.innerHTML = `<span class="pill acc">Paso ${paso} de 9</span>`;
  head.appendChild(
    ctx.crearBotonSimple('Salir y seguir luego', () => {
      guardarDraftWizard(draft, ctx);
      modoForzado = null;
      ctx.mostrarVista('hoy');
    })
  );
  card.appendChild(head);

  const msg = document.createElement('div');
  msg.className = 'msg';

  const avanzar = (siguiente) => {
    draft.paso = siguiente;
    guardarDraftWizard(draft, ctx);
    tocarSonido('pop');
    ctx.render();
  };

  if (paso === 1) {
    card.insertAdjacentHTML(
      'beforeend',
      `
      <div class="muted" style="margin-bottom:8px;">¡Armemos tu año paso a paso en menos de 3 minutos!</div>
      <h2 style="margin-bottom:12px;">¿Cómo querés que sea tu año?</h2>
      `
    );
    const chipsWrap = document.createElement('div');
    chipsWrap.className = 'chips-grid';
    for (const op of ['Progresar y volverme responsable', 'Tener estabilidad', 'Cuidarme más']) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `chip-btn ${draft.mision === op ? 'selected' : ''}`;
      b.textContent = op;
      b.addEventListener('click', () => {
        draft.mision = op;
        guardarDraftWizard(draft, ctx);
        ctx.render();
      });
      chipsWrap.appendChild(b);
    }
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.placeholder = 'O escribí tu frase propia (opcional)…';
    inp.value = draft.mision || '';
    inp.style.marginTop = '12px';
    inp.addEventListener('input', () => {
      draft.mision = inp.value;
      guardarDraftWizard(draft);
    });

    const btnDemo = ctx.crearBotonSimple('✨ Probar con datos de ejemplo', () => {
      const ej = crearBorradorEjemplo(draft.anio);
      ej.paso = 4;
      guardarDraftWizard(ej);
      msg.textContent = 'Datos de ejemplo cargados en borrador local (no sincronizados hasta confirmar).';
      ctx.render();
    });
    btnDemo.style.marginTop = '12px';

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Continuar', () => avanzar(2), 'primary'),
      ctx.crearBotonSimple('Saltar', () => {
        draft.mision = '';
        avanzar(2);
      })
    );
    card.append(chipsWrap, inp, btnDemo, nav, msg);
  } else if (paso === 2) {
    card.insertAdjacentHTML('beforeend', `<h2 style="margin-bottom:12px;">¿Cómo estás hoy en cada área?</h2>`);
    const stack = document.createElement('div');
    stack.className = 'stack';
    for (const a of AREAS_BASE) {
      const val = Number(draft.evaluacionAreas?.[a.key] ?? 5);
      const row = document.createElement('div');
      row.className = 'row-card';
      row.innerHTML = `
        <div class="section-head" style="margin-bottom:4px;">
          <span class="item-title">${a.label}</span>
          <span class="pill acc" data-val>${val}/10</span>
        </div>
        <input type="range" min="1" max="10" value="${val}" aria-label="${a.label}" />
      `;
      const slider = row.querySelector('input');
      const badge = row.querySelector('[data-val]');
      slider.addEventListener('input', () => {
        const n = Number(slider.value);
        badge.textContent = `${n}/10`;
        draft.evaluacionAreas[a.key] = n;
        guardarDraftWizard(draft);
      });
      stack.appendChild(row);
    }
    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(1)),
      ctx.crearBotonSimple('Continuar', () => avanzar(3), 'primary')
    );
    card.append(stack, nav);
  } else if (paso === 3) {
    card.insertAdjacentHTML(
      'beforeend',
      `<h2 style="margin-bottom:8px;">Elegí tus 4 metas del año</h2>
       <div class="muted" style="margin-bottom:12px;">Seleccionadas: ${draft.seleccionadas.length}/4 (toca para sumar o quitar)</div>`
    );
    const grid = document.createElement('div');
    grid.className = 'template-grid';

    for (const p of PLANTILLAS_METAS) {
      const sel = draft.seleccionadas.some((x) => x.key === p.key);
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `goal-card-btn ${sel ? 'selected' : ''}`;
      b.innerHTML = `<span class="goal-badge goal-${p.color}">${p.icono} ${p.key.toUpperCase()}</span><span class="item-title">${p.titulo}</span>`;
      b.addEventListener('click', () => {
        if (sel) {
          draft.seleccionadas = draft.seleccionadas.filter((x) => x.key !== p.key);
        } else {
          if (draft.seleccionadas.length >= 4) draft.seleccionadas.shift();
          draft.seleccionadas.push({
            key: p.key,
            titulo: p.titulo,
            icono: p.icono,
            color: p.color,
            metricaNombre: p.metricaDefault,
            unidad: p.unidad,
            cantSem: p.cantSem,
            resultadoFinal: p.resultadoFinal,
            eslabon: '',
            hitos: [...p.hitos],
          });
        }
        guardarDraftWizard(draft);
        ctx.render();
      });
      grid.appendChild(b);
    }

    const otraBtn = document.createElement('button');
    otraBtn.type = 'button';
    otraBtn.className = 'goal-card-btn';
    otraBtn.innerHTML = '<span class="pill">+ Otra</span><span class="item-title">Meta personalizada</span>';
    otraBtn.addEventListener('click', () => {
      abrirBottomSheet({
        titulo: 'Nueva meta personalizada',
        renderBody: (body, cerrar) => {
          const f = document.createElement('form');
          f.className = 'stack';
          f.innerHTML = `
            <input name="tit" type="text" placeholder="Ej. Aprender cocina saludable" required />
            <input name="met" type="text" placeholder="Métrica semanal (ej. Recetas probadas)" required />
            <input name="cant" type="number" min="1" value="3" placeholder="Cantidad por semana" />
            <button class="primary" type="submit">Agregar meta</button>
          `;
          f.addEventListener('submit', (e) => {
            e.preventDefault();
            const tit = f.tit.value.trim();
            const met = f.met.value.trim() || 'acciones';
            const cant = Math.max(1, Number(f.cant.value) || 3);
            if (!tit) return;
            if (draft.seleccionadas.length >= 4) draft.seleccionadas.shift();
            draft.seleccionadas.push({
              key: `custom_${Date.now()}`,
              titulo: tit,
              icono: '🎯',
              color: 'teal',
              metricaNombre: met,
              unidad: met.split(' ')[0].toLowerCase(),
              cantSem: cant,
              resultadoFinal: tit,
              eslabon: '',
              hitos: ['Primer paso', 'Ritmo constante', 'Cierre de meta'],
            });
            guardarDraftWizard(draft);
            cerrar();
            ctx.render();
          });
          body.appendChild(f);
        },
      });
    });
    grid.appendChild(otraBtn);

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(2)),
      ctx.crearBotonSimple('Continuar', () => {
        if (draft.seleccionadas.length === 0) {
          msg.textContent = 'Elegí al menos 1 meta para seguir.';
          return;
        }
        avanzar(4);
      }, 'primary')
    );
    card.append(grid, nav, msg);
  } else if (paso === 4) {
    card.insertAdjacentHTML(
      'beforeend',
      `<h2 style="margin-bottom:8px;">¿En qué orden? Primero la que facilita a las otras</h2>
       <div class="muted" style="margin-bottom:12px;">Arrastrá o tocá ↑↓ para armar tu cadena Q1 → Q4.</div>`
    );
    const list = document.createElement('div');
    list.className = 'stack';

    draft.seleccionadas.forEach((m, idx) => {
      if (idx > 0) {
        const linkRow = document.createElement('div');
        linkRow.className = 'chain-link';
        linkRow.innerHTML = '<span class="chain-link-lbl">↓ porque</span>';
        const inpLink = document.createElement('input');
        inpLink.type = 'text';
        inpLink.placeholder = 'ej. con lo que pago lo siguiente…';
        inpLink.value = m.eslabon || '';
        inpLink.addEventListener('input', () => {
          draft.seleccionadas[idx].eslabon = inpLink.value;
          guardarDraftWizard(draft);
        });
        linkRow.appendChild(inpLink);
        list.appendChild(linkRow);
      }

      const row = document.createElement('div');
      row.className = 'row-card';
      row.draggable = true;
      row.addEventListener('dragstart', () => { dragMetaIdx = idx; });
      row.addEventListener('dragover', (e) => e.preventDefault());
      row.addEventListener('drop', (e) => {
        e.preventDefault();
        if (dragMetaIdx === null || dragMetaIdx === idx) return;
        const [item] = draft.seleccionadas.splice(dragMetaIdx, 1);
        draft.seleccionadas.splice(idx, 0, item);
        dragMetaIdx = null;
        guardarDraftWizard(draft);
        ctx.render();
      });

      const slotsDraft = trimestresConsecutivos(draft.inicio || trimestreDetallable(new Date()));
      const slotD = slotsDraft[idx] || { trimestre: idx + 1, anio: draft.anio };
      const headRow = document.createElement('div');
      headRow.className = 'section-head';
      headRow.style.marginBottom = '0';
      headRow.innerHTML = `<div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;"><span class="goal-badge goal-${m.color || 'blue'}">Q${slotD.trimestre} ${slotD.anio}</span><span class="item-title">${m.icono || '🎯'} ${m.titulo}</span></div>`;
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
      list.appendChild(row);
    });

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(3)),
      ctx.crearBotonSimple('Continuar', () => avanzar(5), 'primary')
    );
    card.append(list, nav);
  } else if (paso === 5) {
    const q1 = draft.seleccionadas[0];
    const tpl = PLANTILLAS_METAS.find((p) => p.key === q1.key);
    const sug = tpl ? tpl.metricasSugeridas : [q1.metricaNombre, 'Acciones semanales', 'Horas enfocadas'];

    card.insertAdjacentHTML(
      'beforeend',
      `<div style="margin-bottom:8px;"><span class="goal-badge goal-${q1.color || 'blue'}">Q1 · ${q1.titulo}</span></div>
       <h2 style="margin-bottom:12px;">¿Qué vas a medir por semana?</h2>`
    );

    const chips = document.createElement('div');
    chips.className = 'chips-grid';
    for (const s of sug) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `chip-btn ${q1.metricaNombre === s ? 'selected' : ''}`;
      b.textContent = s;
      b.addEventListener('click', () => {
        q1.metricaNombre = s;
        guardarDraftWizard(draft);
        ctx.render();
      });
      chips.appendChild(b);
    }

    const inpMet = document.createElement('input');
    inpMet.type = 'text';
    inpMet.placeholder = 'O escribí otra métrica…';
    inpMet.value = q1.metricaNombre || '';
    inpMet.style.marginTop = '12px';
    inpMet.addEventListener('input', () => {
      q1.metricaNombre = inpMet.value;
      guardarDraftWizard(draft);
    });

    const avisoCtrl = document.createElement('div');
    const chkMet = esMetricaControlable(q1.metricaNombre);
    if (!chkMet.controlable && !draft.avisoMetricaMostrado) {
      avisoCtrl.className = 'row-card';
      avisoCtrl.style.marginTop = '12px';
      avisoCtrl.innerHTML = `<div class="item-title">💡 ${chkMet.sugerencia}</div>`;
      const actsA = document.createElement('div');
      actsA.className = 'actions';
      actsA.append(
        ctx.crearBotonSimple('Sí, cambiar a postulaciones', () => {
          q1.metricaNombre = 'Postulaciones';
          draft.avisoMetricaMostrado = true;
          guardarDraftWizard(draft);
          ctx.render();
        }, 'primary'),
        ctx.crearBotonSimple('No, dejar así', () => {
          draft.avisoMetricaMostrado = true;
          guardarDraftWizard(draft);
          ctx.render();
        })
      );
      avisoCtrl.appendChild(actsA);
    }

    const iaSmartWrap = document.createElement('div');
    iaSmartWrap.style.marginTop = '8px';
    const bSmart = ctx.crearBotonSimple('✨ Reformular como SMART (IA)', async () => {
      bSmart.disabled = true;
      msg.textContent = 'Consultando sugerencia...';
      const r = await ctx.pedirSugerenciaIA('reformular_smart', {
        titulo: q1.titulo,
        metricaNombre: q1.metricaNombre,
        resultadoFinal: q1.resultadoFinal,
        trimestre: 1,
        fechaFin: finTrimestreISO(draft.anio, 1),
      });
      bSmart.disabled = false;
      msg.textContent = r.ok ? `Sugerido: ${r.data.titulo} (${r.data.metricaNombre})` : r.error;
      if (r.ok) {
        q1.titulo = r.data.titulo;
        q1.metricaNombre = r.data.metricaNombre;
        guardarDraftWizard(draft);
        ctx.render();
      }
    });
    iaSmartWrap.appendChild(bSmart);

    const stepBox = document.createElement('div');
    stepBox.className = 'row-card';
    stepBox.style.marginTop = '12px';
    stepBox.innerHTML = `
      <div class="section-head" style="margin-bottom:0;">
        <span class="item-title">Cantidad semanal objetivo</span>
        <span class="stat-giant" style="font-size:32px;">${q1.cantSem}</span>
      </div>
    `;
    const stepBtns = document.createElement('div');
    stepBtns.className = 'actions';
    stepBtns.append(
      ctx.crearBotonSimple('−', () => {
        q1.cantSem = Math.max(1, (Number(q1.cantSem) || 1) - 1);
        guardarDraftWizard(draft);
        ctx.render();
      }),
      ctx.crearBotonSimple('+', () => {
        q1.cantSem = (Number(q1.cantSem) || 1) + 1;
        guardarDraftWizard(draft);
        ctx.render();
      }, 'primary')
    );
    stepBox.appendChild(stepBtns);

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(4)),
      ctx.crearBotonSimple('Continuar', () => {
        if (!q1.metricaNombre.trim()) {
          msg.textContent = 'Elegí una métrica para medir tu Q1.';
          return;
        }
        draft.pasosPreview = null;
        avanzar(6);
      }, 'primary')
    );
    card.append(chips, inpMet, avisoCtrl, iaSmartWrap, stepBox, nav, msg);
  } else if (paso === 6) {
    const q1 = draft.seleccionadas[0];
    if (!Array.isArray(draft.pasosPreview) || draft.pasosPreview.length === 0) {
      const gen = generarRuta({
        metaId: 'draft_q1',
        unidad: q1.unidad || 'acciones',
        inicio: draft.inicioRuta,
        incremento: draft.incrementoRuta,
        tope: Math.max(draft.inicioRuta, (Number(q1.cantSem) || 10) * 2),
        semanaVariante: draft.semanaVariante,
        variantes: { secundaria: 'presenciales', cantidadSecundaria: 3, primaria: 'web' },
        semanaPreparacion: draft.semanaPreparacion,
        eventos: draft.eventoTitulo
          ? [{ titulo: draft.eventoTitulo, cantidadObjetivo: 2, unidad: 'eventos', submetas: draft.eventoSubmetas.map((t) => ({ titulo: t, hecha: false })) }]
          : [],
      });
      draft.pasosPreview = gen.ok ? gen.pasos : [];
      guardarDraftWizard(draft);
    }

    card.insertAdjacentHTML(
      'beforeend',
      `<h2 style="margin-bottom:8px;">Así se ve tu camino</h2>
       <div class="muted" style="margin-bottom:12px;">Ajustá los deslizadores o tocá cualquier nodo para editarlo.</div>`
    );

    const ctrlBox = document.createElement('div');
    ctrlBox.className = 'row-card';
    ctrlBox.style.marginBottom = '12px';
    ctrlBox.innerHTML = `
      <label class="field"><span class="field-label">Arranco con: <b id="v-ini">${draft.inicioRuta}</b></span>
      <input id="sl-ini" type="range" min="1" max="20" value="${draft.inicioRuta}" /></label>
      <label class="field"><span class="field-label">Subo por semana: <b id="v-inc">+${draft.incrementoRuta}</b></span>
      <input id="sl-inc" type="range" min="0" max="10" value="${draft.incrementoRuta}" /></label>
      <label class="field"><span class="field-label">Variante desde semana: <b id="v-var">S${draft.semanaVariante}</b></span>
      <input id="sl-var" type="range" min="2" max="12" value="${draft.semanaVariante}" /></label>
    `;
    const previewWrap = document.createElement('div');
    previewWrap.className = 'route-zigzag';
    const pintarPreview = () => {
      previewWrap.innerHTML = '';
      const zzPattern = [0, 1, 2, 1, 0, 5, 6, 5];
      const svgConn = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svgConn.setAttribute('class', 'zigzag-connector');
      svgConn.setAttribute('aria-hidden', 'true');
      previewWrap.appendChild(svgConn);

      const nodeButtons = [];
      draft.pasosPreview.forEach((p, idx) => {
        const cls = zzPattern[idx % zzPattern.length];
        const wrap = document.createElement('div');
        wrap.className = 'route-zigzag-item';
        const nodeWrap = document.createElement('div');
        nodeWrap.className = `duolingo-node-wrap zz-s${cls}`;

        const nodeBtn = document.createElement('button');
        nodeBtn.type = 'button';
        nodeBtn.className = `duolingo-node ${idx === 0 ? 'now' : ''}`;
        nodeBtn.textContent = p.tipo === 'evento' ? '⚡' : `S${p.semana}`;
        nodeBtn.title = p.titulo;

        const lbl = document.createElement('div');
        lbl.className = 'muted';
        lbl.style.fontWeight = '700';
        lbl.style.textAlign = 'center';
        lbl.textContent = p.titulo;

        nodeBtn.addEventListener('click', () => {
          abrirBottomSheet({
            titulo: p.tipo === 'evento' ? 'Editar evento' : `Editar Semana ${p.semana}`,
            renderBody: (body, cerrar) => {
              const f = document.createElement('form');
              f.className = 'stack';
              f.innerHTML = `
                <input name="tit" type="text" value="${p.titulo}" />
                <input name="cant" type="number" min="1" value="${p.cantidadObjetivo}" />
                <input name="subs" type="text" placeholder="Submetas separadas por coma (máx. 5)" value="${(p.submetas || []).map((s) => s.titulo).join(', ')}" />
                <button class="primary" type="submit">Aplicar cambio</button>
              `;
              f.addEventListener('submit', (e) => {
                e.preventDefault();
                p.titulo = f.tit.value.trim() || p.titulo;
                p.cantidadObjetivo = Math.max(1, Number(f.cant.value) || p.cantidadObjetivo);
                p.submetas = f.subs.value.split(',').map((s) => s.trim()).filter(Boolean).slice(0, 5).map((titulo) => ({ titulo, hecha: false }));
                guardarDraftWizard(draft);
                cerrar();
                pintarPreview();
              });
              body.appendChild(f);
            },
          });
        });

        nodeWrap.append(nodeBtn, lbl);
        wrap.appendChild(nodeWrap);
        previewWrap.appendChild(wrap);
        nodeButtons.push(nodeBtn);
      });

      requestAnimationFrame(() => {
        if (!previewWrap.isConnected || nodeButtons.length < 2) return;
        const boxRect = previewWrap.getBoundingClientRect();
        svgConn.setAttribute('viewBox', `0 0 ${Math.max(1, boxRect.width)} ${Math.max(1, boxRect.height)}`);
        let dPath = '';
        for (let i = 0; i < nodeButtons.length - 1; i++) {
          const r1 = nodeButtons[i].getBoundingClientRect();
          const r2 = nodeButtons[i + 1].getBoundingClientRect();
          const x1 = r1.left - boxRect.left + r1.width / 2;
          const y1 = r1.top - boxRect.top + r1.height / 2;
          const x2 = r2.left - boxRect.left + r2.width / 2;
          const y2 = r2.top - boxRect.top + r2.height / 2;
          const my = (y1 + y2) / 2;
          dPath += `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)} `;
        }
        svgConn.innerHTML = `<path d="${dPath}" fill="none" stroke="var(--border)" stroke-width="4" stroke-linecap="round" />`;
      });
    };
    const regenerar = () => {
      draft.inicioRuta = Number(ctrlBox.querySelector('#sl-ini').value);
      draft.incrementoRuta = Number(ctrlBox.querySelector('#sl-inc').value);
      draft.semanaVariante = Number(ctrlBox.querySelector('#sl-var').value);
      ctrlBox.querySelector('#v-ini').textContent = String(draft.inicioRuta);
      ctrlBox.querySelector('#v-inc').textContent = `+${draft.incrementoRuta}`;
      ctrlBox.querySelector('#v-var').textContent = `S${draft.semanaVariante}`;
      const gen = generarRuta({
        metaId: 'draft_q1',
        unidad: q1.unidad || 'acciones',
        inicio: draft.inicioRuta,
        incremento: draft.incrementoRuta,
        tope: Math.max(draft.inicioRuta, (Number(q1.cantSem) || 10) * 2),
        semanaVariante: draft.semanaVariante,
        variantes: { secundaria: 'presenciales', cantidadSecundaria: 3, primaria: 'web' },
        semanaPreparacion: draft.semanaPreparacion,
        eventos: draft.eventoTitulo
          ? [{ titulo: draft.eventoTitulo, cantidadObjetivo: 2, unidad: 'eventos', submetas: draft.eventoSubmetas.map((t) => ({ titulo: t, hecha: false })) }]
          : [],
      });
      draft.pasosPreview = gen.ok ? gen.pasos : [];
      guardarDraftWizard(draft);
      pintarPreview();
    };
    ctrlBox.querySelectorAll('input').forEach((s) => s.addEventListener('change', regenerar));
    card.appendChild(ctrlBox);
    pintarPreview();

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(5)),
      ctx.crearBotonSimple('Continuar', () => avanzar(7), 'primary')
    );
    card.append(previewWrap, nav);
  } else if (paso === 7) {
    const q1 = draft.seleccionadas[0];
    const sugTmv = draft.tmvQ1 || `Hacer 1 ${q1.unidad || 'acción'} de ${q1.titulo}`;
    if (!draft.woopQ1) draft.woopQ1 = { obstaculo: '', planSiEntonces: '' };
    card.insertAdjacentHTML(
      'beforeend',
      `<div class="muted" style="margin-bottom:8px;">Un día difícil también cuenta si cumplís tu mínimo.</div>
       <h2 style="margin-bottom:8px;">¿Cuál es tu mínimo en un día malo?</h2>
       <div class="muted" style="margin-bottom:12px;">Tu mínimo: la versión más chica que igual cuenta para no cortar tu racha.</div>`
    );
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.value = sugTmv;
    inp.addEventListener('input', () => {
      draft.tmvQ1 = inp.value;
      guardarDraftWizard(draft);
    });

    const idWrap = document.createElement('div');
    idWrap.className = 'row-card';
    idWrap.style.marginTop = '16px';
    idWrap.innerHTML = `<div class="item-title" style="margin-bottom:4px;">Identidad y plan ante obstáculos (opcional)</div>
      <div class="muted" style="margin-bottom:8px;">Cada acción suma un voto hacia quién querés ser.</div>`;
    const idChips = document.createElement('div');
    idChips.className = 'chips-grid';
    for (const idOp of [
      'Una persona constante',
      'Alguien que cumple su palabra',
      'Un profesional enfocado',
      'Alguien que cuida su energía',
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `chip-btn ${draft.identidadQ1 === idOp ? 'selected' : ''}`;
      b.textContent = idOp;
      b.addEventListener('click', () => {
        draft.identidadQ1 = draft.identidadQ1 === idOp ? '' : idOp;
        guardarDraftWizard(draft);
        ctx.render();
      });
      idChips.appendChild(b);
    }
    const inpId = document.createElement('input');
    inpId.type = 'text';
    inpId.style.marginTop = '8px';
    inpId.placeholder = 'Identidad (ej. Una persona disciplinada)';
    inpId.value = draft.identidadQ1 || '';
    inpId.addEventListener('input', () => {
      draft.identidadQ1 = inpId.value;
      guardarDraftWizard(draft);
    });

    const woopObsLbl = document.createElement('div');
    woopObsLbl.className = 'muted';
    woopObsLbl.style.marginTop = '12px';
    woopObsLbl.textContent = '¿Qué obstáculo suele frenarte? (WOOP)';
    const obsChips = document.createElement('div');
    obsChips.className = 'chips-grid';
    obsChips.style.marginTop = '8px';
    const SUG_WOOP = [
      { obs: 'Postergo al empezar', plan: 'Si me trabo, entonces hago solo 5 minutos de la Roca' },
      { obs: 'Llego cansado a la tarde', plan: 'Si llego cansado, entonces cumplo mi mínimo antes de sentarme' },
      { obs: 'Me distraigo con el celular', plan: 'Si miro redes, entonces dejo el celular lejos y arranco 1 bloque' },
    ];
    for (const item of SUG_WOOP) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `chip-btn ${draft.woopQ1.obstaculo === item.obs ? 'selected' : ''}`;
      b.textContent = item.obs;
      b.addEventListener('click', () => {
        draft.woopQ1 = { obstaculo: item.obs, planSiEntonces: item.plan };
        guardarDraftWizard(draft);
        ctx.render();
      });
      obsChips.appendChild(b);
    }
    const inpPlanWoop = document.createElement('input');
    inpPlanWoop.type = 'text';
    inpPlanWoop.style.marginTop = '8px';
    inpPlanWoop.placeholder = 'Si [obstáculo], entonces [acción mínima]';
    inpPlanWoop.value = draft.woopQ1.planSiEntonces || '';
    inpPlanWoop.addEventListener('input', () => {
      draft.woopQ1.planSiEntonces = inpPlanWoop.value;
      guardarDraftWizard(draft);
    });

    idWrap.append(idChips, inpId, woopObsLbl, obsChips, inpPlanWoop);

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(6)),
      ctx.crearBotonSimple('Continuar', () => {
        draft.tmvQ1 = inp.value.trim() || sugTmv;
        avanzar(8);
      }, 'primary')
    );
    card.append(inp, idWrap, nav);
  } else if (paso === 8) {
    card.insertAdjacentHTML(
      'beforeend',
      `<h2 style="margin-bottom:8px;">Metas Q2–Q4 (opcional)</h2>
       <div class="muted" style="margin-bottom:12px;">Solo 3 hitos mensuales sugeridos por trimestre.</div>`
    );
    const stack = document.createElement('div');
    stack.className = 'stack';
    const resto = draft.seleccionadas.slice(1);
    if (resto.length === 0) {
      stack.innerHTML = '<div class="muted">Elegiste 1 sola meta. Podés sumar más desde Año cuando quieras.</div>';
    } else {
      resto.forEach((m, idx) => {
        const box = document.createElement('div');
        box.className = 'row-card';
        box.innerHTML = `<div class="section-head"><span class="goal-badge goal-${m.color || 'orange'}">Q${idx + 2} · ${m.titulo}</span></div>`;
        for (let hIdx = 0; hIdx < 3; hIdx++) {
          const inpH = document.createElement('input');
          inpH.type = 'text';
          inpH.placeholder = `Hito Mes ${hIdx + 1}`;
          inpH.value = m.hitos?.[hIdx] || '';
          inpH.addEventListener('input', () => {
            m.hitos[hIdx] = inpH.value;
            guardarDraftWizard(draft);
          });
          box.appendChild(inpH);
        }
        stack.appendChild(box);
      });
    }
    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '16px';
    nav.append(
      ctx.crearBotonSimple('Atrás', () => avanzar(7)),
      ctx.crearBotonSimple('Continuar', () => avanzar(9), 'primary'),
      ctx.crearBotonSimple('Saltar', () => avanzar(9))
    );
    card.append(stack, nav);
  } else {
    card.insertAdjacentHTML(
      'beforeend',
      `<div class="muted" style="margin-bottom:8px;">Ya sabés qué hacer hoy.</div>
       <h2 style="margin-bottom:8px;">¡Tu año está listo!</h2>`
    );
    const cad = document.createElement('div');
    cad.className = 'stack';
    draft.seleccionadas.forEach((m, idx) => {
      const r = document.createElement('div');
      r.className = 'row-card';
      r.innerHTML = `<div class="section-head" style="margin-bottom:0;"><span class="goal-badge goal-${m.color || 'blue'}">Q${idx + 1}</span><b>${m.icono || '🎯'} ${m.titulo}</b></div>${m.eslabon ? `<div class="muted">Por qué ahora: ${m.eslabon}</div>` : ''}`;
      cad.appendChild(r);
    });
    if (!esMovimientoReducido()) {
      mostrarCelebracionLottie({
        nombre: 'fin-anio',
        titulo: '¡Tu año está listo!',
        subtitulo: 'Ya sabés qué hacer hoy.',
      });
    }

    const btnEmpezar = document.createElement('button');
    btnEmpezar.type = 'button';
    btnEmpezar.className = 'primary';
    btnEmpezar.style.width = '100%';
    btnEmpezar.style.marginTop = '16px';
    btnEmpezar.textContent = '🚀 Empezar hoy';
    btnEmpezar.addEventListener('click', () => {
      const now = Date.now();
      const inicioCiclo = draft.inicio || trimestreDetallable(new Date());
      const slots = trimestresConsecutivos(inicioCiclo);
      const planId = `plan_${inicioCiclo.anio}`;
      const planObj = {
        id: planId,
        anio: inicioCiclo.anio,
        inicio: inicioCiclo,
        creadoEn: now,
        mision: draft.mision || 'Mi plan anual',
        areas: Object.keys(draft.evaluacionAreas || { trabajo: 5, salud: 5, relaciones: 5 }),
        evaluacionAreas: draft.evaluacionAreas || { trabajo: 5, salud: 5, relaciones: 5 },
        armando: false,
        pasoAsistente: 9,
        updatedAt: now,
        deleted: false,
      };
      ctx.state.planesAnuales = ctx.mergeLWWLocal(ctx.state.planesAnuales, [planObj]);
      ctx.state.pendientes.planesAnuales[planObj.id] = planObj;

      const metasNuevas = [];
      const pasosNuevos = [];
      const acumMetas = [];
      draft.seleccionadas.forEach((m, idx) => {
        const slot = slots[idx] || { anio: inicioCiclo.anio, trimestre: idx + 1, fechaFin: finTrimestreISO(inicioCiclo.anio, idx + 1) };
        const cantObjetivo = idx === 0 ? (Number(m.cantSem) || 10) * 12 : Math.max(1, (m.hitos || []).filter(Boolean).length || 3);
        const rM = validarMeta12S(acumMetas, {
          id: `meta_${slot.anio}_q${slot.trimestre}_${now}`,
          titulo: m.titulo,
          metricaNombre: m.metricaNombre || 'acciones',
          valorActual: 0,
          valorObjetivo: cantObjetivo,
          fechaFin: slot.fechaFin,
          anio: slot.anio,
          trimestre: slot.trimestre,
          metaAnualId: planId,
          resultadoFinal: m.resultadoFinal || '',
          hitos: (m.hitos || []).filter(Boolean).slice(0, 3).map((h) => ({ titulo: h, completado: false })),
          color: m.color || null,
          icono: m.icono || null,
          eslabon: m.eslabon || '',
          identidad: idx === 0 ? (draft.identidadQ1 || '').trim() : '',
          woop: idx === 0 && draft.woopQ1 && (draft.woopQ1.obstaculo || draft.woopQ1.planSiEntonces)
            ? {
                obstaculo: (draft.woopQ1.obstaculo || '').trim(),
                planSiEntonces: (draft.woopQ1.planSiEntonces || '').trim(),
              }
            : null,
          activa: true,
        });
        if (rM.ok) {
          acumMetas.push(rM.meta);
          const syncM = { ...rM.meta, updatedAt: now, deleted: false };
          metasNuevas.push(syncM);
          if (idx === 0 && Array.isArray(draft.pasosPreview)) {
            let baseP = [];
            for (const rawP of draft.pasosPreview) {
              const rP = validarPasoRuta(baseP, {
                ...rawP,
                id: `${syncM.id}_${rawP.tipo === 'evento' ? `ev_${Math.random().toString(36).slice(2, 6)}` : `s${rawP.semana}`}`,
                metaId: syncM.id,
              });
              if (rP.ok) {
                baseP.push(rP.paso);
                pasosNuevos.push({ ...rP.paso, updatedAt: now, deleted: false });
              }
            }
          }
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

      if (draft.tmvQ1 && metasNuevas[0]) {
        const rHab = crearHabito({
          nombre: metasNuevas[0].titulo,
          habitoPrevio: 'Preparar mi espacio la noche anterior',
          disparadorRutina: 'termino mi desayuno',
          accion: draft.tmvQ1,
          versionMinima: draft.tmvQ1,
          metaId: metasNuevas[0].id,
        });
        if (rHab.ok) {
          const hSync = { ...rHab.habito, updatedAt: now, deleted: false };
          delete hSync.estadoHoy;
          ctx.state.habitos = ctx.mergeLWWLocal(ctx.state.habitos, [hSync]);
          ctx.state.pendientes.habitos[hSync.id] = hSync;
        }
      }

      try { localStorage.removeItem(DRAFT_KEY); } catch { /* ignore */ }
      modoForzado = null;
      ctx.guardarEstado();
      ctx.sincronizar();
      ctx.mostrarVista('hoy');
    });

    const nav = document.createElement('div');
    nav.className = 'actions';
    nav.style.marginTop = '12px';
    nav.appendChild(ctx.crearBotonSimple('Atrás', () => avanzar(8)));
    card.append(cad, btnEmpezar, nav);
  }

  root.appendChild(card);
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
      headT.innerHTML = `<span class="item-title">${t.esHighlight ? '★ Roca · ' : ''}${t.titulo}</span>`;
      const actsT = document.createElement('div');
      actsT.className = 'actions';
      if (!t.esHighlight) {
        actsT.appendChild(
          ctx.crearBotonSimple('Hacer Roca', () => {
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
          <div class="muted">Tu mínimo: ${h.versionMinima || h.accion}</div>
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

function renderVistaResumen(root, ctx, estadoActual) {
  const plan = obtenerPlanActual(ctx.state);
  const anio = progresoAnio(ctx.state.metas, ctx.state.pasosRuta, ctx.state.tareas, plan?.inicio || null);
  const semInfo = semanaDelTrimestre(new Date());

  const cardTop = document.createElement('article');
  cardTop.className = 'card';
  cardTop.innerHTML = `
    <div class="section-head">
      <h2>Plan ${plan?.anio || ''}</h2>
      <span class="pill acc">S${semInfo.semana} · Q${semInfo.trimestre}</span>
    </div>
    <div class="row-main" style="margin-bottom:12px;">
      ${renderRingHTML(anio.porcentaje, 72)}
      <div class="progress-meta">
        <div class="item-title">${plan?.mision || 'Sin misión'}</div>
        <div class="muted">Progreso anual encadenado</div>
      </div>
    </div>
  `;

  if (plan?.evaluacionAreas) {
    const areasDiv = document.createElement('div');
    areasDiv.className = 'stack';
    for (const [k, val] of Object.entries(plan.evaluacionAreas)) {
      const pct = Math.min(100, Math.max(0, Math.round((Number(val) / 10) * 100)));
      const row = document.createElement('div');
      row.className = 'area-row';
      row.innerHTML = `<span class="area-name">${k}</span><div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div><span class="muted">${val}/10</span>`;
      areasDiv.appendChild(row);
    }
    cardTop.appendChild(areasDiv);
  }

  const pendientesInbox = ctx.state.inbox.filter((i) => !i.deleted && !i.procesado).length;
  const actions = document.createElement('div');
  actions.className = 'actions';
  actions.style.marginTop = '12px';
  actions.append(
    ctx.crearBotonSimple('Agenda del domingo', () => {
      pasoDomingo = 1;
      modoForzado = 'agenda_domingo';
      ctx.render();
    }, 'primary'),
    ctx.crearBotonSimple(`Procesar Inbox (${pendientesInbox})`, () => {
      pasoDomingo = 3;
      modoForzado = 'agenda_domingo';
      ctx.render();
    }),
    ctx.crearBotonSimple('Editar ruta', () => {
      modoForzado = 'editor_ruta';
      ctx.render();
    }),
    ctx.crearBotonSimple('Cierre trimestre', () => {
      modoForzado = 'cierre_trimestre';
      ctx.render();
    }),
    ctx.crearBotonSimple('Abrir asistente', () => {
      if (plan) ctx.guardarEnColeccion('planesAnuales', { ...plan, armando: true });
      modoForzado = 'asistente';
      ctx.render();
    })
  );
  cardTop.appendChild(actions);
  root.appendChild(cardTop);

  const metas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  for (const m of metas) {
    const pm = progresoMeta(m, ctx.state.pasosRuta, ctx.state.tareas);
    const cardM = document.createElement('article');
    cardM.className = 'row-card';
    cardM.style.marginBottom = '8px';
    cardM.innerHTML = `
      <div class="section-head"><b>Q${m.trimestre || inferirTrimestre(m.fechaFin)} ${m.anio || ''} · ${m.titulo}</b><span class="pill">${pm.porcentaje}%</span></div>
      <div class="bar"><div class="bar-fill" style="width:${pm.porcentaje}%"></div></div>
      <div class="muted">Métrica: ${pm.valorActual}/${m.valorObjetivo} ${m.metricaNombre}</div>
    `;
    root.appendChild(cardM);
  }

  const metaTrim =
    metas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === semInfo.trimestre) || metas[0] || null;
  root.appendChild(renderBloqueAdaptativo(ctx, metaTrim?.id || null, semInfo.semana, true));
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
