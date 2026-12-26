import { Chess } from '/vendor/chess/chess.js';
const glyph = { p: '♟', n: '♞', b: '♝', r: '♜', q: '♛', k: '♚' };
export function drawBoard(el, fen, { flip = false, last = [], onMove }) {
  const game = new Chess(fen); let from = null;
  el.className = 'board';
  const draw = () => el.replaceChildren(...Array.from({ length: 64 }, (_, i) => {
    const n = flip ? 63 - i : i, sq = 'abcdefgh'[n % 8] + (8 - Math.floor(n / 8)), p = game.get(sq), b = document.createElement('button');
    b.className = [(n % 8 + Math.floor(n / 8)) % 2 ? 'd' : '', p?.color || '', sq === from ? 'sel' : '', last.includes(sq) ? 'last' : ''].join(' ');
    b.textContent = p ? glyph[p.type] + '\uFE0E' : ''; b.setAttribute('aria-label', sq + (p ? ` ${p.color}${p.type}` : ''));
    b.onclick = () => {
      if (p && p.color === game.turn()) { from = sq; return draw(); }
      if (!from) return;
      try { const m = game.move({ from, to: sq, promotion: 'q' }); onMove(game.fen(), m); } catch { from = null; draw(); }
    };
    return b;
  }));
  draw();
}
