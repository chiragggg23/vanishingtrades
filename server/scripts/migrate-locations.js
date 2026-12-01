// Gives existing artisans an approximate map position from their village or district.
// Safe to run more than once.
//
//   MONGODB_URI=... node scripts/migrate-locations.js --yes
import { connectDb, disconnectDb } from '../src/config/db.js';
import { config } from '../src/config/env.js';
import { migrateArtisanLocations } from '../src/seed/migrations.js';

const safeUri = config.mongoUri.replace(/\/\/[^@]+@/, '//***@');

if (!process.argv.includes('--yes')) {
  console.error(`This sets artisan map positions at ${safeUri}. Re-run with --yes to confirm.`);
  process.exit(1);
}

try {
  await connectDb();
  const { placed, unknown } = await migrateArtisanLocations();
  console.log(`Updated ${safeUri}: ${placed} artisan(s) placed, ${unknown} without a known place.`);
} catch (err) {
  console.error('Update failed:', err.message);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
