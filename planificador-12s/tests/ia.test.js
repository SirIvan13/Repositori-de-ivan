import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { sugerirConIA } from '../src/ia.js';
import { createApp } from '../src/server.js';

function fakeGeminiResponse(jsonObj, status = 200) {
  return async () => ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => ({
      candidates: [{ content: { parts: [{ text: JSON.stringify(jsonObj) }] } }],
    }),
  });
}

test('Fase 9 (IA): fallback limpio cuando falta API key o modelo o hay error de red', async () => {
  const sinClave = await sugerirConIA({
    accion: 'reformular_smart',
    datos: { titulo: 'Conseguir trabajo' },
    apiKey: '',
    model: '',
  });
  assert.equal(sinClave.ok, false);
  assert.equal(sinClave.fallback, true);

  const falloRed = await sugerirConIA({
    accion: 'resumen_checkpoint',
    datos: { semana: 3, progresoSemanaActual: 40 },
    apiKey: 'fake-key',
    model: 'fake-model',
    fetchImpl: async () => {
      throw new Error('ECONNREFUSED');
    },
  });
  assert.equal(falloRed.ok, false);
  assert.equal(falloRed.fallback, true);
});

test('Fase 9 (IA): valida sugerir_ruta y reformular_smart con reglas puras y rechaza violaciones (S13 / >5 submetas)', async () => {
  const okRuta = await sugerirConIA({
    accion: 'sugerir_ruta',
    datos: { metaId: 'm1', titulo: 'Enviar 40 CV', metricaNombre: 'CV enviados', valorObjetivo: 40 },
    apiKey: 'fake-key',
    model: 'fake-model',
    fetchImpl: fakeGeminiResponse({
      pasos: [
        { semana: 1, tipo: 'semanal', titulo: 'Armar CV', cantidadObjetivo: 1, unidad: 'CV' },
        {
          tipo: 'evento',
          titulo: 'Entrevista',
          cantidadObjetivo: 2,
          unidad: 'entrevistas',
          submetas: [{ titulo: 'Explicar un proyecto' }],
        },
      ],
    }),
  });
  assert.equal(okRuta.ok, true);
  assert.equal(okRuta.data.pasos.length, 2);

  // Rechaza semana 13 devuelta por IA
  const s13 = await sugerirConIA({
    accion: 'sugerir_ruta',
    datos: { metaId: 'm1' },
    apiKey: 'fake-key',
    model: 'fake-model',
    fetchImpl: fakeGeminiResponse({
      pasos: [{ semana: 13, tipo: 'semanal', titulo: 'Invade S13', cantidadObjetivo: 1 }],
    }),
  });
  assert.equal(s13.ok, false);
  assert.equal(s13.fallback, true);

  // Rechaza > 5 submetas devueltas por IA
  const sub6 = await sugerirConIA({
    accion: 'sugerir_ruta',
    datos: { metaId: 'm1' },
    apiKey: 'fake-key',
    model: 'fake-model',
    fetchImpl: fakeGeminiResponse({
      pasos: [{
        tipo: 'evento',
        titulo: 'Entrevista',
        cantidadObjetivo: 1,
        submetas: [1, 2, 3, 4, 5, 6].map((n) => ({ titulo: `S${n}` })),
      }],
    }),
  });
  assert.equal(sub6.ok, false);
  assert.equal(sub6.fallback, true);
});

test('Fase 9 (IA HTTP): /api/ia/sugerir exige SYNC_TOKEN (401) y valida reformular_smart con fetch simulado', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p12s-ia-'));
  const dbPath = path.join(dir, 'db.json');
  const prevKey = process.env.GEMINI_API_KEY;
  const prevModel = process.env.GEMINI_MODEL;
  process.env.GEMINI_API_KEY = 'fake-test-key';
  process.env.GEMINI_MODEL = 'fake-test-model';

  const app = createApp({
    dbPath,
    syncToken: 'ia-tok',
    enableScheduler: false,
    fetchImpl: fakeGeminiResponse({
      titulo: 'Enviar 50 CV segmentados',
      metricaNombre: 'CV enviados',
      valorObjetivo: 50,
      resultadoFinal: 'Conseguir trabajo estable',
    }),
  });
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;

  try {
    const r401 = await fetch(`${baseUrl}/api/ia/sugerir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accion: 'reformular_smart', datos: { titulo: 'Trabajo' } }),
    });
    assert.equal(r401.status, 401);

    const rOk = await fetch(`${baseUrl}/api/ia/sugerir`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ia-tok' },
      body: JSON.stringify({ accion: 'reformular_smart', datos: { titulo: 'Conseguir trabajo' } }),
    });
    assert.equal(rOk.status, 200);
    const body = await rOk.json();
    assert.equal(body.ok, true);
    assert.equal(body.data.metricaNombre, 'CV enviados');
    assert.equal(body.data.valorObjetivo, 50);
  } finally {
    if (prevKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = prevKey;
    if (prevModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = prevModel;
    srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
