// Catalog of the drones: a tap picks a thing, then the player walks with its preview and says where to print it.
const $ = id => document.getElementById(id), KINDS = ['prop', 'weapon', 'entity', 'npc', 'vehicle'];
const list = v => Array.isArray(v) ? v : [];
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const base = p => p.split('/').pop().replace(/\.mdl$/, '');
let kind = 'prop', lists = {}, cat = {}, path = 'models', recent = [], names = {}, view = 0, state = { list: [], made: 0 }, sure = 0, bad = 0, place = false;

const say = (text, wrong) => { $('what').textContent = text; $('what').className = wrong ? 'bad' : ''; };
const fail = e => { bad = Date.now() + 4000; say(e && e.message || String(e), true); };

// pictures are asked for only when they come into view, four at a time
const pics = new Map(), wait = []; let asking = 0;
const pump = () => {
    while (asking < 4 && wait.length) {
        const c = wait.shift();
        if (!c.isConnected) continue;
        const key = c.kind + ' ' + c.item; asking++;
        (pics.has(key) ? Promise.resolve(pics.get(key)) : tablet.call('drones.icon', c.kind, c.item).catch(() => false)).then(url => {
            pics.set(key, url); if (pics.size > 600) pics.delete(pics.keys().next().value);
            if (url) { const i = new Image(); i.src = url; c.querySelector('.im').replaceChildren(i); }
        }).then(() => { asking--; pump(); });
    }
};
const eye = new IntersectionObserver(all => { for (const e of all) if (e.isIntersecting) { eye.unobserve(e.target); wait.push(e.target); } pump(); }, { root: $('grid'), rootMargin: '140px' });

const order = c => {
    c.classList.remove('go'); void c.offsetWidth; c.classList.add('go');
    names[c.item] = c.title_; bad = 0;
    (place ? tablet.call('drones.place', c.kind, c.item, c.title_) : tablet.call('drones.print', c.kind, c.item)).then(() => {
        recent = [{ kind: c.kind, id: c.item, name: c.title_ }, ...recent.filter(r => r.id !== c.item || r.kind !== c.kind)].slice(0, 40);
        tablet.call('storage.write', 'recent', JSON.stringify(recent)).catch(() => {});
    }).catch(fail);
};
const fill = (items, none) => {
    eye.disconnect(); wait.length = 0;
    const g = $('grid'); g.scrollTop = 0;
    g.replaceChildren(...items.map(it => {
        const c = el('button', 'it'), im = el('div', 'im', (it.name[0] || '?').toUpperCase());
        c.kind = it.kind; c.item = it.id; c.title_ = it.name; c.append(im, el('span', '', it.name));
        c.addEventListener('click', () => order(c)); eye.observe(c); return c;
    }));
    if (!items.length) g.append(el('div', 'none', none || tablet.t('nothing')));
};
const model = p => ({ kind: 'prop', id: p, name: base(p) });
const side = rows => $('side').replaceChildren(...rows.map(([text, on, fn]) => { const b = el('button', on ? 'on' : '', text); b.addEventListener('click', fn); return b; }));
const showRecent = () => { $('head').textContent = tablet.t('recent'); fill(recent.filter(r => r.kind === kind), tablet.t('no_recent')); };

