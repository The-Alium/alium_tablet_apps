// Translator: text through DeepL ( the server asks it ), history on this computer.
const $ = id => document.getElementById(id), src = $('src');
let langs = [], from = '', to = '', result = null, busy = false, past = [], side = 'to', limit = 0, used = 0;
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const list = v => Array.isArray(v) ? v : Object.values(v || {});
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
function name(code) { if (!code) return tablet.t('auto'); let n; try { n = new Intl.DisplayNames([tablet.lang], { type: 'language' }).of(code); } catch (e) { /* unknown code */ } if (!n || same(n, code)) { const l = langs.find(x => same(x.code, code)); n = l ? l.name : code; } return n[0].toUpperCase() + n.slice(1); }
const mine = () => { const c = tablet.lang === 'en' ? 'en-US' : tablet.lang, h = langs.filter(l => l.to); return (h.find(l => same(l.code, c)) || h.find(l => same(l.code, 'en-US')) || h[0] || { code: c }).code; };
const say = (t, bad) => { $('out').textContent = t; $('out').className = 'scroll' + (bad ? ' bad' : ''); };
const count = () => { $('count').textContent = src.value.length + ' / 3000' + (limit ? ' · ' + tablet.t('left', Math.max(0, limit - used)) : ''); };
function bar() { $('from').textContent = from ? name(from) : result && result.from ? tablet.t('auto') + ': ' + name(result.from) : tablet.t('auto'); $('to').textContent = to ? name(to) : '…'; $('copy').classList.toggle('hidden', !result); $('send').classList.toggle('hidden', !result || result.text.length > 400); $('note').textContent = result ? 'DeepL' : ''; count(); }
const keep = () => tablet.call('storage.write', 'state', JSON.stringify({ from, to, past })).catch(() => {});
async function go() {
    const text = src.value.trim(); if (!text || busy || !to) return; busy = true; $('go').disabled = true; say(tablet.t('wait'));
    try { const r = await tablet.call('translate', text, to, from); result = r; say(r.text); if (limit) used += [...text].length; past = past.filter(p => p.a !== text || p.to !== to); past.unshift({ a: text, b: r.text, from: from || r.from, to }); past = past.slice(0, 40); keep(); history_(); }
    catch (e) { result = null; say(String(e && e.message || e), true); }
    busy = false; $('go').disabled = false; bar();
}
function history_() { const b = $('past'); b.innerHTML = ''; past.forEach(p => { const e = make('button', 'h'); e.append(make('i', '', p.from.slice(0, 2).toUpperCase() + ' → ' + p.to.slice(0, 2).toUpperCase()), make('span', 'dim', p.a), make('span', '', p.b)); e.addEventListener('click', () => { src.value = p.a; to = p.to; result = { text: p.b, from: p.from }; say(p.b); bar(); }); b.appendChild(e); }); if (past.length) { const c = make('button', 'clr', tablet.t('clear_past')); c.addEventListener('click', () => { past = []; keep(); history_(); }); b.appendChild(c); } }
function pick(s) { side = s; $('pick').classList.remove('hidden'); $('tabs').querySelector('b').textContent = tablet.t(s === 'to' ? 'into' : 'from'); $('find').value = ''; $('find').placeholder = tablet.t('find'); options(); $('find').focus(); }
function options() {
    const b = $('langs'), q = $('find').value.trim().toLowerCase(), now = side === 'to' ? to : from, first = ['ru', 'en', 'en-us', 'uk', 'be', 'de', 'pl']; b.innerHTML = '';
    const all = langs.filter(l => l[side === 'to' ? 'to' : 'from']).map(l => ({ c: l.code, n: name(l.code), e: l.name })).sort((x, y) => { const i = first.indexOf(x.c.toLowerCase()), j = first.indexOf(y.c.toLowerCase()); return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || x.n.localeCompare(y.n); }); if (side === 'from') all.unshift({ c: '', n: tablet.t('auto'), e: '' });
    all.filter(l => !q || (l.n + ' ' + l.e + ' ' + l.c).toLowerCase().includes(q)).forEach(l => { const e = make('button', same(l.c, now) ? 'on' : '', l.n); e.addEventListener('click', () => { if (side === 'to') to = l.c; else from = l.c; close(); result = null; keep(); bar(); if (src.value.trim()) go(); }); b.appendChild(e); });
}
const close = () => $('pick').classList.add('hidden');
$('from').addEventListener('click', () => langs.length && pick('from')); $('to').addEventListener('click', () => langs.length && pick('to')); $('x').addEventListener('click', close); $('pick').addEventListener('click', e => { if (e.target === $('pick')) close(); }); $('find').addEventListener('input', options);
$('swap').addEventListener('click', () => { const f = from || result && result.from; if (!f) return; const t = langs.find(l => l.to && same(l.code, f)) || langs.find(l => l.to && same(l.code.split('-')[0], f.split('-')[0])), o = langs.find(l => l.from && same(l.code, to)) || langs.find(l => l.from && same(l.code, to.split('-')[0])); if (!t || !o) return; to = t.code; from = o.code; if (result) { src.value = result.text; result = null; } keep(); bar(); go(); });
$('go').addEventListener('click', go); src.addEventListener('input', count); src.addEventListener('keydown', e => { if (e.key === 'Enter' && e.ctrlKey) { e.preventDefault(); go(); } });
$('clear').addEventListener('click', () => { src.value = ''; result = null; say(''); bar(); src.focus(); });
$('copy').addEventListener('click', () => { if (result) tablet.copy(result.text); $('note').textContent = tablet.t('copied'); });
$('send').addEventListener('click', () => { if (result) tablet.call('chat.send', result.text.replace(/\s*\n\s*/g, ' ')).then(() => { $('note').textContent = tablet.t('sent'); }).catch(e => { $('note').textContent = String(e && e.message || e); }); });
async function load() { if (langs.length) return; try { const i = await tablet.call('translate.info'); langs = list(i.langs); limit = i.limit || 0; used = i.used || 0; if (!to || !langs.some(l => l.to && same(l.code, to))) to = mine(); if (from && !langs.some(l => l.from && same(l.code, from))) from = ''; if (!result) say(''); bar(); } catch (e) { say(String(e && e.message || e), true); } }
tablet.on('visibility', on => { if (on) load(); });
tablet.on('lang', () => { tablet.translate(); src.placeholder = tablet.t('hint'); bar(); history_(); });
document.addEventListener('DOMContentLoaded', () => { src.placeholder = tablet.t('hint'); bar(); });
tablet.call('storage.read', 'state').then(t => { const d = JSON.parse(t || '{}'); from = d.from || ''; to = to || d.to || ''; past = d.past || []; bar(); history_(); }).catch(() => {}).then(() => { if (tablet.visible) load(); });
