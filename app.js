import { Chess } from '/vendor/chess/chess.js';
import { analyze, classify } from './engine.js';
import { renderLessons } from './lessons.js';
import { drawBoard } from './board.js';
const $ = s => document.querySelector(s), start = new Chess().fen();
let fens = [start], moves = [], evals = [], labels = [], mistakes = [], ply = 0, side = null, flip = false, gen = 0;

const route = () => { const id = ['analysis', 'lessons'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  document.querySelectorAll('section').forEach(s => s.classList.toggle('on', s.id === id));
  if (id === 'lessons') renderLessons($('#lessons'), mistakes); };
onhashchange = route;

async function live(fen) {
  try { const e = await analyze(fen); if (fen !== (side || fens[ply])) return;
    const c = new Chess(fen), line = e.pv.slice(0, 6).map(u => c.move(u).san).join(' ');
    $('#live').textContent = `Evaluation ${e.text}${line ? '. Best line: ' + line : ''}`;
  } catch (e) { $('#live').textContent = e.message; }
}
function show() {
  const fen = side || fens[ply], m = moves[ply - 1];
  drawBoard($('#board'), fen, { flip, last: !side && m ? [m.from, m.to] : [], onMove: n => { side = n; show(); } });
  $('#back').hidden = !side;
  $('#verdict').textContent = side ? 'Exploring an alternative line' : labels[ply - 1] ? `${m.san}: ${labels[ply - 1]} (${evals[ply - 1].text} to ${evals[ply].text})` : '';
  $('#verdict').className = side ? '' : labels[ply - 1] || '';
  $('#explain').hidden = !!side || !labels[ply - 1]; $('#coach').textContent = '';
  document.querySelectorAll('#moves button').forEach((b, i) => b.classList.toggle('on', i === ply - 1));
  graph(); $('#live').textContent = 'Calculating…'; live(fen);
}
const go = n => { ply = Math.max(0, Math.min(moves.length, n)); side = null; show(); };
function graph() {
  const x = i => i / Math.max(1, moves.length) * 100, y = cp => 20 - Math.max(-600, Math.min(600, cp)) / 32;
  $('#graph').innerHTML = `<path d="M0 20H100" stroke="#2a322e" vector-effect="non-scaling-stroke"/><polyline fill="none" stroke="#5fbf8a" stroke-width="2" vector-effect="non-scaling-stroke" points="${evals.map((e, i) => `${x(i)},${y(e.cp)}`).join(' ')}"/><path d="M${x(ply)} 0V40" stroke="#e5c65a" vector-effect="non-scaling-stroke"/>`;
}
async function load() {
  const game = new Chess(); $('#err').textContent = '';
  try { game.loadPgn($('#pgn').value.trim()); if (!game.history().length) throw 0; }
  catch { $('#err').textContent = 'That PGN could not be read. Paste one complete game with legal moves.'; return; }
  const id = ++gen; moves = game.history({ verbose: true }); fens = [moves[0].before, ...moves.map(m => m.after)];
  evals = []; labels = []; mistakes = [];
  $('#moves').replaceChildren(...moves.map((m, i) => { const b = document.createElement('button'); b.textContent = `${Math.floor(i / 2) + 1}${m.color === 'w' ? '.' : '…'} ${m.san}`; b.onclick = () => go(i + 1); return b; }));
  location.hash = 'analysis'; go(0); $('#bar').hidden = false;
  try {
    for (let i = 0; i < fens.length; i++) {
      $('#status').textContent = `Analyzing position ${i + 1} of ${fens.length}…`; $('#bar').value = i / fens.length;
      const e = await analyze(fens[i]); if (id !== gen) return;
      evals[i] = e;
      if (i) { const m = moves[i - 1], l = labels[i - 1] = classify(m, evals[i - 1], e), b = $('#moves').children[i - 1];
        b.classList.add(l); b.title = l; b.textContent += ' · ' + l;
        if (['Mistake', 'Blunder'].includes(l) && evals[i - 1].pv[0]) mistakes.push({ fen: m.before, solution: evals[i - 1].pv[0], title: `Your game: find better than ${m.san}` });
        if (ply === i) show(); }
      graph();
    }
    $('#status').textContent = `Analysis complete. ${mistakes.length} positions added to Lessons.`;
  } catch (e) { $('#status').textContent = e.message; }
  $('#bar').hidden = true;
}
$('#explain').onclick = async () => {
  const i = ply - 1, g = gen, out = $('#coach'), btn = $('#explain'); btn.disabled = true; out.textContent = 'Your coach is looking at the position…';
  try {
    const r = await fetch('/api/explain', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ fen: fens[i], played: moves[i].lan, label: labels[i], before: evals[i].text, after: evals[i + 1].text, pv: evals[i].pv, reply: evals[i + 1].pv }) });
    const d = await r.json();
    if (ply === i + 1 && !side && g === gen) out.textContent = d.text || d.error;
  } catch { out.textContent = 'Could not reach the server. Try again.'; }
  btn.disabled = false;
};
$('#go').onclick = load;
const read = async f => { if (!f) return; if (f.size > 200000) return $('#err').textContent = 'That file is too large. Use a single game.'; $('#pgn').value = await f.text(); load(); };
$('#file').onchange = e => { read(e.target.files[0]); e.target.value = ''; };
const drop = $('#drop');
drop.ondragover = e => { e.preventDefault(); drop.classList.add('over'); };
drop.ondragleave = () => drop.classList.remove('over');
drop.ondrop = e => { e.preventDefault(); drop.classList.remove('over'); read(e.dataTransfer.files[0]); };
$('#prev').onclick = () => go(side ? ply : ply - 1); $('#next').onclick = () => go(ply + 1); $('#back').onclick = () => go(ply);
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go === 'end' ? moves.length : 0));
$('#flip').onclick = () => { flip = !flip; show(); };
$('#graph').onclick = e => { const r = e.currentTarget.getBoundingClientRect(); go(Math.round((e.clientX - r.left) / r.width * moves.length)); };
onkeydown = e => { if (e.target.tagName === 'TEXTAREA') return; if (e.key === 'ArrowLeft') $('#prev').click(); if (e.key === 'ArrowRight') $('#next').click(); };
route(); show();
