// Módulo de dominio puro (RN001–RN007), independiente de la UI y del transporte (RNF-04).

export const MAX_TAREAS_DIARIAS = 3;
export const MAX_METAS_POR_TRIMESTRE = 1;
export const MAX_METAS_ANUALES = 4;
export const MAX_METAS_ACTIVAS = MAX_METAS_ANUALES;
export const MAX_ACCIONES_SEMANALES_META = 3;

/**
 * RN001: Tareas activas del día (excluye las movidas a "no_hacer").
 */
export function obtenerTareasActivas(tareas = []) {
  return tareas.filter((t) => t.estado !== 'no_hacer');
}

/**
 * RN001 + RN002: Agrega una tarea al día respetando el límite máximo de 3 activas.
 * Si es la primera tarea activa y no hay Highlight, tampoco lo fuerza si no se indica,
 * o permite marcarlo explícitamente.
 */
export function agregarTareaDiaria(tareas = [], { id, titulo, esHighlight = false, forzarNoHacer = false, metaId = null, pasoId = null }) {
  const tituloLimpio = (titulo || '').trim();
  if (!tituloLimpio) {
    return { ok: false, error: 'Ingresa una descripción para la tarea.' };
  }

  const activas = obtenerTareasActivas(tareas);
  if (!forzarNoHacer && activas.length >= MAX_TAREAS_DIARIAS) {
    return {
      ok: false,
      codigo: 'LIMITE_TAREAS',
      error: `Ya tienes ${MAX_TAREAS_DIARIAS} tareas activas hoy. Puedes mover una a "No hacer" o guardar esta allí.`,
    };
  }

  const nueva = {
    id: id || crypto.randomUUID(),
    titulo: tituloLimpio,
    esHighlight: forzarNoHacer ? false : Boolean(esHighlight),
    estado: forzarNoHacer ? 'no_hacer' : 'pendiente',
    metaId: metaId || null,
    pasoId: pasoId || null,
  };

  let resultado = [...tareas];
  if (nueva.esHighlight) {
    resultado = resultado.map((t) => ({ ...t, esHighlight: false }));
  }
  resultado.push(nueva);

  return { ok: true, tareas: resultado, tarea: nueva };
}

/**
 * RN002: Marca una tarea activa como Highlight único del día.
 */
export function marcarHighlight(tareas = [], tareaId) {
  const objetivo = tareas.find((t) => t.id === tareaId);
  if (!objetivo || objetivo.estado === 'no_hacer') {
    return { ok: false, error: 'Solo una tarea activa puede ser el Highlight.' };
  }

  const actualizadas = tareas.map((t) => ({
    ...t,
    esHighlight: t.id === tareaId,
  }));
  return { ok: true, tareas: actualizadas };
}

/**
 * RN002: Mueve una tarea a "no_hacer".
 * Si era el Highlight actual, el día queda SIN Highlight hasta que el usuario elija otro.
 */
export function moverTareaANoHacer(tareas = [], tareaId) {
  const actualizadas = tareas.map((t) =>
    t.id === tareaId
      ? { ...t, estado: 'no_hacer', esHighlight: false }
      : t
  );
  return { ok: true, tareas: actualizadas };
}

/**
 * RNF-01: Cambia estado de una tarea activa en 1 toque (pendiente | hecha | no_hecha).
 */
export function cambiarEstadoTarea(tareas = [], tareaId, nuevoEstado) {
  if (!['pendiente', 'hecha', 'no_hecha'].includes(nuevoEstado)) {
    return { ok: false, error: 'Estado inválido.' };
  }
  const actualizadas = tareas.map((t) =>
    t.id === tareaId ? { ...t, estado: nuevoEstado } : t
  );
  return { ok: true, tareas: actualizadas };
}

/**
 * RN004: Valida y crea un hábito con hábito previo + disparador de rutina existente + acción.
 */
