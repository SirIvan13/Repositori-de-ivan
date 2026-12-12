const KEY_REDUCIDO = 'p12s_anim_reducidas';
const KEY_SONIDOS = 'p12s_sonidos';

let audioCtx = null;

export function getPrefAnimReducidas() {
  try {
    return localStorage.getItem(KEY_REDUCIDO) === '1';
  } catch {
    return false;
  }
}

export function setMovimientoReducido(activo) {
  try {
    localStorage.setItem(KEY_REDUCIDO, activo ? '1' : '0');
  } catch {
    // ignore storage failures
  }
  aplicarPreferenciaAnimaciones();
}

export function esMovimientoReducido() {
  const sys =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  return Boolean(sys || getPrefAnimReducidas());
}

export function aplicarPreferenciaAnimaciones() {
  if (typeof document !== 'undefined' && document.body) {
    document.body.classList.toggle('reduced-motion', esMovimientoReducido());
  }
}

export function sonidosActivos() {
  try {
    return localStorage.getItem(KEY_SONIDOS) === '1';
  } catch {
    return false;
  }
}

export function setSonidosActivos(activo) {
  try {
    localStorage.setItem(KEY_SONIDOS, activo ? '1' : '0');
  } catch {
    // ignore
  }
}

export function tocarSonido(tipo = 'check') {
  if (!sonidosActivos() || esMovimientoReducido()) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') audioCtx.resume();
    const now = audioCtx.currentTime;
    const notas =
      tipo === 'celebrate'
        ? [523.25, 659.25, 783.99]
        : tipo === 'pop'
        ? [440]
        : [587.33, 880];
    notas.forEach((freq, idx) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      gain.gain.setValueAtTime(0.06, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 0.14);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.15);
    });
  } catch {
    // ignore Web Audio blocks
  }
}

export const COLOR_META_CSS = {
  blue: 'var(--goal-blue)',
  orange: 'var(--goal-orange)',
  purple: 'var(--goal-purple)',
  pink: 'var(--goal-pink)',
  teal: 'var(--goal-teal)',
  green: 'var(--goal-green)',
};

export const COLOR_META_BG15 = {
  blue: 'rgba(59, 130, 246, 0.16)',
  orange: 'rgba(245, 158, 11, 0.16)',
  purple: 'rgba(139, 92, 246, 0.16)',
  pink: 'rgba(236, 72, 153, 0.16)',
  teal: 'rgba(6, 182, 212, 0.16)',
  green: 'rgba(16, 185, 129, 0.16)',
};

const GRADIENTES_META = {
  blue: ['#60A5FA', '#3B82F6'],
  orange: ['#FBBF24', '#F59E0B'],
  purple: ['#A78BFA', '#8B5CF6'],
  pink: ['#F472B6', '#EC4899'],
  teal: ['#22D3EE', '#06B6D4'],
  green: ['#34D399', '#10B981'],
  accent: ['#60A5FA', '#3B82F6'],
  done: ['#34D399', '#10B981'],
};

/**
 * Dibuja un anillo SVG segmentado por meta con linearGradient, puntas redondeadas y drop-shadow.
 */
