import {
  MAX_METAS_ACTIVAS,
  MAX_TAREAS_DIARIAS,
  calcularCumplimiento,
  crearHabito,
  formatearPayloadNotificacionDiaria,
  obtenerTareasActivas,
  validarMeta12S,
} from './reglas.js';

export function fechaEnTimezone(timezone = 'America/Argentina/Buenos_Aires', ahora = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(ahora);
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

  // Agrupar tareas no borradas por fecha para validar RN001 y RN002
  const porFecha = new Map();
  for (const t of tareas) {
    if (t.deleted) continue;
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

  // Validar RN004 en hábitos no borrados
  for (const h of habitos) {
    if (h.deleted) continue;
    const check = crearHabito(h);
    if (!check.ok) {
      return { ok: false, codigo: 'HABITO_INVALIDO', error: `RN004: ${check.error}` };
    }
  }

  // Validar RN003 en metas no borradas
  const metasActivas = metas.filter((m) => !m.deleted && m.activa !== false);
  if (metasActivas.length > MAX_METAS_ACTIVAS) {
    return {
      ok: false,
      codigo: 'LIMITE_METAS',
      error: `RN003: Máximo ${MAX_METAS_ACTIVAS} metas activas.`,
    };
  }
  for (const m of metas) {
    if (m.deleted) continue;
    const check = validarMeta12S([], { ...m, activa: false });
    if (!check.ok) {
      return { ok: false, codigo: check.codigo, error: check.error };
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
  });
}
