// Updates an existing database for area reviewers: old `reviewer` accounts become story reviewers
// and pieces stored before gallery review are marked approved. Safe to run more than once.
//
//   MONGODB_URI=... node scripts/migrate-review-roles.js --yes
import { connectDb, disconnectDb } from '../src/config/db.js';
import { config } from '../src/config/env.js';
import { migrateReviewRoles } from '../src/seed/migrations.js';

const safeUri = config.mongoUri.replace(/\/\/[^@]+@/, '//***@');

if (!process.argv.includes('--yes')) {
  console.error(
    `This updates roles and gallery pieces at ${safeUri}. Re-run with --yes to confirm.`,
  );
  process.exit(1);
}

try {
  await connectDb();
  const { reviewers, pieces, admins } = await migrateReviewRoles();
  console.log(
    `Updated ${safeUri}: ${reviewers} reviewer(s) -> story-reviewer, ${pieces} piece(s) -> approved.`,
  );
  if (admins !== 1) console.warn(`Warning: ${admins} admin accounts exist; expected exactly 1.`);
} catch (err) {
  console.error('Update failed:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
