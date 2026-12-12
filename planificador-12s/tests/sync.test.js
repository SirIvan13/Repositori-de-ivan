import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { cerrarSemana } from '../src/domain/reglas.js';
import {
  aplicarSyncYValidar,
  construirPayloadHoyDesdeEstado,
  fechaEnTimezone,
  mergeLWW,
} from '../src/domain/sync.js';
import { createApp } from '../src/server.js';

function crearTempDbPath() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p12s-sync-'));
  return path.join(dir, 'db.json');
}

test('LWW: gana el registro con updatedAt más reciente y respeta borrado lógico', () => {
  const actuales = [
    { id: 't1', fecha: '2026-12-10', titulo: 'Vieja', estado: 'pendiente', esHighlight: true, updatedAt: 200, deleted: false },
  ];
  // Entrante más viejo no pisa al actual
  const trasViejo = mergeLWW(actuales, [
    { id: 't1', fecha: '2026-12-10', titulo: 'Obsoleta', estado: 'hecha', esHighlight: true, updatedAt: 100, deleted: false },
  ]);
  assert.equal(trasViejo[0].titulo, 'Vieja');

  // Entrante más nuevo con deleted: true gana
  const trasNuevo = mergeLWW(trasViejo, [
    { id: 't1', fecha: '2026-12-10', titulo: 'Vieja', estado: 'pendiente', esHighlight: true, updatedAt: 300, deleted: true },
  ]);
  assert.equal(trasNuevo[0].deleted, true);
  assert.equal(trasNuevo[0].updatedAt, 300);
});

test('Payload de notificación se calcula desde los datos guardados', () => {
  const tz = 'America/Argentina/Buenos_Aires';
  const ahora = new Date('2026-12-10T12:00:00Z');
  const hoy = fechaEnTimezone(tz, ahora);

  const db = {
    tareas: [
      { id: 't1', fecha: hoy, titulo: 'Cerrar sync', estado: 'hecha', esHighlight: true, updatedAt: 10, deleted: false },
      { id: 't2', fecha: hoy, titulo: 'Probar móvil', estado: 'pendiente', esHighlight: false, updatedAt: 10, deleted: false },
      { id: 't3', fecha: hoy, titulo: 'Borrada', estado: 'pendiente', esHighlight: false, updatedAt: 10, deleted: true },
    ],
    habitos: [
      { id: 'h1', nombre: 'Agua', habitoPrevio: 'Botella', disparadorRutina: 'desayuno', accion: 'tomar', reglaSiEntonces: 'Si desayuno, entonces tomar', updatedAt: 10, deleted: false },
    ],
    registrosHabitos: [
      { id: 'h1_' + hoy, habitoId: 'h1', fecha: hoy, estado: 'hecho', updatedAt: 10, deleted: false },
    ],
  };

  const payload = construirPayloadHoyDesdeEstado(db, tz, ahora);
  assert.equal(payload.url, '/?vista=hoy');
  assert.equal(payload.body, 'Hoy: Cerrar sync\n2 tareas · 1 hábitos · Progreso 67%');
});

