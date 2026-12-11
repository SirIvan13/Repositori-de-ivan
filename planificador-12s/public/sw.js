const CACHE_META = 'p12s-sw-meta';

async function guardarTokenSW(token) {
  const cache = await caches.open(CACHE_META);
  await cache.put('/__sw_token', new Response(String(token || '')));
}

async function leerTokenSW() {
  const cache = await caches.open(CACHE_META);
  const res = await cache.match('/__sw_token');
  return res ? (await res.text()).trim() : '';
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SET_SYNC_TOKEN') {
    event.waitUntil(guardarTokenSW(event.data.token));
  }
});

self.addEventListener('push', (event) => {
  let data = {
    title: 'Planificador 12S — Tu día',
    body: 'Tocá para ver tus acciones de hoy.',
    url: '/?vista=hoy',
    silent: false,
    renotify: false,
    tag: 'p12s',
    actions: [],
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch {
      data.body = event.data.text();
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: '/icon.svg',
      badge: '/icon.svg',
      silent: Boolean(data.silent),
      renotify: Boolean(data.renotify),
      tag: data.tag || 'p12s',
      actions: Array.isArray(data.actions) ? data.actions : [],
      data: {
        url: data.url || '/?vista=hoy',
        habitoId: data.habitoId || null,
        tipo: data.tipo || null,
      },
    })
  );
});

async function abrirOEnfocar(urlRel) {
  const targetUrl = new URL(urlRel || '/?vista=hoy', self.location.origin).href;
  const clients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
  for (const client of clients) {
    if (client.url.startsWith(self.location.origin) && 'focus' in client) {
      if ('navigate' in client) await client.navigate(targetUrl);
      return client.focus();
    }
  }
  if (self.clients.openWindow) {
    return self.clients.openWindow(targetUrl);
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const payload = event.notification.data || {};
  const habitoId = payload.habitoId;
  const action = event.action || '';

  if (habitoId && (action === 'hecho' || action === 'posponer_15')) {
    event.waitUntil(
      (async () => {
        const token = await leerTokenSW();
        if (!token) return abrirOEnfocar(payload.url || `/?vista=hoy&habito=${encodeURIComponent(habitoId)}`);
        const endpoint =
          action === 'hecho'
            ? `/api/habitos/${encodeURIComponent(habitoId)}/hecho`
            : `/api/habitos/${encodeURIComponent(habitoId)}/posponer`;
        try {
          const resp = await fetch(endpoint, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify(action === 'posponer_15' ? { minutos: 15 } : {}),
          });
          if (!resp.ok) throw new Error('HTTP ' + resp.status);
        } catch {
          return abrirOEnfocar(payload.url || `/?vista=hoy&habito=${encodeURIComponent(habitoId)}`);
        }
      })()
    );
    return;
  }

  event.waitUntil(abrirOEnfocar(payload.url || '/?vista=hoy'));
});