export function crearHabito({ id, nombre, habitoPrevio, disparadorRutina, accion, versionMinima = '' }) {
  const nombreLimpio = (nombre || '').trim();
  const previoLimpio = (habitoPrevio || '').trim();
  const disparadorLimpio = (disparadorRutina || '').trim();
  const accionLimpia = (accion || '').trim();

  if (!nombreLimpio || !previoLimpio || !disparadorLimpio || !accionLimpia) {
    return { ok: false, error: 'Completa nombre, hábito previo, disparador de rutina y acción.' };
  }

  // RN004: No permitir hora vacía ni "cuando llegue la notificación" como disparador
  if (/^\d{1,2}:\d{2}$/.test(disparadorLimpio) || /notificaci[oó]n|aviso/i.test(disparadorLimpio)) {
    return {
      ok: false,
      error: 'Usa una rutina o evento real de tu día como disparador (ej. "termino de desayunar"), no una hora ni la notificación.',
    };
  }

  const disparadorSinSi = disparadorLimpio.replace(/^si\s+/i, '');
  const accionSinEntonces = accionLimpia.replace(/^entonces\s+/i, '');
  const tmvLimpia = (versionMinima || '').trim() || accionSinEntonces;

  return {
    ok: true,
    habito: {
      id: id || crypto.randomUUID(),
      nombre: nombreLimpio,
      habitoPrevio: previoLimpio,
      disparadorRutina: disparadorSinSi,
      accion: accionSinEntonces,
      versionMinima: tmvLimpia,
      reglaSiEntonces: `Si ${disparadorSinSi}, entonces ${accionSinEntonces}`,
      estadoHoy: 'pendiente',
    },
  };
}

/**
 * RN005: Calcula el porcentaje de cumplimiento y su desglose.
 * - Las tareas en "no_hacer" NO cuentan como planificadas.
 * - Si el total planificado es 0, devuelve "sin datos" (porcentaje: null).
 */
export function calcularCumplimiento({
  tareas = null,
  habitos = null,
  tareasHechas = 0,
  tareasPlanificadas = 0,
  habitosHechos = 0,
  habitosPlanificados = 0,
} = {}) {
  let tHechas = tareasHechas;
  let tPlan = tareasPlanificadas;
  let hHechos = habitosHechos;
  let hPlan = habitosPlanificados;

  if (Array.isArray(tareas)) {
    const activas = obtenerTareasActivas(tareas);
    tPlan = activas.length;
    tHechas = activas.filter((t) => t.estado === 'hecha').length;
  }

  if (Array.isArray(habitos)) {
    hPlan = habitos.length;
    hHechos = habitos.filter((h) => h.estadoHoy === 'hecho').length;
  }

  const totalPlanificadas = tPlan + hPlan;
  const totalHechas = tHechas + hHechos;

  if (totalPlanificadas === 0) {
    return {
      porcentaje: null,
      tareasHechas: 0,
      tareasPlanificadas: 0,
      habitosHechos: 0,
      habitosPlanificados: 0,
      texto: 'sin datos',
    };
  }

  const porcentaje = Math.round((totalHechas / totalPlanificadas) * 100);
  return {
    porcentaje,
    tareasHechas: tHechas,
    tareasPlanificadas: tPlan,
    habitosHechos: hHechos,
    habitosPlanificados: hPlan,
    texto: `${porcentaje}% (tareas ${tHechas}/${tPlan} · hábitos ${hHechos}/${hPlan})`,
  };
}

/**
 * RN007: Construye el payload corto de la única notificación diaria Web Push.
 * Solo Highlight + cantidad de tareas y hábitos + progreso actual (sin Si–Entonces).
 * Sin botones de acción (compatibilidad iOS). Al tocarla abre directo /?vista=hoy.
 */
export function formatearPayloadNotificacionDiaria({
  highlight,
  cantidadTareas = 0,
  cantidadHabitos = 0,
  cumplimiento,
  diaSemana = null,
}) {
  const lineaHighlight = highlight ? `Hoy: ${highlight}` : 'Define tu Highlight de hoy';
  const progresoTexto =
    cumplimiento?.porcentaje === null || cumplimiento?.porcentaje === undefined
      ? 'sin datos'
      : `${cumplimiento.porcentaje}%`;

  let prefijo = '';
  if (diaSemana === 3) prefijo = 'Checkpoint de mitad de semana\n';
  else if (diaSemana === 0) prefijo = 'Es hora de planificar la semana\n';

  return {
    title: 'Planificador 12S — Tu día',
    body: `${prefijo}${lineaHighlight}\n${cantidadTareas} tareas · ${cantidadHabitos} hábitos · Progreso ${progresoTexto}`,
    url: '/?vista=hoy',
  };
}

/**
 * RN007: Verifica si corresponde disparar la notificación diaria ahora (máx. 1 por día).
 */
