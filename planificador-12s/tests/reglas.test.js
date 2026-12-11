import test from 'node:test';
import assert from 'node:assert/strict';
import {
  agregarTareaDiaria,
  calcularCumplimiento,
  calcularSemanaActualMeta,
  crearHabito,
  debeDispararNotificacion,
  formatearPayloadNotificacionDiaria,
  moverTareaANoHacer,
  obtenerTareasActivas,
  validarMeta12S,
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

test('RN003: rechaza meta sin métrica o sin objetivo válido y limita a 3 activas', () => {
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
    titulo: `Meta ${i}`,
    metricaNombre: 'unidades',
    valorActual: 0,
    valorObjetivo: 5,
    fechaFin: '2027-03-04',
    activa: true,
    deleted: false,
  }));

  const cuarta = validarMeta12S(existentes, {
    titulo: 'Meta 4',
    metricaNombre: 'unidades',
    valorObjetivo: 5,
    fechaFin: '2027-03-04',
    activa: true,
  });
  assert.equal(cuarta.ok, false);
  assert.equal(cuarta.codigo, 'LIMITE_METAS');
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
