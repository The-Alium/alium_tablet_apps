GAMES.g2048 = { color: '#ffb84a', make(box, ui) {
    box.innerHTML = ''; const el = document.createElement('div'); el.className = 'g2048'; box.appendChild(el);
    for (let i = 0; i < 16; i++) { const h = document.createElement('i'); h.style.transform = `translate(${i % 4 * 126}px, ${(i >> 2) * 126}px)`; el.appendChild(h); }
    let tiles = [], score = 0, dead = false, busy = false, won = false;
    const at = (x, y) => tiles.find(t => t.x === x && t.y === y && !t.gone);
    const place = t => { t.el.style.transform = `translate(${t.x * 126}px, ${t.y * 126}px)`; };
    const face = t => { t.el.className = 'tile v' + Math.min(t.v, 4096) + (t.pop ? ' pop' : ''); t.el.firstChild.textContent = t.v; };
    const add = () => { const f = []; for (let i = 0; i < 16; i++) if (!at(i % 4, i >> 2)) f.push(i); if (!f.length) return; const i = f[Math.floor(Math.random() * f.length)], t = { x: i % 4, y: i >> 2, v: Math.random() < .9 ? 2 : 4, el: document.createElement('div'), pop: true }; t.el.appendChild(document.createElement('b')); face(t); place(t); el.appendChild(t.el); tiles.push(t); };
    const stuck = () => { for (let i = 0; i < 16; i++) { const x = i % 4, y = i >> 2, t = at(x, y); if (!t) return false; const r = at(x + 1, y), d = at(x, y + 1); if (r && r.v === t.v || d && d.v === t.v) return false; } return true; };
    const move = (dx, dy) => {
        if (busy) return; let moved = false; const order = [0, 1, 2, 3]; if (dx > 0 || dy > 0) order.reverse();
        const into = new Set();
        order.forEach(a => order.forEach(b => { const x = dx ? a : b, y = dx ? b : a, t = at(x, y); if (!t) return; let nx = x, ny = y;
            for (;;) { const cx = nx + dx, cy = ny + dy; if (cx < 0 || cy < 0 || cx > 3 || cy > 3) break; const o = at(cx, cy); if (o) { if (o.v === t.v && !into.has(o)) { nx = cx; ny = cy; t.gone = o; into.add(o); } break; } nx = cx; ny = cy; }
            if (nx !== x || ny !== y) { moved = true; t.x = nx; t.y = ny; place(t); } }));
        if (!moved) return; busy = true;
        setTimeout(() => { into.forEach(o => { o.v *= 2; score += o.v; o.pop = false; face(o); void o.el.offsetWidth; o.pop = true; face(o); if (o.v === 2048 && !won) { won = true; ui.say('won2048'); } }); tiles.filter(t => t.gone).forEach(t => t.el.remove()); tiles = tiles.filter(t => !t.gone); add(); busy = false; stat(); if (stuck()) { dead = true; ui.over(score); } }, 110);
    };
    const stat = () => ui.stats({ score, best_tile: Math.max(...tiles.map(t => t.v)) });
    add(); add(); stat(); ui.next(null);
    const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    let from = null; const down = e => { from = [e.clientX, e.clientY]; }, up = e => { if (!from || dead) return; const x = e.clientX - from[0], y = e.clientY - from[1]; from = null; if (Math.max(Math.abs(x), Math.abs(y)) > 30) Math.abs(x) > Math.abs(y) ? move(Math.sign(x), 0) : move(0, Math.sign(y)); };
    el.addEventListener('mousedown', down); el.addEventListener('mouseup', up);
    // a game that is left still counts: it has no other end than a full board
    return { key(k) { if (D[k] && !dead) move(...D[k]); }, pause() {}, stop() { if (!dead && score > 0) ui.keep(score); dead = true; }, over: () => dead };
} };