export function debeDispararNotificacion(
  { horaDiaria, timezone = 'America/Argentina/Buenos_Aires', ultimoEnvioFecha },
  ahora = new Date()
) {
  if (!horaDiaria || !/^\d{2}:\d{2}$/.test(horaDiaria)) return { enviar: false };

  const fmtFecha = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const fmtHora = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const fechaHoy = fmtFecha.format(ahora);
  const horaActual = fmtHora.format(ahora);

  if (ultimoEnvioFecha === fechaHoy) {
    return { enviar: false, fechaHoy, horaActual };
  }

  return {
    enviar: horaActual === horaDiaria,
    fechaHoy,
    horaActual,
  };
}

export function inferirTrimestre(fechaFin) {
  if (!fechaFin || !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) return 1;
  const mes = Number(fechaFin.slice(5, 7));
  return Math.min(4, Math.max(1, Math.ceil(mes / 3)));
}

/**
 * RN003 (V3): Valida y crea/actualiza una Meta Trimestral (12 semanas).
 * Exige metricaNombre y valorObjetivo (> 0), y máximo 1 meta activa por trimestre (4 al año).
 */
export function validarMeta12S(metasExistentes = [], {
  id,
  titulo,
  metricaNombre,
  valorActual = 0,
  valorObjetivo,
  fechaFin,
  trimestre = null,
  metaAnualId = null,
  porques = [],
  activa = true,
}) {
  const tituloLimpio = (titulo || '').trim();
  const metricaLimpia = (metricaNombre || '').trim();
  const objNum = Number(valorObjetivo);
  const actNum = Number(valorActual);

  if (!tituloLimpio) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'Ingresa un título para la meta.' };
  }
  if (!metricaLimpia) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'RN003: La métrica de la meta es obligatoria.' };
  }
  if (!Number.isFinite(objNum) || objNum <= 0) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'RN003: El valor objetivo debe ser un número mayor a 0.' };
  }
  if (!Number.isFinite(actNum) || actNum < 0) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'El valor actual debe ser un número válido (≥ 0).' };
  }
  if (!fechaFin || !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'Ingresa una fecha de fin válida (YYYY-MM-DD).' };
  }

  const trimFinal = trimestre === null || trimestre === undefined || trimestre === ''
    ? inferirTrimestre(fechaFin)
    : Number(trimestre);
  if (!Number.isInteger(trimFinal) || trimFinal < 1 || trimFinal > 4) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'El trimestre debe ser un entero entre 1 y 4.' };
  }

  const porquesLimpios = Array.isArray(porques)
    ? porques.map((p) => String(p || '').trim()).filter(Boolean)
    : [];
  if (porquesLimpios.length > 5) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'Máximo 5 porqués por meta.' };
  }

  if (activa) {
    const activasOtras = metasExistentes.filter(
      (m) => !m.deleted && m.activa !== false && m.id !== id
    );
    const mismaTrimestre = activasOtras.filter(
      (m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimFinal
    );
    if (mismaTrimestre.length >= MAX_METAS_POR_TRIMESTRE) {
      return {
        ok: false,
        codigo: 'LIMITE_METAS',
        error: `RN003: Ya hay una meta activa en el trimestre ${trimFinal}. Archívala antes de activar otra.`,
      };
    }
    if (activasOtras.length >= MAX_METAS_ANUALES) {
      return {
        ok: false,
        codigo: 'LIMITE_METAS',
        error: `RN003: Máximo ${MAX_METAS_ANUALES} metas activas por año.`,
      };
    }
  }

  return {
    ok: true,
    meta: {
      id: id || crypto.randomUUID(),
      titulo: tituloLimpio,
      metricaNombre: metricaLimpia,
      valorActual: actNum,
      valorObjetivo: objNum,
      fechaFin,
      trimestre: trimFinal,
      metaAnualId: metaAnualId || null,
      porques: porquesLimpios,
      activa: Boolean(activa),
    },
  };
}

export const validarMetaTrimestral = validarMeta12S;

/**
 * RN003 (V3): Valida un PasoRuta de una meta y limita a máx. 3 acciones semanales activas por meta.
 */
