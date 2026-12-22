GAMES.tetris = { color: '#46c8f0', make(box, ui) {
    const S = 26, W = 10, H = 20, c = canvas(box, W * S, H * S), g = c.getContext('2d');
    const P = { I: ['#46d2f0', [[0, 1], [1, 1], [2, 1], [3, 1]], 4], O: ['#ffd24a', [[0, 0], [1, 0], [0, 1], [1, 1]], 2], T: ['#b06eff', [[1, 0], [0, 1], [1, 1], [2, 1]], 3], S: ['#5ad278', [[1, 0], [2, 0], [0, 1], [1, 1]], 3], Z: ['#f0555f', [[0, 0], [1, 0], [1, 1], [2, 1]], 3], J: ['#5c7cff', [[0, 0], [0, 1], [1, 1], [2, 1]], 3], L: ['#ff9d46', [[2, 0], [0, 1], [1, 1], [2, 1]], 3] };
    const grid = Array.from({ length: H }, () => Array(W).fill(null));
    let bag = [], cur, next, score = 0, lines = 0, dead = false, paused = false;
    const take = () => { if (!bag.length) { bag = Object.keys(P); for (let i = 6; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; } } return bag.pop(); };
    const level = () => 1 + Math.floor(lines / 10);
    const free = (cells, x, y) => cells.every(([a, b]) => a + x >= 0 && a + x < W && b + y < H && (b + y < 0 || !grid[b + y][a + x]));
    const preview = () => { const n = document.createElement('canvas'); n.width = 4 * 20; n.height = 2 * 20 + 2; const q = n.getContext('2d'); P[next][1].forEach(([x, y]) => cell(q, x * 20, (next === 'I' ? y - .5 : y) * 20, 20, P[next][0])); ui.next(n); };
    const spawn = () => { const k = next || take(); next = take(); cur = { k, cells: P[k][1], n: P[k][2], x: Math.floor((W - P[k][2]) / 2), y: k === 'I' ? -1 : 0 }; preview(); if (!free(cur.cells, cur.x, cur.y)) { dead = true; clock.set(false); draw(); ui.over(score); } };
    const draw = () => {
        g.fillStyle = '#12151d'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.035)';
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (grid[y][x]) cell(g, x * S, y * S, S, grid[y][x]); else g.fillRect(x * S + 1, y * S + 1, S - 2, S - 2); }
        if (!cur) return;
        let y = cur.y; while (free(cur.cells, cur.x, y + 1)) y++;
        cur.cells.forEach(([a, b]) => { cell(g, (a + cur.x) * S, (b + y) * S, S, P[cur.k][0], .22); });
        cur.cells.forEach(([a, b]) => cell(g, (a + cur.x) * S, (b + cur.y) * S, S, P[cur.k][0]));
    };
    const stats = () => ui.stats({ score, level: level(), lines });
    const land = () => {
        cur.cells.forEach(([a, b]) => { if (b + cur.y >= 0) grid[b + cur.y][a + cur.x] = P[cur.k][0]; });
        let n = 0; for (let y = H - 1; y >= 0; y--) if (grid[y].every(Boolean)) { grid.splice(y, 1); grid.unshift(Array(W).fill(null)); n++; y++; }
        if (n) { score += [0, 100, 300, 500, 800][n] * level(); lines += n; c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash'); }
        cur = null; stats(); spawn();
    };
    const down = soft => { if (!cur) return; if (free(cur.cells, cur.x, cur.y + 1)) { cur.y++; if (soft) { score++; stats(); } } else land(); draw(); };
    const move = d => { if (free(cur.cells, cur.x + d, cur.y)) cur.x += d; draw(); };
    const turn = () => { const r = cur.cells.map(([a, b]) => [cur.n - 1 - b, a]); for (const [dx, dy] of [[0, 0], [-1, 0], [1, 0], [0, -1], [-2, 0], [2, 0]]) if (free(r, cur.x + dx, cur.y + dy)) { cur.cells = r; cur.x += dx; cur.y += dy; break; } draw(); };
    const clock = ticker(() => down(false), () => Math.max(70, 800 * Math.pow(.84, level() - 1)));
    spawn(); stats(); draw();
    return {
        key(k) { if (dead || paused || !cur) return; if (k === 'ArrowLeft') move(-1); else if (k === 'ArrowRight') move(1); else if (k === 'ArrowUp') turn(); else if (k === 'ArrowDown') { down(true); clock.again(); } else if (k === ' ') { while (free(cur.cells, cur.x, cur.y + 1)) { cur.y++; score += 2; } land(); draw(); clock.again(); } },
        pause(on) { paused = on; if (!dead) clock.set(!on); }, stop() { dead = true; clock.set(false); }, over: () => dead
    };
} };
