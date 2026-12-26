import { Chess } from '/vendor/chess/chess.js';
let worker, queue = Promise.resolve();
export const config = fetch('/api/config').then(r => r.json());
const wait = (cmd, end, onLine) => new Promise((ok, no) => {
  const t = setTimeout(() => done(new Error('The engine stopped responding. Reload the page.')), 30000);
  const done = e => { clearTimeout(t); if (e) { worker?.terminate(); worker = null; no(e); } else ok(); };
  worker.onerror = () => done(new Error('The engine failed to load. Reload the page.'));
  worker.onmessage = ({ data }) => { onLine?.(data); if (data.startsWith(end)) done(); };
  worker.postMessage(cmd);
});
async function run(fen, depth) {
  const c = new Chess(fen), sign = c.turn() === 'w' ? 1 : -1;
  if (c.isCheckmate()) return { cp: -10000 * sign, text: sign > 0 ? '0-1' : '1-0', pv: [] };
  if (c.isDraw()) return { cp: 0, text: 'draw', pv: [] };
  if (!worker) { worker = new Worker((await config).engine); await wait('uci', 'uciok'); }
  let cp = 0, text = '0.00', pv = [];
  worker.postMessage('position fen ' + fen);
  await wait('go depth ' + depth, 'bestmove', l => {
    const m = l.match(/score (cp|mate) (-?\d+).* pv (.+)/);
    if (!m || /bound/.test(l)) return;
    const n = m[2] * sign; pv = m[3].split(' ');
    if (m[1] === 'cp') { cp = n; text = (n / 100).toFixed(2); }
    else { cp = Math.sign(n) * (10000 - Math.abs(n)); text = (n < 0 ? '-M' : 'M') + Math.abs(n); }
  });
  return { cp, text, pv };
}
export const analyze = (fen, depth = 13) => { const p = queue.then(() => run(fen, depth)); queue = p.catch(() => {}); return p; };

const value = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };
function sacrifice(m) {
  if ('pk'.includes(m.piece)) return false;
  const c = new Chess(m.after);
  return c.moves({ verbose: true }).filter(x => x.to === m.to).some(x => {
    const d = new Chess(m.after); d.move(x);
    const defended = d.moves({ verbose: true }).some(y => y.to === m.to);
    return value[m.piece] - (value[m.captured] || 0) >= 2 && (!defended || value[x.piece] < value[m.piece]);
  });
}
// Labels use the drop in winning chances, so a lost pawn matters less in a decided game.
export function classify(m, a, b) {
  const s = m.color === 'w' ? 1 : -1, win = cp => 100 / (1 + Math.exp(-0.00368 * cp * s));
  const loss = win(a.cp) - win(b.cp), best = m.lan === a.pv[0];
  if (best && sacrifice(m) && win(b.cp) >= 50 && win(a.cp) < 95) return 'Brilliant';
  if (best) return 'Best';
  return loss >= 20 ? 'Blunder' : loss >= 10 ? 'Mistake' : loss >= 5 ? 'Inaccuracy' : 'Good';
}