export function validarPasoRuta(pasosExistentes = [], {
  id,
  metaId,
  semana,
  titulo,
  cantidadObjetivo = 1,
  unidad = 'acciones',
  variante = null,
  submetas = [],
  estado = 'pendiente',
}) {
  const tituloLimpio = (titulo || '').trim();
  const semNum = Number(semana);
  const cantNum = Number(cantidadObjetivo);

  if (!metaId) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'El paso debe pertenecer a una meta.' };
  }
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'La semana del paso debe estar entre 1 y 12.' };
  }
  if (!tituloLimpio) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'Ingresa un título para el paso.' };
  }
  if (!Number.isFinite(cantNum) || cantNum <= 0) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'La cantidad objetivo debe ser mayor a 0.' };
  }
  if (!['pendiente', 'hecho', 'movido'].includes(estado)) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'Estado de paso inválido.' };
  }

  if (estado !== 'movido') {
    const activosEnSemana = pasosExistentes.filter(
      (p) => !p.deleted && p.estado !== 'movido' && p.metaId === metaId && Number(p.semana) === semNum && p.id !== id
    );
    if (activosEnSemana.length >= MAX_ACCIONES_SEMANALES_META) {
      return {
        ok: false,
        codigo: 'LIMITE_ACCIONES_SEMANA',
        error: `RN003: Máximo ${MAX_ACCIONES_SEMANALES_META} acciones semanales activas por meta (semana ${semNum}).`,
      };
    }
  }

  const submetasLimpias = Array.isArray(submetas)
    ? submetas
        .filter((s) => s && String(s.titulo || '').trim())
        .map((s) => ({ titulo: String(s.titulo).trim(), hecha: Boolean(s.hecha) }))
    : [];

  return {
    ok: true,
    paso: {
      id: id || crypto.randomUUID(),
      metaId,
      semana: semNum,
      titulo: tituloLimpio,
      cantidadObjetivo: cantNum,
      unidad: (unidad || 'acciones').trim(),
      variante: variante ? String(variante).trim() : null,
      submetas: submetasLimpias,
      estado,
    },
  };
}

/**
 * Calcula la semana actual (1–12) de una meta a 12 semanas a partir de fechaFin.
 */
export function calcularSemanaActualMeta(fechaFin, ahora = new Date()) {
  if (!fechaFin || !/^\d{4}-\d{2}-\d{2}$/.test(fechaFin)) return 1;
  const hoyStr = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
  const msHoy = Date.parse(`${hoyStr}T00:00:00Z`);
  const msFin = Date.parse(`${fechaFin}T00:00:00Z`);
  const diasRestantes = Math.ceil((msFin - msHoy) / 86_400_000);
  if (diasRestantes <= 0) return 12;
  const semana = 12 - Math.floor((diasRestantes - 1) / 7);
  return Math.min(12, Math.max(1, semana));
}

/**
 * Avance de un PasoRuta: por submetas si tiene, o por tareas hechas / cantidadObjetivo.
 */
export function progresoPaso(paso, tareasVinculadas = []) {
  if (!paso) return { hechas: 0, total: 0, porcentaje: 0 };
  if (Array.isArray(paso.submetas) && paso.submetas.length > 0) {
    const total = paso.submetas.length;
    const hechas = paso.submetas.filter((s) => Boolean(s.hecha)).length;
    return { hechas, total, porcentaje: Math.min(100, Math.round((hechas / total) * 100)) };
  }
  const total = Math.max(1, Number(paso.cantidadObjetivo) || 1);
  if (paso.estado === 'hecho') {
    return { hechas: total, total, porcentaje: 100 };
  }
  const hechas = Math.min(
    total,
    tareasVinculadas.filter((t) => !t.deleted && t.pasoId === paso.id && t.estado === 'hecha').length
  );
  return { hechas, total, porcentaje: Math.min(100, Math.round((hechas / total) * 100)) };
}

/**
 * Progreso promedio de los pasos activos en una semana (1–12).
 */
export function progresoSemana({ semana, metaId = null, pasos = [], tareas = [] }) {
  const activos = pasos.filter(
    (p) =>
      !p.deleted &&
      p.estado !== 'movido' &&
      Number(p.semana) === Number(semana) &&
      (!metaId || p.metaId === metaId)
  );
  if (activos.length === 0) {
    return { porcentaje: null, completados: 0, total: 0 };
  }
  let suma = 0;
  let completados = 0;
  for (const p of activos) {
    const prog = progresoPaso(p, tareas);
    suma += prog.porcentaje;
    if (prog.porcentaje >= 100) completados += 1;
  }
  return {
    porcentaje: Math.round(suma / activos.length),
    completados,
    total: activos.length,
  };
}

