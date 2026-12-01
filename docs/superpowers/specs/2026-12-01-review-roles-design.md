# Separate reviewers per area — design

Date: 1 December 2026 · Status: waiting for approval

## Why

The team wants the site to show clear separation of duties: **one admin** who runs the site, and a
**different reviewer for each kind of check**, so no single person approves everything. Gallery pieces
should be checked before they go public, like stories already are. The live site needs a demo account
for each reviewer so the team can show this in the review and the viva.

## Goals

- Exactly one admin account on the live site (the existing one).
- Four reviewer roles, each able to do only its own checks:
  | Role (stored value) | Shown as | Can do |
  |---|---|---|
  | `story-reviewer` | Story reviewer | approve or send back stories (what `reviewer` does today) |
  | `gallery-reviewer` | Gallery reviewer | approve or send back new and edited gallery pieces (new) |
  | `verification-reviewer` | Verification reviewer | approve or reject artisan ID proofs (today: admin only) |
  | `report-reviewer` | Report reviewer | dismiss reports or remove reported content (today: admin only) |
- The admin keeps everything it has today (users and roles, audit log, impact) and can also do any of
  the four reviews.
- A demo account for each of the four reviewers on the live site; credentials handed to the team.

## Non-goals

- No change for artisans, learners and buyers apart from gallery pieces now waiting for approval.
- No reviewer for apprenticeship openings (not chosen).
- No "one person, several areas" accounts: each reviewer account covers one area (approach A below).

## Anti-goals (would make this a failure even if it works)

- Pieces already in the gallery disappearing after the release.
- A reviewer being able to act outside their area by calling the API directly (the role lock must be
  on the server, not only in the menus).
- A second admin account appearing on the live site.

## Approaches considered

- **A. Four separate roles — chosen.** Replace `reviewer` with four roles. Each server route keeps a
  one-line role lock (`auth('gallery-reviewer', 'admin')`). Easy to explain; one account = one job.
- **B. One `reviewer` role + a list of areas per user.** More flexible (one person could cover two
  areas) but needs a new permission check and an admin screen to tick areas, and the separation is
  less visible. Not chosen.

## Design

### Roles

- `ROLES` becomes: artisan, learner, buyer, story-reviewer, gallery-reviewer, verification-reviewer,
  report-reviewer, admin. Public sign-up stays artisan / learner / buyer only; only the admin can give
  a reviewer role (Users tab, logged in the audit log as today).
- Existing `reviewer` users become `story-reviewer` (one-off data update).

### Gallery review (new)

- Each piece gets `reviewStatus`: `pending` | `approved` | `rejected`, plus `reviewNote`,
  `reviewedBy`, `reviewedAt`.
- A new piece starts `pending`. An artisan's edit to a piece puts it back to `pending` (so an approved
  piece can't be changed into something else without a check).
- The public gallery, the artisan's public profile, search, featured lists and the impact count of
  "pieces listed" show **approved pieces only**. A pending or rejected piece returns 404 to the public
  and cannot receive an enquiry.
- The artisan sees all their own pieces with a status badge (Waiting for review / Approved / Sent back
  + the note), and can edit and resubmit a sent-back piece.
- Gallery reviewer: a queue of pending pieces (oldest first) with the photo, title, description,
  materials and price; **Approve** or **Send back** (a note is required). Both decisions are written to
  the audit log.
- All 15 pieces already on the live site are set to `approved` during the release.

### Where each person works

- The reviewer "Review desk" (`/dashboard/reviewer`) gets tabs, and each reviewer sees only their own:
  Stories · Gallery · Verification · Reports. The admin sees all four.
- The admin area keeps Impact · Users · Audit log, and links to the Review desk. The Verification and
  Reports screens move from the admin area into the Review desk (same screens, new home).
- After login, each reviewer lands on their own tab.

### Server rules (role locks)

| Routes | Allowed |
|---|---|
| `/review/*` (stories) | story-reviewer, admin |
| new `/gallery-review/*` | gallery-reviewer, admin |
| `/admin/verifications*` | verification-reviewer, admin |
| `/admin/flags*` | report-reviewer, admin |
| `/admin/users*`, `/admin/audit`, `/impact/dashboard` | admin only |

### Everywhere else that must change with it

- The in-browser mock server and its seed data (the parity test compares it with the real server).
- English, Kannada and Hindi text for the new roles, tabs, badges and buttons; new Kannada and Hindi
  lines added to `TRANSLATIONS_TO_REVIEW.md`.
- Tests: role locks per area (each reviewer gets 403 outside its area), pending pieces hidden from the
  public, edit sends a piece back to pending, existing tests updated for the renamed role.

### Release

1. All tests pass locally; check the flows in the browser against the mock build.
2. **With the team's OK:** push to `main` → Render redeploys the API; build the website and deploy it
   with the Vercel CLI (as in `DEPLOY.md`).
3. One-off live data update (script in `server/scripts/`, refuses to run without `--yes`): existing
   pieces → approved; `reviewer` users → `story-reviewer`.
4. Create the four demo reviewer accounts on the live site, with sample @example.com emails and strong
   passwords; the passwords are given to the team in chat only, never committed.

### Demo accounts

| Role | Name | Email |
|---|---|---|
| Story reviewer | Divya Kulkarni (existing) | divya.k.test@example.com |
| Gallery reviewer | new sample person | gallery.reviewer.test@example.com |
| Verification reviewer | new sample person | verify.reviewer.test@example.com |
| Report reviewer | new sample person | report.reviewer.test@example.com |
| Admin (the only one) | Administrator (existing) | the team's own login |

## Calls made by the builder (check these)

- Edits to an approved piece go back to review.
- Verification and Reports screens move out of the admin area into the Review desk.
- Divya stays the story reviewer instead of a new account.
- In local demo mode (not the live site), the "Try as" list gets one account per reviewer role.
- Enquiries already sent about a piece stay visible to the buyer and artisan even if that piece goes
  back to review after an edit.

## Open for the team

- The admin account is your own; its password is not known to the builder, so no admin credentials
  will be handed over. If you've lost it, say so and a reset can be planned separately.
