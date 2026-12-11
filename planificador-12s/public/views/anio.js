import {
  MAX_HITOS_META,
  inferirTrimestre,
  moverPaso,
  progresoAnio,
  progresoMeta,
  progresoPaso,
  semanaDelTrimestre,
  trimestreDetallable,
  trimestresConsecutivos,
} from '/domain/reglas.js';
import { renderMascotaSVG } from '/fx.js';

let editandoHitoKey = null;
let editandoPasoId = null;
let editandoAreas = false;

function ringAnioHTML(pct) {
  const size = 72;
  const sw = 7;
  const r = (size - sw) / 2;
  const c = 2 * Math.PI * r;
  const val = Math.min(100, Math.max(0, Number(pct) || 0));
  const offset = c * (1 - val / 100);
  return `
    <div class="ring-sm">
      <svg class="ring-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" />
        <circle class="ring-fg ${val === 100 ? 'completo' : ''}" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />
      </svg>
      <span class="ring-text">${val}%</span>
    </div>
  `;
}

function normalizarHito(h) {
  if (typeof h === 'string') return { titulo: h, completado: false };
  return { titulo: String(h?.titulo || '').trim(), completado: Boolean(h?.completado) };
}

function capitalizar(str) {
  const s = String(str || '');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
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
  const semInfo = semanaDelTrimestre(new Date());
  const tituloAnios = slots[0].anio === slots[3].anio ? `${slots[0].anio}` : `${slots[0].anio}–${slots[3].anio}`;

  const metasTodas = (ctx.state.metas || []).filter((m) => !m.deleted);
  const pasosActivos = (ctx.state.pasosRuta || []).filter((p) => !p.deleted);
  const tareasActivas = (ctx.state.tareas || []).filter((t) => !t.deleted);

  const resumenAnio = progresoAnio(metasTodas, pasosActivos, tareasActivas, inicioCiclo);
  const metasActivasCount = resumenAnio.porTrimestre.filter((x) => Boolean(x.metaId)).length;

  // Encabezado + anillo anual (sin % duplicado)
  const headCard = document.createElement('article');
  headCard.className = 'card';
  headCard.style.marginBottom = '16px';
  headCard.innerHTML = `
    <div class="section-head">
      <div>
        <h2 style="margin:0;">Ciclo ${tituloAnios}</h2>
        <div class="muted">${plan?.mision ? `Misión: ${plan.mision}` : 'Definí tu misión y metas en Plan.'}</div>
      </div>
      <span class="pill acc">${metasActivasCount}/4 metas</span>
    </div>
    ${!plan ? renderMascotaSVG('saluda', 'Todavía no armaste tu cadena del año.') : ''}
    <div style="display:flex;align-items:center;gap:16px;margin-top:12px;">
      ${ringAnioHTML(resumenAnio.porcentaje)}
      <div class="progress-meta">
        <div class="item-title">Progreso del ciclo</div>
        <div class="muted">Promedio de los 4 trimestres consecutivos</div>
      </div>
    </div>
  `;
  if (!plan) {
    const acts = document.createElement('div');
    acts.className = 'actions';
    acts.style.marginTop = '12px';
    acts.appendChild(ctx.crearBotonSimple('Armar plan anual', () => ctx.mostrarVista('plan'), 'primary'));
    headCard.appendChild(acts);
  }
  root.appendChild(headCard);

  // 4 Metas consecutivas (ej. Q1 2027..Q4 2027)
  const secMetas = document.createElement('section');
  secMetas.className = 'section-block';
  secMetas.innerHTML = `<div class="section-head"><span class="section-title">CADENA DE METAS</span></div>`;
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

    const card = document.createElement('article');
    card.className = 'card';
    if (q === trimDet.trimestre && slot.anio === trimDet.anio) card.style.borderColor = 'var(--accent)';

    if (!meta) {
      card.innerHTML = `
        <div class="section-head" style="margin-bottom:0;">
          <div>
            <span class="pill">Q${q} ${slot.anio}</span>
            <span class="muted" style="margin-left:8px;">Sin meta asignada</span>
          </div>
        </div>
      `;
      const acts = document.createElement('div');
      acts.className = 'actions';
      acts.style.marginTop = '8px';
      acts.appendChild(ctx.crearBotonSimple('Configurar en Plan', () => ctx.mostrarVista('plan')));
      card.appendChild(acts);
      stack.appendChild(card);
      continue;
    }

    const prog = progresoMeta(meta, pasosActivos, tareasActivas);
    const pasosMeta = pasosActivos
      .filter((p) => p.metaId === meta.id)
      .sort((a, b) => (a.semana || 99) - (b.semana || 99));
    const hitos = (Array.isArray(meta.hitos) ? meta.hitos : []).map(normalizarHito);

    const top = document.createElement('div');
    top.innerHTML = `
      ${slot.indice > 1 && meta.eslabon ? `<div class="chain-link"><span class="chain-link-lbl">↓ porque ${meta.eslabon}</span></div>` : ''}
      <div class="section-head">
        <div style="display:flex;align-items:center;gap:8px;min-width:0;flex:1;">
          <span class="goal-badge goal-${meta.color || 'blue'}">${meta.icono || '🎯'} Q${q} ${slot.anio}</span>
          <span class="item-title" style="overflow-wrap:anywhere;">${meta.titulo}</span>
        </div>
        <span class="pill">${prog.porcentaje}%</span>
      </div>
      <div class="muted" style="margin-bottom:8px;">
        ${meta.metricaNombre}: ${prog.valorActual}/${meta.valorObjetivo}${meta.activa === false ? ' · Archivada' : ''}
      </div>
      <div class="bar ${prog.porcentaje >= 100 ? 'ok' : ''}">
        <div class="bar-fill" style="width:${Math.min(100, Math.max(0, prog.porcentaje))}%"></div>
      </div>
    `;
    card.appendChild(top);

    // Desplegable con puntos clave (pasos de ruta si existen, o hitos de meses 1-3)
    const det = document.createElement('details');
    det.className = 'collapsible';
    det.style.marginTop = '8px';
    const summary = document.createElement('summary');
    const totalPuntos = pasosMeta.length > 0 ? pasosMeta.length : hitos.length;
    summary.textContent =
      pasosMeta.length > 0
        ? `Puntos de ruta (${totalPuntos})`
        : `Hitos clave (${totalPuntos}/${MAX_HITOS_META})`;
    det.appendChild(summary);

    const list = document.createElement('div');
    list.className = 'cards-stack';
    list.style.marginTop = '8px';

    if (pasosMeta.length > 0) {
      for (const paso of pasosMeta) {
        const pp = progresoPaso(paso, tareasActivas);
        const item = document.createElement('div');
        item.className = 'row-card';
        if (paso.estado === 'hecho' || pp.porcentaje >= 100) item.classList.add('is-done');

        const main = document.createElement('div');
        main.className = 'row-main';

        const chk = ctx.crearBotonCheck(
          paso.estado === 'hecho',
          `Completar punto ${paso.titulo}`,
          () => {
            const nuevoEstado = paso.estado === 'hecho' ? 'pendiente' : 'hecho';
            ctx.guardarEnColeccion('pasosRuta', {
              ...paso,
              estado: nuevoEstado,
              updatedAt: Date.now(),
            });
          }
        );

        const textWrap = document.createElement('div');
        textWrap.className = 'row-text';
        const etq = paso.tipo === 'evento' ? 'Evento' : `S${paso.semana}`;
        textWrap.innerHTML = `
          <div class="item-title">${etq} · ${paso.titulo}</div>
          <div class="item-sub">${pp.hechas}/${pp.total} ${paso.unidad || 'acciones'} · ${paso.estado}</div>
        `;

        main.append(chk, textWrap);
        item.appendChild(main);

        if (editandoPasoId === paso.id) {
          const form = document.createElement('form');
          form.className = 'inline-form';
          form.style.marginTop = '4px';
          const inpT = document.createElement('input');
          inpT.type = 'text';
          inpT.value = paso.titulo;
          inpT.setAttribute('aria-label', 'Título del paso');
          const selSem = document.createElement('select');
          selSem.setAttribute('aria-label', 'Mover a semana');
          for (let s = 1; s <= 12; s++) {
            const opt = document.createElement('option');
            opt.value = String(s);
            opt.textContent = `S${s}`;
            if (Number(paso.semana) === s) opt.selected = true;
            selSem.appendChild(opt);
          }
          const btnSave = ctx.crearBotonSimple('Guardar', null, 'primary');
          btnSave.type = 'submit';
          const btnCancel = ctx.crearBotonSimple('Cancelar', () => {
            editandoPasoId = null;
            ctx.render();
          });
          form.append(inpT);
          if (paso.tipo !== 'evento') form.append(selSem);
          form.append(btnSave, btnCancel);

          const errEl = document.createElement('div');
          errEl.className = 'field-error';

          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const tituloNuevo = inpT.value.trim();
            if (!tituloNuevo) {
              errEl.textContent = 'Escribí un título.';
              return;
            }
            const nuevaSem = Number(selSem.value);
            if (paso.tipo !== 'evento' && nuevaSem !== Number(paso.semana)) {
              const mv = moverPaso({
                pasos: pasosActivos,
                tareas: tareasActivas,
                pasoId: paso.id,
                nuevaSemana: nuevaSem,
              });
              if (!mv.ok) {
                errEl.textContent = mv.error;
                return;
              }
              const mod = mv.pasos.find((x) => x.id === paso.id);
              ctx.guardarEnColeccion('pasosRuta', {
                ...mod,
                titulo: tituloNuevo,
                updatedAt: Date.now(),
              });
            } else {
              ctx.guardarEnColeccion('pasosRuta', {
                ...paso,
                titulo: tituloNuevo,
                updatedAt: Date.now(),
              });
            }
            editandoPasoId = null;
          });
          item.append(form, errEl);
        } else {
          const acts = document.createElement('div');
          acts.className = 'actions';
          acts.appendChild(
            ctx.crearBotonSimple(paso.estado === 'hecho' ? 'Reabrir' : 'Completar', () => {
              ctx.guardarEnColeccion('pasosRuta', {
                ...paso,
                estado: paso.estado === 'hecho' ? 'pendiente' : 'hecho',
                updatedAt: Date.now(),
              });
            })
          );
          acts.appendChild(
            ctx.crearBotonSimple('Editar / Mover', () => {
              editandoPasoId = paso.id;
              ctx.render();
            })
          );
          item.appendChild(acts);
        }
        list.appendChild(item);
      }
    } else if (hitos.length > 0) {
      hitos.forEach((h, idx) => {
        const key = `${meta.id}:${idx}`;
        const item = document.createElement('div');
        item.className = 'row-card';
        if (h.completado) item.classList.add('is-done');

        const main = document.createElement('div');
        main.className = 'row-main';
        const chk = ctx.crearBotonCheck(h.completado, `Completar hito Mes ${idx + 1}`, () => {
          const nuevos = hitos.map((x, j) => (j === idx ? { ...x, completado: !x.completado } : x));
          ctx.guardarEnColeccion('metas', { ...meta, hitos: nuevos, updatedAt: Date.now() });
        });

        const textWrap = document.createElement('div');
        textWrap.className = 'row-text';
        textWrap.innerHTML = `
          <div class="item-title">Mes ${idx + 1} · ${h.titulo}</div>
          <div class="item-sub">${h.completado ? 'Completado' : 'Pendiente'}</div>
        `;
        main.append(chk, textWrap);
        item.appendChild(main);

        if (editandoHitoKey === key) {
          const form = document.createElement('form');
          form.className = 'inline-form';
          const inp = document.createElement('input');
          inp.type = 'text';
          inp.value = h.titulo;
          inp.setAttribute('aria-label', `Editar hito Mes ${idx + 1}`);
          const btnOk = ctx.crearBotonSimple('Guardar', null, 'primary');
          btnOk.type = 'submit';
          const btnCancel = ctx.crearBotonSimple('Cancelar', () => {
            editandoHitoKey = null;
            ctx.render();
          });
          form.append(inp, btnOk, btnCancel);
          form.addEventListener('submit', (e) => {
            e.preventDefault();
            const txt = inp.value.trim();
            if (!txt) return;
            const nuevos = hitos.map((x, j) => (j === idx ? { ...x, titulo: txt } : x));
            editandoHitoKey = null;
            ctx.guardarEnColeccion('metas', { ...meta, hitos: nuevos, updatedAt: Date.now() });
          });
          item.appendChild(form);
        } else {
          const acts = document.createElement('div');
          acts.className = 'actions';
          acts.appendChild(
            ctx.crearBotonSimple('Editar', () => {
              editandoHitoKey = key;
              ctx.render();
            })
          );
          if (idx > 0) {
            acts.appendChild(
              ctx.crearBotonSimple('Subir mes', () => {
                const nuevos = [...hitos];
                [nuevos[idx - 1], nuevos[idx]] = [nuevos[idx], nuevos[idx - 1]];
                ctx.guardarEnColeccion('metas', { ...meta, hitos: nuevos, updatedAt: Date.now() });
              })
            );
          }
          if (idx < hitos.length - 1) {
            acts.appendChild(
              ctx.crearBotonSimple('Bajar mes', () => {
                const nuevos = [...hitos];
                [nuevos[idx], nuevos[idx + 1]] = [nuevos[idx + 1], nuevos[idx]];
                ctx.guardarEnColeccion('metas', { ...meta, hitos: nuevos, updatedAt: Date.now() });
              })
            );
          }
          item.appendChild(acts);
        }
        list.appendChild(item);
      });
    } else {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Todavía no hay hitos ni pasos de ruta para este trimestre.';
      list.appendChild(empty);
    }

    if (pasosMeta.length === 0 && hitos.length < MAX_HITOS_META) {
      const addForm = document.createElement('form');
      addForm.className = 'inline-form';
      addForm.style.marginTop = '8px';
      const inp = document.createElement('input');
      inp.type = 'text';
      inp.placeholder = `Nuevo hito para Mes ${hitos.length + 1}…`;
      inp.setAttribute('aria-label', `Nuevo hito Q${q}`);
      const btn = ctx.crearBotonSimple('Agregar hito', null);
      btn.type = 'submit';
      addForm.append(inp, btn);
      addForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const txt = inp.value.trim();
        if (!txt) return;
        const nuevos = [...hitos, { titulo: txt, completado: false }];
        ctx.guardarEnColeccion('metas', { ...meta, hitos: nuevos, updatedAt: Date.now() });
      });
      list.appendChild(addForm);
    }

    det.appendChild(list);
    card.appendChild(det);
    stack.appendChild(card);
  }

  secMetas.appendChild(stack);
  root.appendChild(secMetas);

  // Rueda de la vida / Áreas
  const secAreas = document.createElement('article');
  secAreas.className = 'card';
  const areasList =
    Array.isArray(plan?.areas) && plan.areas.length > 0
      ? plan.areas
      : ['trabajo', 'salud', 'relaciones', 'crecimiento'];
  const evals = { ...(plan?.evaluacionAreas || {}) };

  const headA = document.createElement('div');
  headA.className = 'section-head';
  headA.innerHTML = `<span class="section-title">ÁREAS (RUEDA DE LA VIDA)</span>`;
  if (plan) {
    headA.appendChild(
      ctx.crearBotonSimple(editandoAreas ? 'Listo' : 'Ajustar 1–10', () => {
        editandoAreas = !editandoAreas;
        ctx.render();
      })
    );
  }
  secAreas.appendChild(headA);

  if (editandoAreas && plan) {
    const formA = document.createElement('form');
    formA.className = 'stack-form';
    const inputs = {};
    for (const a of areasList) {
      const lbl = document.createElement('label');
      lbl.className = 'field';
      lbl.innerHTML = `<span class="field-label">${capitalizar(a)} (1–10)</span>`;
      const inp = document.createElement('input');
      inp.type = 'number';
      inp.min = '1';
      inp.max = '10';
      inp.value = String(evals[a] ?? 5);
      inputs[a] = inp;
      lbl.appendChild(inp);
      formA.appendChild(lbl);
    }
    const btnS = ctx.crearBotonSimple('Guardar áreas', null, 'primary');
    btnS.type = 'submit';
    formA.appendChild(btnS);
    formA.addEventListener('submit', (e) => {
      e.preventDefault();
      const next = {};
      for (const a of areasList) {
        next[a] = Math.min(10, Math.max(1, Number(inputs[a].value) || 5));
      }
      editandoAreas = false;
      ctx.guardarEnColeccion('planesAnuales', {
        ...plan,
        evaluacionAreas: next,
        updatedAt: Date.now(),
      });
    });
    secAreas.appendChild(formA);
  } else {
    for (const a of areasList) {
      const val = Math.min(10, Math.max(0, Number(evals[a]) || 0));
      const row = document.createElement('div');
      row.className = 'area-row';
      row.innerHTML = `
        <span class="area-name">${capitalizar(a)}</span>
        <div class="bar" style="flex:1;"><div class="bar-fill" style="width:${val * 10}%"></div></div>
        <span class="pill">${val}/10</span>
      `;
      secAreas.appendChild(row);
    }
  }

  root.appendChild(secAreas);
}