/**
 * Progreso de un mes del trimestre (mes 1 = S1-4, mes 2 = S5-8, mes 3 = S9-12).
 */
export function progresoMes({ mes, metaId = null, pasos = [], tareas = [] }) {
  const m = Number(mes);
  if (![1, 2, 3].includes(m)) return { porcentaje: null, completados: 0, total: 0 };
  const sIni = (m - 1) * 4 + 1;
  const sFin = m * 4;
  const activos = pasos.filter(
    (p) =>
      !p.deleted &&
      p.estado !== 'movido' &&
      Number(p.semana) >= sIni &&
      Number(p.semana) <= sFin &&
      (!metaId || p.metaId === metaId)
  );
  if (activos.length === 0) return { porcentaje: null, completados: 0, total: 0 };
  let suma = 0;
  let completados = 0;
  for (const p of activos) {
    const prog = progresoPaso(p, tareas);
    suma += prog.porcentaje;
    if (prog.porcentaje >= 100) completados += 1;
  }
  return {
    porcentaje: Math.round(suma / activos.length),
    completados,
    total: activos.length,
  };
}

/**
 * Progreso de una MetaTrimestral combinando su ruta (si tiene pasos) y su métrica.
 */
export function progresoMeta(meta, pasos = [], tareas = []) {
  if (!meta) return { porcentaje: 0, metricaPct: 0, rutaPct: null };
  const obj = Math.max(1, Number(meta.valorObjetivo) || 1);
  const metricaPct = Math.min(100, Math.max(0, Math.round(((Number(meta.valorActual) || 0) / obj) * 100)));
  const pasosMeta = pasos.filter((p) => !p.deleted && p.estado !== 'movido' && p.metaId === meta.id);
  if (pasosMeta.length === 0) {
    return { porcentaje: metricaPct, metricaPct, rutaPct: null };
  }
  const suma = pasosMeta.reduce((acc, p) => acc + progresoPaso(p, tareas).porcentaje, 0);
  const rutaPct = Math.round(suma / pasosMeta.length);
  return { porcentaje: rutaPct, metricaPct, rutaPct };
}

/**
 * Progreso anual promediando los 4 trimestres (trimestre sin meta cuenta 0%).
 */
export function progresoAnio(metas = [], pasos = [], tareas = []) {
  const porTrimestre = [];
  let suma = 0;
  for (let t = 1; t <= 4; t++) {
    const meta = metas.find(
      (m) => !m.deleted && m.activa !== false && (m.trimestre || inferirTrimestre(m.fechaFin)) === t
    ) || metas.find(
      (m) => !m.deleted && (m.trimestre || inferirTrimestre(m.fechaFin)) === t
    ) || null;
    const pct = meta ? progresoMeta(meta, pasos, tareas).porcentaje : 0;
    porTrimestre.push({ trimestre: t, metaId: meta?.id || null, porcentaje: pct });
    suma += pct;
  }
  return {
    porcentaje: Math.round(suma / 4),
    porTrimestre,
  };
}

/**
 * Determina el estado del flujo en la pestaña Plan:
 * sin_plan | armando | agenda_domingo | vista
 */
export function estadoPlan({
  planAnual = null,
  metas = [],
  cierresSemanales = [],
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires',
  semanaInicioActual = null,
} = {}) {
  if (!planAnual || planAnual.deleted) return 'sin_plan';
  const metasActivas = metas.filter((m) => !m.deleted && m.activa !== false);
  if (planAnual.armando || metasActivas.length === 0) return 'armando';

  const diaStr = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(ahora);
  const esDomingo = diaStr === 'Sun';
  if (esDomingo) {
    const yaCerro = semanaInicioActual
      ? cierresSemanales.some((c) => !c.deleted && c.semanaInicio === semanaInicioActual)
      : false;
    if (!yaCerro) return 'agenda_domingo';
  }
  return 'vista';
}

/**
 * Mueve un PasoRuta a otra semana (1–12), validando RN003 y opcionalmente RN001 si mueve tareas a otra fecha.
 */
