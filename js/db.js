// IndexedDB mínimo: sesiones de entreno + ajustes clave/valor.
const DB_NAME = 'gym';
const DB_VER = 1;
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VER);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('sessions')) db.createObjectStore('sessions', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'k' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

function tx(store, mode, fn) {
  return open().then((db) => new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const s = t.objectStore(store);
    let result;
    Promise.resolve(fn(s)).then((r) => { result = r; });
    t.oncomplete = () => resolve(result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

export const db = {
  async getSession(id) {
    return tx('sessions', 'readonly', (s) => reqP(s.get(id)));
  },
  async putSession(sess) {
    return tx('sessions', 'readwrite', (s) => reqP(s.put(sess)));
  },
  async deleteSession(id) {
    return tx('sessions', 'readwrite', (s) => reqP(s.delete(id)));
  },
  async allSessions() {
    const all = await tx('sessions', 'readonly', (s) => reqP(s.getAll()));
    return (all || []).sort((a, b) => (a.id < b.id ? 1 : -1)); // más reciente primero
  },
  async get(k, def = null) {
    const r = await tx('kv', 'readonly', (s) => reqP(s.get(k)));
    return r ? r.v : def;
  },
  async set(k, v) {
    return tx('kv', 'readwrite', (s) => reqP(s.put({ k, v })));
  },
  async exportAll() {
    const sessions = await tx('sessions', 'readonly', (s) => reqP(s.getAll()));
    const kv = await tx('kv', 'readonly', (s) => reqP(s.getAll()));
    return { app: 'gym', format: 1, exportedAt: new Date().toISOString(), sessions, kv };
  },
  async importAll(data) {
    if (!data || data.app !== 'gym' || !Array.isArray(data.sessions) || !Array.isArray(data.kv)) {
      throw new Error('El archivo no es una copia de seguridad válida de esta app.');
    }
    await tx('sessions', 'readwrite', (s) => { s.clear(); data.sessions.forEach((x) => s.put(x)); });
    await tx('kv', 'readwrite', (s) => { s.clear(); data.kv.forEach((x) => s.put(x)); });
  },
};
