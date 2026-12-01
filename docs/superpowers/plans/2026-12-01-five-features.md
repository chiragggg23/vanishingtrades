# Five CS features — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Similar pieces, typo-tolerant suggestions, artisan map, live enquiry chat and certificate QR codes on the live site.

**Architecture:** Pure algorithms in `shared/` (used by server and mock); thin Express routes; parity scenarios prove mock = server; React pages/components; Socket.IO attached to the API's HTTP server.

**Tech Stack:** Express 4, Mongoose 8, Socket.IO 4.8.1 (+ socket.io-client 4.8.1), React 18, Leaflet 1.9.4 + react-leaflet 4.2.1, qrcode 1.5.4, Vitest.

**Spec:** `docs/superpowers/specs/2026-12-01-five-features-design.md`

## Global Constraints

- Public endpoints use approved pieces / approved stories / public artisan views only; no emails, ID numbers or notes.
- Every behaviour change in the server is mirrored in `client/src/mock/server.js` (except the WebSocket itself).
- Every new label exists in en, kn, hi; `TRANSLATIONS_TO_REVIEW.md` regenerated.
- Packages installed inside `client/` or `server/` only, exact versions above.

## Review Focus

1. Suggest with a 1-character or empty query → `[]`, no error (Task 2).
2. A piece with no shared words → not returned as similar (score 0 filtered) (Task 1).
3. `/artisans/near` with missing or out-of-range lat/lng → 422 (Task 3).
4. A socket with a bad token, or a non-participant joining an enquiry → refused, receives nothing (Task 4).
5. Unread count after the person replies themselves → stays 0 for them (Task 4).

---

### Task 1: Piece page and similar pieces
- Shared `shared/similar.js`: `tokenize(text) -> string[]`, `pieceText(craft) -> string`, `similarPieces(target, pieces, k = 4) -> [{ craft, score, because }]` (score rounded to 2 decimals, `because` ≤ 3 shared tokens by weight, score > 0 only).
- Server `GET /crafts/:id/similar` (public; 404 unless the piece is approved); mock the same.
- Client: route `/gallery/:id` → `pages/PieceDetail.jsx` (art/photo, title, craft, artisan link, price, materials, description, "Write to the artisan" link to `/artisans/:id?craft=:id`, report button, Similar pieces with "Shares: …"); `CraftTicket` links to `/gallery/:id`.
- Tests: units for tokenize/similarPieces; parity scenario `similar pieces`; client test piece page shows similar pieces.

### Task 2: Search suggestions
- Shared `shared/suggest.js`: `levenshtein(a, b) -> number`, `class Trie { insert(word, entry); withPrefix(prefix, limit) }`, `buildIndex(entries)`, `suggest(index, q, limit = 6) -> [{ text, kind }]`.
- Server `GET /search/suggest?q=&scope=` (scope `gallery` default | `archive`; 422 on other scope); mock the same.
- Client: `SearchBox` gains optional `suggest(q)`; combobox ARIA; Gallery and Archive pass it.
- Tests: units (levenshtein, prefix first, typo "chanapatna" → Channapatna, short query → []); parity scenario; client combobox keyboard test.

### Task 3: Artisan map
- Shared `shared/geo.js`: `PLACES` table, `locate(village, district) -> {lat, lng} | null`, `haversineKm(a, b) -> number` (1 decimal).
- Server: artisan `location` (GeoJSON Point, 2dsphere index), set on profile create/update; `GET /artisans/map`, `GET /artisans/near` (`$geoNear`, then `distanceKm` by haversine); `migrateArtisanLocations()` in `src/seed/migrations.js` + script `scripts/migrate-locations.js --yes`; seed artisans get locations; mock the same.
- Client: `/map` page (`MapView` lazy-loaded Leaflet + `NearbyList`), header link "Map".
- Tests: units (haversine Bengaluru–Mysuru ≈ 126 km ±5, locate fallback), parity scenario (order + km), server test for migration, client test for NearbyList sorting with a fake geolocation.

### Task 4: Live enquiry chat
- Model: enquiry `readAt: { buyer: Date|null, artisan: Date|null }`; views add `unread` for the caller; `POST /enquiries/:id/read` (participants) → 200 `{ id, unread: false }`; reply marks the author's side read.
- Server `src/realtime.js`: `attachRealtime(httpServer) -> io`; JWT auth on handshake; events `enquiry:join` (ack `{ ok }`), `enquiry:typing`; `notifyReply(enquiry)` emits `enquiry:reply` to `enquiry:<id>` and `enquiry:new` to the other side's `user:<id>`; `index.js` uses `http.createServer(app)`.
- Client `lib/realtime.js` (socket.io-client; no-op in mock); `EnquiryThread` joins its room when open, shows new replies and "… is typing"; Buyer dashboard and artisan Enquiries tab show unread counts.
- Tests: parity scenario for unread/read; server socket tests (auth refused, outsider refused, reply pushed to the other side, typing relayed).

### Task 5: Certificate QR
- Client `lib/verifyUrl.js` `verifyUrl(code) -> string`; `Verify.jsx` certificate shows QR (`qrcode` → data URL img, alt text).
- Tests: units for verifyUrl; client test the QR image renders with alt.

### Task 6: Review and release
- Full suites, lint, build, browser check; final self-review; push `dev`→`main`; run `migrate-locations.js --yes` on live; Vercel deploy; live checks for each feature; update README/API contract.
