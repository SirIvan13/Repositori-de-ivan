import express from 'express';
import webpush from 'web-push';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONFIG_NOTIF_DEFAULT,
  debeDispararNotificaciones,
  progresoAutomatizacion,
} from './domain/reglas.js';
import {
  aplicarSyncYValidar,
  construirPayloadHoyDesdeEstado,
  fechaEnTimezone,
} from './domain/sync.js';
import { sugerirConIA } from './ia.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const VAPID_PATH = path.join(DATA_DIR, 'vapid.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

function cargarOCrearVapid() {
  if (fs.existsSync(VAPID_PATH)) {
    return JSON.parse(fs.readFileSync(VAPID_PATH, 'utf8'));
  }
  const keys = webpush.generateVAPIDKeys();
  fs.writeFileSync(VAPID_PATH, JSON.stringify(keys, null, 2), 'utf8');
  return keys;
}

function leerDB(dbPath = DB_PATH) {
  if (!fs.existsSync(dbPath)) {
    return {
      suscripciones: [],
      tareas: [],
      habitos: [],
      registrosHabitos: [],
      metas: [],
      planesAnuales: [],
      pasosRuta: [],
      registrosDias: [],
      inbox: [],
      cierresSemanales: [],
      historialAjustes: [],
      configNotificaciones: [],
    };
  }
  const data = JSON.parse(fs.readFileSync(dbPath, 'utf8'));
  return {
    suscripciones: data.suscripciones || [],
    tareas: data.tareas || [],
    habitos: data.habitos || [],
    registrosHabitos: data.registrosHabitos || [],
    metas: data.metas || [],
    planesAnuales: data.planesAnuales || [],
    pasosRuta: data.pasosRuta || [],
    registrosDias: data.registrosDias || [],
    inbox: data.inbox || [],
    cierresSemanales: data.cierresSemanales || [],
    historialAjustes: data.historialAjustes || [],
    configNotificaciones: data.configNotificaciones || [],
  };
}

