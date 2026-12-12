import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agendarEventoPaso,
  agregarTareaDiaria,
  aplicarPropuestaAdaptativa,
  calcularCumplimiento,
  calcularRecordsPersonales,
  calcularSemanaActualMeta,
  cerrarSemana,
  completarBloqueFoco,
  crearHabito,
  debeDispararNotificacion,
  debeDispararNotificaciones,
  esDomingoCierreTrimestre,
  esHabitoCopiaDeMeta,
  esMetricaControlable,
  esTimeBlockEditable,
  estadoDia,
  estadoPlan,
  estadoPretemporada,
  evaluarAdaptacion,
  eventosCelebracion,
  formatearPayloadNotificacionDiaria,
  generarRuta,
  iniciarBloqueFoco,
  inicioTrimestreFecha,
  insightSemanal,
  intensidadMensualDia,
  interrumpirBloqueFoco,
  moverPaso,
  moverTareaANoHacer,
  obtenerTareasActivas,
  ordenSeccionesHoy,
  progresoAnio,
  progresoAutomatizacion,
  progresoMes,
  progresoMeta,
  progresoPaso,
  progresoSemana,
  rachaFlexible,
  reajustarRutaCascada,
  registrarUnidadPaso,
  segmentosAnilloPorMeta,
  semanaDelTrimestre,
  sugerirRocaHoy,
  timeBlockActivo,
  trimestreDetallable,
  trimestresConsecutivos,
  validarMeta12S,
  validarPasoRuta,
  validarSubmetas,
  validarTimeBlocks,
  valorActualDerivadoMeta,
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

test('V3.1: semanaDelTrimestre, semana 13 revisión, cierre_trimestre y trimestreDetallable', () => {
  const s1 = semanaDelTrimestre('2027-01-01');
  assert.deepEqual(s1, { anio: 2027, trimestre: 1, semana: 1, esRevision: false });

  const s13 = semanaDelTrimestre('2027-03-29');
  assert.deepEqual(s13, { anio: 2027, trimestre: 1, semana: 13, esRevision: true });

  // Domingo de semana 13 -> cierre_trimestre
  const domS13 = new Date('2027-04-04T15:00:00Z'); // dom 4 abr sigue en Q2? No, 28 mar 2027 es domingo de S12/S13? Veamos 2026-12-28 (lun S13 Q4 2026) -> 2027-01-03 es 2027. En Q1 2026: primer lunes 5 ene, 30 mar = S13, dom 29 mar = S12; en 2025: 1 ene mié -> 6 ene lun -> 31 mar S13; en Q4 2026: 5 oct lun -> 28 dic lun S13 -> dom 3 ene es 2027. En Q2 2026: 6 abr lun -> 29 jun lun S13; en Q3 2026: 1 jul mié -> 6 jul lun -> 28 sep lun S13; en Q1 2028: 3 ene lun -> 27 mar lun S13 -> dom 2 abr? Wait: 2024 Q1: 1 ene lun -> 25 mar S13 -> dom 31 mar = S13!
  const domQ1_2024_S13 = new Date('2024-03-31T15:00:00Z');
  assert.equal(semanaDelTrimestre(domQ1_2024_S13).esRevision, true);
  assert.equal(
    estadoPlan({
      planAnual: { id: 'a1', armando: false },
      metas: [{ id: 'm1', activa: true }],
      cierresSemanales: [],
      ahora: domQ1_2024_S13,
      semanaInicioActual: '2024-03-25',
    }),
    'cierre_trimestre'
  );
  assert.deepEqual(trimestreDetallable(domQ1_2024_S13), { anio: 2024, trimestre: 2 });

  // PasoRuta semanal rechaza semana 13
  const pS13 = validarPasoRuta([], { metaId: 'm1', semana: 13, titulo: 'No permitido' });
  assert.equal(pS13.ok, false);
});

