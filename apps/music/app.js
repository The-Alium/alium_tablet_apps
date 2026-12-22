// Music: audio files of Documents played by an <audio> of this page straight from the disk ( asset:// ).
// The tablet volume and the "playing now" mark of the top bar come from the tablet runtime; the music goes on
// while the app is in the background or the tablet is put away, and stops when the app is closed.
const $ = id => document.getElementById(id);
const audio = $('audio');

const ICON = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12.5-7.5a1 1 0 0 0 0-1.72L8.5 3.64A1 1 0 0 0 7 4.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><rect x="5.5" y="4" width="4.5" height="16" rx="1.5"/><rect x="14" y="4" width="4.5" height="16" rx="1.5"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><rect x="4" y="5" width="2.6" height="14" rx="1"/><path d="M20 5.7v12.6a.9.9 0 0 1-1.4.75L9 12.75a.9.9 0 0 1 0-1.5l9.6-6.3A.9.9 0 0 1 20 5.7z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><rect x="17.4" y="5" width="2.6" height="14" rx="1"/><path d="M4 5.7v12.6a.9.9 0 0 0 1.4.75l9.6-6.3a.9.9 0 0 0 0-1.5L5.4 4.95A.9.9 0 0 0 4 5.7z"/></svg>',
    send: '<svg viewBox="0 0 24 24"><path d="M21.4 2.7 2.9 10.2c-.9.4-.8 1.6.1 1.9l5.2 1.6 2 5.9c.3.9 1.5 1 2 .2l2.6-3.8 4.6 3.4c.7.5 1.6.1 1.8-.7L23 3.9c.2-.9-.7-1.6-1.6-1.2z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24"><path d="M16 4h4v4l-1.5-1.5-3.6 3.6-1.4-1.4 3.6-3.6zM4 6.5h3.5l9.5 11H20V16l3 3-3 3v-1.5h-3.9l-9.5-11H4zm9.6 7.3 1.4 1.4-1.6 1.8H4v-2h8.5z"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M17 3l4 4-4 4V8H7a2 2 0 0 0-2 2v2H3v-2a4 4 0 0 1 4-4h10zM7 21l-4-4 4-4v3h10a2 2 0 0 0 2-2v-2h2v2a4 4 0 0 1-4 4H7z"/></svg>'
};

let tracks = [];
let order = [];           // indexes of tracks in play order ( shuffled or not )
let pos = -1;             // place in order
let shuffle = false;
let repeat = 'all';       // off, all, one
const tags = new Map();   // path -> { title, artist }

function fmt(t) {
    if (!isFinite(t) || t < 0) t = 0;
    const m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
}
// "cream soda - track.mp3.dat" -> "cream soda - track"
function cleanName(name) { return name.replace(/\.dat$/i, '').replace(/\.[a-z0-9]+$/i, '').replace(/_/g, ' ').trim(); }
function titleOf(t) { const g = tags.get(t.path); return (g && g.title) || cleanName(t.name); }
function artistOf(t) { const g = tags.get(t.path); return (g && g.artist) || (t.folder ? t.folder : ''); }
function current() { return pos >= 0 ? tracks[order[pos]] : null; }

//----------------------------------------------------------------------
// library
//----------------------------------------------------------------------
function renderList() {
    const box = $('tracks');
    box.innerHTML = '';
    $('count').textContent = tracks.length ? tablet.t('tracks', tracks.length) : '';
    if (!tracks.length) {
        const e = document.createElement('div');
        e.className = 'empty';
        e.textContent = tablet.t('empty');
        box.appendChild(e);
        return;
    }
    const cur = current();
    tracks.forEach((t, i) => {
        const r = document.createElement('div');
        r.className = 'track hit' + (cur === t ? ' on' : '');
        r.innerHTML = '<span class="num"></span><div class="txt"><b></b><span></span></div><button class="go"></button><span class="len"></span>';
        r.querySelector('.num').textContent = cur === t ? (audio.paused ? '❚❚' : '♪') : i + 1;
        r.querySelector('b').textContent = titleOf(t);
        r.querySelector('.txt span').textContent = [artistOf(t), t.ext.toUpperCase()].filter(Boolean).join(' · ');
        r.querySelector('.len').textContent = t.guest ? '' : (t.size / 1048576).toFixed(1) + ' MB';
        if (t.guest) r.querySelector('.go').style.display = 'none';
        r.addEventListener('click', () => playIndex(i));
        const s = r.querySelector('.go');
        s.innerHTML = ICON.send; s.title = tablet.t('send');
        s.addEventListener('click', e => { e.stopPropagation(); send(t); });
        r.addEventListener('mousedown', e => { if (e.button === 2 && !t.guest) tablet.call('files.reveal', t.path).catch(() => {}); });
        box.appendChild(r);
    });
}

