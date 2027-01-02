import { useState, useEffect, useRef, useCallback } from "react";
async function api(action, data) {
  const retryable = [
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
  ].includes(action);
  const requestId = retryable ? crypto.randomUUID() : undefined;
  const send = () =>
    fetch("/api", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...data, action, requestId }),
    });
  const res = await send().catch((error) => {
    if (retryable) return send();
    throw error;
  });
  const json = await res.json().catch(() => null);
  if (
    !json ||
    typeof json !== "object" ||
    (!res.ok && typeof json.error !== "string")
  ) {
    const error =
      res.status === 401 || res.status === 403
        ? "Deployment access denied. Sign in to Vercel and retry."
        : "Playra API unavailable (HTTP " +
          res.status +
          "). Check the /api deployment.";
    throw Object.assign(Error(error), { rejected: action === "state" });
  }
  if (!res.ok) throw Object.assign(Error(json.error), { rejected: true });
  return json;
}

export function useSession() {
  const [db, set] = useState(),
    [msg, M] = useState(""),
    [busy, B] = useState(false),
    pending = useRef(false),
    revision = useRef(0);
  const refresh = useCallback(async () => {
    if (pending.current || document.hidden) return;
    const request = ++revision.current;
    try {
      const next = await api("state");
      if (request === revision.current) set(next);
    } catch {
      // Keep the existing view during transient connection loss.
    }
  }, []);
  async function run(action, data = {}, after, notice = "") {
    if (pending.current) return;
    pending.current = true;
    revision.current++;
    B(true);
    M("");
    try {
      const result =
        action === "state"
          ? {}
          : await api(action, {
              ...data,
              expectedIdentity: db?.me?.identity?.id,
            });
      const next = await api("state");
      set(next);
      if (result.failed) {
        M("Test payment failed. No spot reserved.");
        return;
      }
      after?.(result, next);
      M(notice);
    } catch (e) {
      if (action !== "state") {
        try {
          set(await api("state"));
        } catch {}
      }
      M(
        e.rejected
          ? e.message
          : action === "state"
            ? "Connection lost. Retry to refresh."
            : "Could not confirm the update. Check your records before retrying.",
      );
    } finally {
      pending.current = false;
      B(false);
    }
  }
  useEffect(() => {
    run("state");
  }, []);
  return { db, msg, M, busy, run, refresh };
}