export function renderAnilloSegmentadoSVG({
  size = 80,
  strokeWidth = 7,
  porcentaje = null,
  segmentos = [],
  textoCentro = null,
  subtextoCentro = '',
} = {}) {
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const pct = porcentaje === null || porcentaje === undefined
    ? null
    : Math.min(100, Math.max(0, Math.round(Number(porcentaje) || 0)));

  const activos = [];
  const conFraccion = (segmentos || []).filter((s) => Number(s.fraccion) > 0);
  if (conFraccion.length > 0) {
    for (const s of conFraccion) {
      const ck = GRADIENTES_META[s.color] ? s.color : 'accent';
      activos.push({
        colorKey: ck,
        fraccion: Math.min(1, Math.max(0, Number(s.fraccion))),
      });
    }
  } else if (pct !== null && pct > 0) {
    const conHechas = (segmentos || []).filter((s) => (Number(s.hechas) || 0) > 0);
    const sumHechas = conHechas.reduce((acc, s) => acc + Number(s.hechas), 0);
    if (sumHechas > 0) {
      const fracTotal = pct / 100;
      for (const s of conHechas) {
        const ck = GRADIENTES_META[s.color] ? s.color : 'accent';
        activos.push({
          colorKey: ck,
          fraccion: fracTotal * (Number(s.hechas) / sumHechas),
        });
      }
    } else {
      activos.push({
        colorKey: pct === 100 ? 'done' : 'accent',
        fraccion: pct / 100,
      });
    }
  }

  const defs = Object.entries(GRADIENTES_META)
    .map(
      ([k, [c1, c2]]) =>
        `<linearGradient id="ring-grad-${k}" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="${c1}"/><stop offset="100%" stop-color="${c2}"/></linearGradient>`
    )
    .join('');

  let acum = 0;
  const arcos = activos
    .map((seg) => {
      const len = Math.max(0, Math.min(c - acum, seg.fraccion * c));
      if (len <= 0.01) return '';
      const offset = -acum;
      acum += len;
      return `<circle class="ring-seg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke="url(#ring-grad-${seg.colorKey})" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" />`;
    })
    .join('');

  const label = textoCentro !== null && textoCentro !== undefined
    ? String(textoCentro)
    : pct === null
    ? '—'
    : `${pct}%`;

  const subHtml = subtextoCentro ? `<span class="ring-sub">${subtextoCentro}</span>` : '';

  return `
    <svg class="ring-svg ring-glow" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
      <defs>${defs}</defs>
      <circle class="ring-bg" cx="${size / 2}" cy="${size / 2}" r="${r}" stroke-width="${strokeWidth}" />
      ${arcos}
    </svg>
    <div class="ring-center">
      <span class="ring-text ${size >= 100 ? 'ring-text-hero' : ''}">${label}</span>
      ${subHtml}
    </div>
  `;
}

function renderFallbackLottieSVG(container) {
  container.innerHTML = `
    <div class="lottie-fallback" aria-hidden="true">
      <svg width="64" height="64" viewBox="0 0 64 64" fill="none">
        <circle cx="32" cy="32" r="26" stroke="var(--done)" stroke-width="5" opacity="0.25"/>
        <circle cx="32" cy="32" r="26" stroke="var(--done)" stroke-width="5" stroke-linecap="round"/>
        <path d="M22 33l7 7 14-15" stroke="var(--done)" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    </div>
  `;
}

export function reproducirLottie({ container, nombre, loop = false, onComplete } = {}) {
  if (!container) return null;
  container.innerHTML = '';
  const lottieLib = typeof window !== 'undefined' ? window.lottie : null;
  if (esMovimientoReducido() || !lottieLib || typeof lottieLib.loadAnimation !== 'function') {
    renderFallbackLottieSVG(container);
    if (typeof onComplete === 'function') setTimeout(onComplete, 650);
    return null;
  }

  let finished = false;
  const finishOnce = () => {
    if (finished) return;
    finished = true;
    if (typeof onComplete === 'function') onComplete();
  };

  try {
    const anim = lottieLib.loadAnimation({
      container,
      renderer: 'svg',
      loop,
      autoplay: true,
      path: `/lottie/${nombre}.json`,
    });
    if (anim && typeof anim.addEventListener === 'function') {
      anim.addEventListener('complete', finishOnce);
      anim.addEventListener('data_failed', () => {
        renderFallbackLottieSVG(container);
        finishOnce();
      });
    }
    return anim;
  } catch {
    renderFallbackLottieSVG(container);
    finishOnce();
    return null;
  }
}

export function mostrarCelebracionLottie({
  nombre = 'roca-dia',
  titulo = '¡Hecho!',
  subtitulo = '',
  durMs = 2200,
} = {}) {
  if (typeof document === 'undefined') return;
  if (esMovimientoReducido()) return;
  tocarSonido('celebrate');

  const overlay = document.createElement('div');
  overlay.className = 'lottie-overlay';
  overlay.setAttribute('role', 'status');
  overlay.setAttribute('aria-live', 'polite');

  const card = document.createElement('div');
  card.className = 'lottie-card';
  const box = document.createElement('div');
  box.className = 'lottie-box';
  const h = document.createElement('div');
  h.className = 'item-title';
  h.textContent = titulo;
  card.append(box, h);
  if (subtitulo) {
    const p = document.createElement('div');
    p.className = 'muted';
    p.textContent = subtitulo;
    card.appendChild(p);
  }
  overlay.appendChild(card);
  document.body.appendChild(overlay);

  const cerrar = () => {
    if (overlay.isConnected) overlay.remove();
  };
  overlay.addEventListener('click', cerrar);
  reproducirLottie({ container: box, nombre, loop: false });
  setTimeout(cerrar, durMs);
}

/**
 * Fase 15.3: Celebración a pantalla completa estilo Duolingo (sin mascota).
 */
