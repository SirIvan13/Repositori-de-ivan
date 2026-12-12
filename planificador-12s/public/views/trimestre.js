import {
  agendarEventoPaso,
  calcularCumplimiento,
  esHabitoCopiaDeMeta,
  inferirTrimestre,
  intensidadMensualDia,
  progresoMes,
  progresoMeta,
  progresoPaso,
  trimestreDetallable,
  trimestresConsecutivos,
} from '/domain/reglas.js';
import { COLOR_META_BG15, COLOR_META_CSS, abrirBottomSheet, lanzarConfeti, renderAnilloSegmentadoSVG } from '/fx.js';
import { ICON_EDIT, iconoMetaSVG } from '/icons.js';

let trimestreSelIdx = null;
let mesPlanillaIdx = null;
let nodoExpandidoId = null;

export function seleccionarTrimestre(idx) {
  const n = Number(idx);
  if (Number.isInteger(n) && n >= 0 && n <= 3) {
    trimestreSelIdx = n;
    nodoExpandidoId = null;
  }
}

function sumarDiasISO(fechaStr, dias) {
  const d = new Date(`${fechaStr}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function ringMesHTML(pct, label, color = 'blue') {
  const val = pct === null || pct === undefined ? null : Math.min(100, Math.max(0, pct));
  const segs = val !== null && val > 0 ? [{ color, fraccion: val / 100 }] : [];
  return `
    <div class="month-item">
      <div class="ring-sm">
        ${renderAnilloSegmentadoSVG({ size: 72, strokeWidth: 7, porcentaje: val, segmentos: segs })}
      </div>
      <div class="item-title" style="font-size:14px;font-weight:600;">${label}</div>
    </div>
  `;
}

function progresoMesPorCalendario(ctx, anio, mesIdx0) {
  const pref = `${anio}-${String(mesIdx0 + 1).padStart(2, '0')}-`;
  const tareasMes = ctx.state.tareas.filter((t) => !t.deleted && String(t.fecha || '').startsWith(pref));
  if (tareasMes.length === 0) return null;
  const c = calcularCumplimiento({ tareas: tareasMes, habitos: [] });
  return c.porcentaje;
}

export function renderTrimestre(ctx) {
  const root = document.getElementById('trimestre-root');
  if (!root) return;
  root.innerHTML = '';

  const plan = (ctx.state.planesAnuales || []).find((p) => !p.deleted) || null;
  const trimDet = trimestreDetallable(new Date());
  const slots = trimestresConsecutivos(plan?.inicio || trimDet);

  if (trimestreSelIdx === null || trimestreSelIdx < 0 || trimestreSelIdx > 3) {
    const idxAct = slots.findIndex((s) => s.anio === trimDet.anio && s.trimestre === trimDet.trimestre);
    trimestreSelIdx = idxAct >= 0 ? idxAct : 0;
  }
  const slotSel = slots[trimestreSelIdx] || slots[0];
  const trimestreSel = slotSel.trimestre;

  const metasActivas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const meta =
    metasActivas.find((m) => {
      const mT = m.trimestre || inferirTrimestre(m.fechaFin);
      const mA = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : slotSel.anio));
      return mT === slotSel.trimestre && mA === slotSel.anio;
    }) ||
    metasActivas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimestreSel) ||
    null;

  // Selector de 4 trimestres + botón discreto Editar
  const topBarQ = document.createElement('div');
  topBarQ.className = 'section-head';
  topBarQ.style.marginBottom = '12px';

  const navQ = document.createElement('div');
  navQ.className = 'actions';
  navQ.style.flex = '1';
  slots.forEach((s, idx) => {
    const b = ctx.crearBotonSimple(
      `Q${s.trimestre} '${String(s.anio).slice(2)}`,
      () => {
        trimestreSelIdx = idx;
        nodoExpandidoId = null;
        ctx.render();
      },
      idx === trimestreSelIdx ? 'star-active' : ''
    );
    b.style.flex = '1';
    navQ.appendChild(b);
  });

  const btnEd = document.createElement('button');
  btnEd.type = 'button';
  btnEd.className = 'btn-sm btn-edit-view';
  btnEd.innerHTML = `${ICON_EDIT}<span>Editar</span>`;
  btnEd.addEventListener('click', () => {
    if (typeof ctx.editarEnPlan === 'function') ctx.editarEnPlan('checkpoints', meta?.id || null);
    else ctx.mostrarVista('plan');
  });

  topBarQ.append(navQ, btnEd);
  root.appendChild(topBarQ);

  if (!meta) {
    const cardEmpty = document.createElement('article');
    cardEmpty.className = 'card';
    cardEmpty.innerHTML = `
      <h2>Trimestre ${slotSel.trimestre} (${slotSel.anio})</h2>
      <p class="muted" style="margin:6px 0 12px;">Todavía no definiste una meta para este trimestre.</p>
    `;
    cardEmpty.appendChild(
      ctx.crearBotonSimple('Configurar en Plan', () => ctx.editarEnPlan?.('metas') || ctx.mostrarVista('plan'), 'primary')
    );
    root.appendChild(cardEmpty);
    return;
  }

  const progM = progresoMeta(meta, ctx.state.pasosRuta, ctx.state.tareas);
  const colorMeta = meta.color || 'blue';
  const pasosMetaAll = ctx.state.pasosRuta.filter((p) => !p.deleted && p.estado !== 'movido' && p.metaId === meta.id);
  const checkpointsDone = pasosMetaAll.filter((p) => p.estado === 'hecho').length;

  // Tarjeta limpia de progreso de la meta trimestral
  const cardHead = document.createElement('article');
  cardHead.className = 'card';
  cardHead.innerHTML = `
    <div class="section-head">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
        <span class="svg-circle-badge" style="width:40px;height:40px;border-radius:12px;background:${COLOR_META_BG15[colorMeta]};color:${COLOR_META_CSS[colorMeta]};">${iconoMetaSVG(meta)}</span>
        <div style="min-width:0;">
          <div class="muted" style="font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;">Trimestre ${slotSel.trimestre} · ${slotSel.anio}</div>
          <h2 style="margin-top:2px;">${meta.titulo}</h2>
        </div>
      </div>
      <span class="pill acc">${progM.porcentaje}%</span>
    </div>
    <div class="bar" style="margin:10px 0 6px;"><div class="bar-fill" style="width:${progM.porcentaje}%;background:${COLOR_META_CSS[colorMeta]};"></div></div>
    <div class="muted">${pasosMetaAll.length > 0 ? `${checkpointsDone} de ${pasosMetaAll.length} checkpoints completados` : `${progM.valorActual}/${meta.valorObjetivo} ${meta.metricaNombre}`}</div>
  `;
  root.appendChild(cardHead);

  // 3 meses pulidos con nombre real del mes
  const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const mBase = (slotSel.trimestre - 1) * 3;
  const m1P = progresoMes({ mes: 1, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas }).porcentaje ?? progresoMesPorCalendario(ctx, slotSel.anio, mBase);
  const m2P = progresoMes({ mes: 2, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas }).porcentaje ?? progresoMesPorCalendario(ctx, slotSel.anio, mBase + 1);
  const m3P = progresoMes({ mes: 3, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas }).porcentaje ?? progresoMesPorCalendario(ctx, slotSel.anio, mBase + 2);

  const cardMeses = document.createElement('article');
  cardMeses.className = 'card months-grid';
  cardMeses.innerHTML =
    ringMesHTML(m1P, NOMBRES_MES[mBase], colorMeta) +
    ringMesHTML(m2P, NOMBRES_MES[mBase + 1], colorMeta) +
    ringMesHTML(m3P, NOMBRES_MES[mBase + 2], colorMeta);
  root.appendChild(cardMeses);

  // Planilla mensual: puntos de color por cumplimiento
  const hoyISO = ctx.hoy();
  if (mesPlanillaIdx === null || mesPlanillaIdx < 0 || mesPlanillaIdx > 2) {
    const mesActualIdx = new Date().getMonth() % 3;
    mesPlanillaIdx = slotSel.trimestre === trimDet.trimestre ? mesActualIdx : 0;
  }
  const mesNum0 = mBase + mesPlanillaIdx;
  const cardPlanilla = document.createElement('article');
  cardPlanilla.className = 'card';
  const headPl = document.createElement('div');
  headPl.className = 'section-head';
  headPl.innerHTML = `<h2 class="section-label">${NOMBRES_MES[mesNum0]} ${slotSel.anio}</h2>`;
  const mesTabs = document.createElement('div');
  mesTabs.className = 'actions-nowrap';
  [0, 1, 2].forEach((idxM) => {
    mesTabs.appendChild(
      ctx.crearBotonSimple(NOMBRES_MES[mBase + idxM].slice(0, 3), () => {
        mesPlanillaIdx = idxM;
        ctx.render();
      }, idxM === mesPlanillaIdx ? 'star-active' : '')
    );
  });
  headPl.appendChild(mesTabs);

  const calGrid = document.createElement('div');
  calGrid.className = 'month-cal-grid';
  for (const dl of ['L', 'M', 'X', 'J', 'V', 'S', 'D']) {
    const dh = document.createElement('div');
    dh.className = 'month-cal-head';
    dh.textContent = dl;
    calGrid.appendChild(dh);
  }
  const primerDia = new Date(Date.UTC(slotSel.anio, mesNum0, 1));
  const offsetLun = (primerDia.getUTCDay() + 6) % 7;
  for (let i = 0; i < offsetLun; i++) {
    const emptyC = document.createElement('div');
    emptyC.setAttribute('aria-hidden', 'true');
    calGrid.appendChild(emptyC);
  }
  const diasEnMes = new Date(Date.UTC(slotSel.anio, mesNum0 + 1, 0)).getUTCDate();
  const habitosAll = ctx.state.habitos.filter((h) => !h.deleted && !esHabitoCopiaDeMeta(h, metasActivas));
  for (let d = 1; d <= diasEnMes; d++) {
    const fISO = `${slotSel.anio}-${String(mesNum0 + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const tDia = ctx.state.tareas.filter((t) => !t.deleted && t.fecha === fISO);
    const regsMap = new Map(
      ctx.state.registrosHabitos.filter((r) => !r.deleted && r.fecha === fISO).map((r) => [r.habitoId, r.estado])
    );
    const hDia = habitosAll.map((h) => ({ ...h, estadoHoy: regsMap.get(h.id) || 'pendiente' }));
    const pts = intensidadMensualDia({ metas: metasActivas, tareasDia: tDia, habitosDia: hDia });
    const cell = document.createElement('div');
    cell.className = `month-cal-cell ${fISO === hoyISO ? 'today' : ''}`;
    cell.innerHTML = `<span class="month-cal-num">${d}</span>`;
    const dots = document.createElement('div');
    dots.className = 'month-dots';
    for (const p of pts) {
      const dot = document.createElement('span');
      dot.className = 'month-dot';
      dot.style.background = COLOR_META_CSS[p.color] || 'var(--accent)';
      dot.style.opacity = (0.22 + 0.78 * (Number(p.brillo) || 0)).toFixed(2);
      dots.appendChild(dot);
    }
    cell.appendChild(dots);
    calGrid.appendChild(cell);
  }
  cardPlanilla.append(headPl, calGrid);
  root.appendChild(cardPlanilla);

  // Ruta vertical de checkpoints libres del usuario (orden 1..N) + legado si hubiera
  const pasosLista = ctx.state.pasosRuta
    .filter((p) => !p.deleted && p.estado !== 'movido' && p.metaId === meta.id && p.tipo !== 'evento')
    .sort((a, b) => (a.orden || a.semana || 99) - (b.orden || b.semana || 99));
  const eventos = ctx.state.pasosRuta.filter((p) => !p.deleted && p.metaId === meta.id && p.tipo === 'evento');

  const msgAgenda = document.createElement('div');
  msgAgenda.className = 'msg';

  const secRuta = document.createElement('div');
  secRuta.className = 'section-block';
  secRuta.innerHTML = '<div class="section-head"><h2 class="section-label">Checkpoints hacia tu meta</h2></div>';

  const routeList = document.createElement('div');
  routeList.className = 'route-zigzag';
  const svgConn = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgConn.setAttribute('class', 'zigzag-connector');
  svgConn.setAttribute('aria-hidden', 'true');
  routeList.appendChild(svgConn);
  const nodoBtns = [];

  if (pasosLista.length === 0 && eventos.length === 0) {
    const empty = document.createElement('article');
    empty.className = 'card';
    empty.innerHTML = `<div class="item-title">Sin checkpoints todavía</div><div class="muted" style="margin:6px 0 10px;">Agregalos desde Editar para armar tu camino paso a paso.</div>`;
    empty.appendChild(ctx.crearBotonSimple('Editar checkpoints', () => ctx.editarEnPlan?.('checkpoints', meta.id), 'primary'));
    routeList.appendChild(empty);
  }

  const zzPattern = [0, 1, 2, 1, 0, 5, 6, 5];
  const primerPendienteId = pasosLista.find((x) => x.estado !== 'hecho' && progresoPaso(x, ctx.state.tareas).porcentaje < 100)?.id || null;

  pasosLista.forEach((p, idxP) => {
    const prog = progresoPaso(p, ctx.state.tareas);
    const done = p.estado === 'hecho' || prog.porcentaje >= 100;
    const isNow = !done && p.id === primerPendienteId;
    const expandido = nodoExpandidoId ? nodoExpandidoId === p.id : isNow;
    const labelBadge = p.tipo === 'checkpoint' ? String(p.orden || idxP + 1) : `S${p.semana}`;

    const item = document.createElement('div');
    item.className = 'route-zigzag-item';

    const nodeWrap = document.createElement('div');
    nodeWrap.className = `duolingo-node-wrap zz-s${zzPattern[idxP % zzPattern.length]}`;

    const badgeBtn = document.createElement('button');
    badgeBtn.type = 'button';
    badgeBtn.className = `duolingo-node ${done ? 'done' : isNow ? 'now' : ''}`;
    badgeBtn.textContent = done ? '✓' : labelBadge;
    badgeBtn.setAttribute('aria-expanded', expandido ? 'true' : 'false');
    badgeBtn.setAttribute('aria-label', `${p.titulo}`);
    badgeBtn.addEventListener('click', () => {
      nodoExpandidoId = nodoExpandidoId === p.id ? '__none__' : p.id;
      ctx.render();
    });

    const miniLbl = document.createElement('div');
    miniLbl.className = 'muted';
    miniLbl.style.fontWeight = '600';
    miniLbl.style.textAlign = 'center';
    miniLbl.textContent = p.titulo;

    nodeWrap.append(badgeBtn, miniLbl);
    item.appendChild(nodeWrap);
    nodoBtns.push(badgeBtn);

    if (expandido) {
      const card = document.createElement('article');
      card.className = 'row-card';
      card.style.width = '100%';
      card.innerHTML = `
        <div class="section-head" style="margin-bottom:4px;">
          <b>${labelBadge}. ${p.titulo}</b>
          <span class="pill ${done ? 'ok' : isNow ? 'acc' : ''}">${done ? 'Completado' : 'Pendiente'}</span>
        </div>
      `;

      if (Array.isArray(p.submetas) && p.submetas.length > 0) {
        const subWrap = document.createElement('div');
        subWrap.className = 'submeta-list';
        p.submetas.forEach((s, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = `submeta-btn ${s.hecha ? 'hecha' : ''}`;
          btn.textContent = `${s.hecha ? '✓' : '○'} ${s.titulo}`;
          btn.addEventListener('click', () => {
            const nuevas = p.submetas.map((itemS, j) => (j === idx ? { ...itemS, hecha: !itemS.hecha } : itemS));
            ctx.guardarEnColeccion('pasosRuta', { ...p, submetas: nuevas });
          });
          subWrap.appendChild(btn);
        });
        card.appendChild(subWrap);
      }

      const rowAct = document.createElement('div');
      rowAct.className = 'actions';
      rowAct.append(
        ctx.crearBotonSimple(done ? 'Marcar pendiente' : 'Completar checkpoint', () => {
          if (!done) lanzarConfeti(850);
          ctx.guardarEnColeccion('pasosRuta', { ...p, estado: done ? 'pendiente' : 'hecho' });
        }, done ? '' : 'primary')
      );
      card.appendChild(rowAct);
      item.appendChild(card);
    }

    routeList.appendChild(item);
  });

  if (eventos.length > 0) {
    const evBar = document.createElement('div');
    evBar.className = 'actions';
    evBar.style.marginBottom = '12px';
    for (const ev of eventos) {
      const prog = progresoPaso(ev, ctx.state.tareas);
      const chip = ctx.crearBotonSimple(`+ Registrar ${ev.titulo.toLowerCase()} (${prog.hechas}/${prog.total})`, () => {
        const hoyStr = ctx.hoy();
        abrirBottomSheet({
          titulo: ev.titulo,
          renderBody: (body, cerrar) => {
            const agendarEnFecha = (fechaElegida) => {
              msgAgenda.textContent = '';
              const res = agendarEventoPaso({
                paso: ev,
                fecha: fechaElegida,
                tareasExistentes: ctx.state.tareas,
              });
              if (!res.ok) {
                msgAgenda.textContent = res.error;
                cerrar();
                return;
              }
              msgAgenda.textContent = `Agendado "${res.tarea.titulo}" para ${res.tarea.fecha}.`;
              cerrar();
              ctx.guardarEnColeccion('tareas', res.tarea);
            };
            const wrap = document.createElement('div');
            wrap.className = 'stack';
            const grid = document.createElement('div');
            grid.className = 'chips-grid';
            for (let d = 0; d < 10; d++) {
              const fISO = sumarDiasISO(hoyStr, d);
              const dt = new Date(`${fISO}T12:00:00Z`);
              const lbl = d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `${['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'][dt.getUTCDay()]} ${fISO.slice(5)}`;
              const cBtn = document.createElement('button');
              cBtn.type = 'button';
              cBtn.className = `chip-btn ${d === 0 ? 'selected' : ''}`;
              cBtn.textContent = lbl;
              cBtn.addEventListener('click', () => agendarEnFecha(fISO));
              grid.appendChild(cBtn);
            }
            wrap.appendChild(grid);
            body.appendChild(wrap);
          },
        });
      });
      evBar.appendChild(chip);
    }
    secRuta.appendChild(evBar);
  }

  // Nodo final = OBJETIVO REAL
  const itemFin = document.createElement('div');
  itemFin.className = 'route-zigzag-item';
  const nodeWrapFin = document.createElement('div');
  nodeWrapFin.className = 'duolingo-node-wrap zz-s0';
  const nodeFin = document.createElement('span');
  nodeFin.className = `duolingo-node ${progM.porcentaje >= 100 ? 'done' : 'now'}`;
  nodeFin.textContent = '🏆';
  const lblFin = document.createElement('div');
  lblFin.className = 'item-title';
  lblFin.style.textAlign = 'center';
  lblFin.textContent = meta.resultadoFinal || meta.titulo;
  nodeWrapFin.append(nodeFin, lblFin);
  itemFin.appendChild(nodeWrapFin);
  routeList.appendChild(itemFin);
  nodoBtns.push(nodeFin);

  requestAnimationFrame(() => {
    if (!routeList.isConnected || nodoBtns.length < 2) return;
    const rBox = routeList.getBoundingClientRect();
    svgConn.setAttribute('viewBox', `0 0 ${Math.max(1, rBox.width)} ${Math.max(1, rBox.height)}`);
    let dPath = '';
    for (let i = 0; i < nodoBtns.length - 1; i++) {
      const r1 = nodoBtns[i].getBoundingClientRect();
      const r2 = nodoBtns[i + 1].getBoundingClientRect();
      const x1 = r1.left - rBox.left + r1.width / 2;
      const y1 = r1.top - rBox.top + r1.height / 2;
      const x2 = r2.left - rBox.left + r2.width / 2;
      const y2 = r2.top - rBox.top + r2.height / 2;
      const my = (y1 + y2) / 2;
      dPath += `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)} `;
    }
    svgConn.innerHTML = `<path d="${dPath}" fill="none" stroke="var(--border)" stroke-width="4" stroke-linecap="round" />`;
  });

  secRuta.append(routeList, msgAgenda);
  root.appendChild(secRuta);
}