test('V3.1: eventos sin límite semanal, agendarEventoPaso (RN001), submetas planas máx. 5 y hitos máx. 3', () => {
  // Submetas planas máx. 5 sin anidar
  assert.equal(validarSubmetas([{ titulo: '1' }, { titulo: '2' }, { titulo: '3' }, { titulo: '4' }, { titulo: '5' }, { titulo: '6' }]).ok, false);
  assert.equal(validarSubmetas([{ titulo: 'Anidada', submetas: [{ titulo: 'x' }] }]).ok, false);

  // Hitos máx. 3
  const meta4Hitos = validarMeta12S([], {
    titulo: 'Gym',
    metricaNombre: 'días',
    valorObjetivo: 30,
    fechaFin: '2027-06-30',
    hitos: ['M1', 'M2', 'M3', 'M4'],
  });
  assert.equal(meta4Hitos.ok, false);

  // Evento no tiene semana y no cuenta en el límite de 3 semanales
  const ev = validarPasoRuta([], {
    metaId: 'm1',
    tipo: 'evento',
    titulo: 'Entrevista',
    cantidadObjetivo: 3,
    submetas: [{ titulo: 'Aprender empresa' }, { titulo: 'Explicar proyecto' }],
  });
  assert.equal(ev.ok, true);
  assert.equal(ev.paso.semana, null);

  // Agendar evento crea TareaDiaria con copia de submetas y respeta RN001
  const ag1 = agendarEventoPaso({ paso: ev.paso, fecha: '2027-01-15', tareasExistentes: [] });
  assert.equal(ag1.ok, true);
  assert.equal(ag1.tarea.pasoId, ev.paso.id);
  assert.equal(ag1.tarea.submetas.length, 2);

  // Avance de evento = tareas hechas / cantidadObjetivo
  const progEv = progresoPaso(ev.paso, [{ id: 't1', pasoId: ev.paso.id, estado: 'hecha' }]);
  assert.equal(progEv.hechas, 1);
  assert.equal(progEv.total, 3);
  assert.equal(progEv.porcentaje, 33);

  // Habito.metaId opcional
  const hab = crearHabito({
    nombre: 'Gym',
    habitoPrevio: 'Zapatillas listas',
    disparadorRutina: 'termino trabajo',
    accion: 'voy al gym',
    versionMinima: '10 flexiones',
    metaId: 'm2',
  });
  assert.equal(hab.ok, true);
  assert.equal(hab.habito.metaId, 'm2');
  assert.equal(hab.habito.versionMinima, '10 flexiones');
});

test('V3.1: ordenSeccionesHoy por franja horaria', () => {
  assert.equal(ordenSeccionesHoy(9).orden[0], 'roca');
  assert.equal(ordenSeccionesHoy(15).orden[0], 'bloque_tarde');
  assert.equal(ordenSeccionesHoy(21).orden[0], 'cierre');
});

test('Fase 7 y 8: cerrarSemana y reajustarRutaCascada respetan RN005 y límite S12', () => {
  const cierre = cerrarSemana({
    semanaInicio: '2026-12-07',
    tareasSemana: [
      { id: 't1', estado: 'hecha' },
      { id: 't2', estado: 'pendiente' },
    ],
    habitosRegistrosSemana: [
      { id: 'r1', estado: 'hecho' },
      { id: 'r2', estado: 'pendiente' },
    ],
    obstaculoPrincipal: 'Faltó tiempo el jueves',
  });
  assert.equal(cierre.cierre.cumplimientoPct, 50);
  assert.equal(cierre.tareasCerradas[1].estado, 'no_hecha');
  assert.equal(cierre.registrosCerrados[1].estado, 'no_hecho');

  const cascada = reajustarRutaCascada({
    metaId: 'm1',
    desdeSemana: 11,
    pasos: [
      { id: 'p11', metaId: 'm1', tipo: 'semanal', semana: 11, estado: 'pendiente' },
      { id: 'p12', metaId: 'm1', tipo: 'semanal', semana: 12, estado: 'pendiente' },
    ],
  });
  assert.equal(cascada.pasos.find((p) => p.id === 'p11').semana, 12);
  assert.equal(cascada.pasos.find((p) => p.id === 'p11').origenSemana, 11);
  assert.equal(cascada.pasos.find((p) => p.id === 'p12').semana, 12); // nunca pasa a S13
  assert.equal(cascada.desborda12Semanas, true);
});

