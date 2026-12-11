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

export function estadoMascotaActual({
  hora = new Date().getHours(),
  diaDificil = false,
  atraso = false,
  celebrando = false,
} = {}) {
  if (celebrando) return 'festeja';
  if (hora >= 21 || hora < 6) return 'duerme';
  if (diaDificil || atraso) return 'animo';
  return 'saluda';
}

export function renderMascotaSVG(estado = 'saluda', frase = '') {
  const est = ['saluda', 'festeja', 'animo', 'duerme'].includes(estado) ? estado : 'saluda';
  const ojos =
    est === 'duerme'
      ? '<path d="M22 30q3 3 6 0M36 30q3 3 6 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'
      : est === 'festeja'
      ? '<path d="M22 31q3-4 6 0M36 31q3-4 6 0" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>'
      : '<circle cx="25" cy="30" r="2.8" fill="currentColor"/><circle cx="39" cy="30" r="2.8" fill="currentColor"/>';

  const boca =
    est === 'duerme'
      ? '<circle cx="32" cy="37" r="1.8" fill="currentColor"/>'
      : est === 'festeja'
      ? '<path d="M27 36q5 6 10 0z" fill="currentColor"/>'
      : '<path d="M27 36q5 4 10 0" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>';

  const extra =
    est === 'festeja'
      ? '<path d="M12 18l3-3m37 3l-3-3M32 7v4" stroke="var(--streak)" stroke-width="2.5" stroke-linecap="round"/>'
      : est === 'duerme'
      ? '<text x="46" y="18" font-size="10" font-weight="800" fill="currentColor">Zz</text>'
      : est === 'saluda'
      ? '<path d="M51 34l6-6" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>'
      : '<path d="M14 36l5 3M50 36l-5 3" stroke="var(--accent)" stroke-width="3.5" stroke-linecap="round"/>';

  const svg = `
    <div class="mascota-wrap mascota-${est}" aria-hidden="true">
      <svg class="mascota-svg" width="56" height="56" viewBox="0 0 64 64">
        ${extra}
        <circle cx="32" cy="34" r="20" fill="var(--accent-soft, #DBEAFE)" stroke="var(--accent)" stroke-width="3"/>
        <circle cx="25" cy="30" r="6" fill="var(--surface)"/>
        <circle cx="39" cy="30" r="6" fill="var(--surface)"/>
        ${ojos}
        ${boca}
      </svg>
    </div>
  `;

  if (!frase) return svg;
  return `
    <div class="mascota-banner">
      ${svg}
      <div class="mascota-texto">${frase}</div>
    </div>
  `;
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
