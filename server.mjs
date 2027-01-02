import express from "express";
import app from "./playra-api.mjs";
import { transaction, desktop, local, closeDatabase } from "./db.mjs";
import { syncTiers } from "./rankings.mjs";
// Reconcile verified competitive results on upgrade, without touching match history.
if (!desktop)
  await transaction(async (q) => {
    const sports = await q.all(
      "select distinct m.sport_id from matches m join match_results r on r.game=m.id where r.ranking_verified_at is not null order by m.sport_id",
    );
    for (const s of sports) await syncTiers(q, s.sport_id);
  });
const port = Number(process.env.PORT || 4173);
app.use(express.static("dist"));
setInterval(
  () =>
    transaction(async ({ all }) => {
      await all("delete from sessions where expires<=now()");
      await all(
        "delete from command_receipts where created_at<now()-interval '7 days'",
      );
    }).catch(() => console.error("Session cleanup failed")),
  3600000,
).unref();
const listener = app.listen(
  port,
  local || desktop ? "127.0.0.1" : "0.0.0.0",
  () => console.log("Playra listening on " + port),
);

for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () =>
    listener.close(async () => {
      await closeDatabase();
      process.exit(0);
    }),
  );
