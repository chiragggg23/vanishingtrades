import { haversineKm, locate } from '../../../shared/geo.js';
import {
  MAX_STOPS,
  bestTrail,
  nearestNeighbour,
  planTrail,
  routeKm,
} from '../../../shared/trail.js';

// Points on the equator: one degree of longitude is about 111.2 km, so distances are easy to read.
const at = (id, lng) => ({ id, location: { lat: 0, lng } });
const start = { lat: 0, lng: 0 };
const ids = (stops) => stops.map((s) => s.id);

describe('craft trail (travelling salesman: nearest neighbour + 2-opt)', () => {
  it('adds up the legs of a route, with an optional leg back to the start', () => {
    const stops = [at('a', 1), at('b', 3)];
    const one = haversineKm(start, stops[0].location);
    const two = haversineKm(stops[0].location, stops[1].location);
    const back = haversineKm(stops[1].location, start);
    expect(routeKm(start, stops)).toBeCloseTo(one + two, 5);
    expect(routeKm(start, stops, { back: true })).toBeCloseTo(one + two + back, 5);
    expect(routeKm(start, [])).toBe(0);
  });

  it('nearest neighbour always walks to the closest workshop not yet visited', () => {
    // From 0 the closest is 1; from 1, 3 is 2 degrees away and -2 is 3 away; then -2.
    const stops = [at('far-left', -2), at('right', 3), at('near', 1)];
    expect(ids(nearestNeighbour(start, stops))).toEqual(['near', 'right', 'far-left']);
  });

  it('2-opt removes the detour that the greedy walk makes', () => {
    // Greedy: 0 → 1 → -2 → 4.2 (1 + 3 + 6.2 = 10.2 degrees).
    // Best:   0 → -2 → 1 → 4.2 (2 + 3 + 3.2 = 8.2 degrees), found by reversing the first two stops.
    const stops = [at('one', 1), at('minus-two', -2), at('four', 4.2)];
    const plan = planTrail(start, stops);
    expect(ids(nearestNeighbour(start, stops))).toEqual(['one', 'minus-two', 'four']);
    expect(ids(plan.stops)).toEqual(['minus-two', 'one', 'four']);
    expect(plan.totalKm).toBeLessThan(plan.greedyKm);
    expect(plan.totalKm).toBeCloseTo(bestTrail(start, stops).totalKm, 5);
  });

  it('gives each leg its own distance, and a total that is their sum', () => {
    const plan = planTrail(start, [at('a', 2), at('b', 1)]);
    expect(plan.legs).toHaveLength(2);
    expect(plan.legs[0]).toMatchObject({
      to: { id: 'b' },
      km: haversineKm(start, { lat: 0, lng: 1 }),
    });
    const sum = plan.legs.reduce((t, l) => t + l.km, 0);
    expect(plan.totalKm).toBe(Math.round(sum * 10) / 10);
  });

  it('can come back to where it started', () => {
    const plan = planTrail(start, [at('a', 1), at('b', 2)], { back: true });
    expect(plan.legs).toHaveLength(3);
    expect(plan.legs[2].to).toBe(null);
    expect(plan.totalKm).toBeCloseTo(2 * haversineKm(start, { lat: 0, lng: 2 }), 0);
  });

  it('matches the shortest possible route on real workshop places', () => {
    const villages = [
      ['Channapatna', 'Ramanagara'],
      ['Chidri', 'Bidar'],
      ['Ilkal', 'Bagalkot'],
      ['Kinhal', 'Koppal'],
      ['Mandi Mohalla', 'Mysuru'],
      ['Kollegal', 'Chamarajanagar'],
      ['Bantwal', 'Dakshina Kannada'],
      ['Hungund', 'Bagalkot'],
    ];
    const stops = villages.map(([v, d]) => ({ id: v, location: locate(v, d) }));
    const mysuru = locate(null, 'Mysuru');
    for (const back of [false, true]) {
      const plan = planTrail(mysuru, stops, { back });
      const best = bestTrail(mysuru, stops, { back });
      expect(plan.stops).toHaveLength(stops.length);
      expect(new Set(ids(plan.stops))).toEqual(new Set(ids(stops)));
      expect(plan.totalKm).toBeLessThanOrEqual(plan.greedyKm);
      expect(plan.totalKm).toBeCloseTo(best.totalKm, 5);
    }
  });

  it('is never longer than the greedy walk and never shorter than the best route', () => {
    // A small seeded random generator, so the test is the same on every run.
    let seed = 7;
    const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let n = 1; n <= 7; n += 1) {
      for (let k = 0; k < 15; k += 1) {
        const stops = Array.from({ length: n }, (_, i) => ({
          id: `s${i}`,
          location: { lat: 12 + rand() * 6, lng: 74.5 + rand() * 3.5 },
        }));
        const plan = planTrail(start, stops);
        const best = bestTrail(start, stops);
        expect(plan.totalKm).toBeLessThanOrEqual(plan.greedyKm + 1e-9);
        expect(plan.totalKm).toBeGreaterThanOrEqual(best.totalKm - 1e-9);
      }
    }
  });

  it('handles no stops and one stop, and refuses to search too many orders', () => {
    expect(planTrail(start, [])).toMatchObject({ stops: [], legs: [], totalKm: 0 });
    expect(ids(planTrail(start, [at('only', 1)]).stops)).toEqual(['only']);
    const many = Array.from({ length: MAX_STOPS + 1 }, (_, i) => at(`s${i}`, i + 1));
    expect(() => bestTrail(start, many)).toThrow(RangeError);
    expect(planTrail(start, many).stops).toHaveLength(MAX_STOPS + 1);
  });
});