test('Fase 8: aplicarPropuestaAdaptativa (cascada tope RN003/S12, 70%, sobrecarga, TMV e HistorialAjuste)', () => {
  // Cascada con S12 llena (3 pasos) -> no excede 3 pasos en S12 ni toca S13
  const pasosLlenos = [
    { id: 's11', metaId: 'm1', tipo: 'semanal', semana: 11, cantidadObjetivo: 10, estado: 'pendiente' },
    { id: 's12a', metaId: 'm1', tipo: 'semanal', semana: 12, cantidadObjetivo: 10, estado: 'pendiente' },
    { id: 's12b', metaId: 'm1', tipo: 'semanal', semana: 12, cantidadObjetivo: 10, estado: 'pendiente' },
    { id: 's12c', metaId: 'm1', tipo: 'semanal', semana: 12, cantidadObjetivo: 10, estado: 'pendiente' },
  ];
  const rCasc = aplicarPropuestaAdaptativa({
    propuesta: { id: 'prop1', tipo: 'mover_pasos_cascada', titulo: 'Mover en cascada' },
    pasos: pasosLlenos,
    metaId: 'm1',
    semanaActual: 11,
    hoyFecha: '2026-12-10',
  });
  assert.equal(rCasc.desborda12Semanas, true);
  assert.equal(rCasc.pasos.filter((p) => p.semana === 12).length, 3);
  assert.equal(rCasc.pasos.find((p) => p.id === 's11').semana, 11);
  assert.equal(rCasc.historial.tipo, 'aceptada:mover_pasos_cascada');
  assert.match(rCasc.historial.detalle, /S12/);

  // Bajar carga 70%
  const r70 = aplicarPropuestaAdaptativa({
    propuesta: { id: 'prop2', tipo: 'bajar_carga_70', titulo: 'Bajar al 70%' },
    pasos: [{ id: 'p3', metaId: 'm1', tipo: 'semanal', semana: 3, cantidadObjetivo: 10, estado: 'pendiente' }],
    semanaActual: 3,
    hoyFecha: '2026-12-10',
  });
  assert.equal(r70.pasosModificados[0].cantidadObjetivo, 7);
  assert.equal(r70.historial.propuestaId, 'prop2');

  // Sobrecarga progresiva (+20% en S+1)
  const rSobre = aplicarPropuestaAdaptativa({
    propuesta: { id: 'prop3', tipo: 'sobrecarga_progresiva', titulo: 'Sobrecarga' },
    pasos: [{ id: 'p4', metaId: 'm1', tipo: 'semanal', semana: 4, cantidadObjetivo: 10, estado: 'pendiente' }],
    semanaActual: 3,
    hoyFecha: '2026-12-10',
  });
  assert.equal(rSobre.pasosModificados[0].cantidadObjetivo, 12);

  // Activar TMV
  const rTmv = aplicarPropuestaAdaptativa({
    propuesta: { id: 'prop4', tipo: 'activar_tmv', titulo: 'Modo Día Difícil' },
    hoyFecha: '2026-12-10',
    registroDiaHoy: { id: '2026-12-10', fecha: '2026-12-10', estado: 'pendiente' },
  });
  assert.equal(rTmv.registroDiaActualizado.diaDificil, true);
  assert.equal(rTmv.historial.tipo, 'aceptada:activar_tmv');
});

