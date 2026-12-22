// Rules of chess and Russian checkers behind one interface, and the computer player.
// state: { b: Int8Array(64) from the top left square, white moves up; t: side to move, 1 white, -1 black; ... }
// moves( s ) -> [ { id, path: [squares], caps: [squares] } ]; make( s, move ) -> new state; end( s, seen ) -> null or { win: 1 / -1 / 0, why }
const R = i => i >> 3, F = i => i & 7, IN = (r, f) => r >= 0 && r < 8 && f >= 0 && f < 8;

//---------------------------------------------------------------------- chess: 1 pawn 2 knight 3 bishop 4 rook 5 queen 6 king
const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], LINE = [[-1, 0], [1, 0], [0, -1], [0, 1]], KING = DIAG.concat(LINE), HOP = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
const VAL = [0, 100, 320, 330, 500, 900, 0];
const chess = {
    start() { const back = [4, 2, 3, 5, 6, 3, 2, 4], b = new Int8Array(64); for (let i = 0; i < 8; i++) { b[i] = -back[i]; b[8 + i] = -1; b[48 + i] = 1; b[56 + i] = back[i]; } return { b, t: 1, c: 15, e: -1, h: 0 }; },
    fen(f) { const [p, t, c, e] = f.split(' '), b = new Int8Array(64); let i = 0; for (const x of p) { if (x === '/') continue; if (x > '0' && x < '9') { i += +x; continue; } const k = ' pnbrqk'.indexOf(x.toLowerCase()); b[i++] = x === x.toLowerCase() ? -k : k; } return { b, t: t === 'w' ? 1 : -1, c: (c.includes('K') ? 1 : 0) | (c.includes('Q') ? 2 : 0) | (c.includes('k') ? 4 : 0) | (c.includes('q') ? 8 : 0), e: e === '-' ? -1 : (8 - e[1]) * 8 + e.charCodeAt(0) - 97, h: 0 }; },
    hit(b, sq, by) {
        const r = R(sq), f = F(sq);
        for (const d of [-1, 1]) if (IN(r + by, f + d) && b[(r + by) * 8 + f + d] === by) return true;
        for (const [x, y] of HOP) if (IN(r + x, f + y) && b[(r + x) * 8 + f + y] === 2 * by) return true;
        for (const [x, y] of KING) { let a = r + x, c = f + y, n = 1; while (IN(a, c)) { const p = b[a * 8 + c] * by; if (p !== 0) { if (p === 5 || p === (x && y ? 3 : 4) || n === 1 && p === 6) return true; break; } a += x; c += y; n++; } }
        return false;
    },
    raw(s, caps) {
        const { b, t } = s, out = [], add = (from, to, promo, ep) => out.push({ from, to, promo: promo || 0, ep: !!ep });
        for (let i = 0; i < 64; i++) {
            const p = b[i] * t; if (p <= 0) continue; const r = R(i), f = F(i);
            if (p === 1) {
                const n = r - t, last = n === 0 || n === 7, put = (to, ep) => { if (last) for (const q of [5, 4, 3, 2]) add(i, to, q); else add(i, to, 0, ep); };
                if (!b[n * 8 + f] && (!caps || last)) { put(n * 8 + f); if (!caps && r === (t > 0 ? 6 : 1) && !b[(n - t) * 8 + f]) add(i, (n - t) * 8 + f); }
                for (const d of [-1, 1]) if (IN(n, f + d)) { const to = n * 8 + f + d; if (b[to] * t < 0) put(to); else if (to === s.e) put(to, true); }
            } else if (p === 2 || p === 6) { for (const [x, y] of p === 2 ? HOP : KING) if (IN(r + x, f + y)) { const to = (r + x) * 8 + f + y; if (b[to] * t < 0 || !caps && !b[to]) add(i, to); }
            } else for (const [x, y] of p === 3 ? DIAG : p === 4 ? LINE : KING) { let a = r + x, c = f + y; while (IN(a, c)) { const to = a * 8 + c, q = b[to] * t; if (q > 0) break; if (q < 0 || !caps) add(i, to); if (q < 0) break; a += x; c += y; } }
        }
        if (!caps) { const k = t > 0 ? 60 : 4, sh = t > 0 ? 0 : 2; if (b[k] === 6 * t && !this.hit(b, k, -t)) { if (s.c >> sh & 1 && !b[k + 1] && !b[k + 2] && b[k + 3] === 4 * t && !this.hit(b, k + 1, -t)) add(k, k + 2); if (s.c >> sh & 2 && !b[k - 1] && !b[k - 2] && !b[k - 3] && b[k - 4] === 4 * t && !this.hit(b, k - 1, -t)) add(k, k - 2); } }
        return out;
    },
    play(s, m) {
        const b = s.b.slice(), p = b[m.from], k = Math.abs(p); let c = s.c;
        const h = b[m.to] || k === 1 ? 0 : s.h + 1;
        b[m.to] = m.promo ? m.promo * s.t : p; b[m.from] = 0; if (m.ep) b[m.to + 8 * s.t] = 0;
        if (k === 6) { if (Math.abs(m.to - m.from) === 2) { const q = m.to > m.from; b[m.from + (q ? 1 : -1)] = 4 * s.t; b[m.from + (q ? 3 : -4)] = 0; } c &= s.t > 0 ? 12 : 3; }
        for (const q of [m.from, m.to]) { if (q === 63) c &= ~1; else if (q === 56) c &= ~2; else if (q === 7) c &= ~4; else if (q === 0) c &= ~8; }
        return { b, t: -s.t, c, e: k === 1 && Math.abs(m.to - m.from) === 16 ? (m.from + m.to) / 2 : -1, h };
    },
    check(s, side) { return this.hit(s.b, s.b.indexOf(6 * side), -side); },
    legal(s, caps) { return this.raw(s, caps).map(m => { m.next = this.play(s, m); return m; }).filter(m => !this.check(m.next, s.t)); },
    moves(s) { return this.legal(s).map(m => ({ id: m.from + '-' + m.to + (m.promo ? '-' + 'xxNBRQ'[m.promo] : ''), path: [m.from, m.to], promo: m.promo, caps: m.ep ? [m.to + 8 * s.t] : s.b[m.to] ? [m.to] : [], m })); },
    make(s, m) { return this.play(s, m.m); },
    key(s) { return s.b.join() + s.t + s.c + ',' + s.e; },
    end(s, seen) {
        if (!this.legal(s).length) return this.check(s, s.t) ? { win: -s.t, why: 'mate' } : { win: 0, why: 'stalemate' };
        if (s.h >= 100) return { win: 0, why: 'moves50' }; if (seen >= 3) return { win: 0, why: 'repeat' };
        const left = [...s.b].map(Math.abs).filter(p => p && p !== 6); if (!left.length || left.length === 1 && (left[0] === 2 || left[0] === 3)) return { win: 0, why: 'material' };
        return null;
    },
    score(s) {
        let v = 0, heavy = 0; for (let i = 0; i < 64; i++) { const k = Math.abs(s.b[i]); if (k > 1 && k < 6) heavy += VAL[k]; }
        for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p) continue; const w = p > 0 ? 1 : -1, k = p * w, r = w > 0 ? R(i) : 7 - R(i), f = F(i), mid = 3.5 - Math.max(Math.abs(r - 3.5), Math.abs(f - 3.5)); let q = VAL[k];
            if (k === 1) q += (6 - r) * (heavy < 2600 ? 14 : 5) + (f > 1 && f < 6 ? (6 - r) * 4 : 0); else if (k === 2) q += mid * 14 - 15; else if (k === 3) q += mid * 8; else if (k === 4) q += r === 1 ? 22 : 0; else if (k === 5) q += mid * 3; else q += heavy > 2600 ? (r === 7 ? (f > 5 || f < 3 ? 30 : 0) : -(7 - r) * 22) : mid * 13;
            v += q * w; }
        return v * s.t;
    },
    order(s, m) { return (s.b[m.to] ? 10 * Math.abs(s.b[m.to]) - Math.abs(s.b[m.from]) + 100 : 0) + (m.promo ? 90 + m.promo : 0); },
    list(s, caps) { return this.legal(s, caps); }, next: (s, m) => m.next, quiet: false
};

