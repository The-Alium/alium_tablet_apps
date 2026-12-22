// Chess and checkers: the lobby, a game with a player, the computer or somebody else's game to watch.
const $ = id => document.getElementById(id);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const list = v => Array.isArray(v) ? v : Object.values(v || {});
const btn = (cls, text, fn) => { const b = make('button', cls, text); b.addEventListener('click', fn); return b; };
const net = (name, d) => tablet.call('net.send', name, d || {}).catch(() => {});
let lobby = { games: [], invites: [], players: [] }, kind = 'chess', color = 'random', level = 1, solo = null, searching = '', served = false; // served: the server runs its part of the app
// g: { id or 0 for the computer, kind, side 1 / -1 / 0 watching, moves: [id], white_name, black_name, over, draw, level }
let g = null, st = null, states = [], seen = {}, busy = Promise.resolve();
const board = new Board($('board'), chosen);
const G = () => RULES[g.kind];

//---------------------------------------------------------------------- lobby
function seg(items, now, set) { const s = make('div', 'seg'); items.forEach(([v, t]) => s.appendChild(btn(v === now ? 'on' : '', t, () => { set(v); drawLobby(); }))); return s; }
function drawLobby() {
    const n = $('new'); const old = n.querySelector('.plist'), y = old ? old.scrollTop : 0; n.innerHTML = '';
    n.append(seg([['chess', tablet.t('chess')], ['checkers', tablet.t('checkers')]], kind, v => { kind = v; }), seg([['white', tablet.t('white')], ['random', tablet.t('random')], ['black', tablet.t('black')]], color, v => { color = v; }));
    const c = make('div', 'card'); c.append(make('b', '', tablet.t('computer')), seg([0, 1, 2, 3].map(i => [i, tablet.t('level' + i)]), level, v => { level = v; }), btn('accent', tablet.t('play'), () => computer())); n.appendChild(c);
    const p = make('div', 'card grow'); p.appendChild(make('b', '', tablet.t('with_player'))); const pl = make('div', 'plist scroll'), all = list(lobby.players); if (!all.length) pl.appendChild(make('div', 'dim', tablet.t(served ? 'nobody' : 'no_server')));
    all.forEach(x => { const sent = list(lobby.invites).some(i => i.mine && i.name === x.name && i.kind === kind), r = make('div', 'prow'); r.append(make('span', '', x.name), sent ? make('i', 'dim', tablet.t('invited')) : btn('', tablet.t('invite'), () => net('invite', { to: x.sid, kind, color }))); pl.appendChild(r); }); p.appendChild(pl); n.appendChild(p); pl.scrollTop = y;
    const l = $('list'); l.innerHTML = '';
    list(lobby.invites).forEach(i => { const r = make('div', 'grow1 inv'), t = make('div', 'gt'); t.append(make('b', '', i.mine ? tablet.t('waiting', i.name) : i.name), make('span', 'dim', tablet.t(i.mine ? i.kind : 'calls_' + i.kind))); r.appendChild(t); if (!i.mine) r.appendChild(btn('accent', tablet.t('accept'), () => net('answer', { id: i.id, yes: true }))); r.appendChild(btn('', tablet.t(i.mine ? 'cancel' : 'decline'), () => net('answer', { id: i.id }))); l.appendChild(r); });
    if (solo && !solo.over) l.appendChild(row({ kind: solo.kind, white_name: name(solo, 1), black_name: name(solo, -1), side: solo.side, n: solo.moves.length }, () => enter(solo)));
    list(lobby.games).slice().sort((a, b) => !!a.over - !!b.over || !!b.side - !!a.side || b.id - a.id).forEach(x => l.appendChild(row(x, () => net('open', { id: x.id }))));
    if (!l.children.length) l.appendChild(make('div', 'none dim', tablet.t('no_games')));
}
function row(x, fn) {
    const turn = x.n % 2 ? -1 : 1, b = btn('grow1' + (x.side && !x.over && x.side === turn ? ' mine' : ''), undefined, fn), t = make('div', 'gt');
    t.append(make('b', '', x.white_name + ' — ' + x.black_name), make('span', 'dim', tablet.t(x.kind) + ' · ' + (x.over ? result(x.over, x) : x.side ? tablet.t(x.side === turn ? 'your_turn' : 'their_turn') : tablet.t('watch')))); const i = make('span', 'ki w'); i.innerHTML = x.kind === 'chess' ? `<svg viewBox="0 0 48 48">${SVG[2]}</svg>` : '<div class="man"><i></i></div>'; b.append(i, t); return b;
}
const name = (x, s) => x.id ? (s > 0 ? x.white_name : x.black_name) : s === x.side ? tablet.t('you') : tablet.t('computer') + ' · ' + tablet.t('level' + x.level);
const result = (o, x) => (o.win ? tablet.t('wins', o.win > 0 ? x.white_name || name(x, 1) : x.black_name || name(x, -1)) : tablet.t(o.why === 'dispute' ? 'void' : 'drawn')) + (o.why ? ' · ' + tablet.t('w_' + o.why) : '');

