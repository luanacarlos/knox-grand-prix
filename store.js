// Conversa com a planilha pelo Apps Script. O site inteiro lê e grava por aqui.
{
  const EVERY = 8000, COLS = ['pilots', 'races', 'teams', 'signups'];
  let state = null, writes = 0, gen = 0, pass = '';
  const subs = [];
  try { pass = sessionStorage.getItem('knox-senha') || ''; } catch {}
  const norm = s => ({ pilots: s.pilots, races: s.races, signups: s.signups, teams: ['s1', 's2'].map(k => ({ id: k, list: s.teams.filter(t => t.sem === k).map(t => ({ ids: t.ids })) })) });
  const emit = (only, force) => subs.forEach(s => {
    if (only && s.col !== only) return; const j = JSON.stringify(state[s.col]); if (!force && s.last === j) return; s.last = j;
    s.f({ docs: JSON.parse(j).map(({ id, ...d }) => ({ id, data: () => d })), metadata: { fromCache: false } });
  });
  async function call(body) {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 30000);
    try {
      const r = await fetch(window.KNOX_API, body ? { method: 'POST', body: JSON.stringify(body), signal: c.signal } : { signal: c.signal });
      const o = await r.json(); if (o.error) throw { code: o.error, message: o.detail }; return o;
    } finally { clearTimeout(t); }
  }
  async function pull() {
    if (writes || document.hidden) return; const g = gen;
    try { const s = await call(); if (g === gen && !writes) { state = norm(s); emit(); } } catch (e) { console.warn('leitura', e && (e.code || e.message)); }
  }
  async function send(body, local) {
    writes++; gen++; if (local && state) local();
    let ok = false;
    try { const o = await call(body); if (o.state && writes === 1) state = norm(o.state); ok = true; }
    finally { writes--; gen++; if (ok && state) emit(null, true); else if (!ok) setTimeout(pull, 500); }
  }
  const put = (col, id, f) => () => { const L = state[col], i = L.findIndex(x => x.id === id), v = f(i < 0 ? null : L[i]); state[col] = v ? (i < 0 ? [...L, { id, ...v }] : L.map((x, k) => k === i ? { id, ...v } : x)) : L.filter(x => x.id !== id); };
  const doc = path => {
    const [col, id] = path.split('/');
    return {
      id, set: d => send({ op: 'set', pass, path, data: d }, put(col, id, () => d)),
      update: d => send({ op: 'update', pass, path, data: d }, put(col, id, o => ({ ...o, ...d }))),
      delete: () => send({ op: 'delete', pass, path }, put(col, id, () => null))
    };
  };
  // Códigos curtos (P01, P02...), para a planilha ficar fácil de ler
  let top = 0;
  const next = () => { top = Math.max(top, ...state.pilots.map(p => +p.id.replace(/\D/g, '') || 0)) + 1; return 'P' + String(top).padStart(2, '0'); };
  const collection = col => ({
    doc: id => doc(col + '/' + (id || next())),
    add: d => send({ op: 'signup', name: d.name, num: d.num }),
    onSnapshot: f => { subs.push({ col, f }); if (state) emit(col); }
  });
  window.KNOX = {
    ready: !!window.KNOX_API, db: { doc, collection },
    login: async p => { await call({ op: 'login', pass: p }); pass = p; try { sessionStorage.setItem('knox-senha', p); } catch {} },
    logged: async () => { if (!pass) return false; try { await call({ op: 'login', pass }); return true; } catch (e) { if (e && e.code === 'senha') { pass = ''; try { sessionStorage.removeItem('knox-senha'); } catch {} } return false; } },
    logout: () => { pass = ''; try { sessionStorage.removeItem('knox-senha'); } catch {} }
  };
  if (window.KNOX_API) { pull(); setInterval(pull, EVERY); document.addEventListener('visibilitychange', pull); }
}
