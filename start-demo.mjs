import { existsSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";

const file = new URL("./data/neon.dpapi", import.meta.url);
if (
  !process.env.DATABASE_URL &&
  !process.env.DATA_DIR &&
  !["test", "production"].includes(process.env.NODE_ENV) &&
  existsSync(file)
) {
  const connection = execFileSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "Add-Type -AssemblyName System.Security;[Text.Encoding]::UTF8.GetString([Security.Cryptography.ProtectedData]::Unprotect([Convert]::FromBase64String([Console]::In.ReadToEnd()),$null,[Security.Cryptography.DataProtectionScope]::CurrentUser))",
    ],
    {
      input: readFileSync(file),
      encoding: "utf8",
      stdio: ["pipe", "pipe", "ignore"],
      windowsHide: true,
    },
  ).trim();
  if (!connection.startsWith("postgresql://"))
    throw Error("Invalid shared demo configuration");
  process.env.DATABASE_URL = connection;
  process.env.PLAYRA_DESKTOP = "1";
}
await import("./server.mjs");
