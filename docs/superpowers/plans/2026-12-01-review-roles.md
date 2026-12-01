# Separate reviewers per area — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the single `reviewer` role with four area reviewers (story, gallery, verification, report), add a review step for gallery pieces, and ship it to the live site with demo accounts.

**Architecture:** Roles stay a plain string on the user; the server's existing `auth(...roles)` role lock does the separation. Gallery pieces get a `reviewStatus` that public queries filter on. The in-browser mock mirrors every server change, and the existing parity test proves they agree. The client gets one Review desk with a tab per area.

**Tech Stack:** Node 22, Express 4, Mongoose 8, Vitest + Supertest + mongodb-memory-server (server), React 18 + Vite 6 + Vitest + Testing Library (client).

**Spec:** `docs/superpowers/specs/2026-12-01-review-roles-design.md`

## Global Constraints

- Role values exactly: `story-reviewer`, `gallery-reviewer`, `verification-reviewer`, `report-reviewer`; `reviewer` is removed. `PUBLIC_ROLES` stays `['artisan','learner','buyer']`.
- Craft review statuses exactly: `pending`, `approved`, `rejected`. New and edited pieces → `pending`. "Send back" needs a note.
- Public endpoints (gallery list, craft by id, artisan profile, artisan works count, impact "works", enquiry on a piece) see `approved` only; a non-approved piece is 404 to everyone but its own artisan and the gallery reviewer / admin.
- Admin-only stays admin-only: `/admin/users*`, `/admin/audit`, `/impact/dashboard`.
- Every server behaviour change has the same behaviour in `client/src/mock/server.js` (parity test).
- English, Kannada and Hindi strings for every new label; new kn/hi lines listed in `TRANSLATIONS_TO_REVIEW.md`.
- No secrets in git. Demo passwords are never committed.

## Review Focus

1. An artisan edits a piece a buyer already enquired about → the enquiry stays readable by both (test in Task 2).
2. A gallery reviewer calls `/review/*`, `/admin/verifications`, `/admin/flags`, `/admin/users` directly → 403 each (Task 2 role-lock table).
3. An artisan opens their own pending piece by id → 200 with its status; another artisan or anonymous → 404 (Task 2).
4. A report reviewer removes a reported craft that is still pending → it is deleted and the action is audited (Task 2).
5. The admin changes someone to `gallery-reviewer` in the Users tab → the user's next login lands on the Gallery tab (Task 4 ProtectedRoute/homeFor test).

---

### Task 1: Shared roles, rules, views and seed

**Files:**
- Modify: `shared/constants.js`, `shared/rules.js`, `shared/validation.js`, `shared/views.js`, `shared/seed.js`, `shared/impact.js`
- Test: `client/src/test/units.test.js`

**Interfaces:**
- Produces: `ROLES` (8 values, in the order artisan, learner, buyer, story-reviewer, gallery-reviewer, verification-reviewer, report-reviewer, admin); `REVIEW_AREAS = ['stories','gallery','verification','reports']`; `AREA_ROLE = {stories:'story-reviewer', gallery:'gallery-reviewer', verification:'verification-reviewer', reports:'report-reviewer'}`; `CRAFT_REVIEW_STATUSES`; `reviewAreasFor(role) -> string[]` (admin → all four, a reviewer → its one, others → []); `schemas.craftReject = obj({ note: str(3, 500, {required:true}) })`; `craftView` adds `reviewStatus`, `reviewNote`, `reviewedAt` (owner/reviewer views only — public view omits `reviewNote`).
- Seed: all seed crafts `reviewStatus:'approved'`; user 4 becomes `story-reviewer` with `demoEmail('story-reviewer')`; users 20–22 = gallery/verification/report reviewers with `demoEmail(role)`; seed verifications decided by `U(21)` instead of `U(5)` where the spec moves that job.

- [ ] **Step 1:** Add tests `reviewAreasFor maps roles to areas` (admin → 4 areas; `gallery-reviewer` → `['gallery']`; `buyer` → `[]`) and `seed has one admin and one account per reviewer role`.
- [ ] **Step 2:** `cd client && npx vitest run src/test/units.test.js` → FAIL.
- [ ] **Step 3:** Implement the constants, `reviewAreasFor` in `shared/rules.js`, the schema, view fields and seed changes.
- [ ] **Step 4:** Re-run → PASS.
- [ ] **Step 5:** Commit `feat(shared): area reviewer roles and craft review status`.

### Task 2: Server — role locks, gallery review, approved-only public views, migration

**Files:**
- Modify: `server/src/models/index.js` (craft fields + index `{reviewStatus:1, createdAt:1}`), `server/src/routes/index.js`, `server/src/controllers/index.js`, `server/src/services/catalogService.js`, `server/src/services/common.js` (`artisanCounts` approved only), `server/src/services/enquiryService.js` (piece must be approved), `server/src/services/adminService.js` (impact data uses approved crafts)
- Create: `server/scripts/migrate-review-roles.js` (`--yes` required; sets crafts without `reviewStatus` → `approved`, users `reviewer` → `story-reviewer`; prints counts)
- Test: `server/tests/parity.test.js`

