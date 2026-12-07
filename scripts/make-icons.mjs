/**
 * Renders `public/icon.svg` into the PNG icons the manifest and iOS need.
 * Run `npm run icons` after changing the SVG. Uses the system Chrome through
 * puppeteer-core (set CHROME_PATH if it is not at a common location).
 *
 * - icon-192.png / icon-512.png: the rounded icon, for browsers and installs
 * - icon-maskable-512.png: full-bleed with the mark inside the 80% safe zone
 * - apple-touch-icon.png: full-bleed 180px; iOS rounds the corners itself
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const publicDir = new URL('../public/', import.meta.url);
const source = readFileSync(new URL('icon.svg', publicDir), 'utf8');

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

/** Drops the rounded corners so the icon fills its square. */
const fullBleed = (svg) => svg.replace(/rx="\d+"/, 'rx="0"');
/** Shrinks the mark to 72% of the canvas, comfortably inside a maskable icon's safe zone. */
const insideSafeZone = (svg) =>
  svg.replace('<g id="mark">', '<g id="mark" transform="translate(256 256) scale(0.72) translate(-256 -256)">');

const variants = [
  { file: 'icon-192.png', size: 192, svg: source },
  { file: 'icon-512.png', size: 512, svg: source },
  { file: 'icon-maskable-512.png', size: 512, svg: insideSafeZone(fullBleed(source)) },
  { file: 'apple-touch-icon.png', size: 180, svg: fullBleed(source) },
];

const browser = await puppeteer.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
try {
  const page = await browser.newPage();
  for (const { file, size, svg } of variants) {
    await page.setViewport({ width: size, height: size, deviceScaleFactor: 1 });
    await page.setContent(
      `<!doctype html><style>html,body{margin:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
    );
    const png = await page.screenshot({ type: 'png', omitBackground: true });
    writeFileSync(new URL(file, publicDir), png);
    console.log(`wrote ${fileURLToPath(new URL(file, publicDir))} (${size}px)`);
  }
} finally {
  await browser.close();
}
