import {
  estadoDia,
  inferirTrimestre,
  obtenerTareasActivas,
  progresoPaso,
  segmentosAnilloPorMeta,
  semanaDelTrimestre,
  trimestreDetallable,
} from '/domain/reglas.js';
import { renderAnilloSegmentadoSVG } from '/fx.js';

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

  const semInfo = semanaDelTrimestre(new Date());
  const letras = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const nombresDia = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

  // Encabezado + franja semanal
  const cardFranja = document.createElement('article');
  cardFranja.className = 'card';
  cardFranja.innerHTML = `
    <div class="section-head">
      <h2>Semana ${semInfo.semana}${semInfo.esRevision ? ' (revisión)' : ''}</h2>
      <span class="muted">${lunes.slice(5)} a ${domingo.slice(5)} · Q${semInfo.trimestre}</span>
    </div>
  `;

  const grid = document.createElement('div');
  grid.className = 'week-grid';

  const habitosActivos = ctx.state.habitos.filter((h) => !h.deleted);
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

  // Objetivos de la semana (PasoRuta de la semana actual del trimestre detallable)
  const trimDet = trimestreDetallable();
  const metaAct = ctx.state.metas.find(
    (m) => !m.deleted && m.activa !== false && (m.trimestre || inferirTrimestre(m.fechaFin)) === trimDet.trimestre
  );
  const pasosSemana = ctx.state.pasosRuta.filter(
    (p) =>
      !p.deleted &&
      p.tipo !== 'evento' &&
      p.estado !== 'movido' &&
      Number(p.semana) === semInfo.semana &&
      (!metaAct || p.metaId === metaAct.id)
  );

  const secObj = document.createElement('div');
  secObj.className = 'section-block';
  secObj.innerHTML = `<div class="section-head"><h2 class="section-label">Objetivos de la semana</h2></div>`;

  if (pasosSemana.length === 0) {
    const cardE = document.createElement('article');
    cardE.className = 'card';
    cardE.innerHTML = `<div class="item-title" style="margin-bottom:6px;">Sin objetivos cargados para esta semana</div><div class="muted" style="margin-bottom:10px;">Agregá pasos a tu ruta desde Plan para ver el avance acá.</div>`;
    cardE.appendChild(ctx.crearBotonSimple('Configurar en Plan', () => ctx.mostrarVista('plan'), 'primary'));
    secObj.appendChild(cardE);
  } else {
    const stackObj = document.createElement('div');
    stackObj.className = 'cards-stack';
    for (const p of pasosSemana) {
      const prog = progresoPaso(p, ctx.state.tareas);
      const cardP = document.createElement('article');
      cardP.className = 'row-card';
      cardP.innerHTML = `
        <div class="section-head" style="margin-bottom:4px;">
          <b>${p.titulo}</b>
          <span class="pill">${prog.hechas}/${prog.total}</span>
        </div>
        <div class="bar ${prog.porcentaje >= 100 ? 'ok' : ''}"><div class="bar-fill" style="width:${prog.porcentaje}%"></div></div>
      `;
      cardP.style.cursor = 'pointer';
      cardP.addEventListener('click', () => {
        objetivoExpandidoId = objetivoExpandidoId === p.id ? null : p.id;
        ctx.render();
      });

      if (objetivoExpandidoId === p.id) {
        const vinculadas = ctx.state.tareas.filter((t) => !t.deleted && t.pasoId === p.id);
        const det = document.createElement('div');
        det.className = 'row-drawer';
        if (vinculadas.length === 0) {
          det.innerHTML = '<div class="muted">Sin tareas vinculadas todavía.</div>';
        } else {
          for (const tv of vinculadas) {
            const line = document.createElement('div');
            line.className = 'muted';
            line.textContent = `${tv.fecha} · ${tv.titulo} (${tv.estado})`;
            det.appendChild(line);
          }
        }
        cardP.appendChild(det);
      }

      stackObj.appendChild(cardP);
    }
    secObj.appendChild(stackObj);
  }
  root.appendChild(secObj);

  // Hábitos de la semana
  const cardHabSem = document.createElement('article');
  cardHabSem.className = 'card';
  cardHabSem.innerHTML = '<div class="section-head"><h2 class="section-label">Hábitos de la semana</h2></div>';
  if (habitosActivos.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'muted';
    empty.textContent = 'Aún no hay hábitos configurados.';
    cardHabSem.appendChild(empty);
  } else {
    for (const h of habitosActivos) {
      const marcas = fechasSemana.map((f) => {
        const reg = ctx.state.registrosHabitos.find((r) => !r.deleted && r.habitoId === h.id && r.fecha === f);
        if (reg?.estado === 'hecho') return '✓';
        if (reg?.estado === 'no_hecho' || f < hoy) return '┄';
        return '·';
      });
      const row = document.createElement('div');
      row.className = 'row-main';
      row.style.minHeight = '32px';
      row.innerHTML = `<span class="row-text">${h.nombre}</span><span class="muted">${marcas.join(' ')}</span>`;
      cardHabSem.appendChild(row);
    }
  }
  root.appendChild(cardHabSem);
}
