import { validarMeta12S, validarPasoRuta, validarSubmetas } from './domain/reglas.js';

const ACCIONES = new Set(['sugerir_ruta', 'reformular_smart', 'resumen_checkpoint']);

function limpiarJson(texto) {
  return String(texto || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
}

function construirPrompt(accion, datos) {
  if (accion === 'sugerir_ruta') {
    const titulo = String(datos?.titulo || '').slice(0, 140);
    const resultadoFinal = String(datos?.resultadoFinal || '').slice(0, 140);
    const metrica = String(datos?.metricaNombre || '').slice(0, 80);
    const objetivo = Number(datos?.valorObjetivo) || 10;
    return [
      'Responde SOLO JSON estricto sin texto adicional.',
      'Esquema: {"pasos":[{"semana":1..12,"tipo":"semanal"|"evento","titulo":string,"cantidadObjetivo":number,"unidad":string,"variante":string,"submetas":[{"titulo":string}]}]}.',
      'Reglas obligatorias: máximo 12 pasos totales, máximo 3 pasos semanales por cada semana (1..12), nunca semana 13, los tipo "evento" llevan semana null y máximo 5 submetas planas.',
      `Meta: ${titulo}. Resultado final: ${resultadoFinal}. Métrica anticipada: ${metrica} (objetivo ${objetivo}).`,
    ].join('\n');
  }
  if (accion === 'reformular_smart') {
    const titulo = String(datos?.titulo || '').slice(0, 160);
    const resultadoFinal = String(datos?.resultadoFinal || '').slice(0, 160);
    const metrica = String(datos?.metricaNombre || '').slice(0, 80);
    return [
      'Responde SOLO JSON estricto sin texto adicional.',
      'Esquema: {"titulo":string,"metricaNombre":string,"valorObjetivo":number,"resultadoFinal":string}.',
      'Regla obligatoria (RN003): metricaNombre debe ser un indicador anticipado y controlable (ej. "CV enviados", no "conseguir trabajo") y valorObjetivo >= 1.',
      `Borrador: titulo="${titulo}", metrica="${metrica}", resultado="${resultadoFinal}".`,
    ].join('\n');
  }
  const semana = Number(datos?.semana) || 1;
  const pct = datos?.progresoSemanaActual ?? 'sin datos';
  const pendientes = Array.isArray(datos?.pendientes) ? datos.pendientes.slice(0, 6).join('; ') : '';
  return [
    'Responde SOLO JSON estricto sin texto adicional.',
    'Esquema: {"resumen":string,"sugerencias":[string]}.',
    'Tono neutro y práctico, sin reproches ni culpa (máx. 3 sugerencias breves).',
    `Semana ${semana}, avance actual: ${pct}%. Pendientes: ${pendientes}.`,
  ].join('\n');
}

function validarResultadoIA(accion, parsed, datos) {
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, fallback: true, error: 'Respuesta JSON vacía o inválida.' };
  }

  if (accion === 'sugerir_ruta') {
    if (!Array.isArray(parsed.pasos) || parsed.pasos.length === 0) {
      return { ok: false, fallback: true, error: 'La IA no devolvió pasos válidos.' };
    }
    const acum = [];
    const pasosValidados = [];
    for (const raw of parsed.pasos.slice(0, 12)) {
      const esEvento = raw?.tipo === 'evento';
      const subRes = validarSubmetas(raw?.submetas || []);
      if (!subRes.ok) {
        return { ok: false, fallback: true, error: `Sugerencia rechazada por reglas: ${subRes.error}` };
      }
      const check = validarPasoRuta(acum, {
        metaId: datos?.metaId || 'tmp_meta',
        tipo: esEvento ? 'evento' : 'semanal',
        semana: esEvento ? null : raw?.semana,
        titulo: raw?.titulo,
        cantidadObjetivo: raw?.cantidadObjetivo ?? 1,
        unidad: raw?.unidad || 'acciones',
        variante: raw?.variante || '',
        submetas: subRes.submetas,
      });
      if (!check.ok) {
        return { ok: false, fallback: true, error: `Sugerencia rechazada por reglas: ${check.error}` };
      }
      acum.push(check.paso);
      pasosValidados.push(check.paso);
    }
    return { ok: true, accion, data: { pasos: pasosValidados } };
  }

  if (accion === 'reformular_smart') {
    const check = validarMeta12S([], {
      titulo: parsed.titulo,
      metricaNombre: parsed.metricaNombre,
      valorActual: Number(datos?.valorActual) || 0,
      valorObjetivo: parsed.valorObjetivo,
      resultadoFinal: parsed.resultadoFinal || datos?.resultadoFinal || '',
      fechaFin: datos?.fechaFin || '2027-03-31',
      trimestre: datos?.trimestre || 1,
    });
    if (!check.ok) {
      return { ok: false, fallback: true, error: `Meta SMART rechazada por reglas: ${check.error}` };
    }
    return {
      ok: true,
      accion,
      data: {
        titulo: check.meta.titulo,
        metricaNombre: check.meta.metricaNombre,
        valorObjetivo: check.meta.valorObjetivo,
        resultadoFinal: check.meta.resultadoFinal,
      },
    };
  }

  const resumen = String(parsed.resumen || '').trim();
  const sugerencias = Array.isArray(parsed.sugerencias)
    ? parsed.sugerencias.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 3)
    : [];
  if (!resumen) {
    return { ok: false, fallback: true, error: 'La IA no devolvió resumen válido.' };
  }
  return { ok: true, accion, data: { resumen, sugerencias } };
}

export async function sugerirConIA({
  accion,
  datos = {},
  fetchImpl = globalThis.fetch,
  apiKey = process.env.GEMINI_API_KEY,
  model = process.env.GEMINI_MODEL,
  timeoutMs = 12000,
} = {}) {
  if (!ACCIONES.has(accion)) {
    return { ok: false, fallback: false, error: 'Acción de IA no soportada.' };
  }
  if (!apiKey || !model) {
    return {
      ok: false,
      fallback: true,
      error: 'IA opcional desactivada (configura GEMINI_API_KEY y GEMINI_MODEL). Continúa con reglas locales.',
    };
  }
  if (typeof fetchImpl !== 'function') {
    return { ok: false, fallback: true, error: 'Fetch no disponible; continúa con reglas locales.' };
  }

  const prompt = construirPrompt(accion, datos);
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const resp = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json' },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    });

    if (!resp.ok) {
      return {
        ok: false,
        fallback: true,
        error: `IA no disponible (${resp.status}); se continúa con reglas locales.`,
      };
    }

    const body = await resp.json();
    const rawText = body?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    const parsed = JSON.parse(limpiarJson(rawText));
    return validarResultadoIA(accion, parsed, datos);
  } catch (err) {
    return {
      ok: false,
      fallback: true,
      error: `Fallback a reglas locales (${err.message}).`,
    };
  }
}