function guardarDB(db, dbPath = DB_PATH) {
  const dir = path.dirname(dbPath);
  fs.mkdirSync(dir, { recursive: true });
  const tmpPath = `${dbPath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, dbPath);
}

const vapidKeys = cargarOCrearVapid();
webpush.setVapidDetails(
  process.env.VAPID_SUBJECT || 'mailto:planificador@localhost',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

export function createApp({
  dbPath = DB_PATH,
  syncToken = process.env.SYNC_TOKEN || '',
  enableScheduler = true,
  fetchImpl = globalThis.fetch,
} = {}) {
  const app = express();
  app.use(express.json());
  app.get('/vendor/lottie_light.min.js', (_req, res) => {
    const npmLottie = path.join(ROOT_DIR, 'node_modules', 'lottie-web', 'build', 'player', 'lottie_light.min.js');
    const localLottie = path.join(ROOT_DIR, 'public', 'vendor', 'lottie_light.min.js');
    if (fs.existsSync(npmLottie)) return res.sendFile(npmLottie);
    return res.sendFile(localLottie);
  });
  app.use('/domain', express.static(path.join(ROOT_DIR, 'src', 'domain')));
  app.use(express.static(path.join(ROOT_DIR, 'public')));

  function esPeticionLocal(req) {
    const ip = String(req.ip || req.socket?.remoteAddress || '');
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  }

  function requireSyncToken(req, res, next) {
    if (!syncToken) {
      if (esPeticionLocal(req)) return next();
      return res.status(401).json({ error: 'SYNC_TOKEN no configurado en el servidor.' });
    }
    const auth = req.headers.authorization || '';
    const token = auth.startsWith('Bearer ') ? auth.slice(7).trim() : auth.trim();
    if (!token || token !== syncToken) {
      return res.status(401).json({ error: 'Token inválido o ausente.' });
    }
    next();
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, etapa: 'v4-modelo-y-diseno', requiereToken: Boolean(syncToken) });
  });

  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  app.get('/api/state', requireSyncToken, (req, res) => {
    const since = Number(req.query.since || 0);
    const db = leerDB(dbPath);
    const filtrar = (arr) => (since > 0 ? arr.filter((x) => x.updatedAt > since) : arr);
    res.json({
      serverTime: Date.now(),
      tareas: filtrar(db.tareas),
      habitos: filtrar(db.habitos),
      registrosHabitos: filtrar(db.registrosHabitos),
      metas: filtrar(db.metas),
      planesAnuales: filtrar(db.planesAnuales),
      pasosRuta: filtrar(db.pasosRuta),
      registrosDias: filtrar(db.registrosDias),
      inbox: filtrar(db.inbox),
      cierresSemanales: filtrar(db.cierresSemanales),
      historialAjustes: filtrar(db.historialAjustes),
      configNotificaciones: filtrar(db.configNotificaciones),
    });
  });

  app.post('/api/sync', requireSyncToken, (req, res) => {
    const db = leerDB(dbPath);
    const resultado = aplicarSyncYValidar(db, req.body || {});
    if (!resultado.ok) {
      return res.status(400).json({ error: resultado.error, codigo: resultado.codigo });
    }
    guardarDB(resultado.db, dbPath);
    res.json({
      ok: true,
      serverTime: Date.now(),
      tareas: resultado.db.tareas,
      habitos: resultado.db.habitos,
      registrosHabitos: resultado.db.registrosHabitos,
      metas: resultado.db.metas,
      planesAnuales: resultado.db.planesAnuales,
      pasosRuta: resultado.db.pasosRuta,
      registrosDias: resultado.db.registrosDias,
      inbox: resultado.db.inbox,
      cierresSemanales: resultado.db.cierresSemanales,
      historialAjustes: resultado.db.historialAjustes,
      configNotificaciones: resultado.db.configNotificaciones,
    });
  });

  app.post('/api/push/subscribe', requireSyncToken, (req, res) => {
    const { subscription, horaDiaria = '08:30', timezone = 'America/Argentina/Buenos_Aires' } = req.body || {};
    if (!subscription || !subscription.endpoint) {
      return res.status(400).json({ error: 'Falta objeto subscription válido.' });
    }
    if (!/^\d{2}:\d{2}$/.test(horaDiaria)) {
      return res.status(400).json({ error: 'horaDiaria debe tener formato HH:MM.' });
    }

    const db = leerDB(dbPath);
    const existente = db.suscripciones.find((s) => s.subscription.endpoint === subscription.endpoint);
    if (existente) {
      existente.subscription = subscription;
      existente.horaDiaria = horaDiaria;
      existente.timezone = timezone;
    } else {
      db.suscripciones.push({
        id: crypto.randomUUID(),
        subscription,
        horaDiaria,
        timezone,
        ultimoEnvioFecha: null,
      });
    }
    guardarDB(db, dbPath);
    res.json({ ok: true, totalSuscripciones: db.suscripciones.length, horaDiaria, timezone });
  });

  async function enviarPushASuscripcion(registro, payload) {
    await webpush.sendNotification(registro.subscription, JSON.stringify(payload));
  }

  app.post('/api/push/test', requireSyncToken, async (_req, res) => {
    const db = leerDB(dbPath);
    if (db.suscripciones.length === 0) {
      return res.status(400).json({ error: 'No hay dispositivos suscriptos todavía.' });
    }

    const resultados = [];
    const activas = [];
    let ultimoPayload = null;

    for (const reg of db.suscripciones) {
      const payload = construirPayloadHoyDesdeEstado(db, reg.timezone);
      ultimoPayload = payload;
      try {
        await enviarPushASuscripcion(reg, payload);
        resultados.push({ id: reg.id, ok: true });
        activas.push(reg);
      } catch (err) {
        resultados.push({ id: reg.id, ok: false, statusCode: err.statusCode, message: err.message });
        if (err.statusCode !== 404 && err.statusCode !== 410) {
          activas.push(reg);
        }
      }
    }

    db.suscripciones = activas;
    guardarDB(db, dbPath);
    res.json({ ok: true, payload: ultimoPayload, resultados });
  });

  app.post('/api/ia/sugerir', requireSyncToken, async (req, res) => {
    const { accion, datos } = req.body || {};
    const resultado = await sugerirConIA({ accion, datos, fetchImpl });
    if (!resultado.ok && !resultado.fallback) {
      return res.status(400).json(resultado);
    }
    res.json(resultado);
  });

  app.post('/api/habitos/:id/hecho', requireSyncToken, (req, res) => {
    const db = leerDB(dbPath);
    const habito = db.habitos.find((h) => !h.deleted && h.id === req.params.id);
    if (!habito) {
      return res.status(404).json({ error: 'Hábito no encontrado.' });
    }
    const tz = req.body?.timezone || db.suscripciones[0]?.timezone || 'America/Argentina/Buenos_Aires';
    const fecha = req.body?.fecha || fechaEnTimezone(tz);
    const now = Date.now();
    const regId = `${habito.id}_${fecha}`;
    const regPrev = db.registrosHabitos.find((r) => r.id === regId || (!r.deleted && r.habitoId === habito.id && r.fecha === fecha));
    const yaHecho = Boolean(regPrev && !regPrev.deleted && regPrev.estado === 'hecho');

    if (regPrev) {
      regPrev.estado = 'hecho';
      regPrev.deleted = false;
      regPrev.updatedAt = now;
    } else {
      db.registrosHabitos.push({
        id: regId,
        habitoId: habito.id,
        fecha,
        estado: 'hecho',
        updatedAt: now,
        deleted: false,
      });
    }

    if (!yaHecho) {
      habito.diasCumplidosTotal = Math.max(0, Number(habito.diasCumplidosTotal) || 0) + 1;
    }
    const prog = progresoAutomatizacion(habito, db.registrosHabitos);
    if (prog.graduado && !habito.graduadoEn) {
      habito.graduadoEn = fecha;
    }
    habito.pospuestoHasta = null;
    habito.updatedAt = now;

    guardarDB(db, dbPath);
    res.json({ ok: true, habito, progreso: prog, fecha });
  });

  app.post('/api/habitos/:id/posponer', requireSyncToken, (req, res) => {
    const db = leerDB(dbPath);
    const habito = db.habitos.find((h) => !h.deleted && h.id === req.params.id);
    if (!habito) {
      return res.status(404).json({ error: 'Hábito no encontrado.' });
    }
    const mins = Number(req.body?.minutos ?? 15);
    if (!Number.isFinite(mins) || mins < 5 || mins > 120) {
      return res.status(400).json({ error: 'minutos debe estar entre 5 y 120.' });
    }
    const now = Date.now();
    habito.pospuestoHasta = now + mins * 60_000;
    habito.updatedAt = now;
    guardarDB(db, dbPath);
    res.json({ ok: true, habito, pospuestoHasta: habito.pospuestoHasta });
  });

  if (enableScheduler) {
    // Scheduler v3.2: 3 avisos NLM + hábitos en horario pactado / pospuestos
    setInterval(async () => {
      const db = leerDB(dbPath);
      const cfg = (db.configNotificaciones || []).find((c) => !c.deleted) || CONFIG_NOTIF_DEFAULT;
      let huboCambios = false;

      for (const reg of db.suscripciones) {
        const tz = reg.timezone || 'America/Argentina/Buenos_Aires';
        const fechaHoy = fechaEnTimezone(tz);
        const registrosHoy = (db.registrosHabitos || []).filter((r) => !r.deleted && r.fecha === fechaHoy);
        const avisos = debeDispararNotificaciones({
          config: cfg,
          habitos: db.habitos,
          registrosHoy,
          suscripcion: reg,
          ahora: new Date(),
          timezone: tz,
        });

        for (const aviso of avisos) {
          try {
            const payload =
              aviso.tipo === 'nlm_roca'
                ? { ...construirPayloadHoyDesdeEstado(db, tz), ...aviso }
                : aviso;
            await enviarPushASuscripcion(reg, payload);
            if (reg.enviosHoyFecha !== fechaHoy) {
              reg.enviosHoyFecha = fechaHoy;
              reg.enviosHoy = {};
            }
            reg.enviosHoy = { ...(reg.enviosHoy || {}), [aviso.clave]: aviso.marcaEnvio };
            if (aviso.tipo === 'habito' && aviso.fuePospuesto) {
              const hTarget = db.habitos.find((h) => h.id === aviso.habitoId);
              if (hTarget) {
                hTarget.pospuestoHasta = null;
                hTarget.updatedAt = Date.now();
              }
            }
            huboCambios = true;
            console.log(`[Push enviado] ${aviso.clave} -> ${reg.id}`);
          } catch (err) {
            console.error(`[Error Push] ${aviso.clave} ${reg.id}:`, err.message);
          }
        }
      }

      if (huboCambios) {
        guardarDB(db, dbPath);
      }
    }, 30_000);
  }

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isMain) {
  const PORT = Number(process.env.PORT || 3000);
  if (!process.env.SYNC_TOKEN) {
    console.warn('[ADVERTENCIA] SYNC_TOKEN no definido. Configura SYNC_TOKEN para autorizar /api/sync y /api/push.');
  }
  const app = createApp();
  app.listen(PORT, () => {
    console.log(`Planificador 12S escuchando en http://localhost:${PORT}`);
  });
}
