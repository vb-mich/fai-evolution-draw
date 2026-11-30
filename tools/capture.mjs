#!/usr/bin/env node
/* Frame-exact capture of the draw page to a PNG sequence, optionally muxed to MP4 with ffmpeg.
   The page runs in capture mode: the clock only advances when we tell it to, so no frame is ever dropped.

   Setup (once):   cd tools && npm install
   Serve the page: python tools/serve.py 8765
   Capture:        node tools/capture.mjs --url "http://127.0.0.1:8765/game/index.html?style=D&n=110&ora=10:04&fai2=30&fai3=586&fai4=0687&fai5=35900&fai6=150227&seed=1" --fps 60 --out out/draw110
   Options:        --browser <path to chrome/msedge.exe>  --ffmpeg <path to ffmpeg>  --tail 1 (extra seconds after the end)  --no-mp4
                   --jpeg (fast lossy frames, ~5x quicker)  --start <s> --frames <n> (partial test)
*/
import puppeteer from 'puppeteer-core';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).map((a, i, arr) => a.startsWith('--') ? [a.slice(2), arr[i + 1] && !arr[i + 1].startsWith('--') ? arr[i + 1] : true] : []).filter(Boolean));
const url = args.url || 'http://127.0.0.1:8765/game/index.html';
const fps = +args.fps || 60;
const tail = args.tail != null ? +args.tail : 1;
const out = resolve(args.out || 'out/draw');
const candidates = [args.browser,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].filter(Boolean);
const executablePath = candidates.find((p) => existsSync(p));
if (!executablePath) { console.error('No Chrome/Edge found. Pass --browser <path>.'); process.exit(1); }

mkdirSync(out, { recursive: true });
const sep = url.includes('?') ? '&' : '?';
const pageUrl = `${url}${sep}mode=capture&fps=${fps}`;
console.log('browser :', executablePath);
console.log('url     :', pageUrl);
console.log('output  :', out);

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1920,1080'] });
const page = await browser.newPage();
await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
await page.goto(pageUrl, { waitUntil: 'load' });
await page.waitForFunction(() => window.__fai && window.__fai.ready, { timeout: 60000 });
const total = await page.evaluate(() => window.__fai.total);
const startFrame = Math.round((+args.start || 0) * fps);          // --start <seconds>
let frames = Math.ceil((total + tail) * fps) - startFrame;
if (args.frames) frames = Math.min(frames, +args.frames);         // --frames <count> (for quick tests)
console.log(`duration: ${total.toFixed(2)} s  -> ${frames} frames at ${fps} fps` + (startFrame ? ` from frame ${startFrame}` : ''));

const t0 = Date.now();
for (let i = 0; i < frames; i++) {
  await page.evaluate((f) => { window.__fai.clock.frame = f; window.__fai.render(); }, startFrame + i);
  // --jpeg: much faster per frame (lossy, quality 95); default PNG is lossless but ~1 s per frame
  const jpeg = !!args.jpeg;
  await page.screenshot({ path: `${out}/f${String(i).padStart(5, '0')}.${jpeg ? 'jpg' : 'png'}`, type: jpeg ? 'jpeg' : 'png',
    quality: jpeg ? 95 : undefined, optimizeForSpeed: true, clip: { x: 0, y: 0, width: 1920, height: 1080 } });
  if (i % fps === 0) process.stdout.write(`\r  ${i}/${frames} frames (${((Date.now() - t0) / 1000).toFixed(0)} s)   `);
}
process.stdout.write(`\r  ${frames}/${frames} frames done in ${((Date.now() - t0) / 1000).toFixed(0)} s\n`);
try { await browser.close(); } catch (e) { /* Windows sometimes refuses to delete the temp profile; frames are already on disk */ }

if (args['no-mp4']) process.exit(0);
const ffmpeg = args.ffmpeg || 'ffmpeg';
const mp4 = `${out}.mp4`;
const r = spawnSync(ffmpeg, ['-y', '-framerate', String(fps), '-i', `${out}/f%05d.${args.jpeg ? 'jpg' : 'png'}`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'slow', '-movflags', '+faststart', mp4], { stdio: 'inherit' });
if (r.error) console.log(`ffmpeg not found (${r.error.message}); PNG sequence left in ${out}. Pass --ffmpeg <path> to mux.`);
else if (r.status === 0) console.log('video   :', mp4);
