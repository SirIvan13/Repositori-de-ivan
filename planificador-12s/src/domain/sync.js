import {
  MAX_ACCIONES_SEMANALES_META,
  MAX_METAS_ANUALES,
  MAX_METAS_POR_TRIMESTRE,
  MAX_TAREAS_DIARIAS,
  calcularCumplimiento,
  crearHabito,
  esHabitoCopiaDeMeta,
  formatearPayloadNotificacionDiaria,
  inferirTrimestre,
  obtenerTareasActivas,
  validarMeta12S,
  validarPasoRuta,
  validarSubmetas,
  validarTimeBlocks,
} from './reglas.js';

export function fechaEnTimezone(timezone = 'America/Argentina/Buenos_Aires', ahora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
}

export function diaSemanaEnTimezone(timezone = 'America/Argentina/Buenos_Aires', ahora = new Date()) {
  const short = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(ahora);
  const mapa = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return mapa[short] ?? null;
}

/**
 * Last-write-wins por registro usando updatedAt (epoch ms).
 */
export function mergeLWW(actuales = [], entrantes = []) {
  const mapa = new Map(actuales.map((r) => [r.id, r]));
  for (const item of entrantes) {
    if (!item || !item.id || typeof item.updatedAt !== 'number') continue;
    const prev = mapa.get(item.id);
    if (!prev || item.updatedAt >= prev.updatedAt) {
      mapa.set(item.id, { ...item, deleted: Boolean(item.deleted) });
    }
  }
  return Array.from(mapa.values());
}

/**
 * Aplica cambios entrantes con LWW y valida RN001, RN002 y RN004 en servidor.
 */
