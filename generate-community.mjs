// Generate from a new in-memory demo only. The parent process never reads data/club.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { tables } from "./import-community.mjs";
assert.equal(process.env.DATA_DIR, "memory://");
assert(!process.env.DATABASE_URL);
const { populateLocalDemo } = await import("./populate-demo.mjs");
const { transaction, closeDatabase } = await import("./db.mjs");
try {
  await populateLocalDemo();
  const snapshot = await transaction(async ({ all }) => {
    const data = {
      sports: await all("select id,name from sports where active"),
    };
    for (const table of tables) {
      data[table] = await all("select * from " + table);
    }
    for (const account of data.profiles) {
      assert(account.email.endsWith("@playra.test"));
      // Unusable random digest. No account can sign in with a local sample password.
      account.password =
        randomBytes(32).toString("hex") + ":" + randomBytes(64).toString("hex");
    }
    return data;
  });
  process.stdout.write(JSON.stringify(snapshot));
} finally {
  await closeDatabase();
}
