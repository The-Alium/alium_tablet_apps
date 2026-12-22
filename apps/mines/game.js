GAMES.mines = { color: '#a0a8c0', low: true, make(box, ui) {
    const W = 16, H = 13, N = 34; box.innerHTML = ''; const el = document.createElement('div'); el.className = 'mines'; box.appendChild(el);
    const cells = Array.from({ length: W * H }, () => ({ m: false, n: 0, open: false, flag: false })); let placed = false, dead = false, time = 0, tick = 0, flagMode = false, paused = false;
    const near = i => { const x = i % W, y = Math.floor(i / W), o = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && x + a >= 0 && x + a < W && y + b >= 0 && y + b < H) o.push(i + a + b * W); return o; };
    const stat = () => ui.stats({ time, mines: N - cells.filter(c => c.flag).length });
    const paint = i => { const c = cells[i], b = c.el; b.className = c.open ? (c.m ? 'open boom' : 'open n' + c.n) : c.flag ? 'flag' : ''; b.textContent = c.open ? (c.m ? '✹' : c.n || '') : ''; };
    const start = i => { const safe = new Set([i, ...near(i)]), free = cells.map((_, k) => k).filter(k => !safe.has(k)); for (let k = 0; k < N; k++) cells[free.splice(Math.floor(Math.random() * free.length), 1)[0]].m = true; cells.forEach((c, k) => { c.n = near(k).filter(j => cells[j].m).length; }); placed = true; tick = setInterval(() => { if (!paused) { time++; stat(); } }, 1000); };
    const end = won => { dead = true; clearInterval(tick); cells.forEach((c, i) => { if (c.m && !won) { c.open = true; paint(i); } else if (c.m) { c.flag = true; paint(i); } }); stat(); ui.over(won ? Math.max(5, time) : null, won); };
    const open = i => {
        if (dead || paused || cells[i].flag) return; if (!placed) start(i);
        if (cells[i].open) { const n = near(i); if (n.filter(j => cells[j].flag).length === cells[i].n) n.forEach(j => { if (!cells[j].open && !cells[j].flag) dig(j); }); } else dig(i);
        if (!dead && cells.every(c => c.open || c.m)) end(true);
    };
    const dig = i => { const todo = [i]; while (todo.length) { const k = todo.pop(), c = cells[k]; if (c.open || c.flag || dead) continue; c.open = true; paint(k); if (c.m) { end(false); return; } if (!c.n) todo.push(...near(k)); } };
    const flag = i => { if (dead || paused || cells[i].open) return; cells[i].flag = !cells[i].flag; paint(i); stat(); };
    cells.forEach((c, i) => { const b = document.createElement('button'); c.el = b; b.addEventListener('click', () => (flagMode && !c.open ? flag(i) : open(i))); b.addEventListener('contextmenu', e => { e.preventDefault(); flag(i); }); el.appendChild(b); });
    stat(); ui.next(null); const f = document.createElement('button'); f.textContent = ui.t('flag_mode'); f.addEventListener('click', () => { flagMode = !flagMode; f.classList.toggle('accent', flagMode); }); ui.extra(f);
    return { key(k) { if (k === ' ') f.click(); }, pause(on) { paused = on; }, stop() { dead = true; clearInterval(tick); }, over: () => dead };
} };
