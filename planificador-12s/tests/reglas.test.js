import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarTareaDiaria,
  calcularCumplimiento,
  calcularSemanaActualMeta,
  crearHabito,
  debeDispararNotificacion,
  estadoDia,
  estadoPlan,
  evaluarAdaptacion,
  formatearPayloadNotificacionDiaria,
  moverPaso,
  moverTareaANoHacer,
  obtenerTareasActivas,
  progresoAnio,
  progresoMes,
  progresoMeta,
  progresoPaso,
  progresoSemana,
  rachaFlexible,
  validarMeta12S,
  validarPasoRuta,
} from '../src/domain/reglas.js';

test('RN005: calcula cumplimiento combinado con desglose', () => {
  const res = calcularCumplimiento({
    tareasHechas: 7,
    tareasPlanificadas: 10,
    habitosHechos: 17,
    habitosPlanificados: 20,
  });
  assert.equal(res.porcentaje, 80);
  assert.equal(res.texto, '80% (tareas 7/10 · hábitos 17/20)');
});

test('RN005: tareas en no_hacer no cuentan como planificadas', () => {
  const tareas = [
    { id: '1', titulo: 'A', estado: 'hecha', esHighlight: true },
    { id: '2', titulo: 'B', estado: 'pendiente', esHighlight: false },
    { id: '3', titulo: 'C', estado: 'no_hacer', esHighlight: false },
  ];
  const habitos = [{ id: 'h1', estadoHoy: 'hecho' }];
  const res = calcularCumplimiento({ tareas, habitos });
  assert.equal(res.tareasPlanificadas, 2);
  assert.equal(res.tareasHechas, 1);
  assert.equal(res.habitosPlanificados, 1);
  assert.equal(res.habitosHechos, 1);
  assert.equal(res.porcentaje, 67);
  assert.equal(res.texto, '67% (tareas 1/2 · hábitos 1/1)');
});

test('RN005: si el total planificado es 0 devuelve "sin datos"', () => {
  const res = calcularCumplimiento({
    tareas: [{ id: '1', titulo: 'Descartada', estado: 'no_hacer', esHighlight: false }],
    habitos: [],
  });
  assert.equal(res.porcentaje, null);
  assert.equal(res.texto, 'sin datos');
});

test('RN002: si el Highlight se mueve a no_hacer, el día queda sin Highlight (no reasigna automáticamente)', () => {
  const tareas = [
    { id: '1', titulo: 'Principal', estado: 'pendiente', esHighlight: true },
    { id: '2', titulo: 'Secundaria', estado: 'pendiente', esHighlight: false },
  ];
  const { tareas: actualizadas } = moverTareaANoHacer(tareas, '1');
  assert.equal(actualizadas.find((t) => t.id === '1').estado, 'no_hacer');
  assert.equal(actualizadas.some((t) => t.esHighlight), false);
});

test('RN001: límite máximo de 3 tareas activas (no_hacer no consume cupo)', () => {
  let tareas = [];
  for (let i = 1; i <= 3; i++) {
    const r = agregarTareaDiaria(tareas, { id: String(i), titulo: `T${i}` });
    assert.equal(r.ok, true);
    tareas = r.tareas;
  }
  const cuarta = agregarTareaDiaria(tareas, { id: '4', titulo: 'T4' });
  assert.equal(cuarta.ok, false);
  assert.equal(cuarta.codigo, 'LIMITE_TAREAS');

  const enNoHacer = agregarTareaDiaria(tareas, { id: '4', titulo: 'T4', forzarNoHacer: true });
  assert.equal(enNoHacer.ok, true);
  assert.equal(obtenerTareasActivas(enNoHacer.tareas).length, 3);
});

test('RN004: hábito exige hábito previo y rutina real (rechaza hora o notificación)', () => {
  const maloHora = crearHabito({
    nombre: 'Agua',
    habitoPrevio: 'Dejar botella en mesa',
    disparadorRutina: '08:00',
    accion: 'tomar un vaso',
  });
  assert.equal(maloHora.ok, false);

  const maloNotif = crearHabito({
    nombre: 'Agua',
    habitoPrevio: 'Dejar botella en mesa',
    disparadorRutina: 'cuando llegue la notificación',
    accion: 'tomar un vaso',
  });
  assert.equal(maloNotif.ok, false);

  const bueno = crearHabito({
    nombre: 'Tomar agua',
    habitoPrevio: 'Dejar botella preparada en la mesa',
    disparadorRutina: 'termino de desayunar',
    accion: 'tomo un vaso de agua',
  });
  assert.equal(bueno.ok, true);
  assert.equal(bueno.habito.reglaSiEntonces, 'Si termino de desayunar, entonces tomo un vaso de agua');
});

