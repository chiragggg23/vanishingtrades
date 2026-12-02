// Craft trail: the shortest order to visit chosen workshops from a starting point.
// This is the travelling salesman problem, which is NP-hard, so the route is planned with a
// greedy walk (nearest neighbour) and then improved with 2-opt. For the few stops a visitor can
// pick, bestTrail tries every order, so the page can show how close the heuristic came.
import { haversineKm } from './geo.js';

/** Most workshops one trail can hold (bestTrail tries n! orders: 8! = 40,320). */
export const MAX_STOPS = 8;

const placeOf = (stop) => stop.location;
const round1 = (km) => Math.round(km * 10) / 10;

/** Length in km of start → stops in this order, plus the way back when `back` is set. */
export function routeKm(start, stops, { back = false } = {}) {
  let km = 0;
  let here = start;
  for (const stop of stops) {
    km += haversineKm(here, placeOf(stop));
    here = placeOf(stop);
  }
  if (back && stops.length) km += haversineKm(here, start);
  return km;
}

/** Greedy walk: from where you are, always go to the closest workshop not yet visited. */
export function nearestNeighbour(start, stops) {
  const left = [...stops];
  const order = [];
  let here = start;
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i += 1) {
      if (haversineKm(here, placeOf(left[i])) < haversineKm(here, placeOf(left[best]))) best = i;
    }
    const [next] = left.splice(best, 1);
    order.push(next);
    here = placeOf(next);
  }
  return order;
}

/**
 * 2-opt: reverse a run of stops whenever that makes the route shorter, until no reversal helps.
 * Reversing stops i..j swaps the edges (i-1 → i) and (j → j+1) for (i-1 → j) and (i → j+1);
 * every other edge stays, so only those four distances need comparing.
 */
export function twoOpt(start, stops, { back = false } = {}) {
  const route = [...stops];
  const n = route.length;
  const at = (k) => (k < 0 ? start : k >= n ? (back ? start : null) : placeOf(route[k]));
  const d = (a, b) => (a && b ? haversineKm(a, b) : 0);
  let better = true;
  while (better) {
    better = false;
    for (let i = 0; i < n - 1; i += 1) {
      for (let j = i + 1; j < n; j += 1) {
        const before = d(at(i - 1), at(i)) + d(at(j), at(j + 1));
        const after = d(at(i - 1), at(j)) + d(at(i), at(j + 1));
        if (after < before - 1e-9) {
          route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse());
          better = true;
        }
      }
    }
  }
  return route;
}

const legsOf = (start, stops, back) => {
  const legs = [];
  let here = start;
  for (const stop of stops) {
    legs.push({ to: stop, km: haversineKm(here, placeOf(stop)) });
    here = placeOf(stop);
  }
  if (back && stops.length) legs.push({ to: null, km: haversineKm(here, start) });
  return legs;
};

/**
 * Plan a trail: { stops (in visiting order), legs [{ to, km }], totalKm, greedyKm }.
 * `to: null` is the way back to the start. Distances are Haversine km, rounded to 0.1 km.
 */
export function planTrail(start, stops, { back = false } = {}) {
  const greedy = nearestNeighbour(start, stops);
  const route = twoOpt(start, greedy, { back });
  const legs = legsOf(start, route, back);
  return {
    stops: route,
    legs,
    totalKm: round1(legs.reduce((t, l) => t + l.km, 0)),
    greedyKm: round1(routeKm(start, greedy, { back })),
  };
}

/** The exact shortest trail, by trying every order (only for up to MAX_STOPS stops). */
export function bestTrail(start, stops, { back = false } = {}) {
  if (stops.length > MAX_STOPS) throw new RangeError(`At most ${MAX_STOPS} stops.`);
  let best = null;
  let bestKm = Infinity;
  const used = new Array(stops.length).fill(false);
  const path = [];
  const walk = () => {
    if (path.length === stops.length) {
      const km = routeKm(start, path, { back });
      if (km < bestKm - 1e-9) {
        bestKm = km;
        best = [...path];
      }
      return;
    }
    for (let i = 0; i < stops.length; i += 1) {
      if (used[i]) continue;
      used[i] = true;
      path.push(stops[i]);
      walk();
      path.pop();
      used[i] = false;
    }
  };
  walk();
  const route = best || [];
  return { stops: route, totalKm: round1(routeKm(start, route, { back })) };
}
