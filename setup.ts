// Creates the database, applies migrations and loads the fake seed data.
//
//   npm run db:setup   – create/update tables; seed only if the database is empty
//   npm run db:reset   – clear all data and start again from seed data

import { DB_FILE, openDb } from "./open";
import { prepareDatabase, seedCounts } from "./prepare";

const reset = process.argv.includes("--reset");
const result = prepareDatabase(openDb(), { reset });
console.log("Migrations applied →", DB_FILE);
if (result.cleared) console.log("Cleared all data.");
if (result.seeded) {
  console.log(
    `Seeded ${seedCounts.clinicians} clinicians, ${seedCounts.slots} slots, ${seedCounts.prices} prices and demo patients.`,
  );
} else {
  console.log("Database already has data — skipping seed. Use `npm run db:reset` to start fresh.");
}