test('RN007: payload de notificación abre /?vista=hoy, sin botones y sin Si–Entonces', () => {
  const cumplimiento = calcularCumplimiento({
    tareasHechas: 1,
    tareasPlanificadas: 3,
    habitosHechos: 1,
    habitosPlanificados: 2,
  });
  const payload = formatearPayloadNotificacionDiaria({
    highlight: 'Terminar módulo de sync',
    cantidadTareas: 3,
    cantidadHabitos: 2,
    cumplimiento,
  });
  assert.equal(payload.url, '/?vista=hoy');
  assert.equal(
    payload.body,
    'Hoy: Terminar módulo de sync\n3 tareas · 2 hábitos · Progreso 40%'
  );
  assert.equal('actions' in payload, false);
});

test('RN007: scheduler dispara solo 1 vez por día a la hora configurada', () => {
  const fechaPrueba = new Date('2026-12-10T11:30:00Z'); // 08:30 en America/Argentina/Buenos_Aires (-03:00)
  const primerCheck = debeDispararNotificacion(
    { horaDiaria: '08:30', timezone: 'America/Argentina/Buenos_Aires', ultimoEnvioFecha: null },
    fechaPrueba
  );
  assert.equal(primerCheck.enviar, true);
  assert.equal(primerCheck.fechaHoy, '2026-12-10');

  const segundoCheckMismoDia = debeDispararNotificacion(
    { horaDiaria: '08:30', timezone: 'America/Argentina/Buenos_Aires', ultimoEnvioFecha: '2026-12-10' },
    fechaPrueba
  );
  assert.equal(segundoCheckMismoDia.enviar, false);
});

test('RN003 (V3): rechaza meta sin métrica, 2ª meta en mismo trimestre y 4ª acción semanal', () => {
  const sinMetrica = validarMeta12S([], {
    titulo: 'Aprobar finales',
    metricaNombre: '',
    valorObjetivo: 3,
    fechaFin: '2027-03-04',
  });
  assert.equal(sinMetrica.ok, false);
  assert.equal(sinMetrica.codigo, 'META_INVALIDA');

  const sinObjetivo = validarMeta12S([], {
    titulo: 'Aprobar finales',
    metricaNombre: 'finales',
    valorObjetivo: 0,
    fechaFin: '2027-03-04',
  });
  assert.equal(sinObjetivo.ok, false);

  const existentes = [1, 2, 3].map((i) => ({
    id: `m${i}`,
    titulo: `Meta T${i}`,
    metricaNombre: 'unidades',
    valorActual: 0,
    valorObjetivo: 5,
    fechaFin: `2027-0${i * 3}-15`,
    trimestre: i,
    activa: true,
    deleted: false,
  }));

  // 2ª meta en el trimestre 1 debe rechazarse
  const dupTrim = validarMeta12S(existentes, {
    titulo: 'Otra en T1',
    metricaNombre: 'unidades',
    valorObjetivo: 5,
    fechaFin: '2027-03-20',
    trimestre: 1,
    activa: true,
  });
  assert.equal(dupTrim.ok, false);
  assert.equal(dupTrim.codigo, 'LIMITE_METAS');

  // Trimestre 4 libre se permite (4 al año)
  const trim4 = validarMeta12S(existentes, {
    titulo: 'Meta T4',
    metricaNombre: 'unidades',
    valorObjetivo: 5,
    fechaFin: '2027-12-15',
    trimestre: 4,
    activa: true,
  });
  assert.equal(trim4.ok, true);
  assert.equal(trim4.meta.trimestre, 4);

  // Máx 3 pasos semanales por meta
  const pasos = [1, 2, 3].map((i) => ({
    id: `p${i}`,
    metaId: 'm1',
    semana: 2,
    titulo: `Paso ${i}`,
    cantidadObjetivo: 1,
    estado: 'pendiente',
    deleted: false,
  }));
  const cuartoPaso = validarPasoRuta(pasos, {
    metaId: 'm1',
    semana: 2,
    titulo: 'Paso 4',
    cantidadObjetivo: 1,
  });
  assert.equal(cuartoPaso.ok, false);
  assert.equal(cuartoPaso.codigo, 'LIMITE_ACCIONES_SEMANA');
});

