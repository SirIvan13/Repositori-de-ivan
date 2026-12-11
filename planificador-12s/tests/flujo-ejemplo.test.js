import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  agendarEventoPaso,
  agregarTareaDiaria,
  aplicarPropuestaAdaptativa,
  cerrarSemana,
  crearHabito,
  estadoDia,
  estadoPlan,
  evaluarAdaptacion,
  progresoAnio,
  progresoMeta,
  progresoPaso,
  rachaFlexible,
  validarMeta12S,
  validarPasoRuta,
} from '../src/domain/reglas.js';
import { createApp } from '../src/server.js';

test('Flujo completo ejemplo: Trabajo estable (CV + Entrevista + Día Difícil + Cascada + Sync HTTP)', async () => {
  const now = 1796560000000;
  const planAnual = {
    id: 'plan_2027',
    anio: 2027,
    mision: 'Construir carrera técnica y salud sostenible',
    areas: ['trabajo', 'salud', 'relaciones', 'crecimiento'],
    evaluacionAreas: { trabajo: 5, salud: 7, relaciones: 8, crecimiento: 6 },
    armando: false,
    updatedAt: now,
    deleted: false,
  };

  // Q1..Q4 Metas (Q1 con resultadoFinal + métrica anticipada)
  const metas = [];
  const q1Res = validarMeta12S(metas, {
    id: 'm_q1',
    titulo: 'Enviar 40 CV segmentados',
    resultadoFinal: 'Conseguir trabajo estable',
    metricaNombre: 'CV enviados',
    valorActual: 15,
    valorObjetivo: 40,
    fechaFin: '2027-03-31',
    trimestre: 1,
    porques: ['Estabilidad financiera', 'Crecer en equipo de ingeniería'],
  });
  assert.equal(q1Res.ok, true);
  metas.push({ ...q1Res.meta, updatedAt: now, deleted: false });

  for (const [q, fecha, tit, hitos] of [
    [2, '2027-06-30', 'Consolidar onboarding', ['Mes 1: mapa técnico', 'Mes 2: primer entrega']],
    [3, '2027-09-30', 'Certificar arquitectura', ['Mes 1: módulo base']],
    [4, '2027-12-31', 'Liderar proyecto interno', ['Mes 1: propuesta']],
  ]) {
    const r = validarMeta12S(metas, {
      id: `m_q${q}`,
      titulo: tit,
      metricaNombre: 'hitos completados',
      valorActual: 0,
      valorObjetivo: 3,
      fechaFin: fecha,
      trimestre: q,
      hitos: hitos.map((h) => ({ titulo: h, completado: false })),
    });
    assert.equal(r.ok, true);
    metas.push({ ...r.meta, updatedAt: now, deleted: false });
  }

  // Hábito TMV vinculado a Q2 (sin consumir acciones semanales)
  const habTmvRes = crearHabito({
    id: 'hab_ingles',
    nombre: 'Práctica técnica diaria',
    habitoPrevio: 'Dejar auriculares sobre el escritorio',
    disparadorRutina: 'Si termino el café de la mañana',
    accion: 'Leer 15 minutos de documentación',
    versionMinima: 'Leer 2 párrafos',
    metaId: 'm_q2',
  });
  assert.equal(habTmvRes.ok, true);
  const habitoSync = { ...habTmvRes.habito, updatedAt: now, deleted: false };
  delete habitoSync.estadoHoy;

  // Ruta Q1: S1..S5 + Evento Entrevista con 4 submetas planas
  const pasos = [];
  for (const [id, sem, tit, cant, uni, varTxt] of [
    ['p_s1', 1, 'Armar CV base', 1, 'CV', 'general'],
    ['p_s2', 2, '5 CV web', 5, 'CV', 'web'],
    ['p_s3', 3, '10 CV web', 10, 'CV', 'web'],
    ['p_s4', 4, '3 CV presenciales + 5 web', 8, 'CV', 'híbrido'],
    ['p_s5', 5, '3 CV presenciales + 10 web', 13, 'CV', 'híbrido'],
  ]) {
    const pr = validarPasoRuta(pasos, {
      id,
      metaId: 'm_q1',
      tipo: 'semanal',
      semana: sem,
      titulo: tit,
      cantidadObjetivo: cant,
      unidad: uni,
      variante: varTxt,
    });
    assert.equal(pr.ok, true);
    pasos.push({ ...pr.paso, updatedAt: now, deleted: false });
  }

  const evRes = validarPasoRuta(pasos, {
    id: 'p_entrevista',
    metaId: 'm_q1',
    tipo: 'evento',
    titulo: 'Entrevista',
    cantidadObjetivo: 3,
    unidad: 'entrevistas',
    submetas: [
      { titulo: 'Aprender algo de la empresa', hecha: false },
      { titulo: 'Explicar un proyecto', hecha: false },
      { titulo: 'Defender un punto', hecha: false },
      { titulo: 'Probar otra actitud', hecha: false },
    ],
  });
  assert.equal(evRes.ok, true);
  const pasoEntrevista = { ...evRes.paso, updatedAt: now, deleted: false };
  pasos.push(pasoEntrevista);

  // Agendar evento Entrevista en un día concreto (RN001) y verificar copia de submetas
  const fechaDia = '2027-01-20';
  const t1 = agregarTareaDiaria([], { titulo: 'Enviar 2 CV web', pasoId: 'p_s3', metaId: 'm_q1', esHighlight: true });
  assert.equal(t1.ok, true);
  const tarea1 = { ...t1.tarea, fecha: fechaDia, estado: 'hecha', updatedAt: now, deleted: false };

  const agRes = agendarEventoPaso({
    paso: pasoEntrevista,
    fecha: fechaDia,
    tareasExistentes: [tarea1],
  });
  assert.equal(agRes.ok, true);
  assert.equal(agRes.tarea.submetas.length, 4);
  const tareaEntrevista = { ...agRes.tarea, estado: 'hecha', updatedAt: now, deleted: false };

  assert.equal(progresoPaso(pasoEntrevista, [tarea1, tareaEntrevista]).hechas, 1);

  // Día difícil (TMV) + racha flexible (con 1 día de gracia)
  const regTmv = estadoDia({
    fecha: fechaDia,
    hoy: fechaDia,
    tareasDia: [tarea1],
    habitosDia: [{ ...habitoSync, estadoHoy: 'hecho' }],
    registroDia: { diaDificil: true },
  });
  assert.equal(regTmv, 'tmv');

  const racha = rachaFlexible([
    { fecha: '2027-01-18', estado: 'cumplido' },
    { fecha: '2027-01-19', estado: 'fallado' },
    { fecha: '2027-01-20', estado: regTmv },
  ]);
  assert.equal(racha.rachaActual, 2);
  assert.deepEqual(racha.diasFallados, ['2027-01-19']);

  // Cierre semanal + motor adaptativo + cascada
  const cierre = cerrarSemana({
    semanaInicio: '2027-01-18',
    tareasSemana: [tarea1, tareaEntrevista],
    habitosRegistrosSemana: [{ id: 'rh1', estado: 'hecho', deleted: false }],
    obstaculoPrincipal: 'Coordinar horarios',
  });
  assert.equal(cierre.cierre.cumplimientoPct, 100);

  const props = evaluarAdaptacion({
    hoyFecha: fechaDia,
    diaSemana: 3, // miércoles
    diaDelMes: 20,
    semanaActual: 3,
    progresoSemanaActual: 10,
    pasos,
    cierresSemanales: [],
  });
  const propCasc = props.find((p) => p.tipo === 'mover_pasos_cascada');
  assert.ok(propCasc);
  const cascApp = aplicarPropuestaAdaptativa({
    propuesta: propCasc,
    pasos,
    metaId: 'm_q1',
    semanaActual: 3,
    hoyFecha: fechaDia,
  });
  assert.equal(cascApp.pasos.find((p) => p.id === 'p_s5').semana, 6);
  assert.equal(cascApp.historial.tipo, 'aceptada:mover_pasos_cascada');

  // Progreso encadenado Q1 y Año
  assert.ok(progresoMeta(metas[0], cascApp.pasos, [tarea1, tareaEntrevista]).porcentaje > 0);
  assert.equal(progresoAnio(metas, cascApp.pasos, [tarea1, tareaEntrevista]).porTrimestre.length, 4);
  assert.equal(
    estadoPlan({ planAnual, metas, cierresSemanales: [{ ...cierre.cierre }], semanaInicioActual: '2027-01-18' }),
    'vista'
  );

  // Round-trip HTTP /api/sync + /api/state
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'p12s-flujo-'));
  const dbPath = path.join(dir, 'db.json');
  const app = createApp({ dbPath, syncToken: 'flujo-tok', enableScheduler: false });
  const srv = app.listen(0);
  await new Promise((r) => srv.once('listening', r));
  const baseUrl = `http://127.0.0.1:${srv.address().port}`;
  const headers = { 'Content-Type': 'application/json', Authorization: 'Bearer flujo-tok' };

  try {
    const rSync = await fetch(`${baseUrl}/api/sync`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        planesAnuales: [planAnual],
        metas,
        habitos: [habitoSync],
        pasosRuta: cascApp.pasos.map((p) => ({ ...p, updatedAt: now + 100 })),
        tareas: [tarea1, tareaEntrevista],
        registrosDias: [{ id: fechaDia, fecha: fechaDia, estado: regTmv, diaDificil: true, updatedAt: now, deleted: false }],
        cierresSemanales: [{ ...cierre.cierre, updatedAt: now, deleted: false }],
        historialAjustes: [cascApp.historial],
      }),
    });
    assert.equal(rSync.status, 200);

    const rState = await fetch(`${baseUrl}/api/state`, { headers: { Authorization: 'Bearer flujo-tok' } });
    assert.equal(rState.status, 200);
    const body = await rState.json();
    assert.equal(body.planesAnuales[0].anio, 2027);
    assert.equal(body.metas.length, 4);
    assert.equal(body.pasosRuta.find((p) => p.id === 'p_s5').semana, 6);
    assert.equal(body.tareas.find((t) => t.id === tareaEntrevista.id).submetas.length, 4);
    assert.equal(body.cierresSemanales.length, 1);
    assert.equal(body.historialAjustes.length, 1);
  } finally {
    srv.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
