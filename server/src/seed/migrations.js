// One-off data updates for an existing database. Each is safe to run more than once.
import { Artisan, User } from '../models/index.js';
import { geoPoint } from '../../../shared/geo.js';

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

/**
 * Artisan map (December 2026): give artisans without a place an approximate one from their
 * village or district. Returns how many were placed and how many could not be.
 */
export async function migrateArtisanLocations() {
  const list = await Artisan.collection
    .find({ $or: [{ location: { $exists: false } }, { location: null }] })
    .toArray();
  let placed = 0;
  for (const a of list) {
    const location = geoPoint(a.village, a.district);
    if (!location) continue;
    await Artisan.collection.updateOne({ _id: a._id }, { $set: { location } });
    placed++;
  }
  await Artisan.init();
  return { placed, unknown: list.length - placed };
}
