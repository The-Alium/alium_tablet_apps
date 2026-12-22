// What the four arcade games share. A game: make( board element, ui ) -> { key( name ), pause( on ), stop(), resize() }.
// ui: { stats( {key: value} ), over( score, won ), next( canvas or null ) }
const GAMES = {}; // game.js puts its game here
const canvas = (box, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; box.innerHTML = ''; box.appendChild(c); return c; };
const cell = (g, x, y, s, color, a) => { g.globalAlpha = a || 1; g.fillStyle = color; g.fillRect(x + 1, y + 1, s - 2, s - 2); if (!a) { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(x + 1, y + 1, s - 2, 3); g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 1, y + s - 4, s - 2, 3); } g.globalAlpha = 1; };
// a step that repeats while the game goes; every( ms ) may change on the way
function ticker(step, every) { let t = 0, on = true; const go = () => { clearTimeout(t); if (on) t = setTimeout(() => { step(); go(); }, every()); }; go(); return { set(v) { on = v; clearTimeout(t); if (v) go(); }, again: go }; }
