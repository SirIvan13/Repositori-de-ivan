// Módulo de dominio puro (RN001–RN007), independiente de la UI y del transporte (RNF-04).

export const MAX_TAREAS_DIARIAS = 3;
export const MAX_METAS_ACTIVAS = 3;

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
export function agregarTareaDiaria(tareas = [], { id, titulo, esHighlight = false, forzarNoHacer = false, metaId = null }) {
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
export function crearHabito({ id, nombre, habitoPrevio, disparadorRutina, accion }) {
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

  return {
    ok: true,
    habito: {
      id: id || crypto.randomUUID(),
      nombre: nombreLimpio,
      habitoPrevio: previoLimpio,
      disparadorRutina: disparadorSinSi,
      accion: accionSinEntonces,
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
}) {
  const lineaHighlight = highlight ? `Hoy: ${highlight}` : 'Define tu Highlight de hoy';
  const progresoTexto =
    cumplimiento?.porcentaje === null || cumplimiento?.porcentaje === undefined
      ? 'sin datos'
      : `${cumplimiento.porcentaje}%`;

  return {
    title: 'Planificador 12S — Tu día',
    body: `${lineaHighlight}\n${cantidadTareas} tareas · ${cantidadHabitos} hábitos · Progreso ${progresoTexto}`,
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

/**
 * RN003: Valida y crea/actualiza una Meta a 12 semanas.
 * Exige metricaNombre y valorObjetivo (> 0), y máximo 3 metas activas.
 */
export function validarMeta12S(metasExistentes = [], {
  id,
  titulo,
  metricaNombre,
  valorActual = 0,
  valorObjetivo,
  fechaFin,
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

  if (activa) {
    const activasOtras = metasExistentes.filter(
      (m) => !m.deleted && m.activa !== false && m.id !== id
    );
    if (activasOtras.length >= MAX_METAS_ACTIVAS) {
      return {
        ok: false,
        codigo: 'LIMITE_METAS',
        error: `RN003: Máximo ${MAX_METAS_ACTIVAS} metas activas. Archiva una antes de activar otra.`,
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
      activa: Boolean(activa),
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
