# Five CS features — design

Date: 1 December 2026 · Status: approved in chat ("yes build all five")

## Why

The team wants the live site to show five features that each carry a clear computer-science idea
they can explain in the B.Tech viva, on top of the working MERN app.

## Goals

| # | Feature | Concept |
|---|---|---|
| 1 | A page for each gallery piece, with "Similar pieces" and why they are similar | TF-IDF + cosine similarity |
| 2 | Search suggestions while typing (Gallery, Archive) that survive spelling mistakes | Trie prefix search + Levenshtein edit distance |
| 3 | Artisan map with "Near me" (distance in km) | 2dsphere index + `$geoNear`; Haversine formula |
| 4 | Live enquiry chat: replies and "typing…" appear without reloading; unread counts | WebSockets (Socket.IO), rooms, event-driven server |
| 5 | QR code on every certificate that opens its check page | QR encoding of a verification URL |

## Non-goals / anti-goals

- No new accounts, keys or paid services (no email, no Groq key, no map API key: OpenStreetMap tiles).
- Nothing private leaks: suggestions, similar pieces and the map use public, approved data only.
- The chat must not let anyone outside an enquiry (other than the admin) join or read it.
- The site keeps working in mock mode and when WebSockets are unavailable (plain REST still works).

## Approach

One way fits: follow the project's existing pattern. Each algorithm lives in `shared/` as pure,
tested functions used by both the Express server and the in-browser mock; the parity test keeps them
in step; every new label is in English, Kannada and Hindi.

## Design

1. **Piece page + similar pieces.** New client route `/gallery/:id` (gallery cards link to it).
   New public `GET /crafts/:id/similar` → up to 4 approved pieces, each with `score` (0–1) and
   `because` (up to 3 shared words). Document text = English title, description, materials and craft.
   Tokens: lower-case words of 2+ letters minus a small stop-word list. Weights: TF-IDF over all
   approved pieces; similarity: cosine. Pending/rejected pieces 404 as today.
2. **Suggestions.** New public `GET /search/suggest?q=&scope=gallery|archive` → up to 6
   `{ text, kind }` (kind: piece, artisan, craft, material / story, artisan, tag). Words from public
   data go into a trie; prefix matches rank first, then words within edit distance 1 (query ≤ 4
   letters) or 2 (longer). The search box becomes an accessible combobox (arrow keys, Enter, Escape),
   asking after 200 ms of no typing, only for 2+ characters.
3. **Map.** Artisans get an approximate `location` (GeoJSON point) from their village, else their
   district, using a fixed table in `shared/geo.js`; set on profile save and by a one-off data
   update for existing artisans. `GET /artisans/map` → all located artisans (public view + location).
   `GET /artisans/near?lat=&lng=&limit=` → nearest first via `$geoNear`, each with `distanceKm`
   computed by the shared Haversine function (so mock and server agree). Client page `/map`:
   Leaflet + OpenStreetMap, a marker per artisan, and a list (the accessible alternative) that
   "Near me" sorts by distance; if location is refused, a district picker is the starting point.
   The page says positions are approximate.
4. **Live chat.** Socket.IO on the API server, same CORS allow-list. The socket signs in with the
   same JWT. Rooms: `enquiry:<id>` (only the buyer, the artisan and the admin may join) and
   `user:<id>`. A reply saved through the REST route is pushed to the enquiry room and to the other
   person's user room; "typing" is relayed to the room only. Unread: each enquiry stores when the
   buyer and the artisan last read it; lists return `unread`, `POST /enquiries/:id/read` marks it
   read, and the dashboard tab shows the count. Mock mode has no socket (REST only).
5. **QR.** The certificate shows a QR code (generated in the browser) for
   `https://<site>/verify/<code>`, with alt text and the code printed beside it; it prints too.

## Release

Tests (server, client), lint, build; push `dev` → `main` (Render redeploys); run the one-off update
that gives existing artisans a location; build and deploy the website with the Vercel CLI; check
each feature against the live site.

## Calls made by the builder

- Similar pieces and suggestions are computed per request from the approved data (≈15–25 pieces):
  simple and always fresh; a cache is not needed at this size.
- Map coordinates are approximate, from a fixed table; artisans with no known place are not on the map.
- Unread state is per enquiry and per side (buyer/artisan); the admin has no unread state.
- In mock mode the chat works as today (REST), without live updates.