test('Meta12S: calcula correctamente la semana actual (1 a 12)', () => {
  const ahora = new Date('2026-12-10T12:00:00Z');
  // 84 días después -> 2027-03-04 -> Semana 1
  assert.equal(calcularSemanaActualMeta('2027-03-04', ahora), 1);
  // 42 días después -> 2027-01-21 -> Semana 7
  assert.equal(calcularSemanaActualMeta('2027-01-21', ahora), 7);
  // 5 días después -> 2026-12-15 -> Semana 12
  assert.equal(calcularSemanaActualMeta('2026-12-15', ahora), 12);
});

test('RN007 (V3): notificación cambia texto en miércoles y domingo', () => {
  const cumplimiento = calcularCumplimiento({
    tareasHechas: 1,
    tareasPlanificadas: 2,
    habitosHechos: 1,
    habitosPlanificados: 1,
  });
  const miercoles = formatearPayloadNotificacionDiaria({
    highlight: 'CV web',
    cantidadTareas: 2,
    cantidadHabitos: 1,
    cumplimiento,
    diaSemana: 3,
  });
  assert.match(miercoles.body, /^Checkpoint de mitad de semana\n/);

  const domingo = formatearPayloadNotificacionDiaria({
    highlight: null,
    cantidadTareas: 0,
    cantidadHabitos: 1,
    cumplimiento,
    diaSemana: 0,
  });
  assert.match(domingo.body, /^Es hora de planificar la semana\n/);
});

test('Progreso encadenado: paso, semana, mes, meta y año', () => {
  const metas = [
    { id: 'm1', trimestre: 1, valorActual: 5, valorObjetivo: 10, fechaFin: '2026-03-31', activa: true },
  ];
  const pasos = [
    { id: 'p1', metaId: 'm1', semana: 2, cantidadObjetivo: 10, estado: 'pendiente', submetas: [] },
    {
      id: 'p2',
      metaId: 'm1',
      semana: 6,
      cantidadObjetivo: 1,
      estado: 'pendiente',
      submetas: [{ titulo: 'A', hecha: true }, { titulo: 'B', hecha: false }],
    },
  ];
  const tareas = [
    { id: 't1', pasoId: 'p1', estado: 'hecha' },
    { id: 't2', pasoId: 'p1', estado: 'hecha' },
    { id: 't3', pasoId: 'p1', estado: 'hecha' },
    { id: 't4', pasoId: 'p1', estado: 'hecha' },
  ];

  assert.equal(progresoPaso(pasos[0], tareas).porcentaje, 40);
  assert.equal(progresoPaso(pasos[1], tareas).porcentaje, 50);
  assert.equal(progresoSemana({ semana: 2, metaId: 'm1', pasos, tareas }).porcentaje, 40);
  assert.equal(progresoMes({ mes: 1, metaId: 'm1', pasos, tareas }).porcentaje, 40);
  assert.equal(progresoMes({ mes: 2, metaId: 'm1', pasos, tareas }).porcentaje, 50);
  assert.equal(progresoMes({ mes: 3, metaId: 'm1', pasos, tareas }).porcentaje, null);
  assert.equal(progresoMeta(metas[0], pasos, tareas).porcentaje, 45);
  assert.equal(progresoAnio(metas, pasos, tareas).porcentaje, 11); // (45 + 0 + 0 + 0) / 4 = 11.25 -> 11
});

