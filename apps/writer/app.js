// Notes: Markdown files of Documents/notes ( or any .md file opened from the file manager ), the text and how it looks
// side by side. Saves by itself a moment after typing.
const $ = id => document.getElementById(id);
const DIR = '/documents/notes';
const area = $('text');
let notes = [], cur = null, saved = '', mode = 'both', saveTimer = null, ready = false, pending = null;

const parent = p => p.slice(0, p.lastIndexOf('/')), base = p => p.split('/').pop();
const titleOf = p => base(p).replace(/\.dat$/i, '').replace(/\.(md|markdown)$/i, '');
const say = e => tablet.call('notify', tablet.t('name'), String(e && e.message || e)).catch(() => {});

//---------------------------------------------------------------------- list
async function load() {
    // asked through its parent: before the first note the folder is not there
    try { if (!(await tablet.call('files.list', parent(DIR))).items.some(i => i.dir && i.name === base(DIR))) throw 0; notes = (await tablet.call('files.list', DIR)).items.filter(i => !i.dir && /\.(md|markdown)(\.dat)?$/i.test(i.name)); } catch (e) { notes = []; }
    notes.sort((a, b) => b.time - a.time);
    const box = $('list');
    box.innerHTML = '';
    const rows = notes.map(n => ({ path: DIR + '/' + n.name, time: n.time }));
    if (cur && parent(cur) !== DIR) rows.unshift({ path: cur, note: base(parent(cur)) }); // a file from another folder
    rows.forEach(r => {
        const b = document.createElement('button');
        b.className = 'note' + (r.path === cur ? ' on' : '');
        b.innerHTML = '<b></b><span></span>';
        b.children[0].textContent = titleOf(r.path);
        b.children[1].textContent = r.note || new Date(r.time * 1000).toLocaleDateString(tablet.lang, { day: 'numeric', month: 'short' });
        b.addEventListener('click', () => open(r.path));
        b.addEventListener('mousedown', e => { if (e.button === 2) menu(e, r.path); });
        box.appendChild(b);
    });
}
function menu(e, path) {
    const m = $('menu');
    m.innerHTML = '';
    [['send', () => tablet.call('files.share', path).catch(say)], ['reveal', () => tablet.call('files.reveal', path).catch(say)], ['delete', () => remove(path)]].forEach(([k, fn]) => {
        const b = document.createElement('button');
        b.textContent = tablet.t(k);
        b.addEventListener('click', () => { m.classList.add('hidden'); fn(); });
        m.appendChild(b);
    });
    m.classList.remove('hidden');
    m.style.left = Math.min(e.clientX, innerWidth - m.offsetWidth - 8) + 'px';
    m.style.top = Math.min(e.clientY, innerHeight - m.offsetHeight - 8) + 'px';
}
document.addEventListener('mousedown', e => { if (!e.target.closest('#menu')) $('menu').classList.add('hidden'); }, true);

async function remove(path) {
    $('ask-q').textContent = tablet.t('delete_q', titleOf(path));
    $('ask').classList.remove('hidden');
    const yes = await new Promise(r => { $('ask-yes').onclick = () => r(true); $('ask-no').onclick = () => r(false); });
    $('ask').classList.add('hidden');
    if (!yes) return;
    if (path === cur) { clearTimeout(saveTimer); cur = null; show(); }
    try { await tablet.call('files.delete', path); } catch (e) { say(e); } // into the trash
    load();
}

//---------------------------------------------------------------------- a note
async function open(path) {
    await save();
    let t;
    try { t = await tablet.call('files.read', path); } catch (e) { say(e); return; }
    cur = path; saved = t;
    area.value = t;
    area.setSelectionRange(0, 0); area.scrollTop = 0;
    $('title').value = titleOf(path);
    state('');
    show(); draw();
    $('view').scrollTop = 0;
    tablet.call('storage.write', 'last', path).catch(() => {});
    load();
}
function show() {
    document.body.classList.toggle('empty', !cur);
    if (!cur) { $('title').value = ''; state(''); }
}
function state(k) { $('state').textContent = k ? tablet.t(k) : ''; }

