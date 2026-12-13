// 실시간 동기화 계층: Firebase Realtime Database 또는 테스트 모드(같은 브라우저 탭끼리 localStorage 공유)
import { firebaseConfig } from './firebase-config.js';

export const MODE = firebaseConfig && firebaseConfig.apiKey && firebaseConfig.databaseURL ? 'firebase' : 'local';

let impl = null;
export async function initDB() {
  if (!impl) impl = MODE === 'firebase' ? await makeFirebase() : makeLocal();
  return impl;
}

// ── 공용 도우미 ──
export const arr = (x) => (Array.isArray(x) ? x.filter((v) => v !== null && v !== undefined) : x && typeof x === 'object' ? Object.values(x) : []);
export const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
export const tkey = (n) => 't' + n;
export function normTeams(raw, count) {
  const out = {};
  for (let i = 1; i <= count; i++) {
    const t = (raw && raw[tkey(i)]) || {};
    out[tkey(i)] = { spent: t.spent || 0, items: arr(t.items) };
  }
  return out;
}
export function clientId() {
  let id = sessionStorage.getItem('auction-client-id');
  if (!id) {
    id = 'c' + Math.random().toString(36).slice(2, 10);
    sessionStorage.setItem('auction-client-id', id);
  }
  return id;
}

// ── Firebase ──
async function makeFirebase() {
  const V = '10.12.2';
  const fa = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const d = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const app = fa.initializeApp(firebaseConfig);
  const db = d.getDatabase(app);
  let offset = 0;
  d.onValue(d.ref(db, '.info/serverTimeOffset'), (s) => (offset = s.val() || 0));
  return {
    on(path, cb) {
      return d.onValue(d.ref(db, path), (s) => cb(s.val()));
    },
    async get(path) {
      return (await d.get(d.ref(db, path))).val();
    },
    set(path, v) {
      return d.set(d.ref(db, path), v);
    },
    update(obj) {
      return d.update(d.ref(db), obj);
    },
    async tx(path, fn) {
      const r = await d.runTransaction(d.ref(db, path), fn, { applyLocally: false });
      return { committed: r.committed, value: r.snapshot.val() };
    },
    now() {
      return Date.now() + offset;
    },
    presence(path) {
      const r = d.ref(db, path);
      d.onValue(d.ref(db, '.info/connected'), (s) => {
        if (s.val() === true) {
          d.onDisconnect(r).remove();
          d.set(r, true);
        }
      });
      return () => d.set(r, null);
    },
    onConnection(cb) {
      d.onValue(d.ref(db, '.info/connected'), (s) => cb(s.val() === true));
    },
  };
}

// ── 테스트 모드 (localStorage) ──
function makeLocal() {
  const KEY = 'auction-local-db';
  const parts = (p) => p.split('/').filter(Boolean);
  const read = () => JSON.parse(localStorage.getItem(KEY) || '{}');
  const getAt = (tree, path) => parts(path).reduce((o, k) => (o == null ? null : o[k] ?? null), tree);
  function setAt(tree, path, v) {
    const p = parts(path);
    if (!p.length) return v == null ? {} : clone(v);
    let o = tree;
    for (let i = 0; i < p.length - 1; i++) {
      if (typeof o[p[i]] !== 'object' || o[p[i]] === null) o[p[i]] = {};
      o = o[p[i]];
    }
    const last = p[p.length - 1];
    if (v === null || v === undefined) delete o[last];
    else o[last] = clone(v);
    return tree;
  }
  const subs = new Set();
  function notify() {
    const tree = read();
    subs.forEach((s) => {
      const j = JSON.stringify(getAt(tree, s.path));
      if (j !== s.last) {
        s.last = j;
        s.cb(JSON.parse(j));
      }
    });
  }
  const write = (tree) => {
    localStorage.setItem(KEY, JSON.stringify(tree));
    setTimeout(notify, 0);
  };
  window.addEventListener('storage', (e) => e.key === KEY && notify());
  return {
    on(path, cb) {
      const s = { path, cb, last: undefined };
      subs.add(s);
      setTimeout(notify, 0);
      return () => subs.delete(s);
    },
    async get(path) {
      return getAt(read(), path);
    },
    async set(path, v) {
      write(setAt(read(), path, v));
    },
    async update(obj) {
      let t = read();
      for (const [p, v] of Object.entries(obj)) t = setAt(t, p, v);
      write(t);
    },
    async tx(path, fn) {
      const t = read();
      const cur = getAt(t, path);
      const nv = fn(cur == null ? null : clone(cur));
      if (nv === undefined) return { committed: false, value: cur };
      write(setAt(t, path, nv));
      return { committed: true, value: nv };
    },
    now() {
      return Date.now();
    },
    presence(path) {
      this.set(path, true);
      const off = () => this.set(path, null);
      window.addEventListener('beforeunload', off);
      return off;
    },
    onConnection(cb) {
      cb(true);
    },
  };
}