test('Fase 11.1: generarRuta S1–S12 válida según RN003 y esMetricaControlable', () => {
  const res = generarRuta({
    metaId: 'm_trab',
    unidad: 'CV',
    inicio: 5,
    incremento: 5,
    tope: 20,
    semanaVariante: 4,
    variantes: { secundaria: 'presenciales', cantidadSecundaria: 3, primaria: 'web' },
    semanaPreparacion: 'Armar CV base',
    eventos: [
      {
        titulo: 'Entrevista',
        cantidadObjetivo: 3,
        unidad: 'entrevistas',
        submetas: [{ titulo: 'Investigar empresa' }, { titulo: 'Explicar proyecto' }],
      },
    ],
  });
  assert.equal(res.ok, true);
  const semanales = res.pasos.filter((p) => p.tipo === 'semanal');
  const eventos = res.pasos.filter((p) => p.tipo === 'evento');
  assert.equal(semanales.length, 12);
  assert.equal(semanales[0].titulo, 'Armar CV base');
  assert.equal(semanales[1].cantidadObjetivo, 5); // S2 -> inicio 5
  assert.equal(semanales[2].cantidadObjetivo, 10); // S3 -> 10
  assert.match(semanales[3].titulo, /^3 presenciales \+ 12 web$/); // S4 -> 15 repartido
  assert.equal(semanales[11].cantidadObjetivo, 20); // tope 20
  assert.equal(eventos.length, 1);
  assert.equal(eventos[0].submetas.length, 2);

  assert.equal(esMetricaControlable('CV enviados').controlable, true);
  assert.equal(esMetricaControlable('Conseguir entrevista').controlable, false);
});

test('Fase 11.1: eventosCelebracion dispara festejos positivos y [] al desmarcar', () => {
  const evRoca = eventosCelebracion(
    { tareasHoy: [{ id: 't1', esHighlight: true, estado: 'pendiente' }], cumplimientoPct: 0, rachaActual: 2 },
    { tareasHoy: [{ id: 't1', esHighlight: true, estado: 'hecha' }], cumplimientoPct: 100, rachaActual: 3 }
  );
  const tipos = evRoca.map((e) => e.tipo);
  assert.ok(tipos.includes('roca_completada'));
  assert.ok(tipos.includes('dia_completo'));
  assert.ok(tipos.includes('racha_sumada'));
  assert.ok(tipos.includes('tarea_hecha'));

  const evCierreBajo = eventosCelebracion(
    { semanaCerrada: false, cumplimientoPct: 30 },
    { semanaCerrada: true, cumplimientoPct: 30 }
  );
  assert.equal(evCierreBajo[0].tipo, 'semana_cerrada');
  assert.equal(evCierreBajo[0].estadoMascota, 'festeja');

  const evRacha1 = eventosCelebracion({ rachaActual: 0 }, { rachaActual: 1 });
  assert.equal(evRacha1[0].frase, '¡Racha de 1 día! Seguís sumando ritmo.');

  // Al desmarcar no dispara celebraciones
  const evDesmarcar = eventosCelebracion(
    { tareasHoy: [{ id: 't1', esHighlight: true, estado: 'hecha' }], cumplimientoPct: 100 },
    { tareasHoy: [{ id: 't1', esHighlight: true, estado: 'pendiente' }], cumplimientoPct: 0 }
  );
  assert.deepEqual(evDesmarcar, []);
});

