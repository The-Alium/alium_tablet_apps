// A small parser of expressions ( no eval ): + - * / ^ % ! ( ) functions, constants, "2pi" as a product.
const FN = { sin: Math.sin, cos: Math.cos, tan: Math.tan, asin: Math.asin, acos: Math.acos, atan: Math.atan, sqrt: Math.sqrt, ln: Math.log, log: Math.log10, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, exp: Math.exp };
const TRIG = ['sin', 'cos', 'tan'], ARC = ['asin', 'acos', 'atan'];
function calc(text, deg, ans) {
    const s = text.toLowerCase().replace(/×/g, '*').replace(/[÷:]/g, '/').replace(/[−–]/g, '-').replace(/√/g, 'sqrt').replace(/π/g, 'pi').replace(/,/g, '.').replace(/\s+/g, '');
    const T = s.match(/\d+\.?\d*(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z]+|[-+*\/^%!()]/g) || []; if (T.join('') !== s) throw new Error('bad');
    let i = 0; const peek = () => T[i], eat = t => (T[i] === t ? (i++, true) : false);
    const sum = () => { let v = mul(); for (;;) { if (eat('+')) { const p = i, r = mul(); v = T[i - 1] === '%' && pct(p) ? v + v * r : v + r; } else if (eat('-')) { const p = i, r = mul(); v = T[i - 1] === '%' && pct(p) ? v - v * r : v - r; } else return v; } };
    const pct = p => i - p === 2; // "200 + 10%" adds a tenth of 200
    const mul = () => { let v = neg(); for (;;) { if (eat('*')) v *= neg(); else if (eat('/')) { v /= neg(); } else if (peek() && /^[\d.a-z(]/.test(peek())) v *= pow(); else return v; } };
    const neg = () => (eat('-') ? -neg() : eat('+') ? neg() : pow());
    const pow = () => { const v = post(); return eat('^') ? Math.pow(v, neg()) : v; };
    const post = () => { let v = atom(); for (;;) { if (eat('!')) { if (v < 0 || v > 170 || v % 1) throw new Error('bad'); let r = 1; for (let k = 2; k <= v; k++) r *= k; v = r; } else if (eat('%')) v /= 100; else return v; } };
    const atom = () => {
        const t = T[i++]; if (t === undefined) throw new Error('end');
        if (/^[\d.]/.test(t)) return parseFloat(t);
        if (t === '(') { const v = sum(); if (i < T.length && !eat(')')) throw new Error('bad'); return v; }
        if (t === 'pi') return Math.PI; if (t === 'e') return Math.E; if (t === 'ans') return ans || 0;
        if (FN[t]) { let v = peek() === '(' ? atom() : neg(); if (deg && TRIG.includes(t)) v *= Math.PI / 180; v = FN[t](v); return deg && ARC.includes(t) ? v * 180 / Math.PI : v; }
        throw new Error('bad');
    };
    const v = sum(); if (i < T.length) throw new Error('bad'); if (!isFinite(v)) throw new Error('inf');
    return Math.abs(v) < 1e-14 ? 0 : v;
}
const nice = v => { const a = Math.abs(v); if (a && (a >= 1e15 || a < 1e-9)) return v.toExponential(8).replace(/\.?0+e/, 'e'); return String(+v.toPrecision(13)); };
if (typeof module !== 'undefined') module.exports = { calc, nice };
