GAMES.snake = { color: '#5ad278', make(box, ui) {
    const S = 26, W = 20, H = 20, c = canvas(box, W * S, H * S), g = c.getContext('2d');
    let body = [[9, 10], [8, 10], [7, 10]], dir = [1, 0], want = [], food, dead = false, paused = false, eaten = 0;
    const put = () => { const free = []; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!body.some(b => b[0] === x && b[1] === y)) free.push([x, y]); food = free[Math.floor(Math.random() * free.length)]; };
    const draw = () => {
        g.fillStyle = '#12151d'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = 'rgba(255,255,255,.025)';
        for (let y = 0; y < H; y++) for (let x = y % 2; x < W; x += 2) g.fillRect(x * S, y * S, S, S);
        if (food) { g.fillStyle = '#f0555f'; g.beginPath(); g.arc(food[0] * S + S / 2, food[1] * S + S / 2 + 1, S * .36, 0, 7); g.fill(); g.fillStyle = '#5ad278'; g.fillRect(food[0] * S + S / 2 - 1, food[1] * S + 3, 3, 6); }
        g.lineWidth = S * .74; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = dead ? '#70788f' : '#46c878'; g.beginPath(); body.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x * S + S / 2, y * S + S / 2)); g.stroke();
        const [x, y] = body[0], px = x * S + S / 2, py = y * S + S / 2; g.fillStyle = '#fff'; [-1, 1].forEach(k => { g.beginPath(); g.arc(px + dir[0] * 4 + dir[1] * 5 * k, py + dir[1] * 4 + dir[0] * 5 * k, 3.4, 0, 7); g.fill(); }); g.fillStyle = '#12151d'; [-1, 1].forEach(k => { g.beginPath(); g.arc(px + dir[0] * 5.5 + dir[1] * 5 * k, py + dir[1] * 5.5 + dir[0] * 5 * k, 1.7, 0, 7); g.fill(); });
    };
    const step = () => {
        if (want.length) dir = want.shift();
        const h = [body[0][0] + dir[0], body[0][1] + dir[1]], eat = food && h[0] === food[0] && h[1] === food[1];
        if (h[0] < 0 || h[1] < 0 || h[0] >= W || h[1] >= H || body.slice(0, eat ? undefined : -1).some(b => b[0] === h[0] && b[1] === h[1])) { dead = true; clock.set(false); draw(); ui.over(eaten); return; }
        body.unshift(h); if (eat) { eaten++; ui.stats({ score: eaten }); put(); if (!food) { dead = true; clock.set(false); ui.over(eaten, true); } } else body.pop();
        draw();
    };
    const clock = ticker(step, () => Math.max(65, 160 - eaten * 2.2));
    put(); draw(); ui.stats({ score: 0 }); ui.next(null);
    const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    return { key(k) { const d = D[k]; if (!d || dead || paused || want.length > 2) return; const l = want[want.length - 1] || dir; if (l[0] === -d[0] && l[1] === -d[1] || l[0] === d[0] && l[1] === d[1]) return; want.push(d); }, pause(on) { paused = on; if (!dead) clock.set(!on); }, stop() { dead = true; clock.set(false); }, over: () => dead };
} };
