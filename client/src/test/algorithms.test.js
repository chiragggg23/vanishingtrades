import { similarPieces, tokenize } from '../../../shared/similar.js';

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
