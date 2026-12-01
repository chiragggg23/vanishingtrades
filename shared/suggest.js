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
 * Up to `limit` suggestions for what the visitor has typed: entries with a word that starts with
 * the query come first (shortest text first), then entries with a word within edit distance
 * 1 (queries of up to 4 letters) or 2 (longer queries), closest first.
 */
export function suggest(index, q, limit = 6) {
  const query = String(q || '')
    .trim()
    .toLowerCase();
  if (query.length < 2) return [];
  const { entries, trie, vocab } = index;
  const qWords = words(query);
  const last = qWords[qWords.length - 1] || '';
  const fullPrefix = (e) => e.text.toLowerCase().startsWith(query);
  const prefixHits = new Set(trie.withPrefix(last));
  entries.forEach((e, i) => fullPrefix(e) && prefixHits.add(i));
  const byShort = (a, b) =>
    entries[a].text.length - entries[b].text.length ||
    entries[a].text.localeCompare(entries[b].text);
  const ranked = [...prefixHits].sort(byShort);

  if (ranked.length < limit && last.length >= 2) {
    const max = last.length <= 4 ? 1 : 2;
    const close = new Map(); // entry index -> best distance
    for (const [w, ids] of vocab) {
      const d = Math.min(levenshtein(last, w), levenshtein(last, w.slice(0, last.length)));
      if (d === 0 || d > max) continue;
      for (const i of ids) if (!prefixHits.has(i) && !(close.get(i) <= d)) close.set(i, d);
    }
    ranked.push(...[...close.keys()].sort((a, b) => close.get(a) - close.get(b) || byShort(a, b)));
  }
  return ranked.slice(0, limit).map((i) => ({ text: entries[i].text, kind: entries[i].kind }));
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
