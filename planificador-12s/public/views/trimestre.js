import {
  agendarEventoPaso,
  inferirTrimestre,
  progresoMes,
  progresoPaso,
  semanaDelTrimestre,
  trimestreDetallable,
} from '/domain/reglas.js';
import { renderEditorRuta } from '/views/plan.js';
import { lanzarConfeti, renderMascotaSVG } from '/fx.js';

let trimestreSel = null;
let editandoRutaEnTrimestre = false;

function ringMesHTML(pct, label, sub) {
  const size = 72;
  const sw = 7;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const val = pct === null || pct === undefined ? 0 : Math.min(100, Math.max(0, pct));
  const offset = c * (1 - val / 100);
  return `
    <div class="month-item">
      <div class="ring-sm">
        <svg class="ring-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
          <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" />
          <circle class="ring-fg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
        </svg>
        <span class="ring-text">${pct === null ? '—' : `${val}%`}</span>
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

  const trimDet = trimestreDetallable();
  if (!trimestreSel) trimestreSel = trimDet.trimestre;

  const semInfo = semanaDelTrimestre(new Date());
  const metasActivas = ctx.state.metas.filter((m) => !m.deleted && m.activa !== false);
  const meta =
    metasActivas.find((m) => (m.trimestre || inferirTrimestre(m.fechaFin)) === trimestreSel) || null;

  // Selector de trimestre Q1..Q4
  const navQ = document.createElement('div');
  navQ.className = 'actions';
  navQ.style.marginBottom = '16px';
  for (let q = 1; q <= 4; q++) {
    const b = ctx.crearBotonSimple(
      `Q${q}`,
      () => {
        trimestreSel = q;
        editandoRutaEnTrimestre = false;
        ctx.render();
      },
      q === trimestreSel ? 'star-active' : ''
    );
    b.style.flex = '1';
    navQ.appendChild(b);
  }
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
      ${renderMascotaSVG('saluda', `Todavía no elegiste una meta para Q${trimestreSel}.`)}
      <h2>Q${trimestreSel} sin meta activa</h2>
      <p class="muted">Armala en menos de 3 minutos desde el asistente.</p>
    `;
    cardEmpty.appendChild(
      ctx.crearBotonSimple('Armar plan en Plan', () => ctx.mostrarVista('plan'), 'primary')
    );
    root.appendChild(cardEmpty);
    return;
  }

  // Encabezado meta + métrica anticipada + número gigante
  const cardHead = document.createElement('article');
  cardHead.className = 'card';
  cardHead.innerHTML = `
    <div class="section-head">
      <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">
        <span class="goal-badge goal-${meta.color || 'blue'}">${meta.icono || '🎯'} Q${trimestreSel}</span>
        <h2>${meta.titulo}</h2>
      </div>
      <span class="pill acc">S${semInfo.semana}/12 (+1 rev.)</span>
    </div>
    <div class="stat-giant" style="margin:6px 0;">${meta.valorActual}/${meta.valorObjetivo}</div>
    <div class="habito-regla">${meta.metricaNombre}</div>
    ${meta.resultadoFinal ? `<div class="muted">Resultado esperado: ${meta.resultadoFinal}</div>` : ''}
  `;
  const actMeta = document.createElement('div');
  actMeta.className = 'actions';
  actMeta.style.marginTop = '8px';
  actMeta.append(
    ctx.crearBotonSimple('+1 métrica', () =>
      ctx.guardarEnColeccion('metas', { ...meta, valorActual: Number(meta.valorActual) + 1 })
    ),
    ctx.crearBotonSimple('-1', () =>
      ctx.guardarEnColeccion('metas', { ...meta, valorActual: Math.max(0, Number(meta.valorActual) - 1) })
    ),
    ctx.crearBotonSimple('Editar ruta', () => {
      editandoRutaEnTrimestre = true;
      ctx.render();
    })
  );
  cardHead.appendChild(actMeta);
  root.appendChild(cardHead);

  // 3 círculos de mes (sem 1-4, 5-8, 9-12)
  const m1 = progresoMes({ mes: 1, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const m2 = progresoMes({ mes: 2, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const m3 = progresoMes({ mes: 3, metaId: meta.id, pasos: ctx.state.pasosRuta, tareas: ctx.state.tareas });
  const cardMeses = document.createElement('article');
  cardMeses.className = 'card months-grid';
  cardMeses.innerHTML =
    ringMesHTML(m1.porcentaje, 'Mes 1', 'sem 1–4') +
    ringMesHTML(m2.porcentaje, 'Mes 2', 'sem 5–8') +
    ringMesHTML(m3.porcentaje, 'Mes 3', 'sem 9–12');
  root.appendChild(cardMeses);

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
  routeList.className = 'route-list route-zigzag';

  if (semanales.length === 0 && eventos.length === 0) {
    const empty = document.createElement('article');
    empty.className = 'card';
    empty.innerHTML = `${renderMascotaSVG('saluda', 'Este trimestre todavía no tiene pasos en zigzag.')}<div class="muted">Agregá pasos o usá el generador desde Plan.</div>`;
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

  semanales.forEach((p, idxP) => {
    const prog = progresoPaso(p, ctx.state.tareas);
    const done = p.estado === 'hecho' || prog.porcentaje >= 100;
    const isNow = !done && Number(p.semana) === semInfo.semana && trimestreSel === semInfo.trimestre;
    const isMoved = Boolean(p.origenSemana && p.origenSemana !== p.semana);

    const step = document.createElement('div');
    step.className = `route-step ${done ? 'done' : isNow ? 'now' : ''} ${isMoved ? 'moved' : ''} ${idxP % 2 === 0 ? 'zz-left' : 'zz-right'}`;

    const badge = document.createElement('span');
    badge.className = 'step-badge';
    badge.textContent = done ? '✓' : `S${p.semana}`;

    const card = document.createElement('article');
    card.className = 'row-card';
    card.innerHTML = `
      <div class="section-head" style="margin-bottom:4px;">
        <b>${p.titulo}</b>
        <span class="pill ${isNow ? 'acc' : ''}">${prog.hechas}/${prog.total}</span>
      </div>
      <div class="bar ${done ? 'ok' : ''}"><div class="bar-fill" style="width:${prog.porcentaje}%"></div></div>
    `;

    const metaTags = [];
    if (p.variante) metaTags.push(`variante: ${p.variante}`);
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
          const nuevas = p.submetas.map((item, j) => (j === idx ? { ...item, hecha: !item.hecha } : item));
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

    step.append(badge, card);
    routeList.appendChild(step);
  });

  // Eventos (sin semana fija)
  for (const ev of eventos) {
    const prog = progresoPaso(ev, ctx.state.tareas);
    const done = prog.porcentaje >= 100;
    const step = document.createElement('div');
    step.className = `route-step ${done ? 'done' : ''}`;

    const badge = document.createElement('span');
    badge.className = 'step-badge';
    badge.textContent = '⚡';

    const card = document.createElement('article');
    card.className = 'row-card';
    card.innerHTML = `
      <div class="section-head" style="margin-bottom:4px;">
        <b>${ev.titulo}</b>
        <span class="pill acc">evento · ${prog.hechas}/${prog.total}</span>
      </div>
      <div class="bar ${done ? 'ok' : ''}"><div class="bar-fill" style="width:${prog.porcentaje}%"></div></div>
    `;

    if (Array.isArray(ev.submetas) && ev.submetas.length > 0) {
      const det = document.createElement('details');
      det.className = 'collapsible';
      det.innerHTML = `<summary>Plantilla de submetas (${ev.submetas.length})</summary>`;
      const ul = document.createElement('div');
      ul.className = 'submeta-list';
      for (const s of ev.submetas) {
        const item = document.createElement('div');
        item.className = 'muted';
        item.textContent = `○ ${s.titulo}`;
        ul.appendChild(item);
      }
      det.appendChild(ul);
      card.appendChild(det);
    }

    const agForm = document.createElement('div');
    agForm.className = 'row-form';
    const inpFecha = document.createElement('input');
    inpFecha.type = 'date';
    inpFecha.value = ctx.hoy();
    inpFecha.setAttribute('aria-label', 'Fecha para agendar evento');
    const btnAg = ctx.crearBotonSimple('Ocurrió / agendar', () => {
      msgAgenda.textContent = '';
      const res = agendarEventoPaso({
        paso: ev,
        fecha: inpFecha.value || ctx.hoy(),
        tareasExistentes: ctx.state.tareas,
      });
      if (!res.ok) {
        msgAgenda.textContent = res.error;
        return;
      }
      msgAgenda.textContent = `Agendado "${res.tarea.titulo}" para ${res.tarea.fecha}.`;
      ctx.guardarEnColeccion('tareas', res.tarea);
    });
    agForm.append(inpFecha, btnAg);
    card.appendChild(agForm);

    step.append(badge, card);
    routeList.appendChild(step);
  }

  // S13 Revisión de trimestre
  const step13 = document.createElement('div');
  step13.className = `route-step ${semInfo.esRevision && trimestreSel === semInfo.trimestre ? 'now' : ''}`;
  step13.innerHTML = `
    <span class="step-badge">S13</span>
    <article class="row-card">
      <b>Revisión de trimestre</b>
      <div class="muted">Cierre de Q${trimestreSel} + detalle de la ruta de Q${trimestreSel === 4 ? 1 : trimestreSel + 1} (no admite PasoRuta).</div>
    </article>
  `;
  routeList.appendChild(step13);

  secRuta.append(routeList, msgAgenda);
  root.appendChild(secRuta);
}
