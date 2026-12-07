/**
 * Takes mobile screenshots of the built app (run `npm run build` first).
 *
 *   npm run screenshots                  the gallery into docs/screenshots, plus overview.png and
 *                                        overview-zh.png (the same screens in Chinese)
 *   node scripts/screenshots.mjs --all   also the dark, Chinese, small-phone and tablet checks
 *   node scripts/screenshots.mjs home    only the named shots
 *   node scripts/screenshots.mjs --out /some/dir
 *
 * It serves `dist/` itself, drives the system Chrome through puppeteer-core
 * (set CHROME_PATH if it is not at a common location), seeds localStorage with
 * demo data, and pins the clock and time zone so the images are reproducible.
 */
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { PINNED_NOW, lockRecord, seedEntries, storedData } from './seed.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const dist = join(root, 'dist');

const args = process.argv.slice(2);
const outFlag = args.indexOf('--out');
const outDir = resolve(outFlag >= 0 ? (args[outFlag + 1] ?? '') : join(root, 'docs/screenshots'));
const wanted = args.filter((arg, index) => !arg.startsWith('--') && index !== outFlag + 1);
const includeChecks = args.includes('--all');

if (!existsSync(join(dist, 'index.html'))) {
  console.error('dist/ is missing. Run `npm run build` first.');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
// The Chinese screens only exist to build overview-zh.png, so they are kept out of docs/.
const scratchDir = mkdtempSync(join(tmpdir(), 'love-logs-shots-'));

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = CHROME_CANDIDATES.find((path) => existsSync(path));
if (!executablePath) {
  console.error('No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary.');
  process.exit(1);
}

// ── shots ───────────────────────────────────────────────────────────────────

const entries = seedEntries();
const entriesZh = seedEntries('zh-CN');
const ZH = { language: 'zh-CN' };
const DARK = { theme: 'dark' };

/**
 * name: file name; hash: where to go; settings/entries: what to seed;
 * width/height: viewport (default 393×852, an iPhone 15); fullPage: capture the whole scroll;
 * act: runs after load, e.g. to open a sheet; check: a verification shot (other theme, language
 * or screen size) that is only taken with `--all` or by name; scratch: written to a temporary
 * folder instead of docs/, for the contact sheet only.
 */
const SHOTS = [
  { name: 'home', hash: '#/' },
  { name: 'timeline', hash: '#/timeline' },
  { name: 'insights', hash: '#/insights', fullPage: true },
  { name: 'insights-top', hash: '#/insights' },
  { name: 'detail', hash: '#/entry/seed-006' },
  { name: 'editor', hash: '#/entry/new?mood=tender', fullPage: true },
  { name: 'editor-top', hash: '#/entry/new?mood=tender' },
  { name: 'settings', hash: '#/settings', fullPage: true },
  {
    name: 'sheet',
    hash: '#/timeline',
    act: async (page) => {
      await page.click('article button[aria-label="Entry Actions"]');
    },
  },
  { name: 'lock', hash: '#/', settings: { lock: lockRecord('1234') } },
  { name: 'home-empty', hash: '#/', entries: [] },
  { name: 'home-dark', hash: '#/', settings: DARK },
  { name: 'timeline-dark', hash: '#/timeline', settings: DARK, check: true },
  { name: 'insights-dark', hash: '#/insights', settings: DARK, fullPage: true, check: true },
  { name: 'detail-dark', hash: '#/entry/seed-006', settings: DARK, check: true },
  { name: 'timeline-zh', hash: '#/timeline', settings: ZH, entries: entriesZh, check: true },
  { name: 'insights-zh', hash: '#/insights', settings: ZH, entries: entriesZh, fullPage: true, check: true },
  { name: 'home-375', hash: '#/', width: 375, height: 667, check: true },
  { name: 'home-430', hash: '#/', width: 430, height: 932, check: true },
  { name: 'insights-375', hash: '#/insights', width: 375, height: 667, fullPage: true, check: true },
  { name: 'home-ipad', hash: '#/', width: 768, height: 1024, check: true },
  { name: 'detail-ipad', hash: '#/entry/seed-006', width: 768, height: 1024, check: true },

  // The same key screens in Simplified Chinese, with a journal written in Chinese.
  ...[
    { name: 'home', hash: '#/' },
    { name: 'timeline', hash: '#/timeline' },
    { name: 'detail', hash: '#/entry/seed-006' },
    {
      name: 'sheet',
      hash: '#/timeline',
      act: async (page) => {
        await page.click('article button[aria-label="记录操作"]');
      },
    },
    { name: 'insights-top', hash: '#/insights' },
    { name: 'editor-top', hash: '#/entry/new?mood=tender' },
    { name: 'lock', hash: '#/', settings: { lock: lockRecord('1234') } },
    { name: 'home-dark', hash: '#/', settings: DARK },
  ].map((shot) => ({
    ...shot,
    name: `zh-${shot.name}`,
    settings: { ...ZH, ...shot.settings },
    entries: entriesZh,
    scratch: true,
  })),
];

// ── a tiny static server for dist/ and the screenshots folder ───────────────

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
};

