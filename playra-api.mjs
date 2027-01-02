import express from "express";
import { z } from "zod";
import {
  createPrimary,
  transaction,
  desktop,
  local,
  hash,
  verifyPassword,
  digest,
  secret,
} from "./db.mjs";
import { operate } from "./engine.mjs";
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
app.use(express.json({ limit: "450kb" }));
const attempts = new Map();
let resetAt = 0;
const check = (v, m = "Access denied") => {
  if (!v) throw Object.assign(Error(m), { safe: true });
};
app.post("/api", async (req, res) => {
  res.set("Cache-Control", "no-store");
  try {
    check(req.is("application/json"));
    const origin = req.headers.origin;
    const allowed = [process.env.ORIGIN?.replace(/\/+$/, "")];
    if (process.env.VERCEL) {
      for (const host of [
        process.env.VERCEL_URL,
        process.env.VERCEL_PROJECT_PRODUCTION_URL,
        process.env.VERCEL_BRANCH_URL,
      ]) {
        if (host && req.headers.host === host) allowed.push("https://" + host);
      }
    } else if (local || desktop) {
      allowed.push("http://localhost:" + port, "http://127.0.0.1:" + port);
    } else if (!process.env.ORIGIN) allowed.push("http://localhost:" + port);
    if (origin && !allowed.includes(origin))
      return res.status(403).json({
        error: "This site address is not configured for Playra. Check ORIGIN.",
      });
    const { action, requestId, ...d } = req.body;
    const token = digest(
      req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]+)/)?.[1] || "",
    );
    const result = await transaction(async (q) => {
      const { one, all, save } = q;
      if (q.sharedDemo && action === "state") {
        const now = Date.now();
        const start =
          Math.floor((now + 14400000) / 86400000) * 86400000 - 14400000;
        if (
          !(await one(
            "select 1 from schema_migrations where version=$1",
            "friendly-demo-" + start,
          )) &&
          (await one("select pg_try_advisory_xact_lock(8275321) as acquired"))
            .acquired
        ) {
          const { fillDemoSchedule, seedAttendance, fillCompetitiveSchedule } =
            await import("./friendlies.mjs");
          const games = await fillDemoSchedule(q, now);
          if (games) {
            await seedAttendance(q, games);
            await fillCompetitiveSchedule(q, now);
          }
        }
      }
      if (["register", "login", "forgot", "reset"].includes(action)) {
        if (Date.now() >= resetAt) {
          attempts.clear();
          resetAt = Date.now() + 60000;
        }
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
          secure: !local && !desktop,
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
    if (!e.safe && !e.issues && req.body?.action === "state")
      return res.status(503).json({
        error:
          e.code === "42P01"
            ? "A required Playra table is missing. Check the database branch and schema setup for this deployment."
            : "Playra could not load its database. Check the connection and migrations.",
      });
    res.status(400).json({
      error: e.safe
        ? e.message
        : e.code === "23505"
          ? "Already registered or duplicate entry"
          : e.issues?.[0]?.message || "Check your entries and try again",
    });
  }
});

export default app;