test('Servidor HTTP: rechaza sin token (401), valida RN001 (400) y sincroniza LWW', async () => {
  const dbPath = crearTempDbPath();
  const app = createApp({ dbPath, syncToken: 'secreto-test', enableScheduler: false });
  const server = app.listen(0);
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1) Sin token -> 401
    const r401Get = await fetch(`${baseUrl}/api/state`);
    assert.equal(r401Get.status, 401);

    const r401Post = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ tareas: [] }),
    });
    assert.equal(r401Post.status, 401);

    const headers = {
      'Content-Type': 'application/json',
      Authorization: 'Bearer secreto-test',
    };

    // 2) Sync válido con 3 tareas
    const tareas3 = [1, 2, 3].map((i) => ({
      id: `t${i}`,
      fecha: '2026-12-10',
      titulo: `Tarea ${i}`,
      estado: 'pendiente',
      esHighlight: i === 1,
      updatedAt: 1000,
      deleted: false,
    }));

    const rOk = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ tareas: tareas3 }),
    });
    assert.equal(rOk.status, 200);

    // 3) Rechazo de 4ª tarea activa en el servidor (RN001 -> 400)
    const r400 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tareas: [
          {
            id: 't4',
            fecha: '2026-12-10',
            titulo: 'Tarea 4',
            estado: 'pendiente',
            esHighlight: false,
            updatedAt: 2000,
            deleted: false,
          },
        ],
      }),
    });
    assert.equal(r400.status, 400);
    const errBody = await r400.json();
    assert.equal(errBody.codigo, 'LIMITE_TAREAS');

    // 4) GET /api/state?since=500 devuelve las 3 tareas guardadas
    const rState = await fetch(`${baseUrl}/api/state?since=500`, { headers });
    assert.equal(rState.status, 200);
    const stateBody = await rState.json();
    assert.equal(stateBody.tareas.length, 3);

    // 5) Metas V3: LWW (trimestres 1, 2, 3) y rechazo de 2ª meta activa en el mismo trimestre (RN003 -> 400)
    const metas3 = [1, 2, 3].map((i) => ({
      id: `m${i}`,
      titulo: `Meta ${i}`,
      metricaNombre: 'capítulos',
      valorActual: 1,
      valorObjetivo: 10,
      fechaFin: `2027-0${i * 3}-15`,
      trimestre: i,
      activa: true,
      updatedAt: 1000,
      deleted: false,
    }));
    const rMetasOk = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ metas: metas3 }),
    });
    assert.equal(rMetasOk.status, 200);

    // LWW: actualización más reciente gana; más vieja se ignora
    const rMetaLww = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        metas: [
          { ...metas3[0], valorActual: 5, updatedAt: 2000 },
          { ...metas3[1], valorActual: 99, updatedAt: 500 },
        ],
      }),
    });
    assert.equal(rMetaLww.status, 200);
    const lwwBody = await rMetaLww.json();
    assert.equal(lwwBody.metas.find((m) => m.id === 'm1').valorActual, 5);
    assert.equal(lwwBody.metas.find((m) => m.id === 'm2').valorActual, 1);

    // 2ª meta activa en trimestre 1 -> 400 LIMITE_METAS
    const rMeta400 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        metas: [{
          id: 'm4',
          titulo: 'Meta duplicada T1',
          metricaNombre: 'horas',
          valorActual: 0,
          valorObjetivo: 20,
          fechaFin: '2027-03-25',
          trimestre: 1,
          activa: true,
          updatedAt: 3000,
          deleted: false,
        }],
      }),
    });
    assert.equal(rMeta400.status, 400);
    const errMeta = await rMeta400.json();
    assert.equal(errMeta.codigo, 'LIMITE_METAS');

    // 6) Entidades V3: sync LWW + borrado lógico + rechazo 4º PasoRuta en misma semana (RN003)
    const rV3Ok = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        planesAnuales: [{ id: 'pa1', anio: 2027, mision: 'Crecer', evaluacionAreas: { trabajo: 7 }, updatedAt: 1000, deleted: false }],
        pasosRuta: [1, 2, 3].map((i) => ({
          id: `p${i}`, metaId: 'm1', semana: 3, titulo: `Paso ${i}`, cantidadObjetivo: 5, unidad: 'CV', estado: 'pendiente', updatedAt: 1000, deleted: false,
        })),
        registrosDias: [{ id: '2026-12-10', fecha: '2026-12-10', estado: 'tmv', diaDificil: true, updatedAt: 1000, deleted: false }],
        inbox: [{ id: 'i1', texto: 'Revisar apuntes', procesado: false, updatedAt: 1000, deleted: false }],
        historialAjustes: [{ id: 'h1', fecha: '2026-12-10', tipo: 'activar_tmv', detalle: 'Día difícil', updatedAt: 1000, deleted: false }],
      }),
    });
    assert.equal(rV3Ok.status, 200);
    const v3Body = await rV3Ok.json();
    assert.equal(v3Body.planesAnuales.length, 1);
    assert.equal(v3Body.pasosRuta.length, 3);
    assert.equal(v3Body.inbox.length, 1);

    // 4º PasoRuta activo en misma semana/meta -> 400 LIMITE_ACCIONES_SEMANA
    const rPaso400 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        pasosRuta: [{
          id: 'p4', metaId: 'm1', semana: 3, titulo: 'Paso 4', cantidadObjetivo: 1, estado: 'pendiente', updatedAt: 2000, deleted: false,
        }],
      }),
    });
    assert.equal(rPaso400.status, 400);
    const errPaso = await rPaso400.json();
    assert.equal(errPaso.codigo, 'LIMITE_ACCIONES_SEMANA');

    // Borrado lógico de inbox
    const rDelInbox = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        inbox: [{ id: 'i1', texto: 'Revisar apuntes', procesado: true, updatedAt: 2000, deleted: true }],
      }),
    });
    assert.equal(rDelInbox.status, 200);
    const delBody = await rDelInbox.json();
    assert.equal(delBody.inbox[0].deleted, true);

    // V3.1: servidor rechaza > 5 submetas en tarea y permite PasoRuta tipo evento sin semana
    const rSub6 = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tareas: [{
          id: 't_sub',
          fecha: '2026-12-11',
          titulo: 'Con muchas submetas',
          estado: 'pendiente',
          esHighlight: true,
          submetas: [1, 2, 3, 4, 5, 6].map((n) => ({ titulo: `S${n}`, hecha: false })),
          updatedAt: 3000,
          deleted: false,
        }],
      }),
    });
    assert.equal(rSub6.status, 400);
    assert.equal((await rSub6.json()).codigo, 'SUBMETAS_INVALIDAS');

    const rEvento = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        pasosRuta: [{
          id: 'ev1',
          metaId: 'm1',
          tipo: 'evento',
          semana: null,
          titulo: 'Entrevista técnica',
          cantidadObjetivo: 2,
          submetas: [{ titulo: 'Explicar proyecto', hecha: false }],
          estado: 'pendiente',
          updatedAt: 3000,
          deleted: false,
        }],
      }),
    });
    assert.equal(rEvento.status, 200);

    // Fase 7: Inbox procesado + cierre semanal sincronizados vía LWW
    const cierreRes = cerrarSemana({
      semanaInicio: '2026-12-07',
      tareasSemana: [
        { id: 'ts1', titulo: 'CV', estado: 'hecha', deleted: false },
        { id: 'ts2', titulo: 'Mail', estado: 'pendiente', deleted: false },
      ],
      habitosRegistrosSemana: [{ id: 'rh1', estado: 'hecho', deleted: false }],
      obstaculoPrincipal: 'Falta de foco a la tarde',
    });
    const rCierreInbox = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        inbox: [{ id: 'i2', texto: 'Llamar mentor', procesado: true, destino: 'semana', updatedAt: 4000, deleted: false }],
        cierresSemanales: [{ ...cierreRes.cierre, updatedAt: 4000, deleted: false }],
      }),
    });
    assert.equal(rCierreInbox.status, 200);
    const bodyCierre = await rCierreInbox.json();
    assert.equal(bodyCierre.inbox.find((x) => x.id === 'i2').procesado, true);
    assert.equal(bodyCierre.cierresSemanales.length, 1);
    assert.equal(bodyCierre.cierresSemanales[0].cumplimientoPct, 67);

    // Bloque A: cantidad >= 1 en tarea, unidadesRegistradas en paso y PlanAnual.inicio
    const rCantidadBad = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        tareas: [{ id: 'tc_bad', fecha: '2027-01-10', titulo: 'Bad', cantidad: 0, estado: 'pendiente', updatedAt: 5000, deleted: false }],
      }),
    });
    assert.equal(rCantidadBad.status, 400);
    assert.equal((await rCantidadBad.json()).codigo, 'CANTIDAD_INVALIDA');

    const rCantOk = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        planesAnuales: [{ id: 'pa_init', anio: 2027, inicio: { anio: 2027, trimestre: 1 }, mision: 'Ok', updatedAt: 5000, deleted: false }],
        tareas: [{ id: 'tc_ok', fecha: '2027-01-10', titulo: 'Enviar 4 CV', cantidad: 4, estado: 'hecha', pasoId: 'p1', metaId: 'm1', updatedAt: 5000, deleted: false }],
        pasosRuta: [{ id: 'p1', metaId: 'm1', semana: 3, titulo: 'Paso 1', cantidadObjetivo: 10, unidadesRegistradas: 2, estado: 'pendiente', updatedAt: 5000, deleted: false }],
      }),
    });
    assert.equal(rCantOk.status, 200);
    const bodyCant = await rCantOk.json();
    assert.equal(bodyCant.tareas.find((t) => t.id === 'tc_ok').cantidad, 4);
    assert.equal(bodyCant.pasosRuta.find((p) => p.id === 'p1').unidadesRegistradas, 2);

    // Fase 13.2: configNotificaciones, RegistroDia nocturno, POST /api/habitos/:id/posponer y /hecho
    const rHabSync = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        habitos: [{
          id: 'h_sw',
          nombre: 'Leer 10 páginas',
          habitoPrevio: 'Dejar libro en mesa',
          disparadorRutina: 'termino de cenar',
          accion: 'leo 10 páginas',
          horaRecordatorio: '21:30',
          diasCumplidosTotal: 4,
          updatedAt: 6000,
          deleted: false,
        }],
        configNotificaciones: [{
          id: 'default',
          bloqueRoca: { activo: true, hora: '09:00' },
          horaCorte: { activo: true, hora: '20:00' },
          domingo: { activo: true, hora: '18:30' },
          updatedAt: 6000,
          deleted: false,
        }],
        registrosDias: [{
          id: '2027-01-10',
          fecha: '2027-01-10',
          estado: 'cumplido',
          animo: 4,
          energia: 3,
          ritualNocturno: ['lectura', 'meditar'],
          preparadoManana: [{ texto: 'Dejar CV abierto', hecho: true }],
          bloquesFoco: [{ id: 'f1', inicio: 1000, duracionMin: 25, estado: 'completado', tanda: 1 }],
          updatedAt: 6000,
          deleted: false,
        }],
      }),
    });
    assert.equal(rHabSync.status, 200);
    assert.equal((await rHabSync.json()).configNotificaciones[0].bloqueRoca.hora, '09:00');

    const rPos401 = await fetch(`${baseUrl}/api/habitos/h_sw/posponer`, { method: 'POST' });
    assert.equal(rPos401.status, 401);

    const rPosOk = await fetch(`${baseUrl}/api/habitos/h_sw/posponer`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ minutos: 15 }),
    });
    assert.equal(rPosOk.status, 200);
    const bodyPos = await rPosOk.json();
    assert.ok(bodyPos.pospuestoHasta > Date.now());

    const rHechoOk = await fetch(`${baseUrl}/api/habitos/h_sw/hecho`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ fecha: '2027-01-11' }),
    });
    assert.equal(rHechoOk.status, 200);
    const bodyHecho = await rHechoOk.json();
    assert.equal(bodyHecho.habito.diasCumplidosTotal, 5);
    assert.equal(bodyHecho.habito.pospuestoHasta, null);
  } finally {
    server.close();
    fs.rmSync(path.dirname(dbPath), { recursive: true, force: true });
  }
});