**Interfaces:**
- Consumes: Task 1 constants, schema, views.
- Produces routes: `GET /gallery-review/queue` (paged, oldest first), `POST /gallery-review/:craftId/approve`, `POST /gallery-review/:craftId/reject` body `{note}` — all `auth('gallery-reviewer','admin')`; approve/reject on a non-pending piece → 409. Audit actions `craft.approve`, `craft.reject`.
- Role locks changed: `/review/*` → `story-reviewer, admin`; `/admin/verifications*` → `verification-reviewer, admin`; `/admin/flags*` → `report-reviewer, admin`.
- `createCraft` → `pending`; `updateCraft` → `pending`, clears `reviewNote`; `getCraft(id, user)` → 404 unless approved, or the owner, or gallery-reviewer/admin.

- [ ] **Step 1:** Update the `LOCKED` table in the 401/403 scenario to the new role lists (+ the three gallery-review routes); rename `reviewer` logins to `story-reviewer`; add scenario `gallery review: pending piece hidden until approved` covering create → hidden from `/crafts` and `/artisans/:id` and enquiry (404/422) → visible to owner → queue lists it → reject without note 422 → reject → owner edits → pending again → approve → public → second approve 409 → audit has `craft.approve`; add the Review Focus 1, 3 and 4 cases.
- [ ] **Step 2:** `cd server && npx vitest run tests/parity.test.js` → FAIL (server and mock both).
- [ ] **Step 3:** Implement the server side.
- [ ] **Step 4:** Server side of the new scenarios passes; mock side still fails (Task 3).
- [ ] **Step 5:** Commit `feat(server): area reviewer locks and gallery review`.

### Task 3: Mock server parity

**Files:**
- Modify: `client/src/mock/server.js`

**Interfaces:**
- Consumes: Task 1 + the Task 2 route list; same statuses, messages and shapes.

- [ ] **Step 1:** `cd server && npx vitest run` → note failing parity steps.
- [ ] **Step 2:** Mirror Task 2 in the mock (`needUser` role lists, gallery-review handlers, approved-only filters at lines ~68, 343, 363, 395, 422, 458, impact data).
- [ ] **Step 3:** `cd server && npx vitest run` → all PASS (29 existing + new).
- [ ] **Step 4:** Commit `feat(mock): mirror area reviewers and gallery review`.

### Task 4: Client — Review desk, artisan status, admin area, translations

**Files:**
- Modify: `client/src/context/AuthContext.jsx` (`homeFor`: each reviewer → `/dashboard/reviewer/<area>`), `client/src/App.jsx` (routes `dashboard/reviewer/:area?` and story screen guarded by `story-reviewer, admin`), `client/src/pages/dashboard/ReviewerDashboard.jsx` (tabs from `reviewAreasFor(user.role)`; Stories = current queue), `client/src/pages/dashboard/AdminArea.jsx` (tabs Impact · People · Audit log), `client/src/pages/dashboard/admin/UsersTab.jsx` (role list from `ROLES`), `client/src/pages/dashboard/artisan/WorksTab.jsx` (status badge + note), `client/src/api/review.js` (gallery calls), `client/src/i18n/locales/{en,kn,hi}.json`, `TRANSLATIONS_TO_REVIEW.md`
- Create: `client/src/pages/dashboard/review/GalleryReviewTab.jsx` (queue card: image, title, artisan, description, materials, price; Approve / Send back with note)
- Move: `admin/VerifyTab.jsx`, `admin/ModerationTab.jsx` → rendered from the Review desk (files may stay where they are)
- Test: `client/src/test/ProtectedRoute.test.jsx`, `client/src/test/verification.test.jsx`, `client/src/test/a11y.test.jsx`, new `client/src/test/galleryReview.test.jsx`

- [ ] **Step 1:** Tests: `homeFor('gallery-reviewer') === '/dashboard/reviewer/gallery'`; a `report-reviewer` sees only the Reports tab; Gallery tab approves a pending piece against the mock and it leaves the queue; WorksTab shows "Waiting for review"; a11y check on the Review desk.
- [ ] **Step 2:** `cd client && npx vitest run` → new tests FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `cd client && npx vitest run && npm run lint && npm run build` → PASS.
- [ ] **Step 5:** Check in the browser (mock build): log in as each reviewer and the admin; screenshot the Review desk.
- [ ] **Step 6:** Commit `feat(client): review desk per area and gallery status`.

### Task 5: Release and demo accounts

- [ ] **Step 1:** Full check: `cd server && npm test && npm run lint`, `cd client && npm test && npm run lint`.
- [ ] **Step 2:** **Ask the team**, then push `dev` and fast-forward `main`; wait for Render `/health` and confirm `/api/gallery-review/queue` returns 401 (route exists).
- [ ] **Step 3:** Run `server/scripts/migrate-review-roles.js --yes` against the live database; expect 15 crafts → approved, 1 user → story-reviewer.
- [ ] **Step 4:** Create the 3 reviewer accounts on the live database (sample names, @example.com, generated passwords, `demo:false`); verify each logs in on the live API and gets 403 outside its area.
- [ ] **Step 5:** Build and deploy the website with the Vercel CLI as in `DEPLOY.md`; verify the Gallery still shows 15 pieces and each reviewer lands on their tab.
- [ ] **Step 6:** Update `DEPLOY.md`/`README.md` role list; commit `docs: area reviewers`. Hand the credentials to the team in chat.