export function mostrarCelebracionRacha({
  nombre = 'racha-llama',
  titulo = '¡Actividad cumplida!',
  subtitulo = '',
  diasSemana = [],
  diaHoyIdx = 0,
  onContinuar = null,
} = {}) {
  if (typeof document === 'undefined') return;
  if (!esMovimientoReducido()) {
    tocarSonido('celebrate');
  }

  const prev = document.getElementById('streak-overlay-root');
  if (prev) prev.remove();

  const overlay = document.createElement('div');
  overlay.id = 'streak-overlay-root';
  overlay.className = 'streak-overlay';
  overlay.setAttribute('role', 'dialog');
  overlay.setAttribute('aria-modal', 'true');
  overlay.setAttribute('aria-label', titulo);

  const lottieWrap = document.createElement('div');
  lottieWrap.className = 'lottie-box lottie-hero';

  const h = document.createElement('h2');
  h.className = 'streak-hero-title';
  h.textContent = titulo;

  const sub = document.createElement('div');
  sub.className = 'muted';
  sub.style.textAlign = 'center';
  sub.textContent = subtitulo;

  const letras = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
  const strip = document.createElement('div');
  strip.className = 'streak-week-mini';
  for (let i = 0; i < 7; i++) {
    const dInfo = diasSemana[i] || { estado: i === diaHoyIdx ? 'cumplido' : 'pendiente' };
    const on = dInfo.estado === 'cumplido' || dInfo.estado === 'tmv';
    const pill = document.createElement('div');
    pill.className = `streak-mini-day ${on ? 'on' : ''} ${i === diaHoyIdx ? 'hoy' : ''}`;
    pill.innerHTML = `<span>${letras[i]}</span><span class="streak-mini-dot">${on ? '✓' : ''}</span>`;
    strip.appendChild(pill);
  }

  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'primary pill-cta';
  btn.textContent = 'Continuar';

  const cerrar = () => {
    document.removeEventListener('keydown', onEsc);
    if (overlay.isConnected) overlay.remove();
    if (typeof onContinuar === 'function') onContinuar();
  };
  const onEsc = (e) => {
    if (e.key === 'Escape') cerrar();
  };
  btn.addEventListener('click', cerrar);
  document.addEventListener('keydown', onEsc);

  overlay.append(lottieWrap, h);
  if (subtitulo) overlay.appendChild(sub);
  if (diasSemana.length > 0) overlay.appendChild(strip);
  overlay.appendChild(btn);
  document.body.appendChild(overlay);

  reproducirLottie({ container: lottieWrap, nombre, loop: false });
}

export function iconoLlamaSVG(salto = false) {
  return `
    <svg class="llama-svg ${salto ? 'llama-salto' : ''}" width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2c.5 4-3 5.5-3 9a4 4 0 0 0 8 0c0-2-1-3.5-2-5 2.5 1 4 3.5 4 6.5A7 7 0 1 1 5 12.5C5 8.5 8 5.5 12 2z" fill="currentColor"/>
    </svg>
  `;
}

export function iconoEscudoSVG() {
  return `
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  `;
}

