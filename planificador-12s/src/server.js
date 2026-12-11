import express from 'express';
import webpush from 'web-push';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  debeDispararNotificacion,
} from './domain/reglas.js';
import {
  aplicarSyncYValidar,
  construirPayloadHoyDesdeEstado,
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
  app.use('/domain', express.static(path.join(ROOT_DIR, 'src', 'domain')));
  app.use(express.static(path.join(ROOT_DIR, 'public')));

  function requireSyncToken(req, res, next) {
    if (!syncToken) {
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
    res.json({ ok: true, etapa: '3-sync-y-push-real' });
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

  if (enableScheduler) {
    // Scheduler diario: revisa cada 30 s si corresponde disparar la notificación (RN007: máx. 1 por día)
    setInterval(async () => {
      const db = leerDB(dbPath);
      let huboCambios = false;

      for (const reg of db.suscripciones) {
        const check = debeDispararNotificacion(reg);
        if (check.enviar) {
          const payload = construirPayloadHoyDesdeEstado(db, reg.timezone);
          try {
            await enviarPushASuscripcion(reg, payload);
            reg.ultimoEnvioFecha = check.fechaHoy;
            huboCambios = true;
            console.log(`[Push diario enviado] ${reg.id} @ ${check.fechaHoy} ${check.horaActual}`);
          } catch (err) {
            console.error(`[Error Push diario] ${reg.id}:`, err.message);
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
