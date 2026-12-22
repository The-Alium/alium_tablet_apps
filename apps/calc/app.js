// Calculator: an expression, the result while it is typed, history; units with those of Source.
const $ = id => document.getElementById(id), input = $('in');
let deg = true, ans = 0, hist = [], kind = 'length', unit = 'unit', tab = 'hist';
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const UNITS = {
    length: { unit: .01905, mm: .001, cm: .01, m: 1, km: 1000, inch: .0254, ft: .3048, mile: 1609.344 },
    speed: { ups: .01905, ms: 1, kmh: 1 / 3.6, mph: .44704 },
    mass: { g: .001, kg: 1, t: 1000, lb: .45359237, oz: .028349523 },
    data: { b: 1, kb: 1024, mb: 1048576, gb: 1073741824, tb: 1099511627776 },
    time: { sec: 1, minute: 60, hour: 3600, day: 86400, week: 604800 },
    temp: { c: [v => v, v => v], f: [v => (v - 32) / 1.8, v => v * 1.8 + 32], k: [v => v - 273.15, v => v + 273.15] }
};
const KEYS = ['sin', 'cos', 'tan', '(', ')', '√', '^', '!', 'π', '%', '7', '8', '9', '÷', '⌫', '4', '5', '6', '×', 'C', '1', '2', '3', '−', 'ans', '0', '.', 'deg', '+', '='];
const put = t => { tablet.insert(input, t); live(); };
function live() { const t = input.value.trim(); if (!t) { $('out').textContent = ''; return; } try { $('out').textContent = '= ' + nice(calc(t, deg, ans)); $('out').className = ''; } catch (e) { $('out').textContent = e.message === 'inf' ? tablet.t('undefined') : ''; $('out').className = 'bad'; } }
function equal() { const t = input.value.trim(); if (!t) return; let v; try { v = calc(t, deg, ans); } catch (e) { $('out').textContent = tablet.t(e.message === 'inf' ? 'undefined' : 'mistake'); $('out').className = 'bad'; return; } ans = v; hist.unshift({ e: t, v: nice(v) }); hist = hist.slice(0, 60); save(); input.value = nice(v); input.selectionStart = input.selectionEnd = input.value.length; $('out').textContent = t + ' ='; $('out').className = ''; history_(); }
const save = () => tablet.call('storage.write', 'history', JSON.stringify({ hist, deg })).catch(() => {});
function press(k) { if (k === '=') equal(); else if (k === 'C') { input.value = ''; live(); } else if (k === '⌫') { const a = input.selectionStart, b = input.selectionEnd; if (a !== b) tablet.insert(input, ''); else if (a > 0) tablet.insert(input, '', a - 1, a); live(); } else if (k === 'deg') { deg = !deg; keys(); live(); save(); } else put(/^(sin|cos|tan|√)$/.test(k) ? k + '(' : k); }
function keys() { const box = $('keys'); box.innerHTML = ''; KEYS.forEach(k => { const b = make('button', /^[\d.]$/.test(k) ? 'num' : k === '=' ? 'accent' : /^[÷×−+]$/.test(k) ? 'op' : k === 'C' || k === '⌫' ? 'del' : 'fn', k === 'deg' ? tablet.t(deg ? 'deg' : 'rad') : k === '⌫' ? '' : k); if (k === '⌫') b.innerHTML = '<svg viewBox="0 0 32 24" width="34" height="25" fill="none" stroke="#fff" stroke-width="2.400" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h18v18H10L2 12zM15 8l8 8M23 8l-8 8"/></svg>'; b.addEventListener('mousedown', e => e.preventDefault()); b.addEventListener('click', () => press(k)); box.appendChild(b); }); }
function history_() { const box = $('hist'); box.innerHTML = ''; if (!hist.length) { box.appendChild(make('div', 'none dim', tablet.t('empty'))); return; } hist.forEach(h => { const b = make('button', 'h'); b.append(make('span', 'dim', h.e), make('b', '', h.v)); b.addEventListener('click', () => put(h.v)); box.appendChild(b); }); const c = make('button', 'clr', tablet.t('clear')); c.addEventListener('click', () => { hist = []; save(); history_(); }); box.appendChild(c); }
function convert(v, from, to) { const u = UNITS[kind]; return kind === 'temp' ? u[to][1](u[from][0](v)) : v * u[from] / u[to]; }
function units() {
    const k = $('kinds'); k.innerHTML = ''; Object.keys(UNITS).forEach(n => { const b = make('button', n === kind ? 'on' : '', tablet.t('k_' + n)); b.addEventListener('click', () => { kind = n; unit = Object.keys(UNITS[n])[0]; units(); }); k.appendChild(b); });
    $('ub').textContent = tablet.t('u_' + unit); const box = $('table'); box.innerHTML = ''; let v; try { v = calc($('ua').value || '0', deg, ans); } catch (e) { v = NaN; }
    Object.keys(UNITS[kind]).filter(u => u !== unit).forEach(u => { const b = make('button', 'h'); b.append(make('span', 'dim', tablet.t('u_' + u)), make('b', '', isNaN(v) ? '—' : String(+convert(v, unit, u).toPrecision(7)))); b.addEventListener('click', () => { if (!isNaN(v)) $('ua').value = String(+convert(v, unit, u).toPrecision(7)); unit = u; units(); }); box.appendChild(b); });
}
function show(t) { tab = t; document.querySelectorAll('nav button').forEach(b => b.classList.toggle('on', b.dataset.t === t)); $('hist').classList.toggle('hidden', t !== 'hist'); $('units').classList.toggle('hidden', t !== 'units'); }
document.querySelectorAll('nav button').forEach(b => b.addEventListener('click', () => show(b.dataset.t)));
$('ub').addEventListener('click', () => { const u = Object.keys(UNITS[kind]); unit = u[(u.indexOf(unit) + 1) % u.length]; units(); });
$('ua').addEventListener('input', units); input.addEventListener('input', live); input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); equal(); } });
tablet.on('lang', () => { tablet.translate(); keys(); history_(); units(); live(); });
document.addEventListener('DOMContentLoaded', () => { keys(); history_(); units(); show('hist'); });
tablet.call('storage.read', 'history').then(t => { const d = JSON.parse(t || '{}'); hist = d.hist || []; if (d.deg === false) deg = false; keys(); history_(); }).catch(() => {});