// the Share app opens with the track in its capsule
function send(t) { if (t && !t.guest) tablet.call('files.share', t.path).catch(e => tablet.call('notify', tablet.t('name'), String(e && e.message || e)).catch(() => {})); }

async function scan(keep) {
    const playing = current();
    try { tracks = await tablet.call('music.list'); } catch (e) { tracks = []; }
    tracks = tracks.concat(guests);
    makeOrder(playing ? tracks.findIndex(t => t.path === playing.path) : -1);
    renderList();
    loadTags();
}

let tagRun = 0;
async function loadTags() {
    const run = ++tagRun;
    for (const t of tracks) {
        if (run !== tagRun) return;
        if (t.guest || tags.has(t.path) || t.ext !== 'mp3') continue;
        try { tags.set(t.path, await tablet.call('music.tags', t.path)); } catch (e) { tags.set(t.path, {}); }
        await new Promise(r => setTimeout(r, 30));
    }
    renderList();
    showNow();
}

function makeOrder(keepIndex) {
    order = tracks.map((_, i) => i);
    if (shuffle) {
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        if (keepIndex >= 0) { order.splice(order.indexOf(keepIndex), 1); order.unshift(keepIndex); }
    }
    pos = keepIndex >= 0 ? order.indexOf(keepIndex) : -1;
}

//----------------------------------------------------------------------
// playing
//----------------------------------------------------------------------
function load(p, autoplay) {
    if (p < 0 || p >= order.length) return;
    pos = p;
    const t = current();
    audio.src = t.url;
    if (autoplay) audio.play().catch(err => tablet.call('notify', tablet.t('name'), tablet.t('cant_play', t.name) + ' ' + (err && err.message || '')).catch(() => {}));
    showNow();
    renderList();
    if (!t.guest) tablet.call('storage.write', 'last', t.path).catch(() => {});
}
function playIndex(i) {
    if (current() === tracks[i]) { toggle(); return; }
    load(order.indexOf(i), true);
}
function toggle() {
    if (!current()) { if (order.length) load(0, true); return; }
    if (audio.paused) audio.play().catch(() => {}); else audio.pause();
}
function next(auto) {
    if (!order.length) return;
    if (auto && repeat === 'one') { audio.currentTime = 0; audio.play().catch(() => {}); return; }
    if (pos + 1 >= order.length) {
        if (auto && repeat === 'off') { audio.pause(); audio.currentTime = 0; showNow(); renderList(); return; }
        load(0, true);
    } else load(pos + 1, true);
}
function prev() {
    if (!order.length) return;
    if (audio.currentTime > 3) { audio.currentTime = 0; return; }
    load(pos > 0 ? pos - 1 : order.length - 1, true);
}

function showNow() {
    const t = current();
    $('title').textContent = t ? titleOf(t) : tablet.t('nothing');
    $('artist').textContent = t ? artistOf(t) : '';
    $('play').innerHTML = audio.paused ? ICON.play : ICON.pause;
    document.body.classList.toggle('playing', !audio.paused);
    $('shuffle').classList.toggle('on', shuffle);
    $('repeat').classList.toggle('on', repeat !== 'off');
    $('repeat').innerHTML = ICON.repeat + (repeat === 'one' ? '<b>1</b>' : '');
    updateSeek();
}

