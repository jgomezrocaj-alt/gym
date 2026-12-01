// Servidor mínimo de avisos de descanso (Cloudflare Worker + Durable Object con alarma).
// POST /schedule {endpoint, at}  → a la hora «at» manda un push vacío a ese endpoint.
// POST /cancel   {endpoint}      → anula el aviso pendiente.
// No guarda nada más que el endpoint de push y la hora; ningún dato de entrenamiento.

const PUSH_HOSTS = [/\.push\.apple\.com$/, /^fcm\.googleapis\.com$/, /\.push\.services\.mozilla\.com$/, /\.notify\.windows\.com$/];
const MAX_DELAY = 20 * 60 * 1000; // ningún descanso dura más de 20 min

function cors(env, res) {
  res.headers.set('Access-Control-Allow-Origin', env.ALLOWED_ORIGIN);
  res.headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.headers.set('Access-Control-Allow-Headers', 'Content-Type');
  res.headers.set('Access-Control-Max-Age', '86400');
  return res;
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return cors(env, new Response(null, { status: 204 }));
    const url = new URL(req.url);
    if (req.method !== 'POST' || !['/schedule', '/cancel'].includes(url.pathname)) {
      return cors(env, new Response('gym-push', { status: 404 }));
    }
    let body;
    try { body = await req.json(); } catch { return cors(env, new Response('bad json', { status: 400 })); }
    let host;
    try { host = new URL(body.endpoint).hostname; } catch { return cors(env, new Response('bad endpoint', { status: 400 })); }
    if (!body.endpoint.startsWith('https://') || !PUSH_HOSTS.some((r) => r.test(host))) {
      return cors(env, new Response('endpoint not allowed', { status: 400 }));
    }
    if (url.pathname === '/schedule') {
      const at = Number(body.at);
      const now = Date.now();
      if (!Number.isFinite(at) || at < now - 5000 || at > now + MAX_DELAY) return cors(env, new Response('bad time', { status: 400 }));
    }
    console.log(url.pathname, host, body.at ? Math.round((body.at - Date.now()) / 1000) + ' s' : '');
    const stub = env.TIMER.get(env.TIMER.idFromName(body.endpoint));
    const r = await stub.fetch('https://do/' + url.pathname.slice(1), { method: 'POST', body: JSON.stringify(body) });
    return cors(env, new Response(await r.text(), { status: r.status }));
  },
};

export class RestTimer {
  constructor(state, env) { this.state = state; this.env = env; }

  async fetch(req) {
    const op = new URL(req.url).pathname.slice(1);
    const body = await req.json();
    if (op === 'schedule') {
      await this.state.storage.put('endpoint', body.endpoint);
      await this.state.storage.setAlarm(Math.max(Date.now() + 200, Number(body.at)));
      return new Response('scheduled');
    }
    await this.state.storage.deleteAlarm();
    return new Response('cancelled');
  }

  async alarm() {
    const endpoint = await this.state.storage.get('endpoint');
    if (!endpoint) return;
    const res = await sendPush(endpoint, this.env);
    console.log('push', new URL(endpoint).hostname, res.status, res.status >= 300 ? await res.text() : '');
    if (res.status === 404 || res.status === 410) await this.state.storage.deleteAll();
  }
}

/* ---------- Web Push sin contenido + firma VAPID (ES256) ---------- */
const b64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uStr = (s) => b64u(new TextEncoder().encode(s));

let keyP = null;
function signingKey(env) {
  if (!keyP) {
    const jwk = JSON.parse(env.VAPID_PRIVATE_JWK.replace(/^﻿/, '').trim());
    keyP = crypto.subtle.importKey('jwk', { ...jwk, key_ops: ['sign'], ext: true }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  }
  return keyP;
}

async function vapidJWT(audience, env) {
  const header = b64uStr(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const payload = b64uStr(JSON.stringify({ aud: audience, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: env.VAPID_SUB }));
  const data = new TextEncoder().encode(`${header}.${payload}`);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await signingKey(env), data);
  return `${header}.${payload}.${b64u(sig)}`;
}

async function sendPush(endpoint, env) {
  const jwt = await vapidJWT(new URL(endpoint).origin, env);
  return fetch(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `vapid t=${jwt}, k=${env.VAPID_PUBLIC}`,
      TTL: '120',
      Urgency: 'high',
      Topic: 'rest',
      'Content-Length': '0',
    },
  });
}
