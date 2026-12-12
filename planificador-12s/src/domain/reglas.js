// Módulo de dominio puro (RN001–RN007), independiente de la UI y del transporte (RNF-04).

export const MAX_TAREAS_DIARIAS = 3;
export const MAX_METAS_POR_TRIMESTRE = 1;
export const MAX_METAS_ANUALES = 4;
export const MAX_METAS_ACTIVAS = MAX_METAS_ANUALES;
export const MAX_ACCIONES_SEMANALES_META = 3;
export const MAX_SUBMETAS = 5;
export const MAX_HITOS_META = 3;

/**
 * V3.1: Valida una lista plana de hasta 5 submetas sin anidamiento.
 */
export function validarSubmetas(submetas = []) {
  if (submetas === null || submetas === undefined) {
    return { ok: true, submetas: [] };
  }
  if (!Array.isArray(submetas)) {
    return { ok: false, codigo: 'SUBMETAS_INVALIDAS', error: 'Las submetas deben ser una lista plana.' };
  }
  if (submetas.length > MAX_SUBMETAS) {
    return {
      ok: false,
      codigo: 'SUBMETAS_INVALIDAS',
      error: `Máximo ${MAX_SUBMETAS} submetas por paso o tarea.`,
    };
  }
  const limpias = [];
  for (const s of submetas) {
    if (!s || Array.isArray(s) || typeof s !== 'object' || 'submetas' in s || Array.isArray(s.hijos)) {
      return {
        ok: false,
        codigo: 'SUBMETAS_INVALIDAS',
        error: 'Las submetas no pueden estar anidadas.',
      };
    }
    const titulo = String(s.titulo || '').trim();
    if (!titulo) continue;
    limpias.push({ titulo, hecha: Boolean(s.hecha) });
  }
  return { ok: true, submetas: limpias };
}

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
export function agregarTareaDiaria(tareas = [], {
  id,
  titulo,
  cantidad = 1,
  esHighlight = false,
  forzarNoHacer = false,
  metaId = null,
  pasoId = null,
  submetas = [],
}) {
  const tituloLimpio = (titulo || '').trim();
  if (!tituloLimpio) {
    return { ok: false, error: 'Ingresa una descripción para la tarea.' };
  }

  const cantNum = Number(cantidad);
  if (!Number.isFinite(cantNum) || cantNum < 1) {
    return { ok: false, codigo: 'CANTIDAD_INVALIDA', error: 'La cantidad debe ser mayor o igual a 1.' };
  }

  const checkSub = validarSubmetas(submetas);
  if (!checkSub.ok) {
    return checkSub;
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
    cantidad: cantNum,
    esHighlight: forzarNoHacer ? false : Boolean(esHighlight),
    estado: forzarNoHacer ? 'no_hacer' : 'pendiente',
    metaId: metaId || null,
    pasoId: pasoId || null,
    submetas: checkSub.submetas,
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
export function crearHabito({
  id,
  nombre,
  habitoPrevio,
  disparadorRutina,
  accion,
  versionMinima = '',
  metaId = null,
  diasCumplidosTotal = 0,
  graduadoEn = null,
  horaRecordatorio = null,
  pospuestoHasta = null,
}) {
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

  const horaRec = horaRecordatorio ? String(horaRecordatorio).trim() : null;
  if (horaRec && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(horaRec)) {
    return { ok: false, codigo: 'HABITO_INVALIDO', error: 'horaRecordatorio debe tener formato HH:MM válido.' };
  }
  const diasTot = Math.max(0, Number(diasCumplidosTotal) || 0);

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
      metaId: metaId || null,
      reglaSiEntonces: `Si ${disparadorSinSi}, entonces ${accionSinEntonces}`,
      diasCumplidosTotal: diasTot,
      graduadoEn: graduadoEn ? String(graduadoEn).trim() : null,
      horaRecordatorio: horaRec,
      pospuestoHasta: pospuestoHasta ? Number(pospuestoHasta) : null,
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

export function finTrimestreISO(anio, trimestre) {
  const mesFin = Number(trimestre) * 3;
  const ultimoDia = new Date(Date.UTC(Number(anio), mesFin, 0)).getUTCDate();
  return `${anio}-${String(mesFin).padStart(2, '0')}-${String(ultimoDia).padStart(2, '0')}`;
}

export function inicioTrimestreFecha(anio, trimestre) {
  const a = Number(anio);
  const t = Math.min(4, Math.max(1, Number(trimestre) || 1));
  const mesInicio = (t - 1) * 3 + 1;
  const d0 = new Date(Date.UTC(a, mesInicio - 1, 1));
  const dow0 = d0.getUTCDay();
  const offsetMon = dow0 === 1 ? 0 : dow0 === 0 ? 1 : 8 - dow0;
  const msLunes = Date.UTC(a, mesInicio - 1, 1 + offsetMon);
  return new Date(msLunes).toISOString().slice(0, 10);
}

export function trimestresConsecutivos(inicio = { anio: new Date().getFullYear(), trimestre: 1 }) {
  const anioBase = Number(inicio?.anio) || new Date().getFullYear();
  const trimBase = Math.min(4, Math.max(1, Number(inicio?.trimestre) || 1));
  const lista = [];
  for (let i = 0; i < 4; i++) {
    const total = anioBase * 4 + (trimBase - 1) + i;
    const anio = Math.floor(total / 4);
    const trimestre = (total % 4) + 1;
    lista.push({
      indice: i + 1,
      anio,
      trimestre,
      fechaInicio: inicioTrimestreFecha(anio, trimestre),
      fechaFin: finTrimestreISO(anio, trimestre),
    });
  }
  return lista;
}

export function estadoPretemporada(
  planAnual = null,
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires'
) {
  const inicio = planAnual?.inicio?.anio && planAnual?.inicio?.trimestre
    ? { anio: Number(planAnual.inicio.anio), trimestre: Number(planAnual.inicio.trimestre) }
    : trimestreDetallable(ahora, timezone);

  const hoyISO =
    typeof ahora === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ahora)
      ? ahora.slice(0, 10)
      : new Intl.DateTimeFormat('en-CA', {
          timeZone: timezone,
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(ahora instanceof Date ? ahora : new Date(ahora));

  const fechaInicio = inicioTrimestreFecha(inicio.anio, inicio.trimestre);
  const enPretemporada = hoyISO < fechaInicio;

  let etiqueta = null;
  if (enPretemporada) {
    const d = new Date(`${fechaInicio}T12:00:00Z`);
    const dias = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
    const meses = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
    etiqueta = `Pretemporada · arrancás el ${dias[d.getUTCDay()]} ${d.getUTCDate()} ${meses[d.getUTCMonth()]}`;
  }

  return { enPretemporada, inicio, fechaInicio, hoyISO, etiqueta };
}

/**
 * RN003 (V3): Valida y crea/actualiza una Meta Trimestral (12 semanas).
 * Exige metricaNombre y valorObjetivo (> 0), y máximo 1 meta activa por trimestre-año (4 al año).
 */
export function validarMeta12S(metasExistentes = [], {
  id,
  titulo,
  metricaNombre,
  valorActual = 0,
  ajusteManual = undefined,
  valorObjetivo,
  fechaFin,
  anio = null,
  trimestre = null,
  metaAnualId = null,
  resultadoFinal = '',
  porques = [],
  hitos = [],
  color = null,
  icono = null,
  eslabon = '',
  identidad = '',
  woop = null,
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
    return { ok: false, codigo: 'META_INVALIDA', error: 'RN003: La métrica anticipada de la meta es obligatoria.' };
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
  const anioFinal = Number(anio || fechaFin.slice(0, 4));

  const porquesLimpios = Array.isArray(porques)
    ? porques.map((p) => String(p || '').trim()).filter(Boolean)
    : [];
  if (porquesLimpios.length > 5) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'Máximo 5 porqués por meta.' };
  }

  if (hitos !== null && hitos !== undefined && !Array.isArray(hitos)) {
    return { ok: false, codigo: 'META_INVALIDA', error: 'Los hitos deben ser una lista.' };
  }
  const hitosBrutos = Array.isArray(hitos) ? hitos : [];
  const hitosLimpios = [];
  for (const h of hitosBrutos) {
    if (typeof h === 'string') {
      const txt = h.trim();
      if (txt) hitosLimpios.push({ titulo: txt, completado: false });
    } else if (h && typeof h === 'object') {
      const txt = String(h.titulo || '').trim();
      if (txt) hitosLimpios.push({ titulo: txt, completado: Boolean(h.completado) });
    }
  }
  if (hitosLimpios.length > MAX_HITOS_META) {
    return { ok: false, codigo: 'META_INVALIDA', error: `Máximo ${MAX_HITOS_META} hitos por meta (uno por mes).` };
  }

  if (activa) {
    const activasOtras = metasExistentes.filter(
      (m) => !m.deleted && m.activa !== false && m.id !== id
    );
    const mismaTrimestre = activasOtras.filter((m) => {
      const mTrim = m.trimestre || inferirTrimestre(m.fechaFin);
      const mAnio = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : anioFinal));
      return mTrim === trimFinal && mAnio === anioFinal;
    });
    if (mismaTrimestre.length >= MAX_METAS_POR_TRIMESTRE) {
      return {
        ok: false,
        codigo: 'LIMITE_METAS',
        error: `RN003: Ya hay una meta activa en el trimestre ${trimFinal} (${anioFinal}). Archívala antes de activar otra.`,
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
      ...(ajusteManual !== undefined && Number.isFinite(Number(ajusteManual))
        ? { ajusteManual: Number(ajusteManual) }
        : {}),
      valorObjetivo: objNum,
      fechaFin,
      anio: anioFinal,
      trimestre: trimFinal,
      metaAnualId: metaAnualId || null,
      resultadoFinal: String(resultadoFinal || '').trim(),
      porques: porquesLimpios,
      hitos: hitosLimpios,
      color: color ? String(color).trim() : null,
      icono: icono ? String(icono).trim() : null,
      eslabon: String(eslabon || '').trim().slice(0, 60),
      identidad: String(identidad || '').trim().slice(0, 80),
      woop:
        woop && typeof woop === 'object' && (woop.obstaculo || woop.planSiEntonces)
          ? {
              obstaculo: String(woop.obstaculo || '').trim(),
              planSiEntonces: String(woop.planSiEntonces || '').trim(),
            }
          : null,
      activa: Boolean(activa),
    },
  };
}

export const validarMetaTrimestral = validarMeta12S;

/**
 * V3.1 / V4: Valida un PasoRuta ('semanal' | 'evento' | 'checkpoint').
 * Los eventos y checkpoints libres no tienen semana fija y no consumen el límite de 3 acciones semanales.
 */
export function validarPasoRuta(pasosExistentes = [], {
  id,
  metaId,
  tipo = 'semanal',
  semana = null,
  orden = null,
  origenSemana = null,
  titulo,
  cantidadObjetivo = 1,
  unidadesRegistradas = 0,
  unidad = 'acciones',
  variante = null,
  submetas = [],
  estado = 'pendiente',
}) {
  const tituloLimpio = (titulo || '').trim();
  const tipoVal = ['semanal', 'evento', 'checkpoint'].includes(tipo) ? tipo : null;
  const cantNum = Number(cantidadObjetivo);

  if (!metaId) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'El paso debe pertenecer a una meta.' };
  }
  if (!tipoVal) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'Tipo de paso inválido (semanal, evento o checkpoint).' };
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

  const checkSub = validarSubmetas(submetas);
  if (!checkSub.ok) {
    return checkSub;
  }

  let semVal = null;
  if (tipoVal === 'semanal') {
    const semNum = Number(semana);
    if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
      return {
        ok: false,
        codigo: 'PASO_INVALIDO',
        error: 'La semana del paso semanal debe estar entre 1 y 12 (semana 13 es de revisión).',
      };
    }
    semVal = semNum;

    if (estado !== 'movido') {
      const activosEnSemana = pasosExistentes.filter(
        (p) =>
          !p.deleted &&
          p.tipo !== 'evento' &&
          p.tipo !== 'checkpoint' &&
          p.estado !== 'movido' &&
          p.metaId === metaId &&
          Number(p.semana) === semNum &&
          p.id !== id
      );
      if (activosEnSemana.length >= MAX_ACCIONES_SEMANALES_META) {
        return {
          ok: false,
          codigo: 'LIMITE_ACCIONES_SEMANA',
          error: `RN003: Máximo ${MAX_ACCIONES_SEMANALES_META} acciones semanales activas por meta (semana ${semNum}).`,
        };
      }
    }
  }

  let ordenVal = null;
  if (orden !== null && orden !== undefined && orden !== '') {
    const ordNum = Number(orden);
    if (!Number.isInteger(ordNum) || ordNum < 1) {
      return { ok: false, codigo: 'PASO_INVALIDO', error: 'El orden del checkpoint debe ser un entero >= 1.' };
    }
    ordenVal = ordNum;
  } else if (tipoVal === 'checkpoint') {
    ordenVal =
      pasosExistentes.filter(
        (p) => !p.deleted && p.metaId === metaId && p.tipo === 'checkpoint' && p.id !== id
      ).length + 1;
  }

  const unidReg = Number(unidadesRegistradas || 0);
  if (!Number.isFinite(unidReg) || unidReg < 0) {
    return { ok: false, codigo: 'PASO_INVALIDO', error: 'Las unidades registradas deben ser >= 0.' };
  }

  return {
    ok: true,
    paso: {
      id: id || crypto.randomUUID(),
      metaId,
      tipo: tipoVal,
      semana: semVal,
      orden: ordenVal,
      origenSemana: origenSemana ? Number(origenSemana) : null,
      titulo: tituloLimpio,
      cantidadObjetivo: cantNum,
      unidadesRegistradas: unidReg,
      unidad: (unidad || 'acciones').trim(),
      variante: variante ? String(variante).trim() : null,
      submetas: checkSub.submetas,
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
 * V3.1: Calcula { anio, trimestre (1-4), semana, esRevision } según trimestre calendario.
 * La semana 1 empieza el primer lunes del trimestre; los días anteriores cuentan como semana 1.
 * Semanas 1-12 son de ejecución; >= 13 es de revisión.
 */
export function semanaDelTrimestre(fecha = new Date(), timezone = 'America/Argentina/Buenos_Aires') {
  let anio, mes, dia;
  if (typeof fecha === 'string' && /^\d{4}-\d{2}-\d{2}/.test(fecha)) {
    anio = Number(fecha.slice(0, 4));
    mes = Number(fecha.slice(5, 7));
    dia = Number(fecha.slice(8, 10));
  } else {
    const iso = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(fecha instanceof Date ? fecha : new Date(fecha));
    anio = Number(iso.slice(0, 4));
    mes = Number(iso.slice(5, 7));
    dia = Number(iso.slice(8, 10));
  }

  const trimestre = Math.min(4, Math.max(1, Math.ceil(mes / 3)));
  const mesInicio = (trimestre - 1) * 3 + 1;
  const d0 = new Date(Date.UTC(anio, mesInicio - 1, 1));
  const dow0 = d0.getUTCDay(); // 0=dom, 1=lun..6=sab
  const offsetMon = dow0 === 1 ? 0 : dow0 === 0 ? 1 : 8 - dow0;
  const msPrimerLunes = Date.UTC(anio, mesInicio - 1, 1 + offsetMon);
  const msFecha = Date.UTC(anio, mes - 1, dia);

  const semana = msFecha < msPrimerLunes ? 1 : Math.floor((msFecha - msPrimerLunes) / (7 * 86_400_000)) + 1;
  return { anio, trimestre, semana, esRevision: semana >= 13 };
}

/**
 * V3.1: Determina qué trimestre lleva ruta detallada (el actual, o el próximo en S13/fin de año).
 */
export function trimestreDetallable(ahora = new Date(), timezone = 'America/Argentina/Buenos_Aires') {
  const info = semanaDelTrimestre(ahora, timezone);
  if (info.esRevision || (info.trimestre === 4 && info.semana >= 10)) {
    return info.trimestre === 4
      ? { anio: info.anio + 1, trimestre: 1 }
      : { anio: info.anio, trimestre: info.trimestre + 1 };
  }
  return { anio: info.anio, trimestre: info.trimestre };
}

export function registrarUnidadPaso(paso, delta = 1) {
  if (!paso) return null;
  const prev = Number(paso.unidadesRegistradas) || 0;
  const nuevo = Math.max(0, prev + (Number(delta) || 0));
  const total = Math.max(1, Number(paso.cantidadObjetivo) || 1);
  return {
    ...paso,
    unidadesRegistradas: nuevo,
    estado: nuevo >= total && paso.estado === 'pendiente' ? 'hecho' : paso.estado,
  };
}

/**
 * Avance de un PasoRuta:
 * - Suma cantidad (default 1) de tareas hechas vinculadas + unidadesRegistradas del paso.
 * - Si paso semanal tiene submetas (y sin registros numéricos), usa submetas hechas / total.
 */
export function progresoPaso(paso, tareasVinculadas = []) {
  if (!paso) return { hechas: 0, hechasRaw: 0, total: 0, porcentaje: 0 };
  const unidadesDirectas = Math.max(0, Number(paso.unidadesRegistradas) || 0);
  const hechasTareas = tareasVinculadas
    .filter((t) => !t.deleted && t.pasoId === paso.id && t.estado === 'hecha')
    .reduce((acc, t) => acc + Math.max(1, Number(t.cantidad) || 1), 0);

  if (paso.tipo !== 'evento' && Array.isArray(paso.submetas) && paso.submetas.length > 0 && unidadesDirectas === 0 && hechasTareas === 0) {
    const total = paso.submetas.length;
    const hechas = paso.submetas.filter((s) => Boolean(s.hecha)).length;
    return { hechas, hechasRaw: hechas, total, porcentaje: Math.min(100, Math.round((hechas / total) * 100)) };
  }

  const total = Math.max(1, Number(paso.cantidadObjetivo) || 1);
  const suma = hechasTareas + unidadesDirectas;
  const hechasRaw = paso.estado === 'hecho' ? Math.max(total, suma) : suma;
  const hechas = Math.min(total, hechasRaw);
  return { hechas, hechasRaw, total, porcentaje: Math.min(100, Math.round((hechas / total) * 100)) };
}

/**
 * Progreso promedio de los pasos semanales activos en una semana (1–12).
 */
export function progresoSemana({ semana, metaId = null, pasos = [], tareas = [] }) {
  const activos = pasos.filter(
    (p) =>
      !p.deleted &&
      p.tipo !== 'evento' &&
      p.tipo !== 'checkpoint' &&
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
      p.tipo !== 'evento' &&
      p.tipo !== 'checkpoint' &&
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

export function valorActualDerivadoMeta(meta, pasos = [], tareas = []) {
  if (!meta) return 0;
  const pasosMeta = pasos.filter((p) => !p.deleted && p.metaId === meta.id);
  const unidadesPasos = pasosMeta.reduce((acc, p) => acc + progresoPaso(p, tareas).hechasRaw, 0);
  const tareasSinPaso = tareas
    .filter((t) => !t.deleted && t.metaId === meta.id && !t.pasoId && t.estado === 'hecha')
    .reduce((acc, t) => acc + Math.max(1, Number(t.cantidad) || 1), 0);
  const unidadesTotales = unidadesPasos + tareasSinPaso;
  if (meta.ajusteManual !== undefined && meta.ajusteManual !== null) {
    return Math.max(0, unidadesTotales + (Number(meta.ajusteManual) || 0));
  }
  if (unidadesTotales > 0) {
    return unidadesTotales;
  }
  return Math.max(0, Number(meta.valorActual) || 0);
}

/**
 * Progreso de una MetaTrimestral combinando su ruta (si tiene pasos) y su métrica derivada.
 */
export function progresoMeta(meta, pasos = [], tareas = []) {
  if (!meta) return { porcentaje: 0, metricaPct: 0, rutaPct: null, valorActual: 0 };
  const obj = Math.max(1, Number(meta.valorObjetivo) || 1);
  const valorActual = valorActualDerivadoMeta(meta, pasos, tareas);
  const metricaPct = Math.min(100, Math.max(0, Math.round((valorActual / obj) * 100)));
  const pasosMeta = pasos.filter((p) => !p.deleted && p.estado !== 'movido' && p.metaId === meta.id);
  if (pasosMeta.length === 0) {
    return { porcentaje: metricaPct, metricaPct, rutaPct: null, valorActual };
  }
  const suma = pasosMeta.reduce((acc, p) => acc + progresoPaso(p, tareas).porcentaje, 0);
  const rutaPct = Math.round(suma / pasosMeta.length);
  return { porcentaje: rutaPct, metricaPct, rutaPct, valorActual };
}

/**
 * Progreso anual promediando 4 trimestres consecutivos (desde inicio o Q1..Q4).
 */
export function progresoAnio(metas = [], pasos = [], tareas = [], inicio = null) {
  const slots = inicio?.anio && inicio?.trimestre
    ? trimestresConsecutivos(inicio)
    : [1, 2, 3, 4].map((t) => ({ indice: t, anio: null, trimestre: t }));

  const porTrimestre = [];
  let suma = 0;
  for (const slot of slots) {
    const matchSlot = (m) => {
      const mTrim = m.trimestre || inferirTrimestre(m.fechaFin);
      if (mTrim !== slot.trimestre) return false;
      if (!slot.anio) return true;
      const mAnio = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : slot.anio));
      return mAnio === slot.anio;
    };
    const meta =
      metas.find((m) => !m.deleted && m.activa !== false && matchSlot(m)) ||
      metas.find((m) => !m.deleted && matchSlot(m)) ||
      null;
    const pct = meta ? progresoMeta(meta, pasos, tareas).porcentaje : 0;
    porTrimestre.push({
      indice: slot.indice,
      anio: slot.anio,
      trimestre: slot.trimestre,
      metaId: meta?.id || null,
      porcentaje: pct,
    });
    suma += pct;
  }
  return {
    porcentaje: Math.round(suma / 4),
    porTrimestre,
  };
}

export function esDomingoCierreTrimestre(
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires'
) {
  let hoyISO;
  let esDom;
  if (typeof ahora === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ahora)) {
    hoyISO = ahora.slice(0, 10);
    esDom = new Date(`${hoyISO}T12:00:00Z`).getUTCDay() === 0;
  } else {
    const dObj = ahora instanceof Date ? ahora : new Date(ahora);
    const diaStr = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(dObj);
    esDom = diaStr === 'Sun';
    hoyISO = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(dObj);
  }
  if (!esDom) return false;

  const dLun = new Date(`${hoyISO}T12:00:00Z`);
  dLun.setUTCDate(dLun.getUTCDate() + 1);
  const lunesISO = dLun.toISOString().slice(0, 10);

  const hoyInfo = semanaDelTrimestre(hoyISO, timezone);
  const lunInfo = semanaDelTrimestre(lunesISO, timezone);
  return Boolean(
    hoyInfo.esRevision ||
    lunInfo.esRevision ||
    lunInfo.trimestre !== hoyInfo.trimestre ||
    lunInfo.anio !== hoyInfo.anio
  );
}

/**
 * Determina el estado del flujo en la pestaña Plan:
 * sin_plan | armando | cierre_trimestre | agenda_domingo | vista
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

  const diaStr =
    typeof ahora === 'string' && /^\d{4}-\d{2}-\d{2}/.test(ahora)
      ? new Date(`${ahora.slice(0, 10)}T12:00:00Z`).getUTCDay() === 0 ? 'Sun' : 'Other'
      : new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(ahora);
  const esDomingo = diaStr === 'Sun';
  if (esDomingo) {
    const yaCerro = semanaInicioActual
      ? cierresSemanales.some((c) => !c.deleted && c.semanaInicio === semanaInicioActual)
      : false;
    if (!yaCerro) {
      if (esDomingoCierreTrimestre(ahora, timezone)) {
        return 'cierre_trimestre';
      }
      return 'agenda_domingo';
    }
  }
  return 'vista';
}

/**
 * Mueve un PasoRuta semanal a otra semana (1–12), validando RN003 y opcionalmente RN001.
 */
export function moverPaso({ pasos = [], tareas = [], pasoId, nuevaSemana, nuevaFechaTarea = null }) {
  const target = pasos.find((p) => !p.deleted && p.id === pasoId);
  if (!target) {
    return { ok: false, codigo: 'PASO_NO_ENCONTRADO', error: 'No se encontró el paso a mover.' };
  }
  if (target.tipo === 'evento') {
    return { ok: false, codigo: 'PASO_EVENTO', error: 'Un evento no tiene semana fija para mover.' };
  }
  const semNum = Number(nuevaSemana);
  if (!Number.isInteger(semNum) || semNum < 1 || semNum > 12) {
    return {
      ok: false,
      codigo: 'FUERA_DE_12_SEMANAS',
      desborda12Semanas: true,
      error: 'El paso no cabe dentro de las 12 semanas del trimestre (semana 13 es de revisión).',
    };
  }

  const activosDestino = pasos.filter(
    (p) =>
      !p.deleted &&
      p.tipo !== 'evento' &&
      p.estado !== 'movido' &&
      p.metaId === target.metaId &&
      Number(p.semana) === semNum &&
      p.id !== pasoId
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
    p.id === pasoId
      ? {
          ...p,
          origenSemana: p.origenSemana ?? p.semana,
          semana: semNum,
        }
      : p
  );

  return { ok: true, pasos: pasosActualizados, tareas: tareasActualizadas };
}

/**
 * V3.1: Crea una TareaDiaria desde un PasoRuta (especialmente eventos) copiando sus submetas.
 * Respeta RN001 en la fecha elegida.
 */
export function agendarEventoPaso({ paso, fecha, tareasExistentes = [], esHighlight = false }) {
  if (!paso) {
    return { ok: false, codigo: 'PASO_NO_ENCONTRADO', error: 'Falta el paso/evento a agendar.' };
  }
  if (!fecha || !/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
    return { ok: false, codigo: 'FECHA_INVALIDA', error: 'Ingresa una fecha válida (YYYY-MM-DD).' };
  }
  const tareasDia = tareasExistentes.filter((t) => !t.deleted && t.fecha === fecha);
  const submetasCopia = (paso.submetas || []).map((s) => ({ titulo: s.titulo, hecha: false }));
  const res = agregarTareaDiaria(tareasDia, {
    titulo: paso.titulo,
    esHighlight,
    metaId: paso.metaId || null,
    pasoId: paso.id,
    submetas: submetasCopia,
  });
  if (!res.ok) return res;
  return {
    ok: true,
    tarea: { ...res.tarea, fecha },
  };
}

/**
 * V3.1: Orden de secciones de Hoy según la hora del día (0–23).
 */
export function ordenSeccionesHoy(hora = 10) {
  const h = Number(hora);
  if (h < 13) {
    return { franja: 'manana', etiqueta: 'Mañana', orden: ['roca', 'camino', 'bloque_tarde', 'habitos'] };
  }
  if (h < 20) {
    return { franja: 'tarde', etiqueta: 'Tarde', orden: ['bloque_tarde', 'roca', 'camino', 'habitos'] };
  }
  return { franja: 'noche', etiqueta: 'Cierre del día', orden: ['cierre', 'habitos', 'roca', 'bloque_tarde', 'camino'] };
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
  planCreadoEn = null,
  enPretemporada = false,
  trimestreIniciado = true,
} = {}) {
  const propuestas = [];

  let diasDesdeCreacion = null;
  if (planCreadoEn && /^\d{4}-\d{2}-\d{2}/.test(hoyFecha)) {
    const creadoISO =
      typeof planCreadoEn === 'string' && /^\d{4}-\d{2}-\d{2}/.test(planCreadoEn)
        ? planCreadoEn.slice(0, 10)
        : Number.isFinite(Number(planCreadoEn))
        ? new Date(Number(planCreadoEn)).toISOString().slice(0, 10)
        : null;
    if (creadoISO) {
      diasDesdeCreacion = Math.floor(
        (Date.parse(`${hoyFecha.slice(0, 10)}T00:00:00Z`) - Date.parse(`${creadoISO}T00:00:00Z`)) / 86_400_000
      );
    }
  }
  const enGraciaInicial =
    Boolean(enPretemporada) ||
    !trimestreIniciado ||
    (diasDesdeCreacion !== null && diasDesdeCreacion < 7);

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

  // Atraso desde miércoles a domingo (lun=1..dom=7), solo fuera de pretemporada y tras los primeros 7 días
  const diaLun = diaSemana === 0 ? 7 : diaSemana;
  const esperado = Math.round((diaLun / 7) * 100);
  if (!enGraciaInicial && progresoSemanaActual !== null && diaLun >= 3 && progresoSemanaActual < esperado - 15) {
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

/**
 * Fase 7: Cierra una semana marcando pendientes como no_hecha/no_hecho y calcula puntaje RN005.
 */
export function cerrarSemana({
  semanaInicio,
  tareasSemana = [],
  habitosRegistrosSemana = [],
  obstaculoPrincipal = '',
} = {}) {
  const tareasCerradas = tareasSemana.map((t) =>
    !t.deleted && t.estado === 'pendiente' ? { ...t, estado: 'no_hecha' } : t
  );
  const registrosCerrados = habitosRegistrosSemana.map((r) =>
    !r.deleted && r.estado === 'pendiente' ? { ...r, estado: 'no_hecho' } : r
  );

  const habitosNormalizados = registrosCerrados
    .filter((r) => !r.deleted)
    .map((r) => ({ estadoHoy: r.estado }));

  const cumplimiento = calcularCumplimiento({
    tareas: tareasCerradas.filter((t) => !t.deleted),
    habitos: habitosNormalizados,
  });

  return {
    cierre: {
      id: `cierre_${semanaInicio}`,
      semanaInicio,
      cumplimientoPct: cumplimiento.porcentaje ?? 0,
      tareasHechas: cumplimiento.tareasHechas,
      tareasPlanificadas: cumplimiento.tareasPlanificadas,
      habitosHechos: cumplimiento.habitosHechos,
      habitosPlanificados: cumplimiento.habitosPlanificados,
      obstaculoPrincipal: String(obstaculoPrincipal || '').trim(),
    },
    cumplimiento,
    tareasCerradas,
    registrosCerrados,
  };
}

/**
 * Fase 8: Desplaza +1 semana los pasos semanales pendientes desde `desdeSemana`,
 * sin invadir la semana 13 (los que desbordan quedan en S12 y se listan en desbordados).
 */
export function reajustarRutaCascada({ pasos = [], metaId = null, desdeSemana = 1 } = {}) {
  const desbordados = [];
  const modificados = [];
  const pasosActualizados = [...pasos];
  const conteoPorSemana = new Map();

  for (const p of pasosActualizados) {
    if (!p.deleted && p.tipo !== 'evento' && p.estado !== 'movido' && p.semana !== null && p.semana !== undefined) {
      const k = `${p.metaId}:${Number(p.semana)}`;
      conteoPorSemana.set(k, (conteoPorSemana.get(k) || 0) + 1);
    }
  }

  const indicesElegibles = pasosActualizados
    .map((p, idx) => ({ p, idx }))
    .filter(
      ({ p }) =>
        !p.deleted &&
        p.tipo !== 'evento' &&
        p.estado === 'pendiente' &&
        (!metaId || p.metaId === metaId) &&
        Number(p.semana) >= Number(desdeSemana)
    )
    .sort((a, b) => Number(b.p.semana) - Number(a.p.semana));

  for (const { idx } of indicesElegibles) {
    const p = pasosActualizados[idx];
    const semActual = Number(p.semana);
    if (semActual >= 12) {
      desbordados.push(p);
      continue;
    }
    const nextSem = semActual + 1;
    const keyCurr = `${p.metaId}:${semActual}`;
    const keyNext = `${p.metaId}:${nextSem}`;
    if ((conteoPorSemana.get(keyNext) || 0) >= MAX_ACCIONES_SEMANALES_META) {
      desbordados.push(p);
      continue;
    }
    conteoPorSemana.set(keyCurr, Math.max(0, (conteoPorSemana.get(keyCurr) || 1) - 1));
    conteoPorSemana.set(keyNext, (conteoPorSemana.get(keyNext) || 0) + 1);
    const actualizado = {
      ...p,
      origenSemana: p.origenSemana ?? semActual,
      semana: nextSem,
    };
    pasosActualizados[idx] = actualizado;
    modificados.push(actualizado);
  }

  return {
    ok: true,
    pasos: pasosActualizados,
    modificados,
    desbordados,
    desborda12Semanas: desbordados.length > 0,
  };
}

/**
 * Fase 8: Aplica una propuesta del motor adaptativo y genera el HistorialAjuste correspondiente.
 */
export function aplicarPropuestaAdaptativa({
  propuesta,
  pasos = [],
  metaId = null,
  semanaActual = 1,
  hoyFecha = '',
  registroDiaHoy = null,
} = {}) {
  const now = Date.now();
  const pasosModificados = [];
  let pasosResultado = [...pasos];
  let registroDiaActualizado = null;
  let desborda12Semanas = false;
  let detalleExtra = '';

  if (propuesta.tipo === 'mover_pasos_cascada') {
    const res = reajustarRutaCascada({ pasos, metaId, desdeSemana: semanaActual });
    pasosResultado = res.pasos;
    pasosModificados.push(...res.modificados);
    desborda12Semanas = res.desborda12Semanas;
    if (desborda12Semanas) {
      detalleExtra = ` (${res.desbordados.length} paso(s) permanecen en S12 por límite de 12 semanas)`;
    }
  } else if (propuesta.tipo === 'bajar_carga_70') {
    pasosResultado = pasos.map((p) => {
      if (!p.deleted && p.tipo !== 'evento' && p.estado === 'pendiente' && Number(p.semana) === Number(semanaActual)) {
        const nuevaCant = Math.max(1, Math.round((Number(p.cantidadObjetivo) || 1) * 0.7));
        const act = { ...p, cantidadObjetivo: nuevaCant };
        pasosModificados.push(act);
        return act;
      }
      return p;
    });
  } else if (propuesta.tipo === 'sobrecarga_progresiva') {
    const sigSem = Math.min(12, Number(semanaActual) + 1);
    pasosResultado = pasos.map((p) => {
      if (!p.deleted && p.tipo !== 'evento' && p.estado === 'pendiente' && Number(p.semana) === sigSem) {
        const prev = Number(p.cantidadObjetivo) || 1;
        const nuevaCant = Math.max(prev + 1, Math.round(prev * 1.2));
        const act = { ...p, cantidadObjetivo: nuevaCant };
        pasosModificados.push(act);
        return act;
      }
      return p;
    });
  } else if (propuesta.tipo === 'activar_tmv') {
    registroDiaActualizado = {
      id: registroDiaHoy?.id || hoyFecha,
      fecha: hoyFecha,
      estado: registroDiaHoy?.estado || 'pendiente',
      diaDificil: true,
    };
  }

  const historial = {
    id: crypto.randomUUID(),
    fecha: hoyFecha,
    tipo: `aceptada:${propuesta.tipo}`,
    propuestaId: propuesta.id,
    detalle: `${propuesta.titulo}${detalleExtra}`,
    updatedAt: now,
    deleted: false,
  };

  return {
    ok: true,
    pasos: pasosResultado,
    pasosModificados,
    registroDiaActualizado,
    desborda12Semanas,
    historial,
  };
}

/**
 * Fase 11 (§2): Detecta si la métrica elegida depende de terceros (no 100% controlable).
 */
export function esMetricaControlable(texto = '') {
  const s = String(texto || '').trim();
  if (!s) return { controlable: true };
  if (/\b(entrevista|entrevistas|trabajo|empleo|conseguir|ascenso|oferta|contrataci[oó]n|venta cerrada|pareja)\b/i.test(s)) {
    return {
      controlable: false,
      sugerencia: 'Eso depende en parte de otros. ¿Querés medir acciones tuyas (ej. postulaciones o CV enviados) y dejarlo como resultado?',
    };
  }
  return { controlable: true };
}

/**
 * Fase 11 (§3): Generador puro de ruta semanal S1–S12 + eventos según RN003.
 */
export function generarRuta({
  metaId,
  unidad = 'acciones',
  inicio = 5,
  incremento = 5,
  tope = 20,
  semanaVariante = null,
  variantes = null,
  eventos = [],
  semanaPreparacion = null,
} = {}) {
  const ini = Number(inicio);
  const inc = Number(incremento);
  const top = Number(tope);
  const uni = String(unidad || 'acciones').trim() || 'acciones';

  if (!metaId) {
    return { ok: false, error: 'Se requiere metaId para generar la ruta.' };
  }
  if (!Number.isFinite(ini) || ini < 1) {
    return { ok: false, error: 'La cantidad inicial debe ser mayor o igual a 1.' };
  }
  if (!Number.isFinite(inc) || inc < 0) {
    return { ok: false, error: 'El incremento semanal debe ser mayor o igual a 0.' };
  }
  if (!Number.isFinite(top) || top < ini) {
    return { ok: false, error: 'El tope semanal debe ser mayor o igual al inicio.' };
  }

  const pasos = [];
  const prepTxt = typeof semanaPreparacion === 'string' ? semanaPreparacion.trim() : '';
  if (prepTxt) {
    const rPrep = validarPasoRuta(pasos, {
      id: `${metaId}_s1`,
      metaId,
      tipo: 'semanal',
      semana: 1,
      titulo: prepTxt,
      cantidadObjetivo: 1,
      unidad: 'tarea',
    });
    if (!rPrep.ok) return rPrep;
    pasos.push(rPrep.paso);
  }

  const startSem = prepTxt ? 2 : 1;
  const semVar =
    semanaVariante !== null && semanaVariante !== undefined && semanaVariante !== ''
      ? Number(semanaVariante)
      : null;

  const primLabel =
    variantes && typeof variantes === 'object' && !Array.isArray(variantes)
      ? String(variantes.primaria || '').trim()
      : Array.isArray(variantes)
      ? String(variantes[1] || '').trim()
      : '';

  for (let s = startSem; s <= 12; s++) {
    const n = s - startSem + 1;
    const cantBase = Math.min(top, ini + inc * (n - 1));
    let titulo = primLabel ? `${cantBase} ${uni} (${primLabel})` : `${cantBase} ${uni}`;
    let varTag = primLabel || null;

    if (semVar && Number.isInteger(semVar) && s >= semVar && variantes) {
      if (typeof variantes === 'string' && variantes.trim()) {
        varTag = variantes.trim();
        titulo = `${cantBase} ${uni} (${varTag})`;
      } else if (Array.isArray(variantes) && variantes.length >= 2) {
        const sec = String(variantes[0] || '').trim();
        const prim = String(variantes[1] || '').trim();
        const secCant = Math.max(1, Math.min(cantBase - 1, Math.round(cantBase * 0.25)));
        const primCant = Math.max(1, cantBase - secCant);
        varTag = `${sec} + ${prim}`;
        titulo = `${secCant} ${sec} + ${primCant} ${prim}`;
      } else if (typeof variantes === 'object') {
        const sec = String(variantes.secundaria || '').trim();
        const prim = String(variantes.primaria || '').trim();
        if (sec) {
          const secCantReq = Number(variantes.cantidadSecundaria) || Math.max(1, Math.round(cantBase * 0.25));
          const secCant = Math.max(1, Math.min(cantBase, secCantReq));
          const primCant = Math.max(0, cantBase - secCant);
          varTag = prim ? `${sec} + ${prim}` : sec;
          titulo = primCant > 0 && prim ? `${secCant} ${sec} + ${primCant} ${prim}` : `${secCant} ${sec}`;
        }
      }
    }

    const rPaso = validarPasoRuta(pasos, {
      id: `${metaId}_s${s}`,
      metaId,
      tipo: 'semanal',
      semana: s,
      titulo,
      cantidadObjetivo: cantBase,
      unidad: uni,
      variante: varTag,
    });
    if (!rPaso.ok) return rPaso;
    pasos.push(rPaso.paso);
  }

  const listaEventos = Array.isArray(eventos) ? eventos : [];
  for (let i = 0; i < listaEventos.length; i++) {
    const ev = listaEventos[i];
    if (!ev || !String(ev.titulo || '').trim()) continue;
    const rEv = validarPasoRuta(pasos, {
      id: `${metaId}_ev${i + 1}`,
      metaId,
      tipo: 'evento',
      semana: null,
      titulo: ev.titulo,
      cantidadObjetivo: ev.cantidadObjetivo ?? 1,
      unidad: ev.unidad || 'eventos',
      submetas: ev.submetas || [],
    });
    if (!rEv.ok) return rEv;
    pasos.push(rEv.paso);
  }

  return { ok: true, pasos };
}

/**
 * Fase 11 (§4): Determina de forma pura qué celebraciones disparar comparando dos snapshots.
 */
export function eventosCelebracion(estadoAntes = {}, estadoDespues = {}) {
  const eventos = [];
  const tAntes = Array.isArray(estadoAntes.tareasHoy) ? estadoAntes.tareasHoy : [];
  const tDesp = Array.isArray(estadoDespues.tareasHoy) ? estadoDespues.tareasHoy : [];
  const hAntes = Array.isArray(estadoAntes.habitosHoy) ? estadoAntes.habitosHoy : [];
  const hDesp = Array.isArray(estadoDespues.habitosHoy) ? estadoDespues.habitosHoy : [];

  const antesMapT = new Map(tAntes.map((t) => [t.id, t]));
  const antesMapH = new Map(hAntes.map((h) => [h.id, h]));

  const rocaHechaAntes = tAntes.some((t) => !t.deleted && t.esHighlight && t.estado === 'hecha');
  const rocaHechaDesp = tDesp.some((t) => !t.deleted && t.esHighlight && t.estado === 'hecha');
  if (!rocaHechaAntes && rocaHechaDesp) {
    eventos.push({
      tipo: 'roca_completada',
      intensidad: 'alta',
      frase: '¡Roca cumplida! Diste el paso más importante de hoy.',
      estadoMascota: 'festeja',
    });
  }

  if (
    estadoDespues.cumplimientoPct === 100 &&
    (estadoAntes.cumplimientoPct === null || estadoAntes.cumplimientoPct === undefined || estadoAntes.cumplimientoPct < 100)
  ) {
    eventos.push({
      tipo: 'dia_completo',
      intensidad: 'alta',
      frase: '¡Día al 100%! Completaste todo lo que te propusiste hoy.',
      estadoMascota: 'festeja',
    });
  }

  const rAntes = Number(estadoAntes.rachaActual) || 0;
  const rDesp = Number(estadoDespues.rachaActual) || 0;
  if (rDesp > rAntes) {
    eventos.push({
      tipo: 'racha_sumada',
      intensidad: 'media',
      frase: `¡Racha de ${rDesp} ${rDesp === 1 ? 'día' : 'días'}! Seguís sumando ritmo.`,
      estadoMascota: 'festeja',
    });
  }

  const pAntes = new Set(Array.isArray(estadoAntes.pasoCompletadoIds) ? estadoAntes.pasoCompletadoIds : []);
  const pDesp = Array.isArray(estadoDespues.pasoCompletadoIds) ? estadoDespues.pasoCompletadoIds : [];
  if (pDesp.some((id) => !pAntes.has(id))) {
    eventos.push({
      tipo: 'paso_completado',
      intensidad: 'media',
      frase: '¡Paso completado! Tu camino sigue avanzando.',
      estadoMascota: 'festeja',
    });
  }

  if (!estadoAntes.semanaCerrada && Boolean(estadoDespues.semanaCerrada)) {
    const pct = Number(estadoDespues.cumplimientoPct) || 0;
    const frase =
      pct >= 80
        ? `¡Tremenda semana (${pct}%)! Gran cierre para arrancar la próxima.`
        : pct >= 50
        ? `¡Semana cerrada (${pct}%)! Todo lo que hiciste suma.`
        : '¡Semana cerrada! Lo importante es ajustar y seguir adelante.';
    eventos.push({
      tipo: 'semana_cerrada',
      intensidad: 'alta',
      frase,
      estadoMascota: 'festeja',
    });
  }

  for (const t of tDesp) {
    if (t.deleted) continue;
    const prev = antesMapT.get(t.id);
    if (t.estado === 'hecha' && (!prev || prev.estado !== 'hecha')) {
      eventos.push({
        tipo: 'tarea_hecha',
        intensidad: 'micro',
        frase: '¡Bien ahí! Tarea hecha.',
        estadoMascota: null,
      });
    }
  }

  for (const h of hDesp) {
    if (h.deleted) continue;
    const prev = antesMapH.get(h.id);
    const estAct = h.estadoHoy || h.estado;
    const estPrev = prev ? prev.estadoHoy || prev.estado : null;
    if (estAct === 'hecho' && estPrev !== 'hecho') {
      eventos.push({
        tipo: 'habito_hecho',
        intensidad: 'micro',
        frase: '¡Bien ahí! Hábito cumplido.',
        estadoMascota: null,
      });
    }
  }

  return eventos;
}

/**
 * A4: Sugiere una Roca para hoy dividida por los días restantes de la semana según el paso activo.
 */
export function sugerirRocaHoy({ paso = null, tareas = [], diaSemana = 1 } = {}) {
  if (!paso || paso.deleted || paso.estado === 'hecho') return null;
  const prog = progresoPaso(paso, tareas);
  const restante = Math.max(0, prog.total - prog.hechas);
  if (restante <= 0) return null;

  const diaLun = diaSemana === 0 ? 7 : diaSemana;
  const diasRestantes = Math.max(1, 8 - diaLun);
  const cantidad = Math.ceil(restante / diasRestantes);

  const unidad = String(paso.unidad || 'acciones').trim();
  if (prog.total <= 1 || unidad === 'tarea' || unidad === 'tareas') {
    return {
      titulo: paso.titulo,
      cantidad: 1,
      restante,
      diasRestantes,
      pasoId: paso.id,
      metaId: paso.metaId || null,
    };
  }

  const verbo = /cv|postulaci|mail|correo|mensaje/i.test(unidad)
    ? 'Enviar'
    : /hora|min|bloque|sesi/i.test(unidad)
    ? 'Hacer'
    : 'Completar';

  return {
    titulo: `${verbo} ${cantidad} ${unidad}`,
    cantidad,
    restante,
    diasRestantes,
    pasoId: paso.id,
    metaId: paso.metaId || null,
  };
}

// ---------------- FASE 13: METODOLOGÍA v2.0 + NOTIFICACIONES (NLM + HÁBITOS) ----------------

export const OBJETIVO_AUTOMATIZACION_DIAS = 66;

export const CONFIG_NOTIF_DEFAULT = {
  id: 'default',
  bloqueRoca: { activo: true, hora: '08:30' },
  horaCorte: { activo: true, hora: '20:00' },
  domingo: { activo: true, hora: '19:00' },
};

/**
 * 13.1: Segmentos de progreso por meta activa sin mezclar colores.
 */
export function segmentosAnilloPorMeta({ metas = [], tareas = [], habitos = [], pasos = [] } = {}) {
  const metasActivas = metas.filter((m) => !m.deleted && m.activa !== false);
  const tareasActivas = tareas.filter((t) => !t.deleted && t.estado !== 'no_hacer');
  const pasosMetaMap = new Map(pasos.filter((p) => !p.deleted).map((p) => [p.id, p.metaId]));

  let totalPlanificadas = 0;
  let totalHechas = 0;
  const segmentos = [];

  for (const m of metasActivas) {
    const tMeta = tareasActivas.filter(
      (t) => t.metaId === m.id || (t.pasoId && pasosMetaMap.get(t.pasoId) === m.id)
    );
    const hMeta = habitos.filter((h) => !h.deleted && h.metaId === m.id);
    const planificadas = tMeta.length + hMeta.length;
    const hechas =
      tMeta.filter((t) => t.estado === 'hecha').length +
      hMeta.filter((h) => (h.estadoHoy || h.estado) === 'hecho').length;

    if (planificadas > 0) {
      totalPlanificadas += planificadas;
      totalHechas += hechas;
      segmentos.push({
        metaId: m.id,
        titulo: m.titulo,
        color: m.color || 'blue',
        hechas,
        planificadas,
        porcentaje: Math.round((hechas / planificadas) * 100),
      });
    }
  }

  return { totalPlanificadas, totalHechas, segmentos };
}

/**
 * 13.1: Planilla mensual con hasta 3 colores de meta y su brillo (0..1), sin mezclarlos.
 */
export function intensidadMensualDia({ metas = [], tareasDia = [], habitosDia = [] } = {}) {
  const { segmentos } = segmentosAnilloPorMeta({
    metas,
    tareas: tareasDia,
    habitos: habitosDia,
  });
  return segmentos.slice(0, 3).map((s) => ({
    metaId: s.metaId,
    color: s.color,
    brillo: Number((s.hechas / Math.max(1, s.planificadas)).toFixed(2)),
  }));
}

/**
 * 13.1: Barra de automatización de 66 días (Lally et al., 2010).
 */
export function progresoAutomatizacion(habito, registrosHabito = []) {
  const unicos = new Set();
  if (habito?.id) {
    for (const r of registrosHabito) {
      if (!r.deleted && r.habitoId === habito.id && r.estado === 'hecho' && r.fecha) {
        unicos.add(r.fecha);
      }
    }
  }
  const dias = Math.max(unicos.size, Number(habito?.diasCumplidosTotal) || 0);
  const porcentaje = Math.min(100, Math.round((dias / OBJETIVO_AUTOMATIZACION_DIAS) * 100));
  const graduado = Boolean(habito?.graduadoEn || dias >= OBJETIVO_AUTOMATIZACION_DIAS);
  return { dias, objetivo: OBJETIVO_AUTOMATIZACION_DIAS, porcentaje, graduado };
}

/**
 * 13.1: Bloque de foco irrepetible para la Roca. Un bloque interrumpido NO se recupera.
 */
export function iniciarBloqueFoco(bloques = [], { duracionMin = 25, ahora = Date.now(), id } = {}) {
  if (bloques.some((b) => b.estado === 'en_curso')) {
    return { ok: false, codigo: 'BLOQUE_EN_CURSO', error: 'Ya hay un bloque de foco en curso.' };
  }
  const maxTanda = bloques.reduce((mx, b) => Math.max(mx, Number(b.tanda) || 0), 0);
  const dur = Number(duracionMin) === 50 ? 50 : 25;
  const bloque = {
    id: id || crypto.randomUUID(),
    inicio: ahora,
    duracionMin: dur,
    estado: 'en_curso',
    tanda: maxTanda + 1,
    recuperable: true,
  };
  return { ok: true, bloque, bloques: [...bloques, bloque] };
}

export function interrumpirBloqueFoco(bloques = [], bloqueId = null, { ahora = Date.now() } = {}) {
  let target = null;
  const next = bloques.map((b) => {
    const match = bloqueId ? b.id === bloqueId : b.estado === 'en_curso';
    if (match && b.estado === 'en_curso') {
      target = { ...b, estado: 'interrumpido', fin: ahora, recuperable: false };
      return target;
    }
    return b;
  });
  return { ok: Boolean(target), bloque: target, bloques: next };
}

export function completarBloqueFoco(bloques = [], bloqueId = null, { ahora = Date.now() } = {}) {
  const existente = bloqueId
    ? bloques.find((b) => b.id === bloqueId)
    : bloques.find((b) => b.estado === 'en_curso');
  if (!existente) {
    return { ok: false, codigo: 'BLOQUE_NO_ENCONTRADO', error: 'No se encontró el bloque de foco.' };
  }
  if (existente.estado === 'interrumpido' || existente.recuperable === false) {
    return {
      ok: false,
      codigo: 'BLOQUE_INTERRUMPIDO',
      error: 'Un bloque interrumpido no se recupera ni reanuda; iniciá una nueva tanda.',
    };
  }
  if (existente.estado === 'completado') {
    return { ok: true, bloque: existente, bloques };
  }
  let target = null;
  const next = bloques.map((b) => {
    if (b.id === existente.id) {
      target = { ...b, estado: 'completado', fin: ahora };
      return target;
    }
    return b;
  });
  return { ok: true, bloque: target, bloques: next };
}

/**
 * 13.1: Récords personales comparándose solo consigo mismo (mejor semana, racha más larga, más unidades/día).
 */
export function calcularRecordsPersonales({ cierresSemanales = [], registrosDias = [], tareas = [] } = {}) {
  const cierresVal = cierresSemanales.filter((c) => !c.deleted && typeof c.cumplimientoPct === 'number');
  const mejorSemanaPct = cierresVal.length > 0
    ? cierresVal.reduce((mx, c) => Math.max(mx, c.cumplimientoPct), 0)
    : null;

  const ordenados = [...registrosDias]
    .filter((d) => !d.deleted && d.fecha && d.estado !== 'pendiente')
    .sort((a, b) => a.fecha.localeCompare(b.fecha));

  let rachaMasLarga = 0;
  for (let i = 0; i < ordenados.length; i++) {
    const r = rachaFlexible(ordenados.slice(0, i + 1)).rachaActual;
    if (r > rachaMasLarga) rachaMasLarga = r;
  }

  const porDia = new Map();
  for (const t of tareas) {
    if (t.deleted || t.estado !== 'hecha' || !t.fecha) continue;
    porDia.set(t.fecha, (porDia.get(t.fecha) || 0) + Math.max(1, Number(t.cantidad) || 1));
  }
  let bestFecha = null;
  let bestUnid = 0;
  for (const [fecha, unidades] of porDia.entries()) {
    if (unidades > bestUnid) {
      bestUnid = unidades;
      bestFecha = fecha;
    }
  }

  return {
    mejorSemanaPct,
    rachaMasLarga,
    masUnidadesEnUnDia: { fecha: bestFecha, unidades: bestUnid },
  };
}

/**
 * 13.1: 1 insight simple desde la semana 3 combinando cierre nocturno y cumplimiento.
 */
export function insightSemanal({ registrosDias = [], cierresSemanales = [], semanaActual = 1 } = {}) {
  const cierresCount = cierresSemanales.filter((c) => !c.deleted).length;
  if (Number(semanaActual) < 3 && cierresCount < 2) {
    return { disponible: false, texto: null };
  }

  const diasVal = registrosDias.filter((d) => !d.deleted && d.estado !== 'pendiente');
  const conEnergia = diasVal.filter((d) => Number(d.energia) >= 1 && Number(d.energia) <= 3);
  if (conEnergia.length >= 4) {
    const altos = conEnergia.filter((d) => Number(d.energia) === 3);
    const bajos = conEnergia.filter((d) => Number(d.energia) <= 2);
    if (altos.length > 0 && bajos.length > 0) {
      const pct = (arr) =>
        Math.round((arr.filter((d) => d.estado === 'cumplido' || d.estado === 'tmv').length / arr.length) * 100);
      return {
        disponible: true,
        texto: `Los días con energía alta cumpliste ${pct(altos)}% vs ${pct(bajos)}% en los de energía baja.`,
      };
    }
  }

  const conRitual = diasVal.filter((d) => d.ritualNocturno && d.ritualNocturno !== 'nada' && (!Array.isArray(d.ritualNocturno) || (d.ritualNocturno.length > 0 && !d.ritualNocturno.includes('nada'))));
  const sinRitual = diasVal.filter((d) => d.ritualNocturno === 'nada' || (Array.isArray(d.ritualNocturno) && d.ritualNocturno.includes('nada')));
  if (conRitual.length >= 2 && sinRitual.length >= 2) {
    const pct = (arr) =>
      Math.round((arr.filter((d) => d.estado === 'cumplido' || d.estado === 'tmv').length / arr.length) * 100);
    return {
      disponible: true,
      texto: `Con ritual nocturno cumpliste ${pct(conRitual)}% vs ${pct(sinRitual)}% sin ritual.`,
    };
  }

  return { disponible: false, texto: null };
}

/**
 * 13.1 / RN007 (SRS v3.2): Decide qué notificaciones disparar ahora (3 avisos NLM + hábitos en horario pactado).
 */
export function debeDispararNotificaciones({
  config = CONFIG_NOTIF_DEFAULT,
  habitos = [],
  registrosHoy = [],
  suscripcion = {},
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires',
} = {}) {
  const fechaHoy = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);

  const horaActual = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(ahora);

  const shortDia = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(ahora);
  const diaSemana = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[shortDia] ?? 1;
  const ahoraMs = ahora instanceof Date ? ahora.getTime() : Number(ahora);

  const cfg = {
    bloqueRoca: { ...CONFIG_NOTIF_DEFAULT.bloqueRoca, ...(config?.bloqueRoca || {}) },
    horaCorte: { ...CONFIG_NOTIF_DEFAULT.horaCorte, ...(config?.horaCorte || {}) },
    domingo: { ...CONFIG_NOTIF_DEFAULT.domingo, ...(config?.domingo || {}) },
  };
  const enviosHoy = suscripcion.enviosHoyFecha === fechaHoy && suscripcion.enviosHoy ? suscripcion.enviosHoy : {};
  const avisos = [];

  if (cfg.bloqueRoca.activo && cfg.bloqueRoca.hora && horaActual >= cfg.bloqueRoca.hora && !enviosHoy.bloque_roca) {
    avisos.push({
      clave: 'bloque_roca',
      tipo: 'nlm_roca',
      marcaEnvio: fechaHoy,
      silent: false,
      renotify: false,
      tag: 'p12s-roca',
      title: 'Planificador 12S — Bloque de Roca',
      body: 'Es hora de tu bloque de la Roca. Tocá para empezar.',
      url: '/?vista=hoy',
      actions: [],
    });
  }

  if (cfg.horaCorte.activo && cfg.horaCorte.hora && horaActual >= cfg.horaCorte.hora && !enviosHoy.hora_corte) {
    avisos.push({
      clave: 'hora_corte',
      tipo: 'nlm_corte',
      marcaEnvio: fechaHoy,
      silent: true,
      renotify: false,
      tag: 'p12s-corte',
      title: 'Planificador 12S — Cierre del día',
      body: 'Hora de corte: cerrá tu día en 1 toque y prepará mañana.',
      url: '/?vista=hoy',
      actions: [],
    });
  }

  if (diaSemana === 0 && cfg.domingo.activo && cfg.domingo.hora && horaActual >= cfg.domingo.hora && !enviosHoy.domingo) {
    avisos.push({
      clave: 'domingo',
      tipo: 'nlm_domingo',
      marcaEnvio: fechaHoy,
      silent: false,
      renotify: false,
      tag: 'p12s-domingo',
      title: 'Planificador 12S — Revisión semanal',
      body: 'Es hora de revisar tu semana y dejar lista la próxima.',
      url: '/?vista=plan',
      actions: [],
    });
  }

  const hechosHoy = new Set(
    registrosHoy.filter((r) => !r.deleted && r.estado === 'hecho').map((r) => r.habitoId)
  );

  for (const h of habitos) {
    if (h.deleted || hechosHoy.has(h.id)) continue;
    const clave = `hab_${h.id}`;
    const posp = h.pospuestoHasta ? Number(h.pospuestoHasta) : null;
    const disparaPospuesto = Boolean(posp && ahoraMs >= posp && enviosHoy[clave] !== `posp_${posp}`);
    const disparaHorario = Boolean(h.horaRecordatorio && horaActual >= h.horaRecordatorio && !enviosHoy[clave]);

    if (disparaPospuesto || disparaHorario) {
      avisos.push({
        clave,
        tipo: 'habito',
        habitoId: h.id,
        marcaEnvio: disparaPospuesto ? `posp_${posp}` : fechaHoy,
        fuePospuesto: disparaPospuesto,
        silent: true,
        renotify: false,
        tag: `p12s-hab-${h.id}`,
        title: `Hábito: ${h.nombre}`,
        body: h.reglaSiEntonces || h.accion,
        url: `/?vista=hoy&habito=${encodeURIComponent(h.id)}`,
        actions: [
          { action: 'hecho', title: 'Hecho' },
          { action: 'posponer_15', title: 'Posponer 15 min' },
        ],
      });
    }
  }

  return avisos;
}

function parseMinutosHHMM(hhmm) {
  if (typeof hhmm !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * V4 (17.2): Valida una lista de Time Blocks del PlanAnual.
 */
export function validarTimeBlocks(timeBlocks = []) {
  if (timeBlocks === null || timeBlocks === undefined) {
    return { ok: true, timeBlocks: [] };
  }
  if (!Array.isArray(timeBlocks)) {
    return { ok: false, codigo: 'TIMEBLOCK_INVALIDO', error: 'timeBlocks debe ser una lista.' };
  }
  const limpios = [];
  for (const b of timeBlocks) {
    if (!b || typeof b !== 'object') {
      return { ok: false, codigo: 'TIMEBLOCK_INVALIDO', error: 'Cada bloque horario debe ser un objeto.' };
    }
    const titulo = String(b.titulo || '').trim();
    if (!titulo) {
      return { ok: false, codigo: 'TIMEBLOCK_INVALIDO', error: 'Cada bloque horario necesita un título.' };
    }
    const dias = Array.isArray(b.diasSemana)
      ? Array.from(new Set(b.diasSemana.map((d) => Number(d))))
      : [];
    if (dias.length === 0 || dias.some((d) => !Number.isInteger(d) || d < 1 || d > 7)) {
      return {
        ok: false,
        codigo: 'TIMEBLOCK_INVALIDO',
        error: 'diasSemana debe incluir días válidos entre 1 (Lunes) y 7 (Domingo).',
      };
    }
    const minIni = parseMinutosHHMM(b.horaInicio);
    const minFin = parseMinutosHHMM(b.horaFin);
    if (minIni === null || minFin === null || minIni >= minFin) {
      return {
        ok: false,
        codigo: 'TIMEBLOCK_INVALIDO',
        error: 'El horario del bloque es inválido (horaInicio debe ser menor a horaFin).',
      };
    }
    const durPomo = b.duracionPomodoroMin === undefined || b.duracionPomodoroMin === null
      ? 25
      : Number(b.duracionPomodoroMin);
    if (!Number.isInteger(durPomo) || durPomo < 5 || durPomo > 180) {
      return {
        ok: false,
        codigo: 'TIMEBLOCK_INVALIDO',
        error: 'duracionPomodoroMin debe ser un entero entre 5 y 180.',
      };
    }
    limpios.push({
      id: b.id || crypto.randomUUID(),
      titulo,
      diasSemana: dias.sort((a, z) => a - z),
      horaInicio: b.horaInicio,
      horaFin: b.horaFin,
      duracionPomodoroMin: durPomo,
    });
  }
  return { ok: true, timeBlocks: limpios };
}

/**
 * V4 (17.2): Devuelve el Time Block activo según día ISO (1..7) y hora actual en timezone.
 * Si no hay bloque en curso, devuelve null.
 */
export function timeBlockActivo(
  timeBlocks = [],
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires'
) {
  if (!Array.isArray(timeBlocks) || timeBlocks.length === 0) return null;
  const fecha = ahora instanceof Date ? ahora : new Date(ahora);
  if (Number.isNaN(fecha.getTime())) return null;

  const shortDia = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(fecha);
  const diaIso = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[shortDia];
  const horaActual = new Intl.DateTimeFormat('en-GB', {
    timeZone: timezone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(fecha);
  const minAhora = parseMinutosHHMM(horaActual);
  if (!diaIso || minAhora === null) return null;

  for (const bloque of timeBlocks) {
    if (!bloque || bloque.deleted) continue;
    const dias = Array.isArray(bloque.diasSemana) ? bloque.diasSemana.map(Number) : [];
    if (!dias.includes(diaIso)) continue;
    const minIni = parseMinutosHHMM(bloque.horaInicio);
    const minFin = parseMinutosHHMM(bloque.horaFin);
    if (minIni === null || minFin === null || minIni >= minFin) continue;
    if (minAhora >= minIni && minAhora < minFin) {
      const duracionTotal = minFin - minIni;
      const minutosRestantes = minFin - minAhora;
      const progresoPct = Math.min(100, Math.max(0, Math.round(((minAhora - minIni) / duracionTotal) * 100)));
      return {
        bloque,
        minutosRestantes,
        progresoPct,
        horaFin: bloque.horaFin,
      };
    }
  }
  return null;
}

export function esTimeBlockEditable(
  bloque,
  ahora = new Date(),
  timezone = 'America/Argentina/Buenos_Aires'
) {
  if (!bloque) return true;
  return timeBlockActivo([bloque], ahora, timezone) === null;
}

/**
 * V4 (17.3): Impide que una MetaTrimestral sea creada/duplicada como hábito.
 */
export function esHabitoCopiaDeMeta(habito, metas = []) {
  if (!habito || habito.deleted) return false;
  const nombreNorm = String(habito.nombre || '').trim().toLowerCase();
  if (!nombreNorm) return false;
  return (metas || []).some(
    (m) => !m.deleted && m.activa !== false && String(m.titulo || '').trim().toLowerCase() === nombreNorm
  );
}
