import {
  esHabitoCopiaDeMeta,
  estadoDia,
  obtenerTareasActivas,
  progresoPaso,
  segmentosAnilloPorMeta,
} from '/domain/reglas.js';
import { renderAnilloSegmentadoSVG } from '/fx.js';
import { ICON_EDIT } from '/icons.js';

let diaSeleccionado = null;
let objetivoExpandidoId = null;

function sumarDiasISO(fechaStr, dias) {
  const d = new Date(`${fechaStr}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function renderSemana(ctx) {
  const root = document.getElementById('semana-root');
  if (!root) return;
  root.innerHTML = '';

  const hoy = ctx.hoy();
  const lunes = ctx.lunesDeSemana(hoy);
  const domingo = sumarDiasISO(lunes, 6);
  if (!diaSeleccionado || diaSeleccionado < lunes || diaSeleccionado > domingo) {
    diaSeleccionado = hoy;
  }

  const letras = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const nombresDia = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
  const metasActivas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);

  // Encabezado + franja semanal + botón Editar
  const cardFranja = document.createElement('article');
  cardFranja.className = 'card';
  const headSem = document.createElement('div');
  headSem.className = 'section-head';
  headSem.innerHTML = `<div><h2>Esta semana</h2><div class="muted">${lunes.slice(8)}/${lunes.slice(5, 7)} al ${domingo.slice(8)}/${domingo.slice(5, 7)}</div></div>`;
  const btnEdSem = document.createElement('button');
  btnEdSem.type = 'button';
  btnEdSem.className = 'btn-sm btn-edit-view';
  btnEdSem.innerHTML = `${ICON_EDIT}<span>Editar</span>`;
  btnEdSem.addEventListener('click', () => {
    if (typeof ctx.editarEnPlan === 'function') ctx.editarEnPlan('actividades');
    else ctx.mostrarVista('plan');
  });
  headSem.appendChild(btnEdSem);
  cardFranja.appendChild(headSem);

  const grid = document.createElement('div');
  grid.className = 'week-grid';

  const habitosActivos = ctx.state.habitos.filter(
    (h) => !h.deleted && !esHabitoCopiaDeMeta(h, metasActivas)
  );
  const fechasSemana = [];
  const tareasSemanaAll = [];
  const habitosSemanaAll = [];
  let diasCumplidos = 0;
  for (let i = 0; i < 7; i++) {
    const f = sumarDiasISO(lunes, i);
    fechasSemana.push(f);

    const tareasDia = ctx.state.tareas.filter((t) => !t.deleted && t.fecha === f);
    const regsDia = new Map(
      ctx.state.registrosHabitos
        .filter((r) => !r.deleted && r.fecha === f)
        .map((r) => [r.habitoId, r.estado])
    );
    const habsDia = habitosActivos.map((h) => ({ ...h, estadoHoy: regsDia.get(h.id) || 'pendiente' }));
    tareasSemanaAll.push(...tareasDia);
    habitosSemanaAll.push(...habsDia);
    const regDia = ctx.state.registrosDias.find((r) => !r.deleted && r.fecha === f) || null;

    const est = estadoDia({ fecha: f, hoy, tareasDia, habitosDia: habsDia, registroDia: regDia });
    if (est === 'cumplido' || est === 'tmv') diasCumplidos += 1;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `day-cell ${f === hoy ? 'today' : ''} ${f === diaSeleccionado ? 'selected' : ''}`;
    btn.setAttribute('aria-label', `${nombresDia[i]} ${f}: ${est}`);
    btn.setAttribute('aria-pressed', f === diaSeleccionado ? 'true' : 'false');
    btn.innerHTML = `<span>${letras[i]}</span><span class="day-dot ${est}"></span>`;
    btn.addEventListener('click', () => {
      diaSeleccionado = f;
      ctx.render();
    });
    grid.appendChild(btn);
  }

  const segSem = segmentosAnilloPorMeta({
    metas: ctx.state.metas,
    tareas: tareasSemanaAll,
    habitos: habitosSemanaAll,
    pasos: ctx.state.pasosRuta,
  });
  const pctSem = Math.round((diasCumplidos / 7) * 100);
  const statRow = document.createElement('div');
  statRow.style.display = 'flex';
  statRow.style.alignItems = 'center';
  statRow.style.gap = '16px';
  statRow.style.marginBottom = '12px';
  statRow.innerHTML = `
    <div class="ring-sm">${renderAnilloSegmentadoSVG({
      size: 72,
      strokeWidth: 7,
      porcentaje: pctSem,
      segmentos: segSem.segmentos,
      textoCentro: `${diasCumplidos}/7`,
    })}</div>
    <div class="progress-meta">
      <div class="stat-giant">${diasCumplidos}/7</div>
      <div class="muted">días cumplidos</div>
    </div>
  `;

  cardFranja.append(statRow, grid);
  root.appendChild(cardFranja);

  // Detalle del día seleccionado
  const idxDia = fechasSemana.indexOf(diaSeleccionado);
  const cardDia = document.createElement('article');
  cardDia.className = 'card';
  const esPasado = diaSeleccionado < hoy;
  cardDia.innerHTML = `
    <div class="section-head">
      <h2 class="section-label">${nombresDia[idxDia] || 'Día'} · ${diaSeleccionado}</h2>
      <span class="muted">${esPasado ? 'Solo pendientes editables' : 'En curso'}</span>
    </div>
  `;

  const tareasSel = obtenerTareasActivas(ctx.state.tareas.filter((t) => !t.deleted && t.fecha === diaSeleccionado));
  const regsSel = new Map(
    ctx.state.registrosHabitos
      .filter((r) => !r.deleted && r.fecha === diaSeleccionado)
      .map((r) => [r.habitoId, r.estado])
  );

  if (tareasSel.length === 0 && habitosActivos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Sin tareas ni hábitos registrados para este día.';
    cardDia.appendChild(empty);
  } else {
    const stack = document.createElement('div');
    stack.className = 'cards-stack';

    for (const t of tareasSel) {
      const bloqueado = esPasado && t.estado !== 'pendiente';
      const row = document.createElement('div');
      row.className = `row-main ${t.estado === 'hecha' ? 'done-row' : ''}`;
      const txt = document.createElement('div');
      txt.className = `row-text item-title ${t.estado}`;
      txt.textContent = t.esHighlight ? `★ ${t.titulo}` : t.titulo;
      const chk = ctx.crearBotonCheck(t.estado === 'hecha', `Marcar ${t.titulo}`, () => {
        if (bloqueado) return;
        const next = t.estado === 'hecha' ? 'pendiente' : 'hecha';
        ctx.actualizarEstadoTarea(t.id, next, diaSeleccionado);
      });
      if (bloqueado) chk.disabled = true;
      row.append(txt, chk);
      stack.appendChild(row);
    }

    for (const h of habitosActivos) {
      const estH = regsSel.get(h.id) || 'pendiente';
      const bloqueado = esPasado && estH !== 'pendiente';
      const row = document.createElement('div');
      row.className = `row-main ${estH === 'hecho' ? 'done-row' : ''}`;
      const txt = document.createElement('div');
      txt.className = `row-text item-title ${estH === 'hecho' ? 'hecha' : estH === 'no_hecho' ? 'no_hecha' : ''}`;
      txt.textContent = `${h.nombre} (hábito)`;
      const chk = ctx.crearBotonCheck(estH === 'hecho', `Marcar hábito ${h.nombre}`, () => {
        if (bloqueado) return;
        const next = estH === 'hecho' ? 'pendiente' : 'hecho';
        ctx.actualizarEstadoHabito(h.id, next, diaSeleccionado);
      });
      if (bloqueado) chk.disabled = true;
      row.append(txt, chk);
      stack.appendChild(row);
    }

    cardDia.appendChild(stack);
  }
  root.appendChild(cardDia);

  // Resumen de actividades de la semana (solo progreso)
  const tareasSemanaActivas = obtenerTareasActivas(tareasSemanaAll);
  const hechasSem = tareasSemanaActivas.filter((t) => t.estado === 'hecha').length;
  const cardResumenAct = document.createElement('article');
  cardResumenAct.className = 'card';
  const pctActSem = tareasSemanaActivas.length > 0 ? Math.round((hechasSem / tareasSemanaActivas.length) * 100) : 0;
  cardResumenAct.innerHTML = `
    <div class="section-head">
      <h2 class="section-label">Actividades de la semana</h2>
      <span class="pill">${hechasSem}/${tareasSemanaActivas.length}</span>
    </div>
    <div class="bar"><div class="bar-fill" style="width:${pctActSem}%;"></div></div>
  `;
  root.appendChild(cardResumenAct);

  // Hábitos de la semana con 7 círculos claros L-D
  const cardHabSem = document.createElement('article');
  cardHabSem.className = 'card';
  cardHabSem.innerHTML = `
    <div class="section-head">
      <h2 class="section-label">Hábitos de la semana</h2>
      <span class="muted" style="font-size:11px;letter-spacing:0.25em;">L M X J V S D</span>
    </div>
  `;
  if (habitosActivos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Aún no hay hábitos diarios configurados.';
    cardHabSem.appendChild(empty);
  } else {
    for (const h of habitosActivos) {
      const row = document.createElement('div');
      row.className = 'row-main';
      row.style.minHeight = '40px';
      const txt = document.createElement('span');
      txt.className = 'row-text';
      txt.textContent = h.nombre;
      const dots = document.createElement('span');
      dots.className = 'week-hab-dots';
      dots.setAttribute('aria-label', `Cumplimiento semanal de ${h.nombre}`);
      fechasSemana.forEach((f, idx) => {
        const reg = ctx.state.registrosHabitos.find((r) => !r.deleted && r.habitoId === h.id && r.fecha === f);
        const cls = reg?.estado === 'hecho' ? 'hecho' : (reg?.estado === 'no_hecho' || f < hoy) ? 'pasado' : 'pendiente';
        const dot = document.createElement('span');
        dot.className = `week-hab-dot ${cls}`;
        dot.title = `${nombresDia[idx]}: ${cls}`;
        dots.appendChild(dot);
      });
      row.append(txt, dots);
      cardHabSem.appendChild(row);
    }
  }
  root.appendChild(cardHabSem);
}
