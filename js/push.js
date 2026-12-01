// Avisos de fin de descanso con la app cerrada o la pantalla bloqueada.
// La app pide al servidor «avísame a esta hora»; el servidor manda un push vacío
// y el service worker muestra la notificación con el siguiente ejercicio (que solo vive en el móvil).
import { PUSH_URL, VAPID_PUBLIC } from './config.js';

const STATE_CACHE = 'state-rest';
export const pushConfigured = () => !!(PUSH_URL && VAPID_PUBLIC);
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

function b64uToBytes(s) {
  const pad = '='.repeat((4 - (s.length % 4)) % 4);
  const b = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

export function pushStatus() {
  if (!pushConfigured()) return 'off';
  if (!pushSupported()) return isStandalone() ? 'unsupported' : 'install';
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

let subP = null;
// Debe llamarse desde un toque del usuario la primera vez (iOS lo exige para pedir permiso).
export async function ensurePush(ask = false) {
  if (!pushConfigured() || !pushSupported()) return null;
  if (Notification.permission === 'default') {
    if (!ask) return null;
    const r = await Notification.requestPermission();
    if (r !== 'granted') return null;
  }
  if (Notification.permission !== 'granted') return null;
  if (!subP) {
    subP = (async () => {
      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uToBytes(VAPID_PUBLIC) });
      return sub;
    })().catch((e) => { subP = null; throw e; });
  }
  return subP;
}

async function post(path, body) {
  try {
    // text/plain = petición «simple»: Safari no necesita permiso previo (CORS preflight)
    // y la envía aunque la app pase a segundo plano justo después.
    const r = await fetch(PUSH_URL.replace(/\/$/, '') + path, {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), keepalive: true,
    });
    return r.ok;
  } catch (_) { return false; /* sin conexión: la app avisará si sigue abierta */ }
}

// Prueba desde Ajustes: aviso dentro de unos segundos para comprobarlo con el móvil bloqueado.
export async function testPush(seconds = 8) {
  const sub = await ensurePush(true);
  if (!sub) return 'sin-permiso';
  try { await (await caches.open(STATE_CACHE)).put('rest-next', new Response(JSON.stringify({ label: 'Prueba de aviso', at: 0 }))); } catch (_) { /* */ }
  return (await post('/schedule', { endpoint: sub.endpoint, at: Date.now() + seconds * 1000 })) ? 'ok' : 'error';
}

export async function schedulePush(at, label) {
  try {
    const c = await caches.open(STATE_CACHE);
    await c.put('rest-next', new Response(JSON.stringify({ label, at })));
  } catch (_) { /* */ }
  const sub = await ensurePush(false).catch(() => null);
  if (!sub) return;
  await post('/schedule', { endpoint: sub.endpoint, at });
}

export async function cancelPush() {
  const sub = await ensurePush(false).catch(() => null);
  if (!sub) return;
  await post('/cancel', { endpoint: sub.endpoint });
}

export async function clearRestNotifications() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    const ns = (await reg?.getNotifications({ tag: 'rest' })) || [];
    ns.forEach((n) => n.close());
  } catch (_) { /* */ }
}
