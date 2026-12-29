{
  const $ = id => document.getElementById(id), G = window.GP, IC = window.ICONS;
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rnd = () => crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32;
  const MES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  let db = null, P = [], R = {}, T = {}, signups = [], S = null, admin = false, ready = false, fail = '', open = '', tab = 'pilotos', rn = 0, pn = 0, sem = '', seen = null, mine = false;
  const isoOk = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '');
  const dateOf = n => { const d = (R[n] || {}).date || G.DATES[n - 1]; return isoOk(d) ? d : ''; };
  const dm = n => { const d = dateOf(n); return d ? d.slice(8) + '/' + d.slice(5, 7) : 'A definir'; };
  const byId = i => P.find(p => p.id === i), nm = i => esc((byId(i) || { name: 'Piloto removido' }).name);
  const current = () => { for (let n = 1; n <= 12; n++) if (!['done', 'canceled'].includes((R[n] || {}).status)) return n; return 12; };
  const ico = k => `<svg viewBox="-80 -80 160 160" aria-hidden="true">${IC[k]}</svg>`;
  const num = i => `<span class="nb">${esc((byId(i) || {}).num ?? '–')}</span>`;
  const reais = v => 'R$ ' + v.toLocaleString('pt-BR');

  // ---------- telas ----------
  const VIEWS = ['inicio', 'ranking', 'corrida', 'inscricao', 'painel'];
  function route() {
    const h = location.hash.slice(1), v = VIEWS.includes(h) ? h : 'inicio';
    VIEWS.forEach(x => $('v-' + x).hidden = x !== v);
    document.querySelectorAll('nav a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + v));
    if (h === 'calendario' || h === 'cartas') $(h).scrollIntoView(); else scrollTo(0, 0);
  }
  const wait = () => fail ? `<p class="note">${fail}</p>` : '<p class="note">Carregando o campeonato...</p>';

  function render() {
    S = G.season(P, R, T);
    drawCal(); drawRank(); drawRace(); drawList(); drawPanel();
  }
  function drawCal() {
    const cur = current();
    document.querySelectorAll('.cal li').forEach((li, k) => {
      const n = k + 1, r = R[n] || {}; li.classList.toggle('on', n === cur);
      li.querySelector('b').textContent = dm(n);
      const w = r.status === 'done' && (r.order || [])[0];
      li.querySelector('small').textContent = r.status === 'canceled' ? 'Cancelada, a próxima vale o dobro' : w ? 'Vencedor: ' + (byId(w) || {}).name : (r.place ? r.place + '. ' : '') + li.dataset.o;
    });
  }

  function drawRank() {
    if (!ready) return void ($('rank').innerHTML = wait());
    const done = Object.values(R).filter(r => r.status === 'done').length;
    $('rk-sub').textContent = done ? `${done} de 12 corridas disputadas. Toque em um piloto para ver de onde vieram os pontos.` : `A disputa começa em ${dm(1)}. Todo mundo larga do zero.`;
    $('pot').innerHTML = `<b>${reais(S.pot)}</b> na caixinha`;
    document.querySelectorAll('#rk-tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === tab));
    if (tab === 'duplas') return drawTeams();
    if (!P.length) return void ($('rank').innerHTML = '<p class="note">Ninguém inscrito ainda. <a href="#inscricao">Seja o primeiro</a>.</p>');
    const max = Math.max(1, S.rows[0].total);
    $('rank').innerHTML = '<ol class="rk">' + S.rows.map((x, i) => {
      const id = x.p.id, o = open === id, mv = x.move;
      return `<li class="${i < 3 && done ? 'pz' : ''}"><button data-open="${esc(id)}" aria-expanded="${o}"><span class="ps">${i + 1}</span>${num(id)}<span class="nm">${esc(x.p.name)}${x.p.out ? ' <small>saiu</small>' : ''}<i style="width:${x.total / max * 100}%"></i></span><span class="mv">${mv > 0 ? '▲ ' + mv : mv < 0 ? '▼ ' + -mv : ''}</span><span class="tt">${x.total}</span></button>${o ? detail(x) : ''}</li>`;
    }).join('') + '</ol>';
  }
  function detail(x) {
    const L = Object.entries(x.res).filter(([, s]) => !s.before);
    return '<div class="dt">' + (L.length ? L.map(([n, s]) => `<div class="${x.drop.includes(+n) ? 'dp' : ''}"><span>${MES[n - 1]}</span><span>${s.away ? 'Faltou' : s.penal ? 'Batida proposital, sem descarte' : s.parts.map(q => esc(q[0]) + (q[0].includes('lugar') ? '' : ' +' + q[1])).join(', ')}${x.drop.includes(+n) ? ' (descartada)' : ''}</span><b>${s.pts}</b></div>`).join('') : '<p>Nenhuma corrida disputada ainda.</p>') + '</div>';
  }
  function drawTeams() {
    sem = sem || G.semester(current());
    const L = G.teams(P, R, T, S, sem);
    $('rank').innerHTML = `<div class="seg"><button data-sem="s1" aria-pressed="${sem === 's1'}">1º semestre</button><button data-sem="s2" aria-pressed="${sem === 's2'}">2º semestre</button></div>` + (L.length ? '<ol class="rk">' + L.map((t, i) => `<li class="${i === 0 && t.total ? 'pz' : ''}"><div class="rw"><span class="ps">${i + 1}</span><span class="nm">${t.ids.map(nm).join(' e ')}${i === L.length - 1 && L[0].total ? ' <small>pagando o churrasco</small>' : ''}</span><span class="tt">${t.total}</span></div></li>`).join('') + '</ol>' : '<p class="note">As duplas deste semestre ainda não foram sorteadas.</p>');
  }

  const cardHtml = (set, k, kind, extra, fresh, i) => `<article class="${kind}${fresh ? ' flip' : ''}" style="animation-delay:${(i || 0) * 120}ms">${ico(k === 'rival' ? 'caca' : k)}<div>${extra || ''}<h4>${set[k][0]}</h4><p>${set[k][1]}</p></div></article>`;
  function drawRace() {
    if (!ready) return void ($('race').innerHTML = wait());
    const n = rn || current(), r = R[n] || {}, c = S.ctx[n], key = n + '|' + (r.chaos || '') + '|' + (r.personal || []).map(x => x.p + x.c).join();
    const old = seen === null || seen.split('|')[0] !== String(n) ? null : seen.split('|'), fc = old && r.chaos && old[1] !== r.chaos, fp = old && (r.personal || []).length && old[2] !== key.split('|')[2]; seen = key;
    $('rc-pick').innerHTML = MES.map((m, i) => `<button data-race="${i + 1}" aria-pressed="${i + 1 === n}">${m.slice(0, 3)}${(R[i + 1] || {}).status === 'done' ? ' ✓' : ''}</button>`).join('');
    const st = r.status === 'done' ? 'Encerrada' : r.status === 'canceled' ? 'Cancelada' : r.chaos || (r.order || []).length ? 'Em andamento' : n === current() ? 'Próxima corrida' : 'Em breve';
    let h = `<div class="rh"><div><h2>${MES[n - 1]}</h2><p>${dm(n)}${r.place ? ', ' + esc(r.place) : ''}</p></div><span class="tag">${st}</span></div>`;
    if (c.double && r.status !== 'canceled') h += '<p class="note">A corrida anterior foi cancelada: esta vale o dobro.</p>';
    h += '<h3>Carta de Caos</h3><div class="cg k">' + (r.chaos ? cardHtml(G.CHAOS, r.chaos, '', '', fc) : '<article class="bk"><div><h4>Fechada</h4><p>Será revelada no dia da corrida.</p></div></article>') + '</div>';
    if (n >= 3) h += '<h3>Cartas Pessoais</h3>' + ((r.personal || []).length ? '<div class="cg q">' + r.personal.map((x, i) => cardHtml(G.PERS, x.c, '', `<span class="who">${nm(x.p)}${x.t ? ' → ' + nm(x.t) : ''}</span>`, fp, i)).join('') + '</div>' : '<p class="note">Cada piloto recebe a sua antes da largada.</p>');
    if (c.grid.length && r.status !== 'done') h += '<h3>Grid de largada</h3><ol class="grid">' + c.grid.map((i, k) => `<li><b>${k + 1}</b>${num(i)}<span>${nm(i)}${c.debt.includes(i) ? ' <small>venceu a última</small>' : ''}</span></li>`).join('') + '</ol>';
    else if (c.debt.length && r.status !== 'done') h += `<p class="note">${c.debt.map(nm).join(' e ')} larga em último por ter vencido.</p>`;
    if ((r.order || []).length) h += `<h3>${r.status === 'done' ? 'Resultado' : 'Resultado parcial'}</h3>` + resultHtml(n);
    $('race').innerHTML = h;
  }
  function resultHtml(n) {
    const r = R[n], s = S.ctx[n].score, L = [...(r.order || []), ...(r.dnf || [])];
    return '<ol class="rs">' + L.map(i => { const x = s[i] || { parts: [], pts: 0 }; return `<li><b>${x.pos ? x.pos + 'º' : '–'}</b>${num(i)}<span class="nm">${nm(i)}<small>${x.penal ? 'Batida proposital: zerou' : x.parts.map(q => esc(q[0]) + ' ' + q[1]).join(' + ')}</small></span><span class="tt">${x.pts}</span></li>`; }).join('') + '</ol>';
  }
  function drawList() {
    if (!ready) return;
    const a = P.filter(p => !p.out);
    $('in-list').innerHTML = (a.length ? `<h3>${a.length} ${a.length === 1 ? 'piloto confirmado' : 'pilotos confirmados'}</h3><ul class="pl">` + a.map(p => `<li>${num(p.id)}${esc(p.name)}</li>`).join('') + '</ul>' : '<h3>Ninguém confirmado ainda</h3>') + (signups.length ? `<p>${signups.length} ${signups.length === 1 ? 'pedido aguarda' : 'pedidos aguardam'} aprovação.</p>` : '');
  }

  // ---------- painel ----------
  const chip = (act, id, on, dis) => `<button class="ch" data-a="${act}" data-id="${esc(id)}" aria-pressed="${!!on}" ${dis ? 'disabled' : ''}>${num(id)}${nm(id)}</button>`;
  const sel = (act, id, v, list, label) => `<label class="fl">${label}<select data-c="${act}" data-id="${esc(id)}"><option value="">Escolha</option>${list.map(i => `<option value="${esc(i)}" ${i === v ? 'selected' : ''}>${nm(i)}</option>`).join('')}</select></label>`;
  let sure = '', sureT = 0;
  const btn = (a, t, o = {}) => { const s = o.ask && sure === a + '|' + (o.id || ''); return `<button class="${o.p ? 'pri' : 'sec'}" data-a="${a}" data-id="${esc(o.id || '')}" ${o.ask ? 'data-ask="1"' : ''} ${s ? 'data-sure="1"' : ''} ${o.dis ? 'disabled' : ''}>${s ? 'Toque de novo para confirmar' : t}</button>`; };
  function drawPanel() {
    const box = $('panel'); $('pn-in').hidden = admin; $('pn-out').hidden = !admin; if (!admin) { box.innerHTML = ''; return; } if (!ready) return;
    const f = document.activeElement; if (f && box.contains(f) && /INPUT|SELECT/.test(f.tagName)) return;
    const n = pn || current(), r = R[n] || {}, c = S.ctx[n], done = r.status === 'done', pre = c.present, ord = r.order || [], dnf = r.dnf || [], ch = r.chaos, needQ = ch !== 'inv' && ch !== 'rol', q = (r.quali || []).filter(i => pre.includes(i));
    const left = pre.filter(i => !ord.includes(i) && !dnf.includes(i)), act = P.filter(p => G.active(p, n)), miss = (r.personal || []).filter(k => G.PERS[k.c][2] && !k.t).length;
    const all = pre.length > 1 && !left.length && ord.length > 0;
    let h = '';
    if (signups.length) h += '<section><h3>Pedidos de inscrição</h3>' + signups.map(s => { const dup = P.some(p => p.num === s.num && !p.out); return `<div class="ln"><span><b>${esc(s.name)}</b>, número ${esc(s.num)}${dup ? ' <small>número já usado</small>' : ''}</span>${btn('ok', 'Aprovar', { p: 1, id: s.id, dis: dup })}${btn('no', 'Recusar', { id: s.id, ask: 1 })}</div>`; }).join('') + '</section>';
    h += `<section><label class="fl big">Corrida<select data-c="race">${MES.map((m, i) => `<option value="${i + 1}" ${i + 1 === n ? 'selected' : ''}>${m}${(R[i + 1] || {}).status === 'done' ? ' (encerrada)' : (R[i + 1] || {}).status === 'canceled' ? ' (cancelada)' : ''}</option>`).join('')}</select></label>
      <div class="two2"><label class="fl">Data<input type="date" data-c="date" value="${dateOf(n)}"></label><label class="fl">Kartódromo<input type="text" maxlength="60" data-c="place" value="${esc(r.place || '')}" placeholder="A definir"></label></div></section>`;
    if (done || r.status === 'canceled') h += `<section>${done ? resultHtml(n) : '<p>Corrida cancelada. A próxima vale o dobro.</p>'}<div class="bts">${done ? btn('zap', 'Copiar resultado para o WhatsApp', { p: 1 }) : ''}${btn('reopen', done ? 'Reabrir para corrigir' : 'Desfazer cancelamento', { ask: 1 })}</div></section>`;
    else if (!P.length) h += '<section><p>Aprove ou adicione os pilotos para começar.</p></section>';
    else {
      h += `<section><h3>Quem veio</h3><p>Desmarque quem faltou.</p><div class="cs">${act.map(p => chip('here', p.id, pre.includes(p.id))).join('')}</div>${pre.length < 6 ? `<p class="note">Só ${pre.length} ${pre.length === 1 ? 'piloto' : 'pilotos'}. Pela regra, com menos de 6 a corrida é remarcada.</p>` : ''}</section>`;
      h += `<section><h3>Carta de Caos</h3>${ch ? `<div class="cg k">${cardHtml(G.CHAOS, ch, '')}</div>` : '<p>O sorteio aparece em alguns segundos para quem estiver com o site aberto.</p>'}<div class="bts">${ch ? btn('chaos', 'Sortear outra', { ask: 1 }) : btn('chaos', 'Sortear carta de Caos', { p: 1 })}</div></section>`;
      if (needQ) h += `<section><h3>Tomada de tempo</h3><p>Toque nos pilotos do mais rápido ao mais lento.</p>${pickList('q', q, pre.filter(i => !q.includes(i)))}</section>`;
      if (n >= 3) h += `<section><h3>Cartas Pessoais</h3>${(r.personal || []).length ? r.personal.map(k => `<div class="ln"><span><b>${nm(k.p)}</b>: ${G.PERS[k.c][0]}</span>${G.PERS[k.c][2] ? sel('target', k.p, k.t, pre.filter(i => i !== k.p), G.PERS[k.c][2]) : ''}</div>`).join('') : '<p>Uma carta por piloto presente.</p>'}<div class="bts">${(r.personal || []).length ? btn('deal', 'Distribuir de novo', { ask: 1 }) : btn('deal', 'Distribuir cartas', { p: 1, dis: pre.length < 2 })}</div>${miss ? `<p class="note">Falta escolher o alvo de ${miss} ${miss === 1 ? 'carta' : 'cartas'}.</p>` : ''}</section>`;
      h += `<section><h3>Grid de largada</h3>${c.grid.length ? '<ol class="grid">' + c.grid.map((i, k) => `<li><b>${k + 1}</b>${num(i)}<span>${nm(i)}</span></li>`).join('') + '</ol>' : `<p>${needQ ? 'Aparece quando a tomada de tempo estiver completa.' : 'Aparece assim que os pilotos forem confirmados.'}</p>`}</section>`;
      h += `<section><h3>Chegada</h3><p>Toque na ordem de chegada. Quem parou por defeito vai em "Kart quebrou".</p>${pickList('o', ord, left)}${left.length ? `<p class="sm">Kart quebrou</p><div class="cs">${left.map(i => chip('dnf', i, false)).join('')}</div>` : ''}${dnf.length ? `<div class="cs">${dnf.map(i => chip('dnf', i, true)).join('')}</div>` : ''}
        ${ord.length ? sel('fast', '', r.fast, [...ord, ...dnf], 'Volta mais rápida') + `<p class="sm">Batida proposital (zera a corrida)</p><div class="cs">${[...ord, ...dnf].map(i => chip('penal', i, (r.penal || []).includes(i))).join('')}</div>` + '<h3>Pontos</h3>' + resultHtml(n) : ''}</section>`;
      h += `<section><div class="bts">${btn('close', 'Encerrar corrida', { p: 1, dis: !all || !!miss, ask: 1 })}${btn('cancel', 'Cancelar corrida', { ask: 1 })}</div>${!all ? '<p class="sm">Para encerrar, coloque todos os presentes na chegada ou em "Kart quebrou".</p>' : ''}</section>`;
    }
    const paid = r.paid || [], should = act.map(p => p.id);
    if (P.length) h += `<section><h3>Caixinha de ${MES[n - 1].toLowerCase()}</h3><p>Marque quem já pagou os R$ 10. Quem faltou também paga. Total do ano: ${reais(S.pot)}.</p><div class="cs">${should.map(i => chip('paid', i, paid.includes(i))).join('')}</div></section>`;
    h += '<section><h3>Duplas</h3>' + ['s1', 's2'].map(s => `<div class="ln"><span><b>${s === 's1' ? '1º' : '2º'} semestre</b>: ${(T[s] || []).map(t => t.ids.map(nm).join(' e ')).join('; ') || 'sem sorteio'}</span>${btn('pair', (T[s] || []).length ? 'Sortear de novo' : 'Sortear duplas', { id: s, ask: (T[s] || []).length, dis: P.filter(p => !p.out).length < 2 })}</div>`).join('') + '</section>';
    h += `<section><h3>Pilotos</h3>${P.map(p => `<div class="ln"><span>${num(p.id)}<b>${esc(p.name)}</b>${p.out ? ' <small>saiu</small>' : p.from > 1 ? ` <small>entrou em ${MES[p.from - 1].toLowerCase()}</small>` : ''}</span>${p.out ? btn('back', 'Voltou', { id: p.id }) : btn('out', S.lastDone ? 'Desistiu' : 'Remover', { id: p.id, ask: 1 })}</div>`).join('')}
      <form id="addp"><label class="fl">Nome e sobrenome de piloto<input id="ap-n" maxlength="30" required></label><label class="fl">Número<input id="ap-u" type="number" min="0" max="99" required></label>${P.some(p => p.out) ? `<label class="fl">Entra no lugar de<select id="ap-r"><option value="">Ninguém</option>${P.filter(p => p.out).map(p => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>` : ''}<button class="pri">Adicionar piloto</button></form><p id="ap-m" role="status"></p></section>`;
    if (S.lastDone) h += `<section><div class="bts">${btn('zaprank', 'Copiar ranking para o WhatsApp')}</div></section>`;
    box.innerHTML = h;
  }
  const pickList = (k, list, left) => (list.length ? '<ol class="pk">' + list.map((i, x) => `<li><button data-a="${k}-" data-id="${esc(i)}" aria-label="Tirar ${nm(i)} da lista"><b>${x + 1}</b>${num(i)}${nm(i)}<span>✕</span></button></li>`).join('') + '</ol>' : '') + (left.length ? `<div class="cs">${left.map(i => chip(k + '+', i, false)).join('')}</div>` : '');

  // ---------- gravação ----------
  let chain = Promise.resolve(), pend = 0;
  const say = (t, bad) => { const m = $('toast'); m.textContent = t; m.className = bad ? 'bad' : ''; m.hidden = false; clearTimeout(say.t); say.t = setTimeout(() => m.hidden = true, bad ? 7000 : 2500); };
  const write = f => { pend++; return chain = chain.then(f).then(() => { pend--; return true; }, e => { pend--; say('Não consegui salvar. Confira a conexão e tente de novo.', 1); console.warn(e && e.code); return false; }); };
  const rid = n => 'races/r' + String(n).padStart(2, '0'), wait4 = {};
  function save(n, patch) {
    R = { ...R, [n]: { ...(R[n] || {}), ...patch } }; render();
    if (wait4[n]) { Object.assign(wait4[n], patch); return chain; }
    wait4[n] = { ...patch };
    return write(async () => { const p = wait4[n]; delete wait4[n]; await db.doc(rid(n)).update(p); });
  }
  const savePilot = (id, v) => { P = [...P.filter(p => p.id !== id), { id, ...v }].sort(byNum); render(); return write(() => db.doc('pilots/' + id).set(v)); };
  const saveTeam = (s, list) => { T = { ...T, [s]: list }; render(); return write(() => db.doc('teams/' + s).set({ list })); };
  const byNum = (a, b) => (a.num ?? 999) - (b.num ?? 999) || a.name.localeCompare(b.name);
  const body = p => { const { id, ...v } = p; return v; };
  const newPilot = (name, num, repl) => {
    const id = db.collection('pilots').doc().id, from = S.lastDone ? S.lastDone + 1 : 1;
    savePilot(id, { name, num, from });
    if (repl) { const s = G.semester(from); if ((T[s] || []).some(t => t.ids.includes(repl))) saveTeam(s, T[s].map(t => t.ids.includes(repl) ? { ids: [...t.ids, id] } : t)); }
  };
  async function copy(t) { try { await navigator.clipboard.writeText(t); say('Copiado. É só colar no grupo.'); } catch { const a = $('cp'); a.hidden = false; a.value = t; a.focus(); a.select(); say('Selecione e copie o texto.', 1); } }
  const plain = i => (byId(i) || {}).name || '?';
  function zapRace(n) { const r = R[n], s = S.ctx[n].score; return `🏁 *Knox Grand Prix: ${MES[n - 1]}*\n${r.chaos ? `Carta de Caos: ${G.CHAOS[r.chaos][0]}\n` : ''}\n` + [...r.order, ...(r.dnf || [])].map(i => `${s[i].pos ? s[i].pos + 'º' : '–'} ${plain(i)}: ${s[i].pts} pts${s[i].parts.length > 1 && !s[i].penal ? ' (' + s[i].parts.slice(1).map(q => q[0] + ' +' + q[1]).join(', ') + ')' : ''}`).join('\n') + '\n\n' + zapRank(); }
  const zapRank = () => '🏆 *Classificação*\n' + S.rows.map((x, i) => `${i + 1}º ${x.p.name}: ${x.total}`).join('\n') + `\n\nCaixinha: ${reais(S.pot)}`;

  // ---------- ações ----------
  const tog = (L, i) => (L || []).includes(i) ? L.filter(x => x !== i) : [...(L || []), i];
  $('panel').addEventListener('click', e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    clearTimeout(sureT);
    if (b.dataset.ask && !b.dataset.sure) { sure = b.dataset.a + '|' + b.dataset.id; sureT = setTimeout(() => { sure = ''; drawPanel(); }, 4000); return drawPanel(); }
    sure = '';
    const a = b.dataset.a, id = b.dataset.id, n = pn || current(), r = R[n] || {}, c = S.ctx[n];
    const drop = x => ({ order: (r.order || []).filter(i => x.includes(i)), dnf: (r.dnf || []).filter(i => x.includes(i)), quali: (r.quali || []).filter(i => x.includes(i)), penal: (r.penal || []).filter(i => x.includes(i)), personal: (r.personal || []).filter(k => x.includes(k.p)).map(k => ({ ...k, t: x.includes(k.t) ? k.t : '' })), fast: x.includes(r.fast) ? r.fast : '' });
    if (a === 'here') { const x = tog(c.present, id); save(n, { present: x, ...drop(x), ...(r.chaos === 'rol' ? { roll: G.shuffle(x, rnd) } : {}) }); }
    if (a === 'chaos') { const k = G.drawChaos(R, n, c, rnd); save(n, { chaos: k, roll: k === 'rol' ? G.shuffle(c.present, rnd) : [], present: c.present }); }
    if (a === 'deal') save(n, { personal: G.deal(c.present, rnd), present: c.present });
    if (a === 'q+' || a === 'q-') save(n, { quali: tog(r.quali, id) });
    if (a === 'o+') save(n, { order: tog(r.order, id), present: c.present });
    if (a === 'o-') save(n, { order: tog(r.order, id), ...(r.fast === id ? { fast: '' } : {}), penal: (r.penal || []).filter(i => i !== id) });
    if (a === 'dnf') save(n, { dnf: tog(r.dnf, id), present: c.present, ...(r.fast === id ? { fast: '' } : {}), penal: (r.penal || []).filter(i => i !== id) });
    if (a === 'penal') save(n, { penal: tog(r.penal, id) });
    if (a === 'paid') save(n, { paid: tog(r.paid, id) });
    if (a === 'close') { pn = n; rn = n; save(n, { status: 'done', grid: c.grid, present: c.present }); say('Corrida encerrada. O ranking já mudou.'); }
    if (a === 'cancel') { pn = n; save(n, { status: 'canceled' }); }
    if (a === 'reopen') save(n, { status: 'open', grid: [] });
    if (a === 'zap') copy(zapRace(n)); if (a === 'zaprank') copy(zapRank());
    if (a === 'pair') saveTeam(id, G.pair(P.filter(p => !p.out).map(p => p.id), rnd));
    if (a === 'ok') { const s = signups.find(x => x.id === id); if (s) { newPilot(s.name, s.num); signups = signups.filter(x => x.id !== id); render(); write(() => db.doc('signups/' + id).delete()); } }
    if (a === 'no') write(() => db.doc('signups/' + id).delete());
    if (a === 'out') { const p = byId(id); if (S.lastDone) savePilot(id, { ...body(p), out: S.lastDone + 1 }); else { P = P.filter(x => x.id !== id); ['s1', 's2'].forEach(s => { if ((T[s] || []).some(t => t.ids.includes(id))) saveTeam(s, T[s].map(t => ({ ids: t.ids.filter(i => i !== id) })).filter(t => t.ids.length)); }); const cr = R[n]; if (cr) save(n, { ...drop(c.present.filter(i => i !== id)), present: c.present.filter(i => i !== id), paid: (cr.paid || []).filter(i => i !== id) }); render(); write(() => db.doc('pilots/' + id).delete()); } }
    if (a === 'back') { const { out, ...v } = body(byId(id)); savePilot(id, v); }
  });
  $('panel').addEventListener('change', e => {
    const t = e.target, k = t.dataset.c; if (!k) return; const n = pn || current(), v = t.value; t.blur();
    if (k === 'race') { pn = +v; render(); }
    if (k === 'date') save(n, { date: v }); if (k === 'place') save(n, { place: v.trim() }); if (k === 'fast') save(n, { fast: v });
    if (k === 'target') save(n, { personal: R[n].personal.map(x => x.p === t.dataset.id ? { ...x, t: v } : x) });
  });
  $('panel').addEventListener('focusout', e => /INPUT|SELECT/.test(e.target.tagName) && setTimeout(() => ready && drawPanel(), 250));
  $('panel').addEventListener('submit', e => {
    e.preventDefault(); const name = $('ap-n').value.trim(), u = +$('ap-u').value, rep = $('ap-r') ? $('ap-r').value : ''; if (!name) return;
    if (P.some(p => p.num === u && !p.out)) return void ($('ap-m').textContent = `O número ${u} já é de ${P.find(p => p.num === u && !p.out).name}.`);
    document.activeElement.blur(); newPilot(name, u, rep);
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.open) { open = open === d.open ? '' : d.open; drawRank(); }
    if (d.t) { tab = d.t; drawRank(); } if (d.sem) { sem = d.sem; drawRank(); } if (d.race) { rn = +d.race; drawRace(); }
  });

  // ---------- inscrição ----------
  let sending = false;
  $('join').addEventListener('submit', async e => {
    e.preventDefault(); if (sending) return;
    const first = $('jn').value.trim(), last = $('js').value.trim(), u = +$('ju').value, m = $('jm');
    if (!first || !last) return void (m.textContent = 'Preencha o nome e o sobrenome de piloto.');
    const name = (first + ' ' + last).replace(/\s+/g, ' ');
    const own = [...P.filter(p => !p.out), ...signups].find(p => p.num === u);
    if (own) return void (m.textContent = `O número ${u} já é de ${own.name}. Escolha outro.`);
    sending = true; m.textContent = 'Enviando...'; let ok = false;
    if (db && ready) try { if (admin) { newPilot(name, u); ok = await chain; } else { await db.collection('signups').add({ name, num: u }); ok = true; } } catch (x) { if (x && x.code === 'numero') { sending = false; return void (m.textContent = `O número ${u} acabou de ser escolhido por outra pessoa. Escolha outro.`); } }
    sending = false;
    if (ok) { m.textContent = admin ? `${name} está confirmado no campeonato.` : `Pedido enviado, ${name}. O organizador vai confirmar.`; $('join').reset(); $('jz').hidden = true; }
    else { m.textContent = 'Não consegui enviar agora. Copie a mensagem e mande no grupo, que o organizador te adiciona.'; $('jz').hidden = false; $('jz').dataset.msg = `🏎️ Quero correr o Knox Grand Prix!\nNome: ${name}\nNúmero: ${u}\nLi as regras e topo a caixinha de R$ 10 por corrida.`; }
  });
  const who = () => { $('jp').querySelector('b').textContent = ($('jn').value.trim() || 'Luan') + ' ' + ($('js').value.trim() || 'Fittipaldi'); };
  $('jn').addEventListener('input', who); $('js').addEventListener('input', who); $('join').addEventListener('reset', () => setTimeout(who));
  $('jz').addEventListener('click', () => copy($('jz').dataset.msg));

  // ---------- início ----------
  addEventListener('hashchange', route); render(); route();
  const lost = 'Não consegui falar com a planilha. Confira a internet. O site continua tentando sozinho.';
  const enter = () => { admin = true; $('nav-p').hidden = false; render(); };
  $('pn-in').addEventListener('submit', async e => {
    e.preventDefault(); const m = $('pm'), v = $('pw').value; m.textContent = 'Entrando...';
    try { await KNOX.login(v); $('pw').value = ''; m.textContent = ''; enter(); } catch (x) { m.textContent = x && x.code === 'senha' ? 'Senha incorreta.' : 'Não consegui falar com a planilha. Tente de novo.'; }
  });
  $('pn-out').addEventListener('click', () => { KNOX.logout(); admin = false; $('nav-p').hidden = true; render(); location.hash = 'inicio'; });
  const timer = setTimeout(() => { if (!ready) { fail = lost; render(); } }, 20000);
  (async () => {
    if (!KNOX.ready) { clearTimeout(timer); fail = 'O site ainda não foi ligado à planilha. Falta colar o link no arquivo config.js.'; return render(); }
    db = KNOX.db; KNOX.logged().then(ok => ok && enter());
    const got = new Set(), need = ['pilots', 'races', 'teams'];
    const on = (col, f) => db.collection(col).onSnapshot(s => {
      if (pend > 1) return; // ainda há gravações na fila: espera a última
      f(s.docs.map(x => ({ id: x.id, ...x.data() }))); if (!s.metadata.fromCache) got.add(col);
      if (!ready && need.every(x => got.has(x))) { ready = true; fail = ''; clearTimeout(timer); route(); }
      render();
    }, () => { fail = lost; ready = false; render(); });
    on('pilots', L => P = L.sort(byNum));
    on('races', L => { const o = {}; L.forEach(r => o[r.n] = r); R = o; });
    on('teams', L => { T = {}; L.forEach(t => T[t.id] = t.list || []); });
    on('signups', L => signups = L);
  })();
}
