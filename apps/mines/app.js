// The frame around an arcade game ( game.js ): its numbers, pause, the end and the records of the server.
const $ = id => document.getElementById(id);
const ID = Object.keys(GAMES)[0], RULES = GAMES[ID], CLOCKED = ID === 'tetris' || ID === 'snake'; // these move on their own
let scores = {}, game = null, paused = false, fresh = false, best = null;
let served = false, own = null; // served: the server runs its part of the game and keeps the records; own: the best result on this computer
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const num = v => String(v).replace(/\B(?=(\d{3})+$)/g, ' ');
const fmt = v => RULES.low ? tablet.t('sec', v) : num(v);
const list = v => Array.isArray(v) ? v : Object.values(v || {});

function records() {
    const box = $('list'); box.innerHTML = ''; const top = list(scores.top);
    if (!served) { if (own) { const e = make('div', 'row me'); e.append(make('i', '', ''), make('span', '', tablet.t('you')), make('b', '', fmt(own))); box.appendChild(e); } box.appendChild(make('div', 'dim', tablet.t('no_server'))); return; }
    if (!top.length) box.appendChild(make('div', 'dim', tablet.t('no_records')));
    top.forEach((r, i) => { const e = make('div', 'row' + (r.me ? ' me' : '')); e.append(make('i', 'p' + (i + 1), String(i + 1)), make('span', '', r.name), make('b', '', fmt(r.score))); box.appendChild(e); });
    if (scores.place > 10) { const e = make('div', 'row me'); e.append(make('i', '', String(scores.place)), make('span', '', tablet.t('you')), make('b', '', fmt(scores.mine))); box.appendChild(e); }
}
const send = v => tablet.call('net.send', 'score', { score: v }).catch(() => {});
function cover(title, text, button, cls) { $('ot').textContent = title; $('os').textContent = text; $('os').className = cls || ''; $('ob').textContent = button; $('over').classList.remove('hidden'); }
function texts() { $('title').textContent = tablet.t('name'); $('help').textContent = tablet.t('help'); $('pause').textContent = tablet.t(paused ? 'resume' : 'pause'); records(); }

function start() {
    if (game) game.stop();
    paused = fresh = false; best = served ? scores.mine : own;
    $('over').classList.add('hidden'); $('extra').innerHTML = ''; $('pause').classList.toggle('hidden', ID === 'g2048'); texts();
    const now = {};
    game = RULES.make($('board'), {
        t: k => tablet.t(k), extra: e => $('extra').appendChild(e), keep: send,
        say: k => { $('help').textContent = tablet.t(k); },
        next: c => { const old = $('side').querySelector('.next'); if (old) old.remove(); if (c) { const n = make('div', 'next'); n.append(make('span', 'dim', tablet.t('next')), c); $('stats').after(n); } },
        stats: s => { Object.assign(now, s); const box = $('stats'); box.innerHTML = ''; Object.keys(now).forEach(k => { const e = make('div', 'st'); e.append(make('span', 'dim', tablet.t(k)), make('b', '', k === 'time' ? tablet.t('sec', now[k]) : num(now[k]))); box.appendChild(e); }); },
        over: (score, won) => {
            const rec = score !== null && score > 0 && (best === undefined || best === null || (RULES.low ? score < best : score > best));
            cover(tablet.t(won ? 'won' : 'over'), score === null ? '' : fmt(score) + (rec ? ' · ' + tablet.t('new_record') : ''), tablet.t('new_game'), rec ? 'rec2' : '');
            if (score > 0 && (!own || (RULES.low ? score < own : score > own))) { own = score; tablet.call('storage.write', 'best', String(own)).catch(() => {}); records(); }
            if (score) send(score);
        }
    });
    fit();
}
function hold(on) {
    if (!game || game.over() || ID === 'g2048') return;
    paused = on; if (!on) fresh = false; game.pause(on);
    $('pause').textContent = tablet.t(on ? 'resume' : 'pause'); $('over').classList.toggle('hidden', !on);
    if (on) { if (fresh) cover(tablet.t('name'), tablet.t('about'), tablet.t('play')); else cover(tablet.t('paused'), '', tablet.t('resume')); }
}
// a game that moves on its own waits for "Play"
function enter() { if (game) return; start(); if (CLOCKED) { fresh = true; hold(true); } }
// a field taller than the page ( the home bar takes its bottom ) is drawn smaller
function fit() { const b = $('board').firstElementChild; if (!b) return; b.style.zoom = 1; const k = Math.min(1, (innerHeight - 44) / b.offsetHeight); b.style.zoom = k; }
window.addEventListener('resize', fit);
$('again').addEventListener('click', start);
$('pause').addEventListener('click', () => hold(!paused));
$('ob').addEventListener('click', () => (paused ? hold(false) : start()));
document.addEventListener('keydown', e => {
    const k = e.key === 'Space' ? ' ' : e.key; if (!game) return;
    if (k === 'Enter' && !$('over').classList.contains('hidden')) { $('ob').click(); return; }
    if (/^Arrow| $/.test(k)) { e.preventDefault(); game.key(k); }
});
tablet.call('storage.read', 'best').then(v => { own = own || +v || null; records(); }).catch(() => {});
tablet.on('net:scores', s => { served = true; scores = s || {}; records(); });
tablet.on('visibility', on => { if (!on) hold(true); else tablet.call('net.send', 'get', {}).catch(() => {}); });
tablet.on('open', enter);
tablet.on('lang', () => { tablet.translate(); texts(); if (paused) hold(true); });