test('Bloque A1: inicio del ciclo, 4 trimestres consecutivos y Pretemporada (2026-12-11, 2027-05-10, 2027-03-30)', () => {
  // 2026-12-11 -> arranca Q1 2027 (Q1–Q4 2027), en Pretemporada hasta lun 4 ene
  const iniDic = trimestreDetallable('2026-12-11');
  assert.deepEqual(iniDic, { anio: 2027, trimestre: 1 });
  const consDic = trimestresConsecutivos(iniDic);
  assert.deepEqual(consDic.map((c) => `${c.anio}-Q${c.trimestre}`), ['2027-Q1', '2027-Q2', '2027-Q3', '2027-Q4']);
  const pretDic = estadoPretemporada({ inicio: iniDic }, '2026-12-11');
  assert.equal(pretDic.enPretemporada, true);
  assert.equal(pretDic.fechaInicio, '2027-01-04');
  assert.equal(pretDic.etiqueta, 'Pretemporada · arrancás el lun 4 ene');

  // 2027-05-10 -> Q2 2027 activo (Q2..Q4 2027 + Q1 2028), NO pretemporada
  const iniMay = trimestreDetallable('2027-05-10');
  assert.deepEqual(iniMay, { anio: 2027, trimestre: 2 });
  const consMay = trimestresConsecutivos(iniMay);
  assert.deepEqual(consMay.map((c) => `${c.anio}-Q${c.trimestre}`), ['2027-Q2', '2027-Q3', '2027-Q4', '2028-Q1']);
  assert.equal(estadoPretemporada({ inicio: iniMay }, '2027-05-10').enPretemporada, false);

  // 2027-03-30 -> S13 de Q1 2027 -> próximo trimestre Q2 2027 (en pretemporada hasta lun 5 abr)
  const iniMar = trimestreDetallable('2027-03-30');
  assert.deepEqual(iniMar, { anio: 2027, trimestre: 2 });
  const pretMar = estadoPretemporada({ inicio: iniMar }, '2027-03-30');
  assert.equal(pretMar.enPretemporada, true);
  assert.equal(pretMar.fechaInicio, '2027-04-05');

  // Validar 2 metas Q1 en años distintos (2026 y 2027) no choca
  const m26 = validarMeta12S([], { titulo: 'M26', metricaNombre: 'x', valorObjetivo: 5, fechaFin: '2026-03-31', anio: 2026, trimestre: 1 });
  const m27 = validarMeta12S([m26.meta], { titulo: 'M27', metricaNombre: 'x', valorObjetivo: 5, fechaFin: '2027-03-31', anio: 2027, trimestre: 1 });
  assert.equal(m27.ok, true);
});

test('Bloque A2: cierre_trimestre en los 4 trimestres de 2027 y agenda_domingo en intermedio', () => {
  const plan = { id: 'p27', armando: false };
  const metas = [{ id: 'm1', activa: true }];
  for (const domCierre of ['2027-03-28', '2027-06-27', '2027-09-26', '2027-12-26']) {
    assert.equal(esDomingoCierreTrimestre(domCierre), true, `Esperado cierre en ${domCierre}`);
    assert.equal(estadoPlan({ planAnual: plan, metas, cierresSemanales: [], ahora: domCierre }), 'cierre_trimestre');
  }
  assert.equal(esDomingoCierreTrimestre('2027-03-21'), false);
  assert.equal(estadoPlan({ planAnual: plan, metas, cierresSemanales: [], ahora: '2027-03-21' }), 'agenda_domingo');
});

test('Bloque A3, A4 y A5: progreso por unidades sin doble conteo, Roca sugerida y gracia 7 días', () => {
  const meta = { id: 'm1', titulo: 'Trabajo', metricaNombre: 'CV enviados', valorActual: 0, valorObjetivo: 20, fechaFin: '2027-03-31' };
  let paso = { id: 'p2', metaId: 'm1', tipo: 'semanal', semana: 2, titulo: '10 CV', cantidadObjetivo: 10, unidadesRegistradas: 0, unidad: 'CV', estado: 'pendiente' };
  paso = registrarUnidadPaso(paso, 1); // +1 CV directo
  const tRes = agregarTareaDiaria([], { titulo: 'Enviar 4 CV', cantidad: 4, metaId: 'm1', pasoId: 'p2', esHighlight: true });
  assert.equal(tRes.ok, true);
  assert.equal(tRes.tarea.cantidad, 4);
  const tareaHecha = { ...tRes.tarea, estado: 'hecha', deleted: false };

  const progP = progresoPaso(paso, [tareaHecha]);
  assert.equal(progP.hechas, 5); // 4 de tarea + 1 unidad directa
  assert.equal(progP.porcentaje, 50);

  // Sin doble conteo: tareaHecha tiene metaId y pasoId, debe contar solo una vez (5 total)
  assert.equal(valorActualDerivadoMeta(meta, [paso], [tareaHecha]), 5);
  assert.equal(progresoMeta(meta, [paso], [tareaHecha]).valorActual, 5);

  // A4: Roca sugerida con restante = 5 en miércoles (quedan 5 días: mié..dom -> ceil(5/5)=1; si jueves quedan 4 días -> ceil(5/4)=2)
  const sugJue = sugerirRocaHoy({ paso, tareas: [tareaHecha], diaSemana: 4 });
  assert.equal(sugJue.cantidad, 2);
  assert.equal(sugJue.titulo, 'Enviar 2 CV');

  // A5: no propone atraso en los primeros 7 días ni en pretemporada
  const sinAtraso7d = evaluarAdaptacion({
    hoyFecha: '2027-01-08', // viernes (+4 días desde creación 2027-01-04)
    diaSemana: 5,
    progresoSemanaActual: 0,
    pasos: [paso],
    planCreadoEn: '2027-01-04',
  });
  assert.equal(sinAtraso7d.some((p) => p.tipo === 'mover_pasos_cascada'), false);

  const sinAtrasoPre = evaluarAdaptacion({
    hoyFecha: '2026-12-16',
    diaSemana: 3,
    progresoSemanaActual: 0,
    pasos: [paso],
    enPretemporada: true,
    planCreadoEn: '2026-12-01',
  });
  assert.equal(sinAtrasoPre.some((p) => p.tipo === 'mover_pasos_cascada'), false);
});

