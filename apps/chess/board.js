// The board: pieces that slide, squares to choose, dragging. Knows nothing about players.
const SVG = {
    1: '<circle cx="24" cy="15" r="7"/><path d="M20 21h8l1 5c1 5 4 7 5 11H14c1-4 4-6 5-11z"/><path d="M11 38h26v5H11z"/>',
    2: '<path d="M14 37h21c1-9 0-15-4-20l1-9-7 4c-8 1-13 7-15 15l4 5 9-5c1 4-7 5-9 10z"/><path d="M11 38h26v5H11z"/>',
    3: '<circle cx="24" cy="7" r="3"/><path d="M24 10c7 5 10 10 8 16l-4 4 3 7H17l3-7-4-4c-2-6 1-11 8-16z"/><path d="M11 38h26v5H11z"/><path class="ln" d="M24 16v8M20 20h8"/>',
    4: '<path d="M13 8h5v4h4V8h4v4h4V8h5v9l-4 3 1 17H16l1-17-4-3z"/><path d="M11 38h26v5H11z"/>',
    5: '<path d="M14 37L8 15l8 7 1-13 7 12 7-12 1 13 8-7-6 22z"/><circle cx="8" cy="13" r="2.600"/><circle cx="17" cy="7" r="2.600"/><circle cx="31" cy="7" r="2.600"/><circle cx="40" cy="13" r="2.600"/><path d="M11 38h26v5H11z"/>',
    6: '<path d="M22 4h4v4h4v4h-4v4h-4v-4h-4V8h4z"/><path d="M24 18c4-4 15-4 15 5 0 6-5 9-6 14H15c-1-5-6-8-6-14 0-9 11-9 15-5z"/><path d="M11 38h26v5H11z"/>'
};
class Board {
    constructor(el, onMove) {
        this.el = el; this.onMove = onMove; this.flip = false; this.can = []; this.path = []; this.last = []; this.pieces = new Map(); this.sq = [];
        for (let i = 0; i < 64; i++) { const s = document.createElement('div'); s.className = 'sq ' + ((R(i) + F(i)) % 2 ? 'dark' : 'light'); el.appendChild(s); this.sq.push(s); }
        el.addEventListener('mousedown', e => { if (e.button === 0) this.press(this.at(e), true); }); el.addEventListener('mouseup', e => { const i = this.at(e); if (e.button === 0 && this.path.length && i !== this.path[this.path.length - 1] && this.steps().includes(i)) this.press(i); });
    }
    at(e) { const r = this.el.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / r.width * 8), y = Math.floor((e.clientY - r.top) / r.height * 8); return IN(y, x) ? (this.flip ? 63 - (y * 8 + x) : y * 8 + x) : -1; }
    fit() { return this.can.filter(m => this.path.every((p, k) => m.path[k] === p)); }
    steps() { const n = this.path.length; return n ? this.fit().map(m => m.path[n]).filter(x => x !== undefined) : []; }
    press(i) {
        if (i < 0) return; const n = this.path.length;
        if (n) {
            // the next square of a move, or its last one when only one move ends there
            let ms = this.fit().filter(m => m.path[n] === i); if (!ms.length) { const e = this.fit().filter(m => m.path[m.path.length - 1] === i); if (e.length === 1) { this.path = []; this.paint(); this.onMove(e); return; } }
            if (ms.length) { this.path.push(i); const full = ms.filter(m => m.path.length === n + 1); if (full.length) { this.path = []; this.paint(); this.onMove(full); } else { this.paint(); this.walk(); } return; }
        }
        const mine = this.can.some(m => m.path[0] === i); this.path = mine && !(n === 1 && this.path[0] === i) ? [i] : []; if (n > 1) this.sync(this.state); this.paint();
    }
    walk() { const p = this.pieces.get(this.path[0]); if (p) this.put(p, this.path[this.path.length - 1]); }
    put(p, i) { const v = this.flip ? 63 - i : i; p.style.transform = `translate(${F(v) * 100}%, ${R(v) * 100}%)`; }
    paint() {
        const st = new Set(this.steps()), from = new Set(this.path.length ? this.path : this.kind === 'checkers' && this.can.length && this.can[0].caps.length ? this.can.map(m => m.path[0]) : []);
        this.sq.forEach((s, v) => { const i = this.flip ? 63 - v : v; s.classList.toggle('from', from.has(i)); s.classList.toggle('to', st.has(i)); s.classList.toggle('take', st.has(i) && !!this.state.b[i]); s.classList.toggle('last', this.last.includes(i)); s.classList.toggle('chk', this.chk === i); });
    }
    piece(v) { const p = document.createElement('div'), k = Math.abs(v); p.className = 'pc ' + (v > 0 ? 'w' : 'b'); p.dataset.v = v; p.innerHTML = this.kind === 'checkers' ? `<div class="man${k === 2 ? ' king' : ''}"><i></i>${k === 2 ? '<svg viewBox="0 0 48 48"><path d="M12 34L9 16l8 6 7-11 7 11 8-6-3 18z"/></svg>' : ''}</div>` : `<svg viewBox="0 0 48 48">${SVG[k]}</svg>`; return p; }
    // the exact position: pieces that are right stay
    sync(state) {
        this.state = state;
        for (const [i, p] of [...this.pieces]) if (+p.dataset.v !== state.b[i]) { p.remove(); this.pieces.delete(i); } else this.put(p, i);
        for (let i = 0; i < 64; i++) if (state.b[i] && !this.pieces.has(i)) { const p = this.piece(state.b[i]); this.put(p, i); this.el.appendChild(p); this.pieces.set(i, p); }
    }
    set(kind, state, flip) { this.kind = kind; this.flip = flip; this.pieces.forEach(p => p.remove()); this.pieces.clear(); this.path = []; this.last = []; this.can = []; this.chk = -1; this.sync(state); this.paint(); }
    // plays a move square by square, then takes the position after it
    async play(m, next) {
        clearTimeout(this.t); this.path = []; this.can = []; const p = this.pieces.get(m.path[0]); this.pieces.delete(m.path[0]);
        const dead = m.caps.map(c => { const q = this.pieces.get(c); this.pieces.delete(c); return q; });
        const to = m.path[m.path.length - 1]; this.last = [m.path[0], to]; if (p) { p.style.zIndex = 3; this.pieces.set(to, p); } this.state = next; this.paint();
        for (let k = 1; k < m.path.length; k++) { if (p) this.put(p, m.path[k]); await new Promise(r => setTimeout(r, m.path.length > 2 ? 170 : 130)); if (dead[k - 1]) { const d = dead[k - 1]; d.classList.add('dead'); setTimeout(() => d.remove(), 220); } }
        if (p) p.style.zIndex = ''; if (this.state === next) this.sync(next);
    }
}
