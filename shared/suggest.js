// Search suggestions: a trie for prefix search, and Levenshtein edit distance for spelling mistakes.
// Pure functions, shared by the Express server and the browser mock.
import { CRAFT_TYPES } from './constants.js';

/** Fewest single-letter inserts, deletes or changes that turn a into b (dynamic programming). */
export function levenshtein(a, b) {
  const m = a.length;
  const n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + change);
    }
    prev = cur;
  }
  return prev[n];
}

/**
 * Edit distance that also counts swapping two neighbouring letters as one edit
 * (Damerau–Levenshtein, optimal string alignment): "vaes" -> "vase" is 1.
 */
export function editDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const d = Array.from({ length: m + 1 }, (_, i) =>
    Array.from({ length: n + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
  );
  for (let i = 1; i <= m; i++)
    for (let j = 1; j <= n; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[m][n];
}

/** A prefix tree: each node is one letter; a word's entries are stored where it ends. */
export class Trie {
  constructor() {
    this.root = { next: new Map(), items: [] };
  }
  insert(word, item) {
    let node = this.root;
    for (const ch of word) {
      if (!node.next.has(ch)) node.next.set(ch, { next: new Map(), items: [] });
      node = node.next.get(ch);
    }
    if (!node.items.includes(item)) node.items.push(item);
  }
  /** Every item stored under a word that starts with `prefix` (depth-first). */
  withPrefix(prefix, limit = Infinity) {
    let node = this.root;
    for (const ch of prefix) {
      node = node.next.get(ch);
      if (!node) return [];
    }
    const out = [];
    const stack = [node];
    while (stack.length && out.length < limit) {
      const cur = stack.pop();
      for (const item of cur.items) if (!out.includes(item)) out.push(item);
      for (const child of [...cur.next.values()].reverse()) stack.push(child);
    }
    return out.slice(0, limit);
  }
}

const words = (text) =>
  String(text)
    .toLowerCase()
    .match(/\p{L}+|\d+/gu) || [];

/** Index entries ({ text, kind }) by every word they contain. */
export function buildIndex(entries) {
  const seen = new Set();
  const list = entries.filter((e) => {
    const key = `${e.kind}|${e.text.toLowerCase()}`;
    if (!e.text || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  const trie = new Trie();
  const vocab = new Map(); // word -> entry indexes
  list.forEach((e, i) => {
    for (const w of words(e.text)) {
      trie.insert(w, i);
      if (!vocab.has(w)) vocab.set(w, []);
      vocab.get(w).push(i);
    }
  });
  return { entries: list, trie, vocab };
}

/**
 * Up to `limit` suggestions. Every word typed must match a word of the suggestion: by prefix
 * (cost 0, found with the trie for the last word) or within an edit distance of 1 (words up to
 * 4 letters) or 2 (longer), swaps included. Lowest total cost first, then shorter text.
 */
export function suggest(index, q, limit = 6) {
  const query = String(q || '')
    .trim()
    .toLowerCase();
  if (query.length < 2) return [];
  const { entries, trie } = index;
  const qWords = words(query);
  if (!qWords.length) return [];
  const last = qWords[qWords.length - 1];
  const prefixHits = new Set(trie.withPrefix(last));

  // Cost of matching one typed word against one suggestion's words (Infinity = no match).
  const wordCost = (qw, entryWords) => {
    let best = Infinity;
    const max = qw.length <= 4 ? 1 : 2;
    for (const w of entryWords) {
      if (w.startsWith(qw)) return 0;
      if (qw.length < 2) continue;
      const d = Math.min(editDistance(qw, w), editDistance(qw, w.slice(0, qw.length)));
      if (d <= max && d < best) best = d;
    }
    return best;
  };
  const scored = [];
  entries.forEach((e, i) => {
    const ew = words(e.text);
    let cost = 0;
    for (const [k, qw] of qWords.entries()) {
      // The trie already found every suggestion with a word starting with the last typed word.
      const c = k === qWords.length - 1 && prefixHits.has(i) ? 0 : wordCost(qw, ew);
      if (c === Infinity) return;
      cost += c;
    }
    scored.push({ i, cost });
  });
  scored.sort(
    (a, b) =>
      a.cost - b.cost ||
      entries[a.i].text.length - entries[b.i].text.length ||
      entries[a.i].text.localeCompare(entries[b.i].text),
  );
  return scored.slice(0, limit).map(({ i }) => ({ text: entries[i].text, kind: entries[i].kind }));
}

export const SUGGEST_SCOPES = ['gallery', 'archive'];
export const SUGGEST_SCOPE_ERROR = { scope: 'Choose gallery or archive.' };

/**
 * What a search box can suggest, from public data only.
 * gallery: approved piece titles, their artisans, craft names and materials.
 * archive: approved story titles, their artisans and tags.
 */
export function suggestEntries(scope, { crafts = [], stories = [], artisans = [] }) {
  const name = Object.fromEntries(artisans.map((a) => [String(a.id), a.name]));
  if (scope === 'archive')
    return [
      ...stories.map((st) => ({ text: st.title, kind: 'story' })),
      ...stories.map((st) => ({ text: name[String(st.artisanId)], kind: 'artisan' })),
      ...stories.flatMap((st) => (st.tags || []).map((t) => ({ text: t, kind: 'tag' }))),
    ].filter((e) => e.text);
  return [
    ...crafts.map((c) => ({ text: c.title?.en, kind: 'piece' })),
    ...crafts.map((c) => ({ text: name[String(c.artisanId)], kind: 'artisan' })),
    ...CRAFT_TYPES.map((t) => ({ text: t.name.en, kind: 'craft' })),
    ...crafts.flatMap((c) => (c.materials || []).map((m) => ({ text: m, kind: 'material' }))),
  ].filter((e) => e.text);
}