test('Fase 13.1: segmentos sin mezclar colores, intensidad mensual y automatización 66 días', () => {
  const metas = [
    { id: 'm1', titulo: 'Trabajo', metricaNombre: 'CV', valorObjetivo: 40, fechaFin: '2027-03-31', color: 'blue', activa: true },
    { id: 'm2', titulo: 'Gym', metricaNombre: 'Sesiones', valorObjetivo: 36, fechaFin: '2027-06-30', color: 'orange', activa: true },
  ];
  const tareas = [
    { id: 't1', metaId: 'm1', estado: 'hecha' },
    { id: 't2', metaId: 'm1', estado: 'pendiente' },
    { id: 't3', metaId: 'm2', estado: 'hecha' },
  ];
  const seg = segmentosAnilloPorMeta({ metas, tareas });
  assert.equal(seg.segmentos.length, 2);
  assert.equal(seg.segmentos[0].color, 'blue');
  assert.equal(seg.segmentos[0].porcentaje, 50);
  assert.equal(seg.segmentos[1].color, 'orange');
  assert.equal(seg.segmentos[1].porcentaje, 100);

  const intDia = intensidadMensualDia({ metas, tareasDia: tareas });
  assert.deepEqual(intDia, [
    { metaId: 'm1', color: 'blue', brillo: 0.5 },
    { metaId: 'm2', color: 'orange', brillo: 1 },
  ]);

  const h = { id: 'h1', diasCumplidosTotal: 65 };
  const regs = Array.from({ length: 66 }, (_, i) => ({
    habitoId: 'h1',
    fecha: `2027-01-${String((i % 28) + 1).padStart(2, '0')}_${i}`,
    estado: 'hecho',
  }));
  const auto = progresoAutomatizacion(h, regs);
  assert.equal(auto.dias, 66);
  assert.equal(auto.porcentaje, 100);
  assert.equal(auto.graduado, true);
});

test('Fase 13.1: bloque de foco irrepetible (interrumpido no se recupera; nueva tanda suma tanda+1)', () => {
  const r1 = iniciarBloqueFoco([], { id: 'b1', duracionMin: 25, ahora: 1000 });
  assert.equal(r1.ok, true);
  assert.equal(r1.bloque.tanda, 1);

  const rInt = interrumpirBloqueFoco(r1.bloques, 'b1', { ahora: 2000 });
  assert.equal(rInt.bloque.estado, 'interrumpido');
  assert.equal(rInt.bloque.recuperable, false);

  const rCompInt = completarBloqueFoco(rInt.bloques, 'b1', { ahora: 3000 });
  assert.equal(rCompInt.ok, false);
  assert.equal(rCompInt.codigo, 'BLOQUE_INTERRUMPIDO');

  const r2 = iniciarBloqueFoco(rInt.bloques, { id: 'b2', duracionMin: 50, ahora: 4000 });
  assert.equal(r2.ok, true);
  assert.equal(r2.bloque.tanda, 2);
  const rComp2 = completarBloqueFoco(r2.bloques, 'b2', { ahora: 5000 });
  assert.equal(rComp2.ok, true);
  assert.equal(rComp2.bloque.estado, 'completado');
});

