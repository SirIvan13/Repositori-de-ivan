import {
  inferirTrimestre,
  progresoAnio,
  progresoMeta,
  trimestreDetallable,
  trimestresConsecutivos,
} from '/domain/reglas.js';
import { COLOR_META_BG15, COLOR_META_CSS, renderAnilloSegmentadoSVG } from '/fx.js';
import { ICON_EDIT, iconoMetaSVG } from '/icons.js';

function ringAnioHTML(resumenAnio, metasTodas = []) {
  const segs = (resumenAnio.porTrimestre || [])
    .filter((pt) => pt.porcentaje > 0)
    .map((pt) => {
      const m = pt.metaId ? metasTodas.find((x) => x.id === pt.metaId) : null;
      return {
        color: m?.color || 'blue',
        fraccion: Number(pt.porcentaje) / 400,
      };
    });
  return `
    <div class="ring-sm">
      ${renderAnilloSegmentadoSVG({
        size: 72,
        strokeWidth: 7,
        porcentaje: resumenAnio.porcentaje,
        segmentos: segs,
      })}
    </div>
  `;
}

export function renderAnio(ctx) {
  const root = document.getElementById('anio-root');
  if (!root) return;
  root.innerHTML = '';

  const planes = (ctx.state.planesAnuales || []).filter((p) => !p.deleted);
  const plan = planes[0] || null;
  const trimDet = trimestreDetallable(new Date());
  const inicioCiclo = plan?.inicio || trimDet;
  const slots = trimestresConsecutivos(inicioCiclo);
  const tituloAnios = slots[0].anio === slots[3].anio ? `${slots[0].anio}` : `${slots[0].anio}–${slots[3].anio}`;

  const metasTodas = (ctx.state.metas || []).filter((m) => !m.deleted);
  const pasosActivos = (ctx.state.pasosRuta || []).filter((p) => !p.deleted);
  const tareasActivas = (ctx.state.tareas || []).filter((t) => !t.deleted);

  const resumenAnio = progresoAnio(metasTodas, pasosActivos, tareasActivas, inicioCiclo);

  // Encabezado anual limpio + botón Editar
  const headCard = document.createElement('article');
  headCard.className = 'card';
  headCard.style.marginBottom = '12px';

  const headTop = document.createElement('div');
  headTop.className = 'section-head';
  headTop.innerHTML = `
    <div>
      <h2 style="margin:0;">Año ${tituloAnios}</h2>
      <div class="muted">${plan?.mision || 'Tu progreso en los 4 trimestres'}</div>
    </div>
  `;
  const btnEdAnio = document.createElement('button');
  btnEdAnio.type = 'button';
  btnEdAnio.className = 'btn-sm btn-edit-view';
  btnEdAnio.innerHTML = `${ICON_EDIT}<span>Editar</span>`;
  btnEdAnio.addEventListener('click', () => {
    if (typeof ctx.editarEnPlan === 'function') ctx.editarEnPlan('metas');
    else ctx.mostrarVista('plan');
  });
  headTop.appendChild(btnEdAnio);
  headCard.appendChild(headTop);

  const ringRow = document.createElement('div');
  ringRow.style.cssText = 'display:flex;align-items:center;gap:16px;margin-top:8px;';
  ringRow.innerHTML = `
    ${ringAnioHTML(resumenAnio, metasTodas)}
    <div class="progress-meta">
      <div class="item-title">Avance del año</div>
      <div class="muted">4 trimestres del ciclo actual</div>
    </div>
  `;
  headCard.appendChild(ringRow);
  root.appendChild(headCard);

  // 4 trimestres del año: dónde estás, qué cumpliste y qué falta
  const secMetas = document.createElement('section');
  secMetas.className = 'section-block';
  secMetas.innerHTML = `<div class="section-head"><h2 class="section-label">Los 4 trimestres</h2></div>`;
  const stack = document.createElement('div');
  stack.className = 'cards-stack';

  for (const slot of slots) {
    const q = slot.trimestre;
    const matchSlot = (m) => {
      const mTrim = m.trimestre || inferirTrimestre(m.fechaFin);
      if (mTrim !== q) return false;
      const mAnio = Number(m.anio || (m.fechaFin ? m.fechaFin.slice(0, 4) : slot.anio));
      return mAnio === slot.anio;
    };
    const meta =
      metasTodas.find((m) => m.activa !== false && matchSlot(m)) ||
      metasTodas.find((m) => matchSlot(m)) ||
      metasTodas.find((m) => m.activa !== false && (m.trimestre || inferirTrimestre(m.fechaFin)) === q && !m.anio) ||
      null;

    const esActual = slot.anio === trimDet.anio && q === trimDet.trimestre;
    const esPasado = slot.anio < trimDet.anio || (slot.anio === trimDet.anio && q < trimDet.trimestre);
    const estadoTxt = esActual ? 'Actual' : esPasado ? 'Completado' : 'Próximo';

    const card = document.createElement('article');
    card.className = 'card';
    if (esActual) card.style.borderColor = 'rgba(59, 130, 246, 0.45)';

    if (!meta) {
      card.innerHTML = `
        <div class="section-head" style="margin-bottom:0;">
          <div style="display:flex;align-items:center;gap:8px;">
            <span class="pill">Q${q} ${slot.anio}</span>
            <span class="muted">Sin meta definida</span>
          </div>
          <span class="pill">${estadoTxt}</span>
        </div>
      `;
      stack.appendChild(card);
      continue;
    }

    const prog = progresoMeta(meta, pasosActivos, tareasActivas);
    const colorKey = meta.color || 'blue';
    const pasosMeta = pasosActivos
      .filter((p) => p.estado !== 'movido' && p.metaId === meta.id)
      .sort((a, b) => (a.orden || a.semana || 99) - (b.orden || b.semana || 99));
    const hechosCount = pasosMeta.filter((p) => p.estado === 'hecho').length;

    card.innerHTML = `
      <div class="section-head">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;flex:1;">
          <span class="svg-circle-badge" style="width:36px;height:36px;border-radius:12px;background:${COLOR_META_BG15[colorKey]};color:${COLOR_META_CSS[colorKey]};">${iconoMetaSVG(meta)}</span>
          <div style="min-width:0;">
            <div class="muted" style="font-size:12px;">Trimestre ${q} · ${slot.anio} · ${estadoTxt}</div>
            <div class="item-title" style="overflow-wrap:anywhere;">${meta.titulo}</div>
          </div>
        </div>
        <span class="pill ${esActual ? 'acc' : ''}">${prog.porcentaje}%</span>
      </div>
      <div class="bar" style="margin:8px 0;"><div class="bar-fill" style="width:${Math.min(100, Math.max(0, prog.porcentaje))}%;background:${COLOR_META_CSS[colorKey]};"></div></div>
      <div class="muted">${pasosMeta.length > 0 ? `${hechosCount} de ${pasosMeta.length} checkpoints cumplidos` : `${prog.valorActual}/${meta.valorObjetivo} ${meta.metricaNombre}`}</div>
    `;
    card.style.cursor = 'pointer';
    card.addEventListener('click', () => {
      if (typeof ctx.abrirTrimestre === 'function') ctx.abrirTrimestre(slot.indice - 1);
    });
    stack.appendChild(card);
  }

  secMetas.appendChild(stack);
  root.appendChild(secMetas);
}