/** Where the images the contact sheets show are served from. */
const MOUNTS = { '/__shots/': outDir, '/__scratch/': scratchDir };

function serve(request, response) {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const mount = Object.keys(MOUNTS).find((prefix) => url.pathname.startsWith(prefix));
  const base = mount ? MOUNTS[mount] : dist;
  const relative = normalize(decodeURIComponent(mount ? url.pathname.slice(mount.length) : url.pathname));
  let file = join(base, relative);
  if (!file.startsWith(base)) {
    response.writeHead(403).end();
    return;
  }
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) {
    response.writeHead(404).end('not found');
    return;
  }
  response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
  createReadStream(file).pipe(response);
}

const server = http.createServer(serve);
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const origin = `http://127.0.0.1:${server.address().port}`;

// ── drive Chrome ────────────────────────────────────────────────────────────

/** Freezes "now" while letting time pass, so timers and animations still run. */
function pinClock(fixed) {
  const RealDate = Date;
  const startedAt = RealDate.now();
  const now = () => fixed + (RealDate.now() - startedAt);
  class PinnedDate extends RealDate {
    constructor(...params) {
      if (params.length === 0) super(now());
      else super(...params);
    }
    static now() {
      return now();
    }
  }
  window.Date = PinnedDate;
}

/**
 * Runs in the page: what makes the document wider than the viewport, ignoring
 * anything inside a container that scrolls or clips on purpose.
 */
function findHorizontalOverflow() {
  const clientWidth = document.documentElement.clientWidth;
  const offenders = [];
  for (const element of document.body.querySelectorAll('*')) {
    const rect = element.getBoundingClientRect();
    if (rect.width === 0 || rect.right <= clientWidth + 0.5) continue;
    let clipped = false;
    for (let up = element.parentElement; up && up !== document.body; up = up.parentElement) {
      if (/auto|scroll|hidden|clip/.test(getComputedStyle(up).overflowX)) {
        clipped = true;
        break;
      }
    }
    if (!clipped) {
      const name = String(element.className).split(' ')[0];
      offenders.push(`${element.tagName.toLowerCase()}${name ? `.${name}` : ''} -> ${Math.round(rect.right)}`);
    }
  }
  return { scrollWidth: document.documentElement.scrollWidth, clientWidth, offenders: offenders.slice(0, 8) };
}

const browser = await puppeteer.launch({
  executablePath,
  headless: true,
  args: ['--no-sandbox', '--hide-scrollbars'],
  env: { ...process.env, TZ: 'UTC' },
});