test('Fase 13.1: récords personales, insightSemanal (desde semana 3) y debeDispararNotificaciones (NLM + hábitos)', () => {
  const rec = calcularRecordsPersonales({
    cierresSemanales: [{ cumplimientoPct: 75 }, { cumplimientoPct: 92 }],
    registrosDias: [
      { fecha: '2027-01-04', estado: 'cumplido' },
      { fecha: '2027-01-05', estado: 'tmv' },
      { fecha: '2027-01-06', estado: 'cumplido' },
    ],
    tareas: [
      { id: 'a1', fecha: '2027-01-05', estado: 'hecha', cantidad: 4 },
      { id: 'a2', fecha: '2027-01-05', estado: 'hecha', cantidad: 3 },
      { id: 'a3', fecha: '2027-01-06', estado: 'hecha', cantidad: 2 },
    ],
  });
  assert.equal(rec.mejorSemanaPct, 92);
  assert.equal(rec.rachaMasLarga, 3);
  assert.deepEqual(rec.masUnidadesEnUnDia, { fecha: '2027-01-05', unidades: 7 });

  const regDiasInsight = [
    { fecha: '2027-01-04', estado: 'cumplido', energia: 3 },
    { fecha: '2027-01-05', estado: 'cumplido', energia: 3 },
    { fecha: '2027-01-06', estado: 'fallado', energia: 1 },
    { fecha: '2027-01-07', estado: 'fallado', energia: 2 },
  ];
  assert.equal(insightSemanal({ registrosDias: regDiasInsight, semanaActual: 2 }).disponible, false);
  const ins3 = insightSemanal({ registrosDias: regDiasInsight, semanaActual: 3 });
  assert.equal(ins3.disponible, true);
  assert.match(ins3.texto, /100% vs 0%/);

  // Notificaciones: NLM domingo + hábito en horario + hábito pospuesto
  const dom = new Date('2027-01-10T20:30:00-03:00');
  const avisos = debeDispararNotificaciones({
    habitos: [
      { id: 'h1', nombre: 'Leer', accion: 'Leo 10 min', horaRecordatorio: '20:00', pospuestoHasta: null },
      { id: 'h2', nombre: 'Agua', accion: 'Tomo agua', horaRecordatorio: '11:00', pospuestoHasta: dom.getTime() - 1000 },
      { id: 'h3', nombre: 'Ya hecho', accion: 'X', horaRecordatorio: '10:00' },
    ],
    registrosHoy: [{ habitoId: 'h3', estado: 'hecho' }],
    suscripcion: { enviosHoyFecha: '2027-01-10', enviosHoy: { bloque_roca: '2027-01-10' } },
    ahora: dom,
  });
  const tipos = avisos.map((a) => a.tipo);
  assert.ok(!tipos.includes('nlm_roca')); // ya enviado hoy
  assert.ok(tipos.includes('nlm_corte'));
  assert.ok(tipos.includes('nlm_domingo'));
  const avHab1 = avisos.find((a) => a.habitoId === 'h1');
  assert.equal(avHab1.silent, true);
  assert.equal(avHab1.renotify, false);
  assert.equal(avHab1.actions.length, 2);
  assert.ok(avisos.some((a) => a.habitoId === 'h2' && a.fuePospuesto));
});