let seeking = false;
function updateSeek() {
    const d = audio.duration, c = seeking ? seekTo : audio.currentTime;
    const f = isFinite(d) && d > 0 ? Math.min(1, c / d) : 0;
    $('seek-fill').style.width = (f * 100) + '%';
    $('seek-knob').style.left = (f * 100) + '%';
    $('t-pos').textContent = fmt(c);
    $('t-len').textContent = fmt(d);
}
let seekTo = 0;
function seekAt(x) {
    const r = $('seek-track').getBoundingClientRect();
    const d = audio.duration;
    if (!isFinite(d) || d <= 0) return;
    seekTo = Math.min(1, Math.max(0, (x - r.left) / r.width)) * d;
    updateSeek();
}
$('seek').addEventListener('mousedown', e => { if (e.button !== 0 && e.button !== undefined) return; seeking = true; seekAt(e.clientX); });
window.addEventListener('mousemove', e => { if (seeking) seekAt(e.clientX); });
window.addEventListener('mouseup', () => { if (!seeking) return; seeking = false; if (isFinite(seekTo)) audio.currentTime = seekTo; updateSeek(); });

audio.addEventListener('timeupdate', () => { if (!seeking) updateSeek(); });
audio.addEventListener('durationchange', updateSeek);
audio.addEventListener('play', () => { showNow(); renderList(); });
audio.addEventListener('pause', () => { showNow(); renderList(); });
audio.addEventListener('ended', () => next(true));
audio.addEventListener('error', () => {
    const t = current();
    if (t) tablet.call('notify', tablet.t('name'), tablet.t('cant_play', t.name)).catch(() => {});
});

$('prev').innerHTML = ICON.prev; $('next').innerHTML = ICON.next; $('shuffle').innerHTML = ICON.shuffle;
$('play').addEventListener('click', toggle);
$('next').addEventListener('click', () => next(false));
$('prev').addEventListener('click', prev);
$('shuffle').addEventListener('click', () => {
    shuffle = !shuffle;
    makeOrder(current() ? order[pos] : -1);
    tablet.call('storage.write', 'mode', JSON.stringify({ shuffle, repeat })).catch(() => {});
    showNow();
});
$('repeat').addEventListener('click', () => {
    repeat = repeat === 'all' ? 'one' : repeat === 'one' ? 'off' : 'all';
    tablet.call('storage.write', 'mode', JSON.stringify({ shuffle, repeat })).catch(() => {});
    showNow();
});
$('rescan').addEventListener('click', () => scan());
$('send').innerHTML = ICON.send;
$('send').addEventListener('click', () => send(current()));
document.addEventListener('keydown', e => {
    if (e.key === ' ') { e.preventDefault(); toggle(); }
    else if (e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10);
    else if (e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 10);
});

// opened with a file ( Files, a download ): play it
let ready = false, pending = null;
// a sound from a shared folder: at the end of the list until the app is closed, not a file of the player
const guests = [];
function openGuest(args) {
    let t = tracks.find(x => x.guest && x.url === args.url);
    if (!t) {
        t = { path: 'guest:' + args.url, guest: true, name: args.name || '?', url: args.url, folder: '', ext: (/\.([a-z0-9]+)$/i.exec(args.name || '') || [])[1] || '', size: 0 };
        guests.push(t); tracks.push(t);
        makeOrder(current() ? order[pos] : -1);
    }
    load(order.indexOf(tracks.indexOf(t)), true);
}
async function openArgs(args) {
    if (args && typeof args.url === 'string') { openGuest(args); return; }
    if (!args || typeof args.path !== 'string') return;
    let i = tracks.findIndex(t => t.path === args.path);
    if (i < 0) { await scan(); i = tracks.findIndex(t => t.path === args.path); }
    if (i >= 0) { if (current() !== tracks[i]) load(order.indexOf(i), true); else if (audio.paused) audio.play().catch(() => {}); }
}
tablet.on('open', args => { if (ready) openArgs(args); else pending = args; });
tablet.on('visibility', on => { if (on && ready) scan(); });
tablet.on('lang', () => { renderList(); showNow(); });

(async () => {
    try { const m = JSON.parse(await tablet.call('storage.read', 'mode')); shuffle = !!m.shuffle; repeat = ['off', 'all', 'one'].includes(m.repeat) ? m.repeat : 'all'; } catch (e) { }
    await scan();
    const last = await tablet.call('storage.read', 'last').catch(() => null);
    const i = last ? tracks.findIndex(t => t.path === last) : -1;
    if (i >= 0) load(order.indexOf(i), false);
    showNow();
    ready = true;
    if (pending) openArgs(pending);
})();