export function animarCheck(btnEl, hecho) {
  if (!btnEl) return;
  if (hecho) {
    tocarSonido('check');
  }
  if (esMovimientoReducido()) return;

  try {
    if (hecho && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
    }
  } catch {
    // ignore vibrate error
  }

  if (typeof btnEl.animate === 'function') {
    if (hecho) {
      btnEl.animate(
        [
          { transform: 'scale(0.8)' },
          { transform: 'scale(1.15)', offset: 0.55 },
          { transform: 'scale(1)' },
        ],
        { duration: 240, easing: 'cubic-bezier(.34,1.56,.64,1)' }
      );
    } else {
      btnEl.animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(0.88)' }, { transform: 'scale(1)' }],
        { duration: 150, easing: 'ease-out' }
      );
    }
  }

  if (!hecho || typeof btnEl.getBoundingClientRect !== 'function') return;
  const rect = btnEl.getBoundingClientRect();
  if (!rect.width && !rect.height) return;
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;
  const colores = ['#1B74D2', '#1E7E34', '#FF9F43', '#FACC15', '#A855F7', '#EC4899'];

  for (let i = 0; i < 7; i++) {
    const p = document.createElement('span');
    p.className = 'fx-particle';
    p.style.left = `${cx - 4}px`;
    p.style.top = `${cy - 4}px`;
    p.style.background = colores[i % colores.length];
    document.body.appendChild(p);
    const ang = (Math.PI * 2 * i) / 7 + 0.2;
    const dist = 22 + (i % 3) * 8;
    const dx = Math.cos(ang) * dist;
    const dy = Math.sin(ang) * dist;
    if (typeof p.animate === 'function') {
      const anim = p.animate(
        [
          { transform: 'translate(0, 0) scale(1)', opacity: 1 },
          { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.2)`, opacity: 0 },
        ],
        { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }
      );
      anim.onfinish = () => p.remove();
    } else {
      p.remove();
    }
  }
}

export function animarNumero(el, desde, hasta, durMs = 420, sufijo = '') {
  if (!el) return;
  const d = Number(desde) || 0;
  const h = Number(hasta) || 0;
  if (esMovimientoReducido() || d === h) {
    el.textContent = `${h}${sufijo}`;
    return;
  }
  const inicio = performance.now();
  function tick(now) {
    const t = Math.min(1, (now - inicio) / durMs);
    const eased = 1 - (1 - t) * (1 - t);
    const val = Math.round(d + (h - d) * eased);
    el.textContent = `${val}${sufijo}`;
    if (t < 1) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

export function lanzarConfeti(durMs = 1050) {
  if (esMovimientoReducido() || typeof document === 'undefined') return;
  tocarSonido('celebrate');
  const canvas = document.createElement('canvas');
  canvas.className = 'confetti-canvas';
  canvas.width = window.innerWidth || 390;
  canvas.height = window.innerHeight || 844;
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }

  const colores = ['#1B74D2', '#1E7E34', '#FF9F43', '#FACC15', '#A855F7', '#EC4899'];
  const piezas = Array.from({ length: 38 }, (_, i) => ({
    x: (canvas.width / 38) * i + Math.random() * 12,
    y: -12 - Math.random() * 60,
    vx: (Math.random() - 0.5) * 3.2,
    vy: 3.5 + Math.random() * 4.5,
    w: 7 + (i % 4),
    h: 5 + (i % 3),
    rot: Math.random() * Math.PI,
    vrot: (Math.random() - 0.5) * 0.25,
    color: colores[i % colores.length],
  }));

  const t0 = performance.now();
  function frame(now) {
    const elapsed = now - t0;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const alpha = elapsed > durMs * 0.7 ? Math.max(0, 1 - (elapsed - durMs * 0.7) / (durMs * 0.3)) : 1;
    ctx.globalAlpha = alpha;
    for (const p of piezas) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.12;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    if (elapsed < durMs) {
      requestAnimationFrame(frame);
    } else {
      canvas.remove();
    }
  }
  requestAnimationFrame(frame);
}

export function volarAInbox(origenEl, destinoEl) {
  if (esMovimientoReducido() || !origenEl || !destinoEl) return;
  const r1 = origenEl.getBoundingClientRect();
  const r2 = destinoEl.getBoundingClientRect();
  if (!r1.width || !r2.width) return;

  const chip = document.createElement('span');
  chip.className = 'fx-fly-chip';
  chip.textContent = 'Inbox';
  chip.style.left = `${r1.left}px`;
  chip.style.top = `${r1.top}px`;
  document.body.appendChild(chip);

  const dx = r2.left + r2.width / 2 - r1.left;
  const dy = r2.top + r2.height / 2 - r1.top;
  if (typeof chip.animate === 'function') {
    const anim = chip.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.35)`, opacity: 0.15 },
      ],
      { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }
    );
    anim.onfinish = () => chip.remove();
  } else {
    chip.remove();
  }
}

export function abrirBottomSheet({ titulo = '', renderBody }) {
  const backdrop = document.getElementById('bottom-sheet-backdrop');
  const titleEl = document.getElementById('bottom-sheet-title');
  const bodyEl = document.getElementById('bottom-sheet-body');
  if (!backdrop || !titleEl || !bodyEl) return;
  titleEl.textContent = titulo;
  bodyEl.innerHTML = '';
  if (typeof renderBody === 'function') {
    renderBody(bodyEl, cerrarBottomSheet);
  }
  backdrop.classList.remove('hidden');
  requestAnimationFrame(() => backdrop.classList.add('open'));
}

export function cerrarBottomSheet() {
  const backdrop = document.getElementById('bottom-sheet-backdrop');
  if (!backdrop) return;
  backdrop.classList.remove('open');
  if (esMovimientoReducido()) {
    backdrop.classList.add('hidden');
  } else {
    setTimeout(() => {
      if (!backdrop.classList.contains('open')) backdrop.classList.add('hidden');
    }, 240);
  }
}