export function moverPaso({ pasos = [], tareas = [], pasoId, nuevaSemana, nuevaFechaTarea = null }) {
  const target = pasos.find((p) => !p.deleted && p.id === pasoId);
  if (!target) {
    return { ok: false, codigo: 'PASO_NO_ENCONTRADO', error: 'No se encontró el paso a mover.' };
  }
  const semNum = Number(nuevaSemana);
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
    return {
      ok: false,
      codigo: 'FUERA_DE_12_SEMANAS',
      desborda12Semanas: true,
      error: 'El paso no cabe dentro de las 12 semanas del trimestre.',
    };
  }

  const activosDestino = pasos.filter(
    (p) => !p.deleted && p.estado !== 'movido' && p.metaId === target.metaId && Number(p.semana) === semNum && p.id !== pasoId
  );
  if (activosDestino.length >= MAX_ACCIONES_SEMANALES_META) {
    return {
      ok: false,
      codigo: 'LIMITE_ACCIONES_SEMANA',
      error: `RN003: La semana ${semNum} ya tiene ${MAX_ACCIONES_SEMANALES_META} acciones para esta meta.`,
    };
  }

  let tareasActualizadas = [...tareas];
  if (nuevaFechaTarea) {
    const vinculadasPendientes = tareas.filter(
      (t) => !t.deleted && t.pasoId === pasoId && t.estado !== 'hecha' && t.estado !== 'no_hacer'
    );
    const activasEnFecha = obtenerTareasActivas(
      tareas.filter((t) => !t.deleted && t.fecha === nuevaFechaTarea && t.pasoId !== pasoId)
    );
    if (activasEnFecha.length + vinculadasPendientes.length > MAX_TAREAS_DIARIAS) {
      return {
        ok: false,
        codigo: 'LIMITE_TAREAS',
        error: `RN001: La fecha ${nuevaFechaTarea} superaría el límite de ${MAX_TAREAS_DIARIAS} tareas activas.`,
      };
    }
    tareasActualizadas = tareas.map((t) =>
      !t.deleted && t.pasoId === pasoId && t.estado !== 'hecha' && t.estado !== 'no_hacer'
        ? { ...t, fecha: nuevaFechaTarea }
        : t
    );
  }

  const pasosActualizados = pasos.map((p) =>
    p.id === pasoId ? { ...p, semana: semNum } : p
  );

  return { ok: true, pasos: pasosActualizados, tareas: tareasActualizadas };
}

/**
 * Calcula el estado de un día (cumplido | tmv | fallado | descanso | pendiente).
 */
export function estadoDia({ fecha, hoy, tareasDia = [], habitosDia = [], registroDia = null }) {
  if (registroDia && !registroDia.deleted && registroDia.estado === 'descanso') {
    return 'descanso';
  }

  const activas = obtenerTareasActivas(tareasDia.filter((t) => !t.deleted));
  const highlight = activas.find((t) => t.esHighlight);
  const hayHabitos = habitosDia.length > 0;
  const habitosCumplidos = hayHabitos && habitosDia.every((h) => h.estadoHoy === 'hecho');
  const todasTareasHechas = activas.length > 0 && activas.every((t) => t.estado === 'hecha');

  if (registroDia && !registroDia.deleted && registroDia.diaDificil) {
    const highlightOk = !highlight || highlight.estado === 'hecha';
    if ((hayHabitos || highlight) && (!hayHabitos || habitosCumplidos) && highlightOk) {
      return 'tmv';
    }
  } else {
    if (habitosCumplidos) return 'cumplido';
    if (!hayHabitos && todasTareasHechas) return 'cumplido';
  }

  if (hoy && fecha < hoy && (hayHabitos || activas.length > 0)) {
    return 'fallado';
  }

  return 'pendiente';
}

