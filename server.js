const express = require('express'), path = require('path'), fs = require('fs');
const { Chess } = require('chess.js');
try { process.loadEnvFile(); } catch {}
const app = express(), cache = new Map(), hits = new Map();
const nm = p => path.join(__dirname, 'node_modules', p);
const engine = fs.readdirSync(nm('stockfish/src')).find(f => /lite-single.*\.js$/.test(f));
app.use(express.json({ limit: '20kb' }));
app.set('trust proxy', 1);
for (const f of ['index.html','style.css','app.js','engine.js','board.js','lessons.js']) app.get(f === 'index.html' ? '/' : '/' + f, (q, r) => r.sendFile(path.join(__dirname, f)));
app.use('/vendor/chess', express.static(nm('chess.js/dist/esm')));
app.use('/vendor/stockfish', express.static(nm('stockfish/src')));
app.get('/api/config', (q, r) => r.json({ engine: '/vendor/stockfish/' + engine, coach: !!process.env.GEMINI_API_KEY }));

app.post('/api/explain', async (req, res) => {
  const fail = (code, error) => res.status(code).json({ error });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return fail(503, 'The AI coach is off. Add GEMINI_API_KEY to .env and restart.');
  const d = req.body || {};
  const label = ['Brilliant','Best','Good','Inaccuracy','Mistake','Blunder'].find(x => x === d.label);
  let facts;
  try {
    const played = new Chess(d.fen).move(d.played).san;
    const line = (first, list) => { const c = new Chess(first); return (list || []).slice(0, 8).map(u => c.move(u).san).join(' '); };
    const after = new Chess(d.fen); after.move(d.played);
    const score = s => /^(-?\d+\.\d\d|-?M\d+|1-0|0-1|draw)$/.test(s) ? s : 'unknown';
    facts = { fen: d.fen, sideToMove: new Chess(d.fen).turn(), played, engineLabel: label,
      evalBeforeWhitePov: score(d.before), evalAfterWhitePov: score(d.after),
      bestLine: line(d.fen, d.pv), replyLineAfterPlayed: line(after.fen(), d.reply) };
    if (!label) throw 0;
  } catch { return fail(400, 'That position or move is not valid.'); }
  const id = JSON.stringify(facts);
  if (cache.has(id)) return res.json({ text: cache.get(id), cached: true });
  const now = Date.now(), h = (hits.get(req.ip) || []).filter(t => now - t < 60000);
  if (h.length >= 15) return fail(429, 'Too many requests. Wait a minute and try again.');
  hits.set(req.ip, [...h, now]);
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-flash-latest';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', signal: AbortSignal.timeout(30000),
      headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: 'You are a friendly chess coach for beginners. Stockfish data in the user message is the only source of truth. Never invent or change evaluations, labels or variations, and only cite moves listed there. In under 180 words of plain text: why the move earned its label, the tactic or strategic idea, what was missed (if anything), and one practical tip. If the data does not show a reason, say you are unsure.' }] },
        contents: [{ role: 'user', parts: [{ text: id }] }] })
    });
    if (!r.ok) { console.error('Gemini', r.status, await r.text()); return fail(502, 'The coach could not answer. Try again shortly.'); }
    const text = (await r.json()).candidates?.[0]?.content?.parts?.map(p => p.text || '').join('').trim();
    if (!text) return fail(502, 'The coach returned an empty answer. Try again.');
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    cache.set(id, text); res.json({ text });
  } catch (e) { console.error(e.message); fail(502, 'Could not reach the coach. Check your connection and try again.'); }
});
app.listen(process.env.PORT || 3000, () => console.log('ChessMaster on http://localhost:' + (process.env.PORT || 3000)));
