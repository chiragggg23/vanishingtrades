import { similarPieces, tokenize } from '../../../shared/similar.js';
import { haversineKm, locate } from '../../../shared/geo.js';
import { Trie, buildIndex, editDistance, levenshtein, suggest } from '../../../shared/suggest.js';

const piece = (id, title, description, materials, craftType = 'channapatna') => ({
  id,
  title: { en: title },
  description: { en: description },
  materials,
  craftType,
});

describe('similar pieces (TF-IDF + cosine)', () => {
  const horse = piece('h', 'Rocking horse', 'A rocking horse turned on the lathe.', [
    'aale wood',
    'lac',
  ]);
  const tops = piece('t', 'Spinning tops', 'Five tops turned on the lathe.', ['aale wood', 'lac']);
  const pot = piece('p', 'Clay water pot', 'A pot fired in a village kiln.', ['clay'], 'pottery');
  const saree = piece('s', 'Silk saree', 'Woven on a pit loom.', ['silk'], 'ilkal');

  it('splits text into lower-case words and drops short and common words', () => {
    expect(tokenize('A Rocking-horse, turned ON the lathe!')).toEqual([
      'rocking',
      'horse',
      'turned',
      'lathe',
    ]);
  });

  it('ranks pieces that share rare words first, with scores between 0 and 1', () => {
    const res = similarPieces(horse, [horse, tops, pot, saree]);
    expect(res.map((r) => r.craft.id)).toEqual(['t']);
    expect(res[0].score).toBeGreaterThan(0);
    expect(res[0].score).toBeLessThanOrEqual(1);
    expect(res[0].because).toEqual(expect.arrayContaining(['lathe']));
    expect(res[0].because.length).toBeLessThanOrEqual(3);
  });

  it('never returns the piece itself and leaves out pieces with nothing in common', () => {
    const res = similarPieces(saree, [horse, tops, pot, saree]);
    expect(res.find((r) => r.craft.id === 's')).toBeUndefined();
    expect(res).toEqual([]);
  });

  it('returns at most k pieces', () => {
    const many = Array.from({ length: 8 }, (_, i) =>
      piece(`x${i}`, `Lac toy ${i}`, 'Turned on the lathe.', ['aale wood']),
    );
    expect(similarPieces(horse, [horse, ...many], 4)).toHaveLength(4);
  });
});

describe('search suggestions (trie + edit distance)', () => {
  const entries = [
    { text: 'Channapatna toys', kind: 'craft' },
    { text: 'Rocking horse', kind: 'piece' },
    { text: 'Kempamma', kind: 'artisan' },
    { text: 'Lathe tops', kind: 'piece' },
    { text: 'Late bloom vase', kind: 'piece' },
    { text: 'lac', kind: 'material' },
  ];
  const index = buildIndex(entries);

  it('measures edit distance (insert, delete, change one letter at a time)', () => {
    expect(levenshtein('kitten', 'sitting')).toBe(3);
    expect(levenshtein('', 'abc')).toBe(3);
    expect(levenshtein('lac', 'lac')).toBe(0);
  });

  it('finds words by prefix with the trie', () => {
    const trie = new Trie();
    trie.insert('rocking', 1);
    trie.insert('rock', 2);
    trie.insert('lathe', 3);
    expect(trie.withPrefix('roc').sort()).toEqual([1, 2]);
    expect(trie.withPrefix('x')).toEqual([]);
  });

  it('suggests by prefix, then by close spelling', () => {
    expect(suggest(index, 'roc')[0]).toEqual({ text: 'Rocking horse', kind: 'piece' });
    expect(suggest(index, 'chanapatna')).toEqual([{ text: 'Channapatna toys', kind: 'craft' }]);
    const lath = suggest(index, 'lath').map((s) => s.text);
    expect(lath[0]).toBe('Lathe tops');
    expect(lath).toContain('Late bloom vase');
  });

  it('counts a swap of two neighbouring letters as one edit', () => {
    expect(editDistance('vaes', 'vase')).toBe(1);
    expect(levenshtein('vaes', 'vase')).toBe(2);
  });

  it('matches every word of a longer query, forgiving a typo in each', () => {
    const idx = buildIndex([
      { text: 'Bidri flower vase', kind: 'piece' },
      { text: 'Bidri box', kind: 'piece' },
      { text: 'Clay vase', kind: 'piece' },
    ]);
    expect(suggest(idx, 'bidri vaes')).toEqual([{ text: 'Bidri flower vase', kind: 'piece' }]);
    expect(suggest(idx, 'bidr').map((x) => x.text)).toEqual(['Bidri box', 'Bidri flower vase']);
  });

  it('ignores queries shorter than two letters and limits the list', () => {
    expect(suggest(index, 'c')).toEqual([]);
    expect(suggest(index, '  ')).toEqual([]);
    const many = buildIndex(
      Array.from({ length: 20 }, (_, i) => ({ text: `Lac toy ${i}`, kind: 'piece' })),
    );
    expect(suggest(many, 'lac')).toHaveLength(6);
  });
});

describe('artisan map (Haversine + place table)', () => {
  it('measures great-circle distance in km', () => {
    const bengaluru = { lat: 12.9716, lng: 77.5946 };
    const mysuru = { lat: 12.2958, lng: 76.6394 };
    const d = haversineKm(bengaluru, mysuru);
    expect(d).toBeGreaterThan(120);
    expect(d).toBeLessThan(135);
    expect(haversineKm(mysuru, mysuru)).toBe(0);
  });

  it('places an artisan by village, else by district, else nowhere', () => {
    const village = locate('Ilkal', 'Bagalkot');
    const district = locate('Some new village', 'Bagalkot');
    expect(village).not.toEqual(district);
    expect(district).toEqual({ lat: expect.any(Number), lng: expect.any(Number) });
    expect(locate('Nowhere', 'Atlantis')).toBe(null);
    expect(locate('—', '—')).toBe(null);
  });
});
