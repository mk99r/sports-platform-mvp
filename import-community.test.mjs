import { PGlite } from "@electric-sql/pglite";
import { generate, importCommunity } from "./import-community.mjs";
import assert from "node:assert/strict";
delete process.env.PLAYRA_INIT_EMPTY_DB;
const { initialize } = await import("./setup-postgres.mjs");
const data = generate();
console.log(
  "generated",
  Object.fromEntries(Object.entries(data).map(([k, v]) => [k, v.length])),
);
const db = new PGlite("memory://");
const client = {
  query: (sql, params) =>
    sql.includes(";") ? db.exec(sql) : db.query(sql, params),
};
try {
  await initialize(client);
  const before = (
    await db.query(
      "insert into profiles(name,email,password) values ('Existing','existing@example.org','untouched') returning *",
    )
  ).rows;
  const broken = { ...data, clubs: [...data.clubs.slice(1), data.clubs[1]] };
  await assert.rejects(importCommunity(client, broken), { code: "23505" });
  assert.deepEqual((await db.query("select * from profiles")).rows, before);
  assert(await importCommunity(client, data));
  assert.equal(await importCommunity(client, data), false);
  assert.deepEqual(
    (
      await db.query(
        "select * from profiles where email='existing@example.org'",
      )
    ).rows,
    before,
  );
  console.log("PASS rollback, repeat, preservation and fixture checks");
} finally {
  await db.close();
}