test('Payload de notificación miércoles y domingo desde estado guardado', () => {
  const tz = 'America/Argentina/Buenos_Aires';
  const miercoles = new Date('2026-12-09T12:00:00Z');
  const domingo = new Date('2026-12-06T12:00:00Z');
  const pMiercoles = construirPayloadHoyDesdeEstado({ tareas: [], habitos: [], registrosHabitos: [] }, tz, miercoles);
  const pDomingo = construirPayloadHoyDesdeEstado({ tareas: [], habitos: [], registrosHabitos: [] }, tz, domingo);
  assert.match(pMiercoles.body, /^Checkpoint de mitad de semana\n/);
  assert.match(pDomingo.body, /^Es hora de planificar la semana\n/);
});

test('Fase 17 (V4 HTTP): persistencia local sin SYNC_TOKEN en 127.0.0.1 y validaciones timeBlocks / meta-como-hábito', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p12s-v4-local-'));
  const dbPath = path.join(dir, 'db.json');
  const app = createApp({ dbPath, syncToken: '', enableScheduler: false });
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health indica requiereToken: false en modo local
    const rHealth = await fetch(`${baseUrl}/api/health`);
    assert.equal(rHealth.status, 200);
    assert.equal((await rHealth.json()).requiereToken, false);

    // 2. GET /api/state y POST /api/sync sin Authorization funcionan en localhost
    const rState0 = await fetch(`${baseUrl}/api/state`);
    assert.equal(rState0.status, 200);

    const now = Date.now();
    const rSyncOk = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planesAnuales: [{
          id: 'plan_2027',
          anio: 2027,
          mision: 'Avanzar con foco',
          timeBlocks: [{
            id: 'tb_m',
            titulo: 'Mañana',
            diasSemana: [1, 2, 3, 4, 5],
            horaInicio: '09:00',
            horaFin: '11:00',
            duracionPomodoroMin: 25,
          }],
          armando: false,
          updatedAt: now,
          deleted: false,
        }],
        metas: [{
          id: 'm_q1',
          titulo: 'Conseguir trabajo estable',
          metricaNombre: 'Checkpoints cumplidos',
          valorActual: 0,
          valorObjetivo: 5,
          fechaFin: '2027-03-31',
          trimestre: 1,
          anio: 2027,
          activa: true,
          updatedAt: now,
          deleted: false,
        }],
        pasosRuta: [
          { id: 'ck1', metaId: 'm_q1', tipo: 'checkpoint', orden: 1, titulo: 'Armar CV', estado: 'pendiente', updatedAt: now, deleted: false },
          { id: 'ck2', metaId: 'm_q1', tipo: 'checkpoint', orden: 2, titulo: 'Enviar CVs', estado: 'pendiente', updatedAt: now, deleted: false },
          { id: 'ck3', metaId: 'm_q1', tipo: 'checkpoint', orden: 3, titulo: 'Ir a entrevistas', estado: 'pendiente', updatedAt: now, deleted: false },
          { id: 'ck4', metaId: 'm_q1', tipo: 'checkpoint', orden: 4, titulo: 'Que me acepten', estado: 'pendiente', updatedAt: now, deleted: false },
        ],
      }),
    });
    assert.equal(rSyncOk.status, 200);
    const bodySync = await rSyncOk.json();
    assert.equal(bodySync.planesAnuales[0].timeBlocks.length, 1);
    assert.equal(bodySync.pasosRuta.length, 4);

    // 3. Rechaza crear MetaTrimestral como hábito (400 HABITO_DUPLICA_META)
    const rHabDup = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        habitos: [{
          id: 'h_dup',
          nombre: 'Conseguir trabajo estable',
          habitoPrevio: 'Abrir PC',
          disparadorRutina: 'termino desayuno',
          accion: 'Mandar CV',
          updatedAt: now + 10,
          deleted: false,
        }],
      }),
    });
    assert.equal(rHabDup.status, 400);
    assert.equal((await rHabDup.json()).codigo, 'HABITO_DUPLICA_META');

    // 4. Rechaza timeBlock inválido (400 TIMEBLOCK_INVALIDO)
    const rTbBad = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        planesAnuales: [{
          id: 'plan_2027',
          anio: 2027,
          timeBlocks: [{ titulo: 'Mal', diasSemana: [1], horaInicio: '18:00', horaFin: '12:00' }],
          updatedAt: now + 20,
          deleted: false,
        }],
      }),
    });
    assert.equal(rTbBad.status, 400);
    assert.equal((await rTbBad.json()).codigo, 'TIMEBLOCK_INVALIDO');
  } finally {
    server.close();
  }

  // 5. Verificar persistencia real en disco al reiniciar otra instancia sobre el mismo dbPath
  const app2 = createApp({ dbPath, syncToken: '', enableScheduler: false });
  const srv2 = app2.listen(0);
  await new Promise((resolve) => srv2.once('listening', resolve));
  try {
    const rPersisted = await fetch(`http://127.0.0.1:${srv2.address().port}/api/state`);
    assert.equal(rPersisted.status, 200);
    const dataP = await rPersisted.json();
    assert.equal(dataP.planesAnuales.length, 1);
    assert.equal(dataP.planesAnuales[0].armando, false);
    assert.equal(dataP.pasosRuta.length, 4);
  } finally {
    srv2.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