async function freeName(name, but) {
    const taken = new Set(notes.map(n => n.name.toLowerCase()));
    if (but) taken.delete(base(but).toLowerCase());
    let file = '', n = 1;
    do { file = await tablet.call('files.storeName', name + (n > 1 ? ' (' + n + ')' : '') + '.md'); n++; } while (taken.has(file) && n < 200);
    return file;
}
async function create() {
    await save();
    try {
        await tablet.call('files.mkdir', DIR).catch(() => {}); // it may be there
        await load();
        const path = DIR + '/' + await freeName('note');
        await tablet.call('files.write', path, '');
        await open(path);
        if (mode === 'read') setMode('both');
        area.focus();
    } catch (e) { say(e); }
}
let saving = null;
function save() {
    clearTimeout(saveTimer); saveTimer = null;
    if (!cur || area.value === saved) return saving || Promise.resolve();
    const path = cur, text = area.value;
    saving = (async () => {
        try { await tablet.call('files.write', path, text); if (path === cur) { saved = text; state(area.value === text ? 'saved' : 'typing'); } }
        catch (e) { state('not_saved'); say(e); }
        saving = null;
    })();
    return saving;
}
area.addEventListener('input', () => {
    state('typing');
    clearTimeout(saveTimer); saveTimer = setTimeout(save, 1200);
    clearTimeout(drawTimer); drawTimer = setTimeout(draw, area.value.length > 20000 ? 400 : 120);
});
// the name of the file is the title; letters GMod can not save become latin
async function rename() {
    if (!cur) return;
    const want = $('title').value.trim();
    if (!want || want === titleOf(cur)) { $('title').value = titleOf(cur); return; }
    await save();
    try {
        const name = await freeName(want, cur);
        if (name !== base(cur)) { await tablet.call('files.rename', cur, name); cur = parent(cur) + '/' + name; }
    } catch (e) { say(e); }
    $('title').value = titleOf(cur);
    tablet.call('storage.write', 'last', cur).catch(() => {});
    load();
}
$('title').addEventListener('blur', rename);
$('title').addEventListener('keydown', e => { if (e.key === 'Enter') { $('title').blur(); area.focus(); } });

//---------------------------------------------------------------------- how it looks
let drawTimer = null;
function draw() {
    const v = $('view'), top = v.scrollTop;
    v.innerHTML = Markdown.html(area.value);
    v.querySelectorAll('img').forEach(async img => {
        const src = img.dataset.src;
        img.addEventListener('error', () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'dim', textContent: '[' + (img.alt || src) + ']' })));
        if (/^https?:\/\//i.test(src)) { img.src = src; return; }
        if (/^[a-z]+:/i.test(src)) { img.dispatchEvent(new Event('error')); return; }
        // a file next to the note, or from the top of Documents: /camera/photo.jpg
        try { img.src = await tablet.call('files.url', src[0] === '/' ? (src.startsWith('/documents') ? src : '/documents' + src) : parent(cur) + '/' + src); } catch (e) { img.dispatchEvent(new Event('error')); }
    });
    v.scrollTop = top;
}
$('view').addEventListener('click', e => {
    const box = e.target.closest('.box'), link = e.target.closest('.link');
    if (link) tablet.call('link.open', link.dataset.url).catch(() => {});
    if (box) { // a tick is written into the text
        const lines = area.value.split('\n'), n = +box.dataset.line, i = lines.slice(0, n).join('\n').length + (n ? 1 : 0);
        const m = /^(.*?\[)([ xX])\]/.exec(lines[n] || '');
        if (m) { tablet.insert(area, m[2] === ' ' ? 'x' : ' ', i + m[1].length, i + m[1].length + 1); draw(); }
    }
});
// the page follows the text while it is scrolled
area.addEventListener('scroll', () => {
    if (mode !== 'both') return;
    const a = area.scrollHeight - area.clientHeight, v = $('view');
    if (a > 0) v.scrollTop = area.scrollTop / a * (v.scrollHeight - v.clientHeight);
});

function setMode(m) {
    mode = ['edit', 'both', 'read'].includes(m) ? m : 'both';
    document.body.dataset.mode = mode;
    document.querySelectorAll('#modes button').forEach(b => b.classList.toggle('on', b.dataset.mode === mode));
    if (mode !== 'edit' && cur) draw();
    tablet.call('storage.write', 'mode', mode).catch(() => {});
}
document.querySelectorAll('#modes button').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mode)));

