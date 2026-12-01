// "Similar pieces": content-based recommendation with TF-IDF weights and cosine similarity.
// Pure functions, shared by the Express server and the browser mock.

const STOP = new Set(
  (
    'the and for with from that this into are was were has have its our your their his her ' +
    'one two all any can not but out per who how why what when where which also very just ' +
    'each made make like over than then them they there these those some such'
  ).split(' '),
);

/** Lower-case words of 3+ letters (any script), without common English words. */
export function tokenize(text = '') {
  return (
    String(text)
      .toLowerCase()
      .match(/\p{L}+/gu) || []
  ).filter((w) => w.length >= 3 && !STOP.has(w));
}

/** The words a piece is compared on: title, description, materials and craft. */
export const pieceText = (c) =>
  [c.title?.en, c.description?.en, ...(c.materials || []), c.craftType].filter(Boolean).join(' ');

/** Term frequencies of one document, keeping the order words first appear in. */
function termFrequencies(tokens) {
  const tf = new Map();
  for (const w of tokens) tf.set(w, (tf.get(w) || 0) + 1);
  return tf;
}

/**
 * Up to k pieces most like `target` among `pieces` (the target itself is skipped).
 * weight(w, d) = tf(w, d) · idf(w), idf(w) = ln((N + 1) / (df(w) + 1)) + 1  (smoothed)
 * similarity(a, b) = (a · b) / (|a| |b|)                                     (cosine)
 * Each result: { craft, score (0..1, 2 decimals), because (up to 3 shared words) }.
 */
export function similarPieces(target, pieces, k = 4) {
  const docs = pieces.map((c) => ({ craft: c, tf: termFrequencies(tokenize(pieceText(c))) }));
  if (!docs.some((d) => d.craft.id === target.id))
    docs.push({ craft: target, tf: termFrequencies(tokenize(pieceText(target))) });
  const n = docs.length;
  const df = new Map();
  for (const d of docs) for (const w of d.tf.keys()) df.set(w, (df.get(w) || 0) + 1);
  const idf = (w) => Math.log((n + 1) / ((df.get(w) || 0) + 1)) + 1;
  const vector = (tf) => new Map([...tf].map(([w, f]) => [w, f * idf(w)]));
  const norm = (v) => Math.sqrt([...v.values()].reduce((s, x) => s + x * x, 0));

  const tv = vector(docs.find((d) => d.craft.id === target.id).tf);
  const tn = norm(tv);
  if (!tn) return [];
  return docs
    .filter((d) => d.craft.id !== target.id)
    .map((d) => {
      const v = vector(d.tf);
      const shared = [...tv.keys()].filter((w) => v.has(w));
      const dot = shared.reduce((s, w) => s + tv.get(w) * v.get(w), 0);
      const vn = norm(v);
      const score = vn ? dot / (tn * vn) : 0;
      // Strongest shared words first; ties keep the order they appear in the target.
      const because = shared
        .map((w, i) => ({ w, i, x: tv.get(w) * v.get(w) }))
        .sort((a, b) => b.x - a.x || a.i - b.i)
        .slice(0, 3)
        .map((s) => s.w);
      return { craft: d.craft, score: Math.round(score * 100) / 100, because };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score || String(a.craft.id).localeCompare(String(b.craft.id)))
    .slice(0, k);
}
