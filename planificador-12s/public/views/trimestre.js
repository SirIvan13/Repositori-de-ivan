import {
  agendarEventoPaso,
  estadoPretemporada,
  inferirTrimestre,
  intensidadMensualDia,
  progresoMes,
  progresoPaso,
  semanaDelTrimestre,
  trimestreDetallable,
  trimestresConsecutivos,
  valorActualDerivadoMeta,
} from '/domain/reglas.js';
import { renderEditorRuta } from '/views/plan.js';
import { COLOR_META_CSS, abrirBottomSheet, lanzarConfeti, renderAnilloSegmentadoSVG } from '/fx.js';

let trimestreSelIdx = null;
let mesPlanillaIdx = null;
let editandoRutaEnTrimestre = false;
let nodoExpandidoId = null;

function sumarDiasISO(fechaStr, dias) {
  const d = new Date(`${fechaStr}T12:00:00`);
  d.setDate(d.getDate() + dias);
  return new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

function ringMesHTML(pct, label, sub, color = 'blue') {
  const val = pct === null || pct === undefined ? null : Math.min(100, Math.max(0, pct));
  const segs = val !== null && val > 0 ? [{ color, fraccion: val / 100 }] : [];
  return `
    <div class="month-item">
      <div class="ring-sm">
        ${renderAnilloSegmentadoSVG({ size: 72, strokeWidth: 7, porcentaje: val, segmentos: segs })}
      </div>
      <div class="item-title" style="font-size:14px;">${label}</div>
      <div class="muted">${sub}</div>
    </div>
  `;
}

export function renderTrimestre(ctx) {
  const root = document.getElementById('trimestre-root');
  if (!root) return;
  root.innerHTML = '';

  const plan = (ctx.state.planesAnuales || []).find((p) => !p.deleted) || null;
  const trimDet = trimestreDetallable(new Date());
  const slots = trimestresConsecutivos(plan?.inicio || trimDet);
  const pre = estadoPretemporada(plan, new Date());
  const semInfo = semanaDelTrimestre(new Date());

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

  // Selector de 4 trimestres consecutivos con año real
  const navQ = document.createElement('div');
  navQ.className = 'actions';
  navQ.style.marginBottom = '16px';
  slots.forEach((s, idx) => {
    const b = ctx.crearBotonSimple(
      `Q${s.trimestre} '${String(s.anio).slice(2)}`,
      () => {
        trimestreSelIdx = idx;
        editandoRutaEnTrimestre = false;
        nodoExpandidoId = null;
        ctx.render();
      },
      idx === trimestreSelIdx ? 'star-active' : ''
    );
    b.style.flex = '1';
    navQ.appendChild(b);
  });
  root.appendChild(navQ);

  if (editandoRutaEnTrimestre && meta) {
    renderEditorRuta(root, ctx, meta.id, () => {
      editandoRutaEnTrimestre = false;
      ctx.render();
    });
    return;
  }

  if (!meta) {
    const cardEmpty = document.createElement('article');
    cardEmpty.className = 'card';
    cardEmpty.innerHTML = `
      <h2>Q${slotSel.trimestre} ${slotSel.anio} sin meta activa</h2>
      <p class="muted">Armala en menos de 3 minutos desde el asistente.</p>
    `;
    cardEmpty.appendChild(
      ctx.crearBotonSimple('Armar plan en Plan', () => ctx.mostrarVista('plan'), 'primary')
    );
    root.appendChild(cardEmpty);
    return;
  }

  // Encabezado meta + métrica derivada + número gigante
  const derivado = valorActualDerivadoMeta(meta, ctx.state.pasosRuta, ctx.state.tareas);
  const ajusteActual = Number(meta.ajusteManual) || 0;
  const esSemPre = pre.enPretemporada && slotSel.anio === pre.inicio.anio && slotSel.trimestre === pre.inicio.trimestre;
  const pillSemTxt = esSemPre ? 'Pretemporada' : `Sem ${semInfo.semana}/12`;

  const cardHead = document.createElement('article');
  cardHead.className = 'card';
  cardHead.innerHTML = `
    <div class="section-head">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">
        <span class="goal-badge goal-${meta.color || 'blue'}">${meta.icono || '🎯'} Q${slotSel.trimestre} ${slotSel.anio}</span>
        <h2>${meta.titulo}</h2>
      </div>
      <span class="pill acc">${pillSemTxt}</span>
    </div>
    <div class="stat-giant" style="margin:6px 0;">${derivado}/${meta.valorObjetivo}</div>
    <div class="habito-regla">${meta.metricaNombre}</div>
    ${meta.resultadoFinal ? `<div class="muted">Resultado esperado: ${meta.resultadoFinal}</div>` : ''}
  `;
  const actMeta = document.createElement('div');
  actMeta.className = 'actions';
  actMeta.style.marginTop = '8px';
  actMeta.append(
    ctx.crearBotonSimple('+1 corrección', () =>
      ctx.guardarEnColeccion('metas', { ...meta, ajusteManual: ajusteActual + 1, valorActual: derivado + 1 })
    ),
    ctx.crearBotonSimple('-1 corrección', () =>
      ctx.guardarEnColeccion('metas', { ...meta, ajusteManual: ajusteActual - 1, valorActual: Math.max(0, derivado - 1) })
    ),
    ctx.crearBotonSimple('Editar ruta', () => {
      editandoRutaEnTrimestre = true;
      ctx.render();
    }),
    ctx.crearBotonSimple('Identidad y plan', () => {
      abrirBottomSheet({
        titulo: 'Identidad y plan ante obstáculos',
        renderBody: (body, cerrar) => {
          const f = document.createElement('form');
          f.className = 'stack';
          const idVal = meta.identidad || '';
          const obsVal = meta.woop?.obstaculo || '';
          const planVal = meta.woop?.planSiEntonces || '';
          f.innerHTML = `
            <label class="field"><span class="field-label">Soy alguien que… (identidad)</span>
            <input name="identidad" type="text" placeholder="Ej. Una persona constante" value="${idVal}" /></label>
            <label class="field"><span class="field-label">Obstáculo frecuente</span>
            <input name="obstaculo" type="text" placeholder="Ej. Llego cansado a la tarde" value="${obsVal}" /></label>
            <label class="field"><span class="field-label">Si pasa eso, entonces…</span>
            <input name="plan" type="text" placeholder="Ej. Hago 1 unidad antes de sentarme" value="${planVal}" /></label>
            <button class="primary" type="submit">Guardar</button>
          `;
          f.addEventListener('submit', (e) => {
            e.preventDefault();
            const identidad = f.identidad.value.trim();
            const obs = f.obstaculo.value.trim();
            const plan = f.plan.value.trim();
            cerrar();
            ctx.guardarEnColeccion('metas', {
              ...meta,
              identidad,
              woop: obs || plan ? { obstaculo: obs, planSiEntonces: plan } : null,
            });
          });
          body.appendChild(f);
        },
      });
    })
  );
  cardHead.appendChild(actMeta);
  root.appendChild(cardHead);

  // 3 círculos de mes segmentados con color de la meta (sem 1-4, 5-8, 9-12)
  const m1 = progresoMes({ mes: 1, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const m2 = progresoMes({ mes: 2, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const m3 = progresoMes({ mes: 3, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const colorMeta = meta.color || 'blue';
  const cardMeses = document.createElement('article');
  cardMeses.className = 'card months-grid';
  cardMeses.innerHTML =
    ringMesHTML(m1.porcentaje, 'Mes 1', 'sem 1–4', colorMeta) +
    ringMesHTML(m2.porcentaje, 'Mes 2', 'sem 5–8', colorMeta) +
    ringMesHTML(m3.porcentaje, 'Mes 3', 'sem 9–12', colorMeta);
  root.appendChild(cardMeses);

  // Planilla mensual: hasta 3 colores por día con brillo proporcional al cumplimiento
  const hoyISO = ctx.hoy();
  if (mesPlanillaIdx === null || mesPlanillaIdx < 0 || mesPlanillaIdx > 2) {
    const mesActualIdx = new Date().getMonth() % 3;
    mesPlanillaIdx = slotSel.trimestre === trimDet.trimestre ? mesActualIdx : 0;
  }
  const mesNum0 = (slotSel.trimestre - 1) * 3 + mesPlanillaIdx;
  const NOMBRES_MES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
  const cardPlanilla = document.createElement('article');
  cardPlanilla.className = 'card';
  const headPl = document.createElement('div');
  headPl.className = 'section-head';
  headPl.innerHTML = `<h2 class="section-label">Planilla mensual · ${NOMBRES_MES[mesNum0]} ${slotSel.anio}</h2>`;
  const mesTabs = document.createElement('div');
  mesTabs.className = 'actions-nowrap';
  ['M1', 'M2', 'M3'].forEach((lbl, idxM) => {
    mesTabs.appendChild(
      ctx.crearBotonSimple(lbl, () => {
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
  const habitosAll = ctx.state.habitos.filter((h) => !h.deleted);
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
      dot.style.opacity = (0.18 + 0.82 * (Number(p.brillo) || 0)).toFixed(2);
      dots.appendChild(dot);
    }
    cell.appendChild(dots);
    calGrid.appendChild(cell);
  }
  cardPlanilla.append(headPl, calGrid);
  root.appendChild(cardPlanilla);

  // Ruta vertical S1-S12 + eventos + S13 revisión
  const pasosMeta = ctx.state.pasosRuta.filter((p) => !p.deleted && p.metaId === meta.id);
  const semanales = pasosMeta
    .filter((p) => p.tipo !== 'evento')
    .sort((a, b) => Number(a.semana) - Number(b.semana));
  const eventos = pasosMeta.filter((p) => p.tipo === 'evento');

  const msgAgenda = document.createElement('div');
  msgAgenda.className = 'msg';

  const secRuta = document.createElement('div');
  secRuta.className = 'section-block';
  secRuta.innerHTML = '<div class="section-head"><h2 class="section-label">Ruta del trimestre</h2></div>';

  const routeList = document.createElement('div');
  routeList.className = 'route-zigzag';
  const svgConn = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svgConn.setAttribute('class', 'zigzag-connector');
  svgConn.setAttribute('aria-hidden', 'true');
  routeList.appendChild(svgConn);
  const nodoBtns = [];

  if (semanales.length === 0 && eventos.length === 0) {
    const empty = document.createElement('article');
    empty.className = 'card';
    empty.innerHTML = `<div class="item-title">Sin pasos semanales todavía</div><div class="muted" style="margin:6px 0 10px;">Agregá pasos o usá el generador desde Plan.</div>`;
    if (Array.isArray(meta.hitos) && meta.hitos.length > 0) {
      const ul = document.createElement('div');
      ul.className = 'submeta-list';
      meta.hitos.forEach((h, i) => {
        const div = document.createElement('div');
        div.className = 'muted';
        div.textContent = `Mes ${i + 1}: ${h.titulo} ${h.completado ? '✓' : ''}`;
        ul.appendChild(div);
      });
      empty.appendChild(ul);
    }
    empty.appendChild(ctx.crearBotonSimple('Editar ruta', () => {
      editandoRutaEnTrimestre = true;
      ctx.render();
    }, 'primary'));
    routeList.appendChild(empty);
  }

  const zzPattern = [0, 1, 2, 1, 0, 5, 6, 5];
  semanales.forEach((p, idxP) => {
    const prog = progresoPaso(p, ctx.state.tareas);
    const done = p.estado === 'hecho' || prog.porcentaje >= 100;
    const isNow =
      !done &&
      ((esSemPre && Number(p.semana) === 1) ||
        (!esSemPre && Number(p.semana) === semInfo.semana && slotSel.trimestre === semInfo.trimestre && slotSel.anio === semInfo.anio));
    const isMoved = Boolean(p.origenSemana && p.origenSemana !== p.semana);
    const expandido = nodoExpandidoId ? nodoExpandidoId === p.id : isNow;

    const item = document.createElement('div');
    item.className = 'route-zigzag-item';

    const nodeWrap = document.createElement('div');
    nodeWrap.className = `duolingo-node-wrap zz-s${zzPattern[idxP % zzPattern.length]}`;

    const badgeBtn = document.createElement('button');
    badgeBtn.type = 'button';
    badgeBtn.className = `duolingo-node ${done ? 'done' : isNow ? 'now' : ''} ${isMoved ? 'moved' : ''}`;
    badgeBtn.textContent = done ? '✓' : `S${p.semana}`;
    badgeBtn.setAttribute('aria-expanded', expandido ? 'true' : 'false');
    badgeBtn.setAttribute('aria-label', `Semana ${p.semana}: ${p.titulo}`);
    badgeBtn.addEventListener('click', () => {
      nodoExpandidoId = nodoExpandidoId === p.id ? '__none__' : p.id;
      ctx.render();
    });

    const miniLbl = document.createElement('div');
    miniLbl.className = 'muted';
    miniLbl.style.fontWeight = '700';
    miniLbl.style.textAlign = 'center';
    miniLbl.textContent = `${p.titulo} (${prog.hechas}/${prog.total})`;

    nodeWrap.append(badgeBtn, miniLbl);
    item.appendChild(nodeWrap);
    nodoBtns.push(badgeBtn);

    if (expandido) {
      const card = document.createElement('article');
      card.className = 'row-card';
      card.style.width = '100%';
      card.innerHTML = `
        <div class="section-head" style="margin-bottom:4px;">
          <b>S${p.semana} · ${p.titulo}</b>
          <span class="pill ${isNow ? 'acc' : ''}">${prog.hechas}/${prog.total}</span>
        </div>
        <div class="bar ${done ? 'ok' : ''}"><div class="bar-fill" style="width:${prog.porcentaje}%"></div></div>
      `;

      const metaTags = [];
      if (p.variante && !String(p.titulo || '').toLowerCase().includes(String(p.variante).toLowerCase())) {
        metaTags.push(p.variante);
      }
      if (isMoved) metaTags.push(`movido de S${p.origenSemana}`);
      if (metaTags.length > 0) {
        const tagEl = document.createElement('div');
        tagEl.className = 'muted';
        tagEl.textContent = metaTags.join(' · ');
        card.appendChild(tagEl);
      }

      if (Array.isArray(p.submetas) && p.submetas.length > 0) {
        const det = document.createElement('details');
        det.className = 'collapsible';
        det.innerHTML = `<summary>Submetas (${p.submetas.filter((s) => s.hecha).length}/${p.submetas.length})</summary>`;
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
        det.appendChild(subWrap);
        card.appendChild(det);
      }

      const rowAct = document.createElement('div');
      rowAct.className = 'actions';
      rowAct.append(
        ctx.crearBotonSimple(done ? 'Reabrir' : 'Marcar hecho', () => {
          if (!done) lanzarConfeti(850);
          ctx.guardarEnColeccion('pasosRuta', { ...p, estado: done ? 'pendiente' : 'hecho' });
        }, done ? '' : 'primary')
      );
      card.appendChild(rowAct);
      item.appendChild(card);
    }

    routeList.appendChild(item);
  });

  // Botones/chips separados para eventos (fuera del camino principal)
  if (eventos.length > 0) {
    const evBar = document.createElement('div');
    evBar.className = 'actions';
    evBar.style.marginBottom = '12px';
    for (const ev of eventos) {
      const prog = progresoPaso(ev, ctx.state.tareas);
      const chip = ctx.crearBotonSimple(`+ Registrar ${ev.titulo.toLowerCase()} (${prog.hechas}/${prog.total})`, () => {
        const hoyISO = ctx.hoy();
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
            if (Array.isArray(ev.submetas) && ev.submetas.length > 0) {
              const ul = document.createElement('div');
              ul.className = 'submeta-list';
              for (const s of ev.submetas) {
                const line = document.createElement('div');
                line.className = 'muted';
                line.textContent = `○ ${s.titulo}`;
                ul.appendChild(line);
              }
              wrap.appendChild(ul);
            }
            const grid = document.createElement('div');
            grid.className = 'chips-grid';
            for (let d = 0; d < 10; d++) {
              const fISO = sumarDiasISO(hoyISO, d);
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

  // Nodo final del camino = OBJETIVO REAL (nunca un evento)
  const itemFin = document.createElement('div');
  itemFin.className = 'route-zigzag-item';
  const nodeWrapFin = document.createElement('div');
  nodeWrapFin.className = 'duolingo-node-wrap zz-s0';
  const nodeFin = document.createElement('span');
  nodeFin.className = `duolingo-node ${derivado >= (Number(meta.valorObjetivo) || 1) ? 'done' : 'now'}`;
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

  // S13 Revisión de trimestre (tarjeta aparte debajo de la ruta)
  const card13 = document.createElement('article');
  card13.className = 'row-card';
  card13.style.marginTop = '12px';
  if (semInfo.esRevision && slotSel.trimestre === semInfo.trimestre) {
    card13.style.borderColor = 'var(--accent)';
  }
  card13.innerHTML = `
    <div class="section-head" style="margin-bottom:0;">
      <b>S13 · Revisión de trimestre</b>
      <span class="pill">Cierre</span>
    </div>
  `;
  root.appendChild(card13);
}
