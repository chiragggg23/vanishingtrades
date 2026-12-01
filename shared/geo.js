// Artisan map: approximate places and great-circle distance. Shared by the server and the mock.

// Approximate centres (latitude, longitude). Villages first; districts are the fallback.
// These are rough positions for a map of the state, not addresses.
const VILLAGES = {
  channapatna: [12.6518, 77.2089],
  akkur: [12.635, 77.24],
  chidri: [17.905, 77.548],
  ashtur: [17.94, 77.55],
  'old town': [17.9133, 77.5301],
  ilkal: [15.9592, 76.1135],
  hungund: [16.0626, 76.0577],
  kinhal: [15.452, 76.251],
  'mandi mohalla': [12.316, 76.652],
  ashokapuram: [12.29, 76.65],
  'ashoka road': [12.312, 76.656],
  kollegal: [12.1534, 77.105],
  bantwal: [12.89, 75.0349],
};
const DISTRICTS = {
  ramanagara: [12.7209, 77.2799],
  bidar: [17.9133, 77.5301],
  bagalkot: [16.1691, 75.6615],
  koppal: [15.3459, 76.1548],
  mysuru: [12.2958, 76.6394],
  chamarajanagar: [11.9261, 76.9437],
  'dakshina kannada': [12.9141, 74.856],
};

const key = (s) =>
  String(s || '')
    .trim()
    .toLowerCase();

/** { lat, lng } for a village (or, failing that, its district), or null when unknown. */
export function locate(village, district) {
  const p = VILLAGES[key(village)] || DISTRICTS[key(district)];
  return p ? { lat: p[0], lng: p[1] } : null;
}

/** GeoJSON point ([lng, lat]) for MongoDB's 2dsphere index, or null. */
export function geoPoint(village, district) {
  const p = locate(village, district);
  return p ? { type: 'Point', coordinates: [p.lng, p.lat] } : null;
}

const EARTH_KM = 6371;
const rad = (d) => (d * Math.PI) / 180;

/**
 * Great-circle distance in km (Haversine), rounded to 0.1 km:
 * a = sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2),  d = 2R · atan2(√a, √(1−a))
 */
export function haversineKm(a, b) {
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * EARTH_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h)) * 10) / 10;
}

export const NEAR_ERROR = { lat: 'Give a latitude and longitude on the globe.' };

/** { lat, lng } from a stored GeoJSON point, or null. */
export const fromPoint = (p) =>
  p?.coordinates?.length === 2 ? { lat: p.coordinates[1], lng: p.coordinates[0] } : null;

/** Map rows: artisans with a known place, nearest first when `from` is given (ties by id). */
export function mapRows(artisans, view, from = null, limit = Infinity) {
  const rows = artisans
    .map((a) => ({ a, at: fromPoint(a.location) }))
    .filter((r) => r.at)
    .map(({ a, at }) => ({
      ...view(a),
      location: at,
      ...(from ? { distanceKm: haversineKm(from, at) } : {}),
    }));
  if (from)
    rows.sort((x, y) => x.distanceKm - y.distanceKm || String(x.id).localeCompare(String(y.id)));
  else rows.sort((x, y) => x.name.localeCompare(y.name));
  return rows.slice(0, limit);
}

/** Valid latitude/longitude from query strings, or null. */
export function parseLatLng(lat, lng) {
  const la = Number(lat);
  const lo = Number(lng);
  if (lat === undefined || lng === undefined || lat === '' || lng === '') return null;
  if (!Number.isFinite(la) || !Number.isFinite(lo) || Math.abs(la) > 90 || Math.abs(lo) > 180)
    return null;
  return { lat: la, lng: lo };
}
