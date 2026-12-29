// Generate a silent original replay title card for testing the local video player.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
const browser = await chromium.launch({
  channel: process.env.BROWSER_CHANNEL || "msedge",
});
const page = await browser.newPage();
const bytes = await page.evaluate(async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  const stream = canvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType: "video/webm;codecs=vp8",
  });
  const chunks = [];
  recorder.ondataavailable = (e) => chunks.push(e.data);
  const finished = new Promise((resolve) => (recorder.onstop = resolve));
  recorder.start();
  for (let i = 0; i < 95; i++) {
    ctx.fillStyle = "#101d30";
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "#214cf4";
    for (let x = -300; x < 1400; x += 95) {
      ctx.save();
      ctx.translate(x + i * 2, 0);
      ctx.transform(1, 0, -0.4, 1, 0, 0);
      ctx.fillRect(0, 0, 38, 540);
      ctx.restore();
    }
    ctx.fillStyle = "#101d30";
    ctx.fillRect(0, 145, 960, 250);
    ctx.fillStyle = "#c6ff54";
    ctx.textAlign = "center";
    ctx.font = "bold 72px Arial";
    ctx.fillText("REPLAY DEMO", 480, 266);
    ctx.fillStyle = "#fff";
    ctx.font = "26px Arial";
    ctx.fillText("Sample video • No camera footage", 480, 322);
    ctx.fillStyle = "#c6ff54";
    ctx.fillRect(0, 390, (i * 960) / 94, 6);
    await new Promise((r) => setTimeout(r, 33));
  }
  recorder.stop();
  await finished;
  return [...new Uint8Array(await new Blob(chunks).arrayBuffer())];
});
mkdirSync("public", { recursive: true });
writeFileSync("public/sample.webm", Buffer.from(bytes));
await browser.close();