const RECENT = '\0';
async function draw() {
    const mine = ++view, text = $('find').value.trim().toLowerCase(), now = () => mine === view;
    for (const b of $('tabs').children) b.classList.toggle('on', b.kind === kind);
    try {
        if (kind === 'prop') {
            if (path === RECENT) { sideProps([]); if (!text) return showRecent(); }
            else {
                const f = await tablet.call('drones.folder', path); if (!now()) return;
                sideProps(list(f.dirs));
                if (!text) { $('head').textContent = path; return fill(list(f.models).map(m => model(path + '/' + m)), tablet.t('pick_folder')); }
            }
            for (;;) { // the first search reads all folders, the answers grow meanwhile
                const r = await tablet.call('drones.search', text); if (!now()) return;
                const found = list(r.models);
                $('head').textContent = r.ready ? tablet.t('found', found.length + (found.length >= 240 ? '+' : '')) : tablet.t('reading', r.total);
                if (found.length !== $('grid').count || r.ready) { fill(found.map(model)); $('grid').count = found.length; }
                if (r.ready || found.length >= 240) return;
                await new Promise(ok => setTimeout(ok, 700)); if (!now()) return;
            }
        }
        const all = lists[kind] || (lists[kind] = list(await tablet.call('drones.list', kind)).map(i => ({ ...i, kind }))); if (!now()) return;
        const cats = [...new Set(all.map(i => i.cat))], on = cat[kind] === RECENT || cats.includes(cat[kind]) ? cat[kind] : cats[0];
        const pick = c => () => { cat[kind] = c; $('find').value = ''; draw(); };
        side([[tablet.t('recent'), on === RECENT && !text, pick(RECENT)], ...cats.map(c => [c, c === on && !text, pick(c)])]);
        if (!text && on === RECENT) return showRecent();
        const some = text ? all.filter(i => text.split(/\s+/).every(w => (i.name + ' ' + i.id + ' ' + i.cat).toLowerCase().includes(w))) : all.filter(i => i.cat === on);
        $('head').textContent = text ? tablet.t('found', some.length) : on || ''; fill(some);
    } catch (e) { if (now()) { fill([], e.message); } }
}
function sideProps(dirs) {
    const go = p => () => { path = p; $('find').value = ''; draw(); };
    const rows = [[tablet.t('recent'), path === RECENT, go(RECENT)]];
    if (path === RECENT) rows.push(['models', false, go('models')]);
    else if (path !== 'models') rows.push(['‹ ' + (path.split('/').slice(0, -1).pop()), false, go(path.split('/').slice(0, -1).join('/'))]);
    // folders of props first, the rest after them
    const w = d => path === 'models' && !d.startsWith('props') ? 1 : 0;
    side([...rows, ...dirs.sort((a, b) => w(a) - w(b) || (a < b ? -1 : 1)).map(d => [d, false, go(path + '/' + d)])]);
}

const work = () => {
    const l = state.list, first = l[0];
    $('drones').className = first ? 'busy' : '';
    $('undo').disabled = !l.length && !state.made; $('clear').disabled = $('undo').disabled;
    $('clear').textContent = tablet.t(sure ? 'sure' : 'clear'); $('clear').className = sure ? 'sure' : '';
    if (Date.now() > bad) say(first ? tablet.t('printing', names[first.id] || base(first.id)) + (l.length > 1 ? ' · ' + tablet.t('queue', l.length - 1) : '') : state.made ? tablet.t('made', state.made) : tablet.t('hint'));
};
const got = s => {
    state = { list: list(s.list), made: s.made || 0 };
    if (s.error) fail({ message: s.error });
    work();
    const i = $('bar').firstChild, f = state.list[0];
    i.getAnimations().forEach(a => a.cancel());
    if (f && f.lasts) i.animate([{ transform: `scaleX(${1 - f.left / f.lasts})` }, { transform: 'scaleX(1)' }], { duration: f.left * 1000, fill: 'forwards' });
};

for (const k of KINDS) { const b = el('button', '', tablet.t(k)); b.kind = k; b.addEventListener('click', () => { kind = k; $('find').value = ''; draw(); }); $('tabs').append(b); }
let typing; $('find').addEventListener('input', () => { clearTimeout(typing); typing = setTimeout(draw, 250); });
$('undo').addEventListener('click', () => tablet.call('drones.undo').catch(fail));
$('clear').addEventListener('click', () => { if (!sure) { sure = setTimeout(() => { sure = 0; work(); }, 3000); return work(); } clearTimeout(sure); sure = 0; work(); tablet.call('drones.clear').catch(fail); });
tablet.on('drones', got); setInterval(work, 1000); tablet.translate(); work();
tablet.call('storage.read', 'recent').then(t => { recent = list(JSON.parse(t || '[]')); }).catch(() => {}).then(draw);
tablet.call('drones.state').then(s => { place = !!(s && s.place); }).catch(fail); // an older tablet prints at once