export function aplicarSyncYValidar(db, cambios = {}) {
  const tareas = mergeLWW(db.tareas || [], cambios.tareas || []);
  const habitos = mergeLWW(db.habitos || [], cambios.habitos || []);
  const registrosHabitos = mergeLWW(db.registrosHabitos || [], cambios.registrosHabitos || []);
  const metas = mergeLWW(db.metas || [], cambios.metas || []);
  const planesAnuales = mergeLWW(db.planesAnuales || [], cambios.planesAnuales || []);
  const pasosRuta = mergeLWW(db.pasosRuta || [], cambios.pasosRuta || []);
  const registrosDias = mergeLWW(db.registrosDias || [], cambios.registrosDias || []);
  const inbox = mergeLWW(db.inbox || [], cambios.inbox || []);
  const cierresSemanales = mergeLWW(db.cierresSemanales || [], cambios.cierresSemanales || []);
  const historialAjustes = mergeLWW(db.historialAjustes || [], cambios.historialAjustes || []);
  const configNotificaciones = mergeLWW(db.configNotificaciones || [], cambios.configNotificaciones || []);

  // Agrupar tareas no borradas por fecha para validar RN001, RN002 y submetas V3.1
  const porFecha = new Map();
  for (const t of tareas) {
    if (t.deleted) continue;
    if (t.cantidad !== undefined && t.cantidad !== null) {
      const c = Number(t.cantidad);
      if (!Number.isFinite(c) || c < 1) {
        return { ok: false, codigo: 'CANTIDAD_INVALIDA', error: 'La cantidad de la tarea debe ser >= 1.' };
      }
    }
    const checkSub = validarSubmetas(t.submetas);
    if (!checkSub.ok) {
      return { ok: false, codigo: checkSub.codigo, error: checkSub.error };
    }
    const f = t.fecha || 'sin-fecha';
    if (!porFecha.has(f)) porFecha.set(f, []);
    porFecha.get(f).push(t);
  }

  for (const [fecha, lista] of porFecha.entries()) {
    const activas = obtenerTareasActivas(lista);
    if (activas.length > MAX_TAREAS_DIARIAS) {
      return {
        ok: false,
        codigo: 'LIMITE_TAREAS',
        error: `RN001: La fecha ${fecha} supera el máximo de ${MAX_TAREAS_DIARIAS} tareas activas.`,
      };
    }
    const highlights = activas.filter((t) => t.esHighlight);
    if (highlights.length > 1) {
      return {
        ok: false,
        codigo: 'HIGHLIGHT_MULTIPLE',
        error: `RN002: La fecha ${fecha} tiene más de un Highlight activo.`,
      };
    }
  }

  // Validar RN004 y no duplicación de metas como hábitos (V4 17.3)
  for (const h of habitos) {
    if (h.deleted) continue;
    const check = crearHabito(h);
    if (!check.ok) {
      return { ok: false, codigo: 'HABITO_INVALIDO', error: `RN004: ${check.error}` };
    }
    if (esHabitoCopiaDeMeta(h, metas)) {
      return {
        ok: false,
        codigo: 'HABITO_DUPLICA_META',
        error: 'Una meta trimestral no puede registrarse como hábito.',
      };
    }
  }

  // Validar RN003 (V3) en metas no borradas: máx. 1 activa por trimestre y 4 al año
  const metasActivas = metas.filter((m) => !m.deleted && m.activa !== false);
  if (metasActivas.length > MAX_METAS_ANUALES) {
    return {
      ok: false,
      codigo: 'LIMITE_METAS',
      error: `RN003: Máximo ${MAX_METAS_ANUALES} metas activas por año.`,
    };
  }
  const porTrimestre = new Map();
  for (const m of metasActivas) {
    const t = m.trimestre || inferirTrimestre(m.fechaFin);
    const a = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : 0));
    const claveT = a ? `${a}-Q${t}` : `Q${t}`;
    porTrimestre.set(claveT, (porTrimestre.get(claveT) || 0) + 1);
    if (porTrimestre.get(claveT) > MAX_METAS_POR_TRIMESTRE) {
      return {
        ok: false,
        codigo: 'LIMITE_METAS',
        error: `RN003: Máximo ${MAX_METAS_POR_TRIMESTRE} meta activa en el trimestre ${claveT}.`,
      };
    }
  }
  for (const m of metas) {
    if (m.deleted) continue;
    const check = validarMeta12S([], { ...m, activa: false });
    if (!check.ok) {
      return { ok: false, codigo: check.codigo, error: check.error };
    }
  }

  // Validar pasosRuta (campos y RN003: máx. 3 acciones semanales activas por meta y semana; eventos no cuentan)
  const pasosPorMetaSemana = new Map();
  for (const p of pasosRuta) {
    if (p.deleted) continue;
    const check = validarPasoRuta([], { ...p, estado: 'movido' });
    if (!check.ok) {
      return { ok: false, codigo: check.codigo, error: check.error };
    }
    if (p.tipo !== 'evento' && p.tipo !== 'checkpoint' && p.estado !== 'movido') {
      const clave = `${p.metaId}:${p.semana}`;
      const cant = (pasosPorMetaSemana.get(clave) || 0) + 1;
      pasosPorMetaSemana.set(clave, cant);
      if (cant > MAX_ACCIONES_SEMANALES_META) {
        return {
          ok: false,
          codigo: 'LIMITE_ACCIONES_SEMANA',
          error: `RN003: Máximo ${MAX_ACCIONES_SEMANALES_META} acciones semanales activas por meta (semana ${p.semana}).`,
        };
      }
    }
  }

  // Validar planesAnuales, registrosDias e inbox no borrados
  for (const pa of planesAnuales) {
    if (pa.deleted) continue;
    if (!Number.isFinite(Number(pa.anio))) {
      return { ok: false, codigo: 'PLAN_INVALIDO', error: 'PlanAnual requiere anio numérico.' };
    }
    if (pa.inicio && typeof pa.inicio === 'object') {
      const ia = Number(pa.inicio.anio);
      const it = Number(pa.inicio.trimestre);
      if (!Number.isInteger(ia) || !Number.isInteger(it) || it < 1 || it > 4) {
        return { ok: false, codigo: 'PLAN_INVALIDO', error: 'PlanAnual.inicio requiere anio y trimestre (1–4).' };
      }
    }
    if (pa.evaluacionAreas && typeof pa.evaluacionAreas === 'object') {
      for (const val of Object.values(pa.evaluacionAreas)) {
        const n = Number(val);
        if (!Number.isFinite(n) || n < 1 || n > 10) {
          return { ok: false, codigo: 'PLAN_INVALIDO', error: 'evaluacionAreas debe estar entre 1 y 10.' };
        }
      }
    }
    if (pa.timeBlocks !== undefined) {
      const checkTB = validarTimeBlocks(pa.timeBlocks);
      if (!checkTB.ok) {
        return { ok: false, codigo: checkTB.codigo, error: checkTB.error };
      }
      pa.timeBlocks = checkTB.timeBlocks;
    }
  }

  for (const rd of registrosDias) {
    if (rd.deleted) continue;
    if (!rd.fecha || !['cumplido', 'tmv', 'fallado', 'descanso', 'pendiente'].includes(rd.estado)) {
      return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'RegistroDia inválido.' };
    }
    if (rd.animo !== undefined && rd.animo !== null) {
      const a = Number(rd.animo);
      if (!Number.isInteger(a) || a < 1 || a > 5) {
        return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'animo debe ser 1..5.' };
      }
    }
    if (rd.energia !== undefined && rd.energia !== null) {
      const e = Number(rd.energia);
      if (!Number.isInteger(e) || e < 1 || e > 3) {
        return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'energia debe ser 1..3.' };
      }
    }
    if (rd.ritualNocturno !== undefined && rd.ritualNocturno !== null) {
      const validRit = ['meditar', 'journaling', 'lectura', 'nada'];
      if (Array.isArray(rd.ritualNocturno)) {
        if (
          rd.ritualNocturno.some((x) => !validRit.includes(x)) ||
          (rd.ritualNocturno.includes('nada') && rd.ritualNocturno.length > 1)
        ) {
          return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'ritualNocturno inválido.' };
        }
      } else if (!validRit.includes(rd.ritualNocturno)) {
        return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'ritualNocturno inválido.' };
      }
    }
    if (Array.isArray(rd.preparadoManana) && rd.preparadoManana.length > 3) {
      return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'preparadoManana admite máximo 3 ítems.' };
    }
    if (Array.isArray(rd.bloquesFoco)) {
      for (const b of rd.bloquesFoco) {
        if (!['en_curso', 'completado', 'interrumpido'].includes(b.estado)) {
          return { ok: false, codigo: 'REGISTRO_DIA_INVALIDO', error: 'Estado de bloque de foco inválido.' };
        }
      }
    }
  }

  for (const cfg of configNotificaciones) {
    if (cfg.deleted) continue;
    for (const k of ['bloqueRoca', 'horaCorte', 'domingo']) {
      const sub = cfg[k];
      if (sub && sub.hora && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(sub.hora))) {
        return { ok: false, codigo: 'CONFIG_NOTIF_INVALIDA', error: `Hora inválida en ${k}.` };
      }
    }
  }

  for (const item of inbox) {
    if (item.deleted) continue;
    if (!String(item.texto || '').trim()) {
      return { ok: false, codigo: 'INBOX_INVALIDO', error: 'ItemInbox requiere texto no vacío.' };
    }
  }

  return {
    ok: true,
    db: {
      ...db,
      tareas,
      habitos,
      registrosHabitos,
      metas,
      planesAnuales,
      pasosRuta,
      registrosDias,
      inbox,
      cierresSemanales,
      historialAjustes,
      configNotificaciones,
    },
  };
}