//---------------------------------------------------------------------- Russian checkers: 1 man, 2 king; captures are forced
const checkers = {
    start() { const b = new Int8Array(64); for (let i = 0; i < 64; i++) if ((R(i) + F(i)) % 2) b[i] = R(i) < 3 ? -1 : R(i) > 4 ? 1 : 0; return { b, t: 1, h: 0 }; },
    // one jump further from square i; the captured stay on the board till the end and cannot be jumped twice
    jumps(b, i, k, t, dead) {
        const out = [], r = R(i), f = F(i);
        for (const [x, y] of DIAG) {
            let a = r + x, c = f + y; if (k === 2) while (IN(a, c) && !b[a * 8 + c]) { a += x; c += y; }
            if (!IN(a, c)) continue; const over = a * 8 + c; if (b[over] * t >= 0 || dead.includes(over)) continue;
            a += x; c += y; const land = []; while (IN(a, c) && !b[a * 8 + c]) { land.push(a * 8 + c); if (k === 1) break; a += x; c += y; }
            if (land.length) out.push({ over, land });
        }
        return out;
    },
    list(s, caps) {
        const { b, t } = s, out = [], last = t > 0 ? 0 : 7;
        const go = (from, i, k, path, dead) => {
            const js = this.jumps(b, i, k, t, dead);
            js.forEach(j => {
                const d = dead.concat(j.over), tries = j.land.map(to => ({ to, k: k === 1 && R(to) === last ? 2 : k })), more = tries.filter(x => this.jumps(b, x.to, x.k, t, d).length);
                (more.length ? more : tries).forEach(x => { const p = path.concat(x.to); if (more.length) go(from, x.to, x.k, p, d); else out.push({ path: p, caps: d, k: x.k }); });
            });
        };
        for (let i = 0; i < 64; i++) { const k = b[i] * t; if (k > 0) { const was = b[i]; b[i] = 0; go(i, i, k, [i], []); b[i] = was; } }
        if (out.length || caps) return out;
        for (let i = 0; i < 64; i++) { const k = b[i] * t; if (k <= 0) continue; for (const [x, y] of DIAG) { if (k === 1 && x !== -t) continue; let a = R(i) + x, c = F(i) + y; while (IN(a, c) && !b[a * 8 + c]) { out.push({ path: [i, a * 8 + c], caps: [], k: k === 1 && a === last ? 2 : k }); if (k === 1) break; a += x; c += y; } } }
        return out;
    },
    next(s, m) { const b = s.b.slice(), from = m.path[0], man = Math.abs(b[from]) === 1; b[from] = 0; m.caps.forEach(c => { b[c] = 0; }); b[m.path[m.path.length - 1]] = m.k * s.t; return { b, t: -s.t, h: man || m.caps.length ? 0 : s.h + 1 }; },
    moves(s) { return this.list(s).map(m => ({ id: m.path.join('-'), path: m.path, caps: m.caps, m })); },
    make(s, m) { return this.next(s, m.m); }, key(s) { return s.b.join() + s.t; }, check: () => false,
    end(s, seen) { if (!this.list(s).length) return { win: -s.t, why: s.b.some(p => p * s.t > 0) ? 'blocked' : 'eaten' }; if (s.h >= 30) return { win: 0, why: 'moves15' }; if (seen >= 3) return { win: 0, why: 'repeat' }; return null; },
    score(s) { let v = 0; for (let i = 0; i < 64; i++) { const p = s.b[i]; if (!p) continue; const w = p > 0 ? 1 : -1, r = w > 0 ? R(i) : 7 - R(i); v += w * (p * w === 2 ? 330 : 100 + (7 - r) * 3 + (r === 7 ? 9 : 0) + (F(i) > 1 && F(i) < 6 ? 3 : 0)); } return v * s.t; },
    order: (s, m) => m.caps.length * 10 + (m.k === 2 ? 1 : 0), quiet: true
};