test('Fase 17 (V4): timeBlockActivo, esTimeBlockEditable y validarTimeBlocks', () => {
  const tz = 'America/Argentina/Buenos_Aires';
  const tbCheck = validarTimeBlocks([
    {
      id: 'tb1',
      titulo: 'Enfoque mañana',
      diasSemana: [1, 2, 3, 4, 5],
      horaInicio: '09:00',
      horaFin: '11:00',
      duracionPomodoroMin: 25,
    },
  ]);
  assert.equal(tbCheck.ok, true);
  assert.equal(tbCheck.timeBlocks.length, 1);

  const tbBadHora = validarTimeBlocks([
    { titulo: 'Inválido', diasSemana: [1], horaInicio: '14:00', horaFin: '13:00' },
  ]);
  assert.equal(tbBadHora.ok, false);
  assert.equal(tbBadHora.codigo, 'TIMEBLOCK_INVALIDO');

  const tbBadDia = validarTimeBlocks([
    { titulo: 'Inválido', diasSemana: [8], horaInicio: '09:00', horaFin: '10:00' },
  ]);
  assert.equal(tbBadDia.ok, false);

  // Viernes 2026-12-11 a las 10:00 AR (13:00 UTC) -> activo al 50%, quedan 60 min, no editable
  const viernes10 = new Date('2026-12-11T13:00:00Z');
  const activo = timeBlockActivo(tbCheck.timeBlocks, viernes10, tz);
  assert.ok(activo);
  assert.equal(activo.bloque.id, 'tb1');
  assert.equal(activo.minutosRestantes, 60);
  assert.equal(activo.progresoPct, 50);
  assert.equal(activo.horaFin, '11:00');
  assert.equal(esTimeBlockEditable(tbCheck.timeBlocks[0], viernes10, tz), false);

  // Viernes a las 12:00 AR (15:00 UTC) -> null y editable
  const viernes12 = new Date('2026-12-11T15:00:00Z');
  assert.equal(timeBlockActivo(tbCheck.timeBlocks, viernes12, tz), null);
  assert.equal(esTimeBlockEditable(tbCheck.timeBlocks[0], viernes12, tz), true);

  // Sábado a las 10:00 AR -> día no incluido -> null
  const sabado10 = new Date('2026-12-12T13:00:00Z');
  assert.equal(timeBlockActivo(tbCheck.timeBlocks, sabado10, tz), null);
});

test('Fase 17 (V4): checkpoints libres (orden 1..N sin semana fija) y no-duplicación de metas como hábitos', () => {
  const titulos = ['Armar CV', 'Enviar CVs', 'Ir a entrevistas', 'Que me acepten', 'Mantenerme 3 semanas'];
  const checkpoints = [];
  for (let i = 0; i < titulos.length; i++) {
    const r = validarPasoRuta(checkpoints, {
      id: `ck_${i + 1}`,
      metaId: 'm_trabajo',
      tipo: 'checkpoint',
      orden: i + 1,
      titulo: titulos[i],
    });
    assert.equal(r.ok, true);
    assert.equal(r.paso.semana, null);
    assert.equal(r.paso.orden, i + 1);
    checkpoints.push(r.paso);
  }
  assert.equal(checkpoints.length, 5); // supera 3 pasos porque no está atado al límite semanal RN003

  const ordenBad = validarPasoRuta([], { metaId: 'm_trabajo', tipo: 'checkpoint', orden: 0, titulo: 'Mal' });
  assert.equal(ordenBad.ok, false);

  checkpoints[0].estado = 'hecho';
  checkpoints[1].estado = 'hecho';
  const meta = { id: 'm_trabajo', titulo: 'Conseguir trabajo estable', metricaNombre: 'Checkpoints', valorObjetivo: 5 };
  const prog = progresoMeta(meta, checkpoints, []);
  assert.equal(prog.porcentaje, 40);

  // Una MetaTrimestral nunca puede crearse como hábito
  const metas = [{ id: 'm1', titulo: 'Conseguir trabajo estable', activa: true, deleted: false }];
  assert.equal(esHabitoCopiaDeMeta({ nombre: 'Conseguir trabajo estable' }, metas), true);
  assert.equal(esHabitoCopiaDeMeta({ nombre: 'Hidratación' }, metas), false);
});
