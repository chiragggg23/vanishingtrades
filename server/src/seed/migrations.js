// One-off data updates for an existing database. Each is safe to run more than once.
import { User } from '../models/index.js';

/**
 * Area reviewers (December 2026): accounts with the old single `reviewer` role become story
 * reviewers, and pieces stored before gallery review existed are marked approved so they stay
 * in the gallery. Returns how many of each changed, and how many admins exist (should be 1).
 */
export async function migrateReviewRoles() {
  const db = User.db;
  const reviewers = await db
    .collection('users')
    .updateMany({ role: 'reviewer' }, { $set: { role: 'story-reviewer' } });
  const pieces = await db
    .collection('crafts')
    .updateMany(
      { reviewStatus: { $exists: false } },
      { $set: { reviewStatus: 'approved', reviewNote: null, reviewedBy: null, reviewedAt: null } },
    );
  const admins = await db.collection('users').countDocuments({ role: 'admin' });
  return { reviewers: reviewers.modifiedCount, pieces: pieces.modifiedCount, admins };
}
