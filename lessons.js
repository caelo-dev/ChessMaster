import { drawBoard } from './board.js';
const puzzles = [
  { title: 'Back-rank mate', text: 'The king is trapped behind its own pawns.', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', solution: 'd1d8' },
  { title: 'Knight fork', text: 'Attack the king and queen at once.', fen: '4k3/8/8/1q1N4/8/8/8/4K3 w - - 0 1', solution: 'd5c7' },
  { title: 'Scholar’s mate', text: 'f7 is defended only by the king.', fen: 'r1bqkb1r/pppp1ppp/2n2n2/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR w KQkq - 4 4', solution: 'h5f7' },
  { title: 'Italian Game: the key square', text: '1.e4 e5 2.Nf3 Nc6. Develop the bishop so it aims at f7.', fen: 'r1bqkbnr/pppp1ppp/2n5/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 3', solution: 'f1c4' },
  { title: 'Queen’s Gambit', text: '1.d4 d5. Challenge the centre with a flank pawn.', fen: 'rnbqkbnr/ppp1pppp/8/3p4/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2', solution: 'c2c4' },
  { title: 'Sicilian Defence', text: 'After 1.e4, fight for d4 without copying White.', fen: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', solution: 'c7c5' }
];
export function renderLessons(root, mistakes) {
  root.replaceChildren(...[...mistakes, ...puzzles].map(p => {
    const card = document.createElement('article'), h = document.createElement('h3'), t = document.createElement('p'), board = document.createElement('div'), out = document.createElement('p');
    h.textContent = p.title; t.textContent = `${p.fen.split(' ')[1] === 'w' ? 'White' : 'Black'} to move. ${p.text || ''}`;
    const reset = () => drawBoard(board, p.fen, { flip: p.fen.split(' ')[1] === 'b', onMove: (_, m) => {
      const ok = m.lan === p.solution; out.textContent = ok ? 'Correct!' : 'Not the move we’re looking for. Try again.';
      if (!ok) reset(); } });
    reset(); card.append(h, t, board, out); return card;
  }));
}
