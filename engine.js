// Regras do Knox Grand Prix. Sem tela e sem banco: só recebe dados e devolve resultados.
(function (root) {
  const PTS = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1], TOTAL = 12, FEE = 10;
  const DATES = ['2027-01-27', '2027-02-24', '2027-03-31', '2027-04-28', '2027-05-26', '2027-06-30', '2027-07-28', '2027-08-25', '2027-09-29', '2027-10-27', '2027-11-24', ''];
  const CHAOS = {
    inv: ['Mundo Invertido', 'Grid na ordem inversa do campeonato'], x2: ['Tudo ou Nada', 'Pontos de chegada em dobro'],
    caca: ['Caçada', 'Chegou à frente do líder do campeonato? +2'], rol: ['Roleta', 'Grid definido por sorteio'],
    dup: ['Dupla do Dia', 'A dupla que mais pontuar ganha +2 para cada'], meio: ['Meio de Ouro', 'O 5º colocado ganha +3']
  };
  const PERS = {
    troca: ['Ladrão de Vaga', 'Troque de lugar no grid com outro piloto', 'Troca com'], rival: ['Rival', 'Chegou à frente do rival escolhido? +3', 'Rival'],
    seg: ['Seguro', 'Em 8º ou pior, receba os pontos do 7º'], sobe: ['Escalada', 'Ganhou 3 posições ou mais? +2'],
    palp: ['Palpite', 'Acerte quem vence, menos você: +2', 'Aposta em'], par: ['Parceria', 'Você e sua dupla no top 5: +2 para cada']
  };
  const active = (p, n) => n >= (p.from || 1) && (!p.out || n < p.out);
  const present = (P, r, n) => { const a = P.filter(p => active(p, n)).map(p => p.id); return r.present ? r.present.filter(i => P.some(p => p.id === i)) : a; };
  const semester = n => n <= 6 ? 's1' : 's2';
  const teamOf = (T, n, id) => (T[semester(n)] || []).find(t => t.ids.includes(id));

  // Largada: tomada de tempo, Caos, Pessoais e, por fim, quem venceu vai para o fundo.
  function makeGrid(P, r, c) {
    const pre = present(P, r, c.n); let g;
    if (r.chaos === 'inv') g = c.standings.filter(i => pre.includes(i)).reverse();
    else if (r.chaos === 'rol') g = (r.roll || []).filter(i => pre.includes(i));
    else g = (r.quali || []).filter(i => pre.includes(i));
    if (!g.length || g.length < pre.length) return [];
    for (const k of r.personal || []) if (k.c === 'troca' && k.t) {
      const a = g.indexOf(k.p), b = g.indexOf(k.t); if (a >= 0 && b >= 0) [g[a], g[b]] = [g[b], g[a]];
    }
    const back = c.debt.filter(i => g.includes(i));
    return g.filter(i => !back.includes(i)).concat(back);
  }

  function score(P, r, c, T) {
    const ord = r.order || [], dnf = r.dnf || [], pen = r.penal || [], out = {}, m = c.double || r.chaos === 'x2' ? 2 : 1;
    const card = i => (r.personal || []).find(k => k.p === i), ran = i => ord.includes(i) || dnf.includes(i);
    const ahead = (a, b) => ord.includes(a) && ran(b) && a !== b && (!ord.includes(b) || ord.indexOf(a) < ord.indexOf(b));
    for (const i of [...ord, ...dnf]) {
      const pos = ord.indexOf(i) + 1, parts = [], k = card(i), base = pos ? (PTS[pos - 1] || 0) * m : 1;
      if (pos >= 8 && k && k.c === 'seg') parts.push(['Seguro', PTS[6] * m]);
      else parts.push([pos ? pos + 'º lugar' + (m > 1 ? ', em dobro' : '') : 'Kart quebrou', base]);
      if (r.fast === i) parts.push(['Volta mais rápida', 1]);
      if (r.chaos === 'caca' && c.leader && ahead(i, c.leader)) parts.push(['Caçada', 2]);
      if (r.chaos === 'meio' && pos === 5) parts.push(['Meio de Ouro', 3]);
      if (k && k.c === 'rival' && k.t && ahead(i, k.t)) parts.push(['Rival', 3]);
      if (k && k.c === 'sobe' && pos && c.grid.includes(i) && c.grid.indexOf(i) + 1 - pos >= 3) parts.push(['Escalada', 2]);
      if (k && k.c === 'palp' && k.t && k.t !== i && ord[0] === k.t) parts.push(['Palpite', 2]);
      out[i] = { pos, parts, penal: pen.includes(i) };
    }
    const top5 = ord.slice(0, 5), sum = i => out[i] && !out[i].penal ? out[i].parts.reduce((s, x) => s + x[1], 0) : 0;
    for (const t of T[semester(c.n)] || []) {
      const ids = t.ids.filter(i => top5.includes(i));
      if (ids.length > 1 && ids.some(i => (card(i) || {}).c === 'par')) ids.forEach(i => out[i].parts.push(['Parceria', 2]));
    }
    if (r.chaos === 'dup') {
      const s = (T[semester(c.n)] || []).map(t => [t, t.ids.reduce((a, i) => a + sum(i), 0)]), best = Math.max(0, ...s.map(x => x[1]));
      if (best) s.filter(x => x[1] === best).forEach(([t]) => t.ids.forEach(i => out[i] && out[i].parts.push(['Dupla do Dia', 2])));
    }
    for (const i in out) out[i].pts = sum(i);
    return out;
  }

  // Valem as melhores corridas do ano, menos 2 descartes. Zero por batida proposital não é descartável.
  function rank(P, acc, keep) {
    const rows = P.map(p => {
      const a = acc[p.id], all = Object.entries(a.res), pen = all.filter(x => x[1].penal).length;
      const good = all.filter(x => !x[1].penal).sort((x, y) => y[1].pts - x[1].pts), use = good.slice(0, Math.max(0, keep - pen));
      const cnt = q => all.filter(x => x[1].pos === q && !x[1].penal).length;
      return { p, res: a.res, total: use.reduce((s, x) => s + x[1].pts, 0), drop: good.slice(use.length).map(x => +x[0]), wins: cnt(1), seconds: cnt(2), last: a.last };
    });
    return rows.sort((a, b) => b.total - a.total || b.wins - a.wins || b.seconds - a.seconds || a.last - b.last || a.p.name.localeCompare(b.p.name));
  }

  function season(P, R, T) {
    const acc = {}, ctx = {}; P.forEach(p => acc[p.id] = { res: {}, last: 99 });
    const canceled = Object.values(R).filter(r => r.status === 'canceled').length, keep = TOTAL - canceled - 2;
    let debt = [], prev = null, now = rank(P, acc, keep), lastDone = 0;
    for (let n = 1; n <= TOTAL; n++) {
      const r = R[n] || {}, c = ctx[n] = { n, debt: [...debt], standings: now.map(x => x.p.id), leader: now[0] && now[0].total > 0 ? now[0].p.id : null, double: (R[n - 1] || {}).status === 'canceled' };
      c.present = present(P, r, n);
      c.grid = r.grid && r.grid.length ? r.grid : makeGrid(P, r, c);
      c.score = score(P, r, c, T);
      if (r.status !== 'done') continue;
      for (const p of P) {
        const s = c.score[p.id]; acc[p.id].res[n] = s || { pts: 0, pos: 0, parts: [], away: true, before: !active(p, n) };
        acc[p.id].last = s && s.pos ? s.pos : 99;
      }
      const ran = [...(r.order || []), ...(r.dnf || [])]; debt = debt.filter(i => !ran.includes(i));
      if ((r.order || [])[0]) debt.push(r.order[0]);
      prev = now; now = rank(P, acc, keep); lastDone = n;
    }
    const was = prev && lastDone ? prev.map(x => x.p.id) : null, first = Object.values(R).filter(r => r.status === 'done').length < 2;
    now.forEach((x, i) => x.move = was && !first ? was.indexOf(x.p.id) - i : 0);
    return { rows: now, ctx, keep, lastDone, pot: Object.values(R).reduce((s, r) => s + (r.paid || []).length * FEE, 0) };
  }

  function teams(P, R, T, S, sem) {
    const from = sem === 's1' ? 1 : 7, by = id => P.find(p => p.id === id);
    return (T[sem] || []).map(t => {
      let total = 0;
      for (let n = from; n < from + 6; n++) if ((R[n] || {}).status === 'done') {
        const on = t.ids.filter(i => by(i) && active(by(i), n)), s = on.reduce((a, i) => a + ((S.ctx[n].score[i] || {}).pts || 0), 0);
        total += on.length === 1 ? s * 2 : s;
      }
      return { ids: t.ids, total };
    }).sort((a, b) => b.total - a.total);
  }

  const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  function drawChaos(R, n, c, rnd) {
    const all = Object.keys(CHAOS); let used = new Set();
    for (let i = 1; i < n; i++) if ((R[i] || {}).chaos && R[i].status !== 'canceled') { used.add(R[i].chaos); if (used.size === all.length) used = new Set(); }
    const ok = k => !(!c.leader && (k === 'inv' || k === 'caca')) && !(c.double && k === 'x2');
    let deck = all.filter(k => ok(k) && !used.has(k)); if (!deck.length) deck = all.filter(ok);
    return shuffle(deck, rnd)[0];
  }
  function deal(ids, rnd) {
    let deck = []; while (deck.length < ids.length) deck = deck.concat(shuffle([...Object.keys(PERS), ...Object.keys(PERS)], rnd));
    return ids.map((p, i) => ({ p, c: deck[i], t: '' }));
  }
  const pair = (ids, rnd) => { const s = shuffle(ids, rnd), o = []; while (s.length) o.push({ ids: s.splice(0, 2) }); return o; };
  root.GP = { PTS, TOTAL, FEE, DATES, CHAOS, PERS, active, semester, teamOf, season, teams, shuffle, drawChaos, deal, pair };
})(typeof window === 'undefined' ? globalThis : window);
