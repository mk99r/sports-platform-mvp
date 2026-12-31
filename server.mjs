import express from "express";
import { z } from "zod";
import {
  createPrimary,
  closeDatabase,
  transaction,
  local,
  hash,
  verifyPassword,
  digest,
  secret,
} from "./db.mjs";
import { operate } from "./engine.mjs";
import { syncTiers } from "./rankings.mjs";
// Reconcile verified competitive results on upgrade, without touching match history.
await transaction(async (q) => {
  const sports = await q.all(
    "select distinct m.sport_id from matches m join match_results r on r.game=m.id where r.ranking_verified_at is not null order by m.sport_id",
  );
  for (const s of sports) await syncTiers(q, s.sport_id);
});
const app = express(),
  port = Number(process.env.PORT || 4173);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "Content-Security-Policy":
      "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
  });
  next();
});
app.use(express.static("dist"), express.json({ limit: "450kb" }));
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
const attempts = new Map();
setInterval(() => attempts.clear(), 60000).unref();
const check = (v, m = "Access denied") => {
  if (!v) throw Object.assign(Error(m), { safe: true });
};
app.post("/api", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    check(
      req.is("application/json") &&
        (!req.headers.origin ||
          req.headers.origin ===
            (process.env.ORIGIN || "http://localhost:" + port) ||
          (local && req.headers.origin === "http://127.0.0.1:" + port)),
    );
    const { action, requestId, ...d } = req.body;
    const token = digest(
      req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || "",
    );
    const result = await transaction(async (q) => {
      const { one, all, save } = q;
      if (["register", "login", "forgot", "reset"].includes(action)) {
        const n = (attempts.get(req.ip) || 0) + 1;
        attempts.set(req.ip, n);
        check(n <= 40, "Try again in a minute");
        const email = z.email().parse(d.email.trim().toLowerCase());
        let user = await one("select * from profiles where email=$1", email);
        if (action === "forgot") {
          if (user && local) {
            const code = secret();
            await save("sessions", {
              player: user.id,
              token: digest(code),
              expires: new Date(Date.now() + 900000),
              purpose: "reset",
            });
            console.log("Local reset code for " + email, code);
          }
          check(local, "Connect a reset email provider first");
          return {};
        }
        const password = z.string().min(8).max(128).parse(d.password);
        if (action === "reset") {
          check(
            user &&
              (await one(
                "delete from sessions where player=$1 and purpose='reset' and token=$2 and expires>now() returning id",
                user.id,
                digest(d.code),
              )),
          );
          await save("profiles", { password: await hash(password) }, user.id);
          await all("delete from sessions where player=$1", user.id);
          return {};
        }
        if (action === "register") {
          user = await save("profiles", {
            name: z.string().trim().min(2).max(80).parse(d.name),
            email,
            password: await hash(password),
          });
          await createPrimary(q, user.id, z.uuid().parse(d.sport), check);
        } else
          check(
            (await verifyPassword(password, user?.password)) && user?.active,
            "Invalid credentials or inactive account",
          );
        const value = secret();
        await save("sessions", {
          player: user.id,
          token: digest(value),
          purpose: "login",
          expires: new Date(Date.now() + 86400000),
        });
        res.cookie("sid", value, {
          httpOnly: true,
          sameSite: "strict",
          secure: !local,
          maxAge: 86400000,
        });
        return {};
      }
      if (action === "logout") {
        await all("delete from sessions where token=$1", token);
        res.clearCookie("sid");
        return {};
      }
      const me = await one(
        `select p.id,p.name,p.email,p.phone,p.city,p.position,p.photo,p.sports,p.role,v.venue,v.can_score,v.can_publish,s.active_identity,s.id session_id from profiles p join sessions s on p.id=s.player left join venue_members v on v.player=p.id where p.active and s.token=$1 and s.purpose='login' and expires>now() for update of s`,
        token,
      );
      if (!me) {
        check(action === "state", "Sign in first");
        return {
          local,
          sports: await all(
            "select id,name from sports where active order by display_order,name",
          ),
          settings: await one("select brand from settings"),
        };
      }
      if (action === "identity.confirm") {
        check(me.role === "player");
        await createPrimary(q, me.id, z.uuid().parse(d.sport), check);
        return {};
      }
      const { active_identity, session_id, ...account } = me;
      const execute = () =>
        operate(q, account, action, d, check, { active_identity, session_id });
      if (
        !requestId ||
        ![
          "join",
          "wait",
          "leave",
          "refund",
          "paid",
          "cancel",
          "score",
          "finish",
          "correct",
          "appeal.open",
          "appeal.uphold",
          "competition.advance",
          "ranking.verify",
          "ranking.withdraw",
        ].includes(action)
      )
        return execute();
      const key = z.uuid().parse(requestId);
      const fingerprint = digest(
        JSON.stringify([account.role, account.venue, active_identity, d]),
      );
      const inserted = await one(
        "insert into command_receipts(actor,action,request_id,fingerprint) values($1,$2,$3,$4) on conflict do nothing returning request_id",
        account.id,
        action,
        key,
        fingerprint,
      );
      if (!inserted) {
        const prior = await one(
          "select fingerprint,response from command_receipts where actor=$1 and action=$2 and request_id=$3",
          account.id,
          action,
          key,
        );
        check(
          prior?.fingerprint === fingerprint,
          "Request changed. Reload before trying again.",
        );
        return prior.response;
      }
      const response = await execute();
      await all(
        "update command_receipts set response=$4 where actor=$1 and action=$2 and request_id=$3",
        account.id,
        action,
        key,
        JSON.stringify(response),
      );
      return response;
    });
    res.json(result);
  } catch (e) {
    if (!e.safe && !e.issues)
      console.error(e.code || e.name, e.stack?.split("\n")[1]);
    res.status(400).json({
      error: e.safe
        ? e.message
        : e.code === "23505"
          ? "Already registered or duplicate entry"
          : e.issues?.[0]?.message || "Check your entries and try again",
    });
  }
});
const listener = app.listen(port, local ? "127.0.0.1" : "0.0.0.0", () =>
  console.log("Playra listening on " + port),
);

for (const sig of ["SIGINT", "SIGTERM"])
  process.once(sig, () =>
    listener.close(async () => {
      await closeDatabase();
      process.exit(0);
    }),
  );
