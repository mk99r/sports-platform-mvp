export default {
  testMatch: "**/flows.spec.mjs",
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:4188",
    channel: process.env.BROWSER_CHANNEL || "msedge",
    actionTimeout: 6000,
  },
  webServer: {
    command: "node server.mjs",
    url: "http://127.0.0.1:4188",
    env: { PORT: "4188", DATA_DIR: "memory://", DATABASE_URL: "", NODE_ENV: "test", ORIGIN: "" },
    timeout: 90000,
  },
};