function claveSemanaISO(fechaStr) {
  const d = new Date(`${fechaStr}T12:00:00Z`);
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * RN006 (V3): Racha flexible con 1 día de gracia por semana ISO (lun–dom).
 * Cumplido y TMV suman +1; descanso es neutro; el 2º fallo en la misma semana corta la racha.
 */
export function rachaFlexible(dias = []) {
  const ordenados = [...dias]
    .filter((d) => d && d.fecha)
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  const diasFallados = ordenados.filter((d) => d.estado === 'fallado').map((d) => d.fecha);
  let rachaActual = 0;
  const fallosPorSemana = new Map();

  for (let i = ordenados.length - 1; i >= 0; i--) {
    const d = ordenados[i];
    if (d.estado === 'pendiente' && i === ordenados.length - 1) continue;
    if (d.estado === 'descanso') continue;
    if (d.estado === 'cumplido' || d.estado === 'tmv') {
      rachaActual += 1;
      continue;
    }
    if (d.estado === 'fallado') {
      const sem = claveSemanaISO(d.fecha);
      const usados = fallosPorSemana.get(sem) || 0;
      if (usados < 1) {
        fallosPorSemana.set(sem, usados + 1);
        continue;
      }
      break;
    }
    break;
  }

  return { rachaActual, diasFallados };
}

/**
 * Motor adaptativo: devuelve lista de PROPUESTAS (nunca aplica cambios automáticos).
 */
export function evaluarAdaptacion({
  hoyFecha = '',
  diaSemana = 1, // 0=dom, 1=lun..6=sáb
  diaDelMes = 10,
  semanaActual = 1,
  progresoSemanaActual = null,
  pasos = [],
  cierresSemanales = [],
} = {}) {
  const propuestas = [];

  if (diaSemana === 3) {
    propuestas.push({
      id: `chk_${hoyFecha || semanaActual}`,
      tipo: 'checkpoint_miercoles',
      titulo: 'Checkpoint de mitad de semana',
      descripcion: 'Revisa cómo viene tu semana y ajusta carga si hace falta.',
      desborda12Semanas: false,
    });
  }

  if (diaDelMes === 1) {
    propuestas.push({
      id: `mes_${hoyFecha || semanaActual}`,
      tipo: 'revision_mensual',
      titulo: 'Revisión mensual',
      descripcion: 'Evalúa el avance del mes en tu trimestre y decide ajustes.',
      desborda12Semanas: false,
    });
  }

  // Atraso desde miércoles a domingo (lun=1..dom=7)
  const diaLun = diaSemana === 0 ? 7 : diaSemana;
  const esperado = Math.round((diaLun / 7) * 100);
  if (progresoSemanaActual !== null && diaLun >= 3 && progresoSemanaActual < esperado - 15) {
    const pasosPendientes = pasos.filter(
      (p) => !p.deleted && p.estado === 'pendiente' && Number(p.semana) >= Number(semanaActual)
    );
    const maxSem = pasosPendientes.reduce((max, p) => Math.max(max, Number(p.semana) || 1), Number(semanaActual));
    const desborda12Semanas = maxSem + 1 > 12;

    propuestas.push(
      {
        id: `atraso_mover_${hoyFecha || semanaActual}`,
        tipo: 'mover_pasos_cascada',
        titulo: 'Mover pasos pendientes a la próxima semana',
        descripcion: desborda12Semanas
          ? 'Reajusta en cascada; aviso: algunos pasos exceden las 12 semanas.'
          : 'Reajusta en cascada los pasos pendientes sin perder tu ruta.',
        desborda12Semanas,
      },
      {
        id: `atraso_70_${hoyFecha || semanaActual}`,
        tipo: 'bajar_carga_70',
        titulo: 'Bajar cantidad objetivo al 70%',
        descripcion: 'Reduce la meta de los pasos pendientes esta semana para retomar ritmo.',
        desborda12Semanas: false,
      },
      {
        id: `atraso_tmv_${hoyFecha || semanaActual}`,
        tipo: 'activar_tmv',
        titulo: 'Activar modo Día Difícil (TMV)',
        descripcion: 'Enfócate en la versión mínima de tus hábitos y el Highlight reducido.',
        desborda12Semanas: false,
      }
    );
  }

  // Adelanto: 2 semanas seguidas >= 100%
  const ultimos2 = [...cierresSemanales]
    .filter((c) => !c.deleted && typeof c.cumplimientoPct === 'number')
    .sort((a, b) => String(a.semanaInicio).localeCompare(String(b.semanaInicio)))
    .slice(-2);

  if (ultimos2.length === 2 && ultimos2.every((c) => c.cumplimientoPct >= 100)) {
    propuestas.push({
      id: `adelanto_${hoyFecha || semanaActual}`,
      tipo: 'sobrecarga_progresiva',
      titulo: 'Sobrecarga progresiva disponible',
      descripcion: 'Llevas 2 semanas seguidas ≥ 100%: puedes subir cantidad o pasar a una variante más exigente.',
      desborda12Semanas: false,
    });
  }

  return propuestas;
}