/**
 * RN007: Calcula el payload real de notificación diaria desde los datos guardados.
 */
export function construirPayloadHoyDesdeEstado(db, timezone = 'America/Argentina/Buenos_Aires', ahora = new Date()) {
  const fechaHoy = fechaEnTimezone(timezone, ahora);

  const tareasHoy = (db.tareas || []).filter((t) => !t.deleted && t.fecha === fechaHoy);
  const activas = obtenerTareasActivas(tareasHoy);
  const highlight = activas.find((t) => t.esHighlight)?.titulo || null;

  const habitosActivos = (db.habitos || []).filter((h) => !h.deleted);
  const registrosHoy = new Map(
    (db.registrosHabitos || [])
      .filter((r) => !r.deleted && r.fecha === fechaHoy)
      .map((r) => [r.habitoId, r.estado])
  );

  const habitosConEstado = habitosActivos.map((h) => ({
    ...h,
    estadoHoy: registrosHoy.get(h.id) || 'pendiente',
  }));

  const cumplimiento = calcularCumplimiento({
    tareas: tareasHoy,
    habitos: habitosConEstado,
  });

  return formatearPayloadNotificacionDiaria({
    highlight,
    cantidadTareas: activas.length,
    cantidadHabitos: habitosConEstado.length,
    cumplimiento,
    diaSemana: diaSemanaEnTimezone(timezone, ahora),
  });
}