//---------------------------------------------------------------------- tools
function around(mark, end) {
    end = end || mark;
    const v = area.value, s = area.selectionStart, e = area.selectionEnd, t = v.slice(s, e);
    if (v.slice(s - mark.length, s) === mark && v.slice(e, e + end.length) === end) { tablet.insert(area, t, s - mark.length, e + end.length); area.setSelectionRange(s - mark.length, e - mark.length); }
    else { tablet.insert(area, mark + t + end, s, e); area.setSelectionRange(s + mark.length, e + mark.length); }
    area.focus();
}
// a mark at the start of every chosen line; the same mark again takes it away
function lines(mark, any) {
    const v = area.value, s = v.lastIndexOf('\n', area.selectionStart - 1) + 1;
    let e = v.indexOf('\n', Math.max(s, area.selectionEnd - (area.selectionEnd > area.selectionStart ? 1 : 0))); if (e < 0) e = v.length;
    const rows = v.slice(s, e).split('\n');
    const at = i => typeof mark === 'function' ? mark(i) : mark;
    const all = rows.every((r, i) => r.startsWith(at(i)));
    const out = rows.map((r, i) => all ? r.slice(at(i).length) : at(i) + r.replace(any, '')).join('\n');
    tablet.insert(area, out, s, e);
    if (rows.length > 1) area.setSelectionRange(s, s + out.length);
    area.focus();
}
const LIST = /^(\s*)(- \[[ xX]\] |[-*+] |\d+\. )/, HEAD = /^#{1,6} /;
const block = t => { const s = area.selectionStart, v = area.value; tablet.insert(area, (s && v[s - 1] !== '\n' ? '\n' : '') + t, s, area.selectionEnd); area.focus(); };
const TOOLS = [
    ['H1', 'h1', () => lines('# ', HEAD)], ['H2', 'h2', () => lines('## ', HEAD)], ['H3', 'h3', () => lines('### ', HEAD)], null,
    ['<b>B</b>', 'bold', () => around('**')], ['<i>I</i>', 'italic', () => around('*')], ['<s>S</s>', 'strike', () => around('~~')], ['&lt;/&gt;', 'code', () => area.value.slice(area.selectionStart, area.selectionEnd).includes('\n') ? around('```\n', '\n```') : around('`')], null,
    ['•', 'list', () => lines('- ', LIST)], ['1.', 'numbers', () => lines(i => i + 1 + '. ', LIST)], ['☑', 'tasks', () => lines('- [ ] ', LIST)], ['❝', 'quote', () => lines('> ', /^> /)], null,
    ['<svg viewBox="0 0 24 24" width="16" height="16"><path d="M10 14l4-4M9 8l3-3a4 4 0 0 1 6 6l-3 3M15 16l-3 3a4 4 0 0 1-6-6l3-3" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>', 'link', () => { const t = area.value.slice(area.selectionStart, area.selectionEnd), s = area.selectionStart, url = /^https?:/.test(t); tablet.insert(area, url ? '[](' + t + ')' : '[' + t + '](https://)'); const at = url ? s + 1 : s + t.length + 3; area.setSelectionRange(at, url ? at : at + 8); area.focus(); }],
    ['▦', 'table', () => block('| A | B |\n| --- | --- |\n|  |  |\n')], ['―', 'rule', () => block('---\n')]
];
function buildTools() {
    $('tools').innerHTML = '';
    TOOLS.forEach(t => {
        const b = document.createElement(t ? 'button' : 'i');
        if (t) { b.innerHTML = t[0]; b.title = tablet.t(t[1]); b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', t[2]); }
        $('tools').appendChild(b);
    });
}
area.addEventListener('keydown', e => {
    const k = e.key.toLowerCase();
    if (e.ctrlKey && ['b', 'i', 'e', 'k', 's'].includes(k)) {
        e.preventDefault();
        if (k === 's') save(); else ({ b: () => around('**'), i: () => around('*'), e: () => around('`'), k: TOOLS.find(t => t && t[1] === 'link')[2] })[k]();
    } else if (e.key === 'Enter' && !e.ctrlKey && area.selectionStart === area.selectionEnd) {
        // a list goes on by itself, an empty point ends it
        const v = area.value, s = area.selectionStart, from = v.lastIndexOf('\n', s - 1) + 1, m = LIST.exec(v.slice(from, s));
        if (!m) return;
        e.preventDefault();
        if (v.slice(from, s) === m[0]) { tablet.insert(area, '', from, s); return; }
        tablet.insert(area, '\n' + m[1] + (/\d/.test(m[2]) && !m[2].includes('[') ? parseInt(m[2], 10) + 1 + '. ' : m[2].replace(/\[[xX]\]/, '[ ]')));
    }
});
$('new').addEventListener('click', create);

//---------------------------------------------------------------------- start
async function openArgs(a) { if (a && typeof a.path === 'string') await open(a.path); }
tablet.on('open', a => { if (ready) openArgs(a); else pending = a; });
tablet.on('visibility', on => { if (!on) save(); else if (ready) load(); });
tablet.on('lang', () => { tablet.translate(); buildTools(); load(); });
(async () => {
    buildTools();
    show();
    setMode(await tablet.call('storage.read', 'mode').catch(() => 'both'));
    await load();
    const last = await tablet.call('storage.read', 'last').catch(() => null);
    ready = true;
    if (pending && pending.path) await openArgs(pending);
    else if (last && notes.some(n => DIR + '/' + n.name === last)) await open(last);
    else if (notes.length) await open(DIR + '/' + notes[0].name);
})();