//---------------------------------------------------------------------- the computer: alpha-beta, deeper while there is time
function think(G, s, level) {
    const depth = (G.quiet ? [1, 3, 6, 14] : [1, 2, 4, 12])[level], limit = Date.now() + [200, 300, 500, 900][level], slip = [60, 20, 5, 0][level]; let nodes = 0;
    const calm = (s, a, z, n) => { const forced = G.quiet, v = G.score(s); if (!forced) { if (v >= z) return v; if (v > a) a = v; } if (n <= 0) return v; const ms = G.list(s, true); if (forced && !ms.length) return G.list(s).length ? v : -90000; let best = forced ? -1e9 : v; ms.sort((x, y) => G.order(s, y) - G.order(s, x)); for (const m of ms) { const w = -calm(G.next(s, m), -z, -a, n - 1); if (w > best) best = w; if (w > a) a = w; if (a >= z) break; } return best; };
    const go = (s, d, a, z, ply) => { if ((++nodes & 127) === 0 && Date.now() > limit) throw 0; if (d <= 0) return calm(s, a, z, 5); const ms = G.list(s); if (!ms.length) return G === chess && !G.check(s, s.t) ? 0 : -100000 + ply; ms.sort((x, y) => G.order(s, y) - G.order(s, x)); for (const m of ms) { const v = -go(G.next(s, m), d - 1, -z, -a, ply + 1); if (v >= z) return v; if (v > a) a = v; } return a; };
    const root = G.moves(s).map(m => ({ m, n: G.make(s, m), v: 0, r: Math.random() * slip })); if (root.length === 1) return root[0].m;
    let best = root[0];
    try { for (let d = 1; d <= depth; d++) { let a = -1e9; for (const x of root) { x.w = -go(x.n, d - 1, -1e9, -a + slip + 1, 1) + x.r; if (x.w > a) a = x.w; } root.forEach(x => { x.v = x.w; }); root.sort((x, y) => y.v - x.v); best = root[0]; if (best.v > 90000) break; } } catch (e) { if (e !== 0) throw e; }
    return best.m;
}
const RULES = { chess, checkers };
if (typeof module !== 'undefined') module.exports = { chess, checkers, think };