test('estadoPlan y moverPaso respetan límites de 12 semanas y RN001', () => {
  assert.equal(estadoPlan({ planAnual: null }), 'sin_plan');
  assert.equal(estadoPlan({ planAnual: { id: 'a1', armando: true }, metas: [] }), 'armando');
  const domingo = new Date('2026-12-06T15:00:00Z'); // domingo en Buenos Aires
  assert.equal(
    estadoPlan({
      planAnual: { id: 'a1', armando: false },
      metas: [{ id: 'm1', activa: true }],
      cierresSemanales: [],
      ahora: domingo,
      semanaInicioActual: '2026-11-30',
    }),
    'agenda_domingo'
  );
  assert.equal(
    estadoPlan({
      planAnual: { id: 'a1', armando: false },
      metas: [{ id: 'm1', activa: true }],
      cierresSemanales: [{ semanaInicio: '2026-11-30' }],
      ahora: domingo,
      semanaInicioActual: '2026-11-30',
    }),
    'vista'
  );

  const pasos = [{ id: 'p1', metaId: 'm1', semana: 12, estado: 'pendiente' }];
  const desborda = moverPaso({ pasos, pasoId: 'p1', nuevaSemana: 13 });
  assert.equal(desborda.ok, false);
  assert.equal(desborda.desborda12Semanas, true);

  const tareasLlenas = [1, 2, 3].map((i) => ({ id: `x${i}`, fecha: '2026-12-14', estado: 'pendiente' }));
  tareasLlenas.push({ id: 'vinculada', fecha: '2026-12-11', pasoId: 'p1', estado: 'pendiente' });
  const chocaRN001 = moverPaso({
    pasos: [{ id: 'p1', metaId: 'm1', semana: 3, estado: 'pendiente' }],
    tareas: tareasLlenas,
    pasoId: 'p1',
    nuevaSemana: 4,
    nuevaFechaTarea: '2026-12-14',
  });
  assert.equal(chocaRN001.ok, false);
  assert.equal(chocaRN001.codigo, 'LIMITE_TAREAS');
});

test('RN006 (V3): estadoDia (TMV incluido) y rachaFlexible con 1 día de gracia por semana', () => {
  const tmvOk = estadoDia({
    fecha: '2026-12-10',
    hoy: '2026-12-10',
    tareasDia: [{ id: 't1', esHighlight: true, estado: 'hecha' }],
    habitosDia: [{ id: 'h1', estadoHoy: 'hecho' }],
    registroDia: { diaDificil: true },
  });
  assert.equal(tmvOk, 'tmv');

  const dias = [
    { fecha: '2026-12-07', estado: 'cumplido' }, // lun
    { fecha: '2026-12-08', estado: 'fallado' },  // mar (1er fallo semanal -> gracia)
    { fecha: '2026-12-09', estado: 'tmv' },      // mié (TMV suma)
    { fecha: '2026-12-10', estado: 'cumplido' }, // jue
  ];
  const r1 = rachaFlexible(dias);
  assert.equal(r1.rachaActual, 3);
  assert.deepEqual(r1.diasFallados, ['2026-12-08']);

  // 2º fallo en la misma semana corta la racha
  const r2 = rachaFlexible([
    ...dias,
    { fecha: '2026-12-11', estado: 'fallado' },
    { fecha: '2026-12-12', estado: 'cumplido' },
  ]);
  assert.equal(r2.rachaActual, 3); // 12 (+1), 11 (gracia), 10 (+1), 09 (+1), 08 (2º fallo corta antes de 07)
});

test('evaluarAdaptacion: propone ajustes en atraso, checkpoint miércoles y adelanto', () => {
  const atraso = evaluarAdaptacion({
    hoyFecha: '2026-12-09',
    diaSemana: 3,
    diaDelMes: 9,
    semanaActual: 12,
    progresoSemanaActual: 10,
    pasos: [{ id: 'p1', semana: 12, estado: 'pendiente' }],
    cierresSemanales: [{ semanaInicio: '2026-11-23', cumplimientoPct: 100 }, { semanaInicio: '2026-11-30', cumplimientoPct: 100 }],
  });
  const tipos = atraso.map((p) => p.tipo);
  assert.ok(tipos.includes('checkpoint_miercoles'));
  assert.ok(tipos.includes('mover_pasos_cascada'));
  assert.ok(tipos.includes('bajar_carga_70'));
  assert.ok(tipos.includes('activar_tmv'));
  assert.ok(tipos.includes('sobrecarga_progresiva'));
  assert.equal(atraso.find((p) => p.tipo === 'mover_pasos_cascada').desborda12Semanas, true);
});