async function shoot(shot) {
  const width = shot.width ?? 393;
  const height = shot.height ?? 852;
  const context = await browser.createBrowserContext();
  try {
    const page = await context.newPage();
    await page.setBypassServiceWorker(true);
    await page.setViewport({ width, height, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
    await page.evaluateOnNewDocument(pinClock, PINNED_NOW.getTime());
    await page.evaluateOnNewDocument((blob) => {
      if (!localStorage.getItem('love-logs:v1')) localStorage.setItem('love-logs:v1', blob);
    }, storedData({ entries: shot.entries ?? entries, settings: shot.settings }));
    await page.goto(`${origin}/${shot.hash}`, { waitUntil: 'networkidle0' });
    await page.waitForSelector('main, [role="dialog"]');
    if (shot.act) await shot.act(page);
    // Let the entrance animations (staggered up to ~0.7s) and bar growth finish.
    await new Promise((done) => setTimeout(done, 1100));

    const overflow = await page.evaluate(findHorizontalOverflow);
    if (overflow.scrollWidth > overflow.clientWidth) {
      console.warn(`! ${shot.name}: the page scrolls sideways (${overflow.scrollWidth} > ${overflow.clientWidth})`, overflow.offenders);
    }

    if (shot.fullPage) {
      // Grow the viewport to the whole scroll height, so the fixed tab bar sits at the bottom.
      const full = await page.evaluate(() => document.documentElement.scrollHeight);
      if (full > height) {
        await page.setViewport({ width, height: full, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
        await new Promise((done) => setTimeout(done, 400));
      }
    }
    // Scratch shots are kept only when asked for by name; otherwise they feed the contact sheet and go.
    const keepInScratch = shot.scratch && wanted.length === 0;
    const path = join(keepInScratch ? scratchDir : outDir, `${shot.name}.png`);
    await page.screenshot({ path });
    console.log(`wrote ${keepInScratch ? '(scratch) ' : ''}${shot.name}.png`);
  } finally {
    await context.close();
  }
}

/** Lays screenshots out in a grid on a pearl ground: `cells` are [image path on the server, caption]. */
async function contactSheet(fileName, cells) {
  const page = await browser.newPage();
  try {
    await page.setViewport({ width: 1760, height: 1900, deviceScaleFactor: 1 });
    const figures = cells
      .map(([image, label]) => `<figure><img src="${origin}/${image}.png" alt="${label}"><figcaption>${label}</figcaption></figure>`)
      .join('');
    await page.setContent(`<!doctype html>
      <style>
        body { margin: 0; padding: 48px; background: #EBE8F0; font: 600 22px -apple-system, 'SF Pro Text', 'Helvetica Neue', 'PingFang SC', 'Noto Sans CJK SC', Arial, sans-serif; color: #47465E; }
        main { display: grid; grid-template-columns: repeat(4, 1fr); gap: 44px 40px; }
        figure { margin: 0; display: grid; gap: 14px; justify-items: center; }
        img { width: 100%; height: auto; border-radius: 34px; box-shadow: 0 18px 54px rgba(58, 46, 92, 0.18); }
        figcaption { letter-spacing: 0.2px; }
      </style><main>${figures}</main>`);
    await page.waitForNetworkIdle();
    const height = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewport({ width: 1760, height, deviceScaleFactor: 1 });
    await page.screenshot({ path: join(outDir, fileName), fullPage: true });
    console.log(`wrote ${fileName}`);
  } finally {
    await page.close();
  }
}

try {
  const selected = SHOTS.filter((shot) =>
    wanted.length > 0 ? wanted.includes(shot.name) : includeChecks || !shot.check,
  );
  for (const shot of selected) await shoot(shot);

  // Contact sheets of the key screens, for the README and the pull request.
  if (wanted.length === 0) {
    await contactSheet('overview.png', [
      ['home', 'Home'],
      ['timeline', 'Timeline'],
      ['detail', 'Entry'],
      ['sheet', 'Sheet'],
      ['insights-top', 'Insights'],
      ['editor-top', 'New Entry'],
      ['lock', 'App Lock'],
      ['home-dark', 'Dark'],
    ].map(([file, label]) => [`__shots/${file}`, label]));
    await contactSheet('overview-zh.png', [
      ['home', '首页'],
      ['timeline', '时间线'],
      ['detail', '记录'],
      ['sheet', '操作'],
      ['insights-top', '洞察'],
      ['editor-top', '新记录'],
      ['lock', '应用锁'],
      ['home-dark', '深色'],
    ].map(([file, label]) => [`__scratch/zh-${file}`, label]));
  }
} finally {
  await browser.close();
  server.close();
  rmSync(scratchDir, { recursive: true, force: true });
}