//---------------------------------------------------------------------- a game
function replay(x) {
    const Q = RULES[x.kind]; let s = Q.start(); states = [s]; seen = { [Q.key(s)]: 1 };
    for (let k = 0; k < x.moves.length; k++) { const m = Q.moves(s).find(v => v.id === x.moves[k]); if (!m) return k; s = Q.make(s, m); states.push(s); const q = Q.key(s); seen[q] = (seen[q] || 0) + 1; } st = s; return -1;
}
function enter(x) {
    g = x; if (replay(x) >= 0) { st = states[states.length - 1]; if (x.id && x.side && !x.over) net('act', { id: x.id, what: 'dispute' }); }
    $('lobby').classList.add('hidden'); $('game').classList.remove('hidden'); $('ask').classList.add('hidden');
    board.set(x.kind, st, x.side < 0); if (x.moves.length) { const p = x.moves[x.moves.length - 1].split('-').filter(v => !isNaN(v)).map(Number); board.last = [p[0], p[p.length - 1]]; } turn();
}
function leave() { if (g && g.id) net('open', { id: 0 }); g = null; $('game').classList.add('hidden'); $('ask').classList.add('hidden'); $('lobby').classList.remove('hidden'); drawLobby(); net('lobby'); }
function computer(k, c, l) { kind = k || kind; const side = c || (color === 'white' ? 1 : color === 'black' ? -1 : Math.random() < .5 ? 1 : -1); solo = { id: 0, kind, side, level: l === undefined ? level : l, moves: [], over: null }; keep(); enter(solo); }
const keep = () => tablet.call('storage.write', 'solo', JSON.stringify(solo)).catch(() => {});
// after every move: who goes now
function turn() {
    const Q = G(), mine = !g.over && g.side === st.t; board.can = mine ? Q.moves(st) : []; board.chk = Q.check(st, st.t) ? st.b.indexOf(6 * st.t) : -1; board.paint(); panel();
    if (!g.over && !g.id && !mine) { const was = g, n = g.moves.length; setTimeout(() => { if (g !== was || g.moves.length !== n || g.over) return; const m = think(Q, st, g.level); step(m); }, 350); }
}
function step(m) {
    const Q = G(), x = g; x.moves.push(m.id); st = Q.make(st, m); states.push(st); const k = Q.key(st); seen[k] = (seen[k] || 0) + 1;
    const over = Q.end(st, seen[k]), n = x.moves.length; if (over) x.over = over; if (!x.id) keep();
    busy = board.play(m, st); busy.then(() => { if (g === x && x.moves.length === n) turn(); }); panel(); return over;
}
function chosen(ms) {
    if (!g || g.over || g.side !== st.t) return;
    if (ms.length > 1 && ms[0].promo) { ask(tablet.t('promote'), ms.map(m => { const b = btn('pick ' + (st.t > 0 ? 'w' : 'b'), undefined, () => { $('ask').classList.add('hidden'); mine(m); }); b.innerHTML = `<svg viewBox="0 0 48 48">${SVG[m.promo]}</svg>`; return b; })); return; }
    mine(ms[0]);
}
function mine(m) { const id = g.id, n = g.moves.length; const over = step(m); if (id) net('move', { id, n, move: m.id, over: over || undefined }); }
function ask(title, buttons) { const b = $('box'); b.innerHTML = ''; b.appendChild(make('b', '', title)); const r = make('div', 'ar'); r.append(...buttons); b.appendChild(r); $('ask').classList.remove('hidden'); }
$('ask').addEventListener('click', e => { if (e.target === $('ask')) $('ask').classList.add('hidden'); });
// a position of the server: usually one move ahead of ours
function arrived(d) {
    const x = d.game; x.moves = list(x.moves); x.side = d.side;
    if (!g || g.id !== x.id) { enter(x); return; }
    const have = g.moves.length; Object.assign(g, { over: x.over || g.over && x.moves.length < have && g.over || null, draw: x.draw });
    if (x.moves.length === have + 1 && x.moves.slice(0, have).join() === g.moves.join()) {
        const m = G().moves(st).find(v => v.id === x.moves[have]); if (!m) { net('act', { id: g.id, what: 'dispute' }); return; }
        const claim = x.over, over = step(m); g.over = claim || over || null; if (claim && ['resign', 'agreed', 'dispute'].indexOf(claim.why) < 0 && (!over || over.win !== claim.win)) net('act', { id: g.id, what: 'dispute' }); panel();
    } else if (x.moves.length < have) { panel(); } else if (x.moves.join() !== g.moves.join()) enter(x); else turn();
}
const SQ = i => 'abcdefgh'[F(i)] + (8 - R(i));
const word = (id, k) => { const p = id.split('-'), q = p.filter(v => !isNaN(v)).map(Number), s = states[k]; if (g.kind === 'checkers') return SQ(q[0]) + (s && Math.abs(R(q[0]) - R(q[1])) && RULES.checkers.list(s, true).length ? ':' : '-') + SQ(q[q.length - 1]); const v = s ? Math.abs(s.b[q[0]]) : 1; if (v === 6 && Math.abs(q[1] - q[0]) === 2) return q[1] > q[0] ? '0-0' : '0-0-0'; return ['', '', 'N', 'B', 'R', 'Q', 'K'][v] + SQ(q[0]) + (s && s.b[q[1]] ? '×' : '-') + SQ(q[1]) + (p[2] ? '=' + p[2] : ''); };
function panel() {
    const up = g.side < 0 ? 1 : -1, taken = s => { const n = s => [...st.b].reduce((a, p) => a + (p * s > 0 ? g.kind === 'chess' ? VAL[p * s] / 100 : 1 : 0), 0); const d = Math.round(n(s) - n(-s)); return d > 0 ? '+' + d : ''; };
    for (const [el, s] of [[$('top'), up], [$('bot'), -up]]) { el.innerHTML = ''; el.className = 'pl' + (!g.over && st.t === s ? ' go' : ''); el.append(make('i', s > 0 ? 'cw' : 'cb'), make('span', '', name(g, s)), make('em', '', taken(s))); }
    const l = $('log'); l.innerHTML = ''; for (let k = 0; k < g.moves.length; k += 2) { const r = make('div', 'mv'); r.append(make('i', '', k / 2 + 1 + '.'), make('span', '', word(g.moves[k], k)), make('span', '', g.moves[k + 1] ? word(g.moves[k + 1], k + 1) : '')); l.appendChild(r); } l.scrollTop = 1e6;
    const m = $('msg'); m.className = g.over ? (g.over.win && g.over.win === g.side ? 'win' : 'end') : board.chk >= 0 ? 'chk' : ''; m.textContent = g.over ? result(g.over, g) : (board.chk >= 0 ? tablet.t('check') + ' ' : '') + tablet.t(!g.side ? st.t > 0 ? 'white_turn' : 'black_turn' : g.side === st.t ? board.kind === 'checkers' && board.can[0] && board.can[0].caps.length ? 'must' : 'your_turn' : g.id ? 'their_turn' : 'thinking');
    const a = $('acts'); a.innerHTML = '';
    if (g.over) { if (!g.id) a.appendChild(btn('accent', tablet.t('again'), () => computer(g.kind, -g.side, g.level))); return; } if (!g.side) return;
    if (!g.id) { if (g.moves.length > 1 && g.side === st.t) a.appendChild(btn('', tablet.t('undo'), () => { g.moves.splice(-2); keep(); enter(g); })); } else if (g.draw === -g.side) a.append(btn('accent', tablet.t('draw_yes'), () => net('act', { id: g.id, what: 'draw' })), btn('', tablet.t('decline'), () => net('act', { id: g.id, what: 'nodraw' }))); else a.appendChild(g.draw === g.side ? make('span', 'dim', tablet.t('draw_sent')) : btn('', tablet.t('draw'), () => net('act', { id: g.id, what: 'draw' })));
    a.appendChild(btn('red', tablet.t('resign'), () => ask(tablet.t('resign_sure'), [btn('red', tablet.t('resign'), () => { $('ask').classList.add('hidden'); if (g.id) net('act', { id: g.id, what: 'resign' }); else { g.over = { win: -g.side, why: 'resign' }; keep(); turn(); } }), btn('', tablet.t('cancel'), () => $('ask').classList.add('hidden'))])));
}
$('back').addEventListener('click', leave);
tablet.on('net:lobby', d => { served = true; lobby = d; if (!g) drawLobby(); });
tablet.on('net:game', arrived);
tablet.on('open', a => { if (!a) return; if (a.game) net('open', { id: a.game }); else if (a.lobby && g) leave(); });
tablet.on('visibility', on => { if (on) { net('lobby'); if (g && g.id) net('open', { id: g.id }); } else if (g && g.id) net('open', { id: 0 }); });
tablet.on('lang', () => { tablet.translate(); if (g) panel(); drawLobby(); });
document.addEventListener('DOMContentLoaded', drawLobby); setInterval(() => { if (tablet.visible && !g) net('lobby'); }, 5000);
tablet.call('storage.read', 'solo').then(t => { const d = JSON.parse(t || 'null'); if (d && d.moves && RULES[d.kind] && !solo) { solo = d; if (!g) drawLobby(); } }).catch(() => {});
