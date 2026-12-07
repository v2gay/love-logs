/**
 * Guards the design-token discipline: DESIGN.md -> src/design/tokens.css is the
 * only place that holds a colour, shadow geometry, radius, type spec or motion
 * timing; everything else refers to it by name.
 *
 *   npm run check:tokens
 *
 * Fails when
 *   - a colour literal (hex, rgb(), hsl(), oklch(), a colour name) appears in
 *     a CSS file other than tokens.css, in TS/TSX source, or in index.html
 *   - a CSS rule sets a radius, shadow, font, letter-spacing, motion timing or
 *     z-index with a literal where a token exists
 *   - `var(--x)` names a custom property that is defined nowhere
 *   - a dark, zh or breakpoint override targets a token the base :root lacks
 *   - the theme-color meta or the colours of any web manifest differ from `--ground`
 *   - icon.svg uses a hex value that is not in tokens.css
 * and only warns about tokens that nothing uses.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const TOKENS = 'src/design/tokens.css';

const problems = [];
const warnings = [];
const fail = (file, line, message) => problems.push(`${file}:${line}  ${message}`);

// ── reading ─────────────────────────────────────────────────────────────────

function walk(dir, found = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, found);
    else found.push(relative(root, path));
  }
  return found;
}

const read = (file) => readFileSync(join(root, file), 'utf8');
const blank = (text) => text.replace(/[^\n]/g, ' ');
const lineAt = (text, index) => text.slice(0, index).split('\n').length;

/** Comments become spaces, so line numbers and offsets survive. */
const stripCss = (text) => text.replace(/\/\*[\s\S]*?\*\//g, blank);
const stripScript = (text) =>
  text.replace(/\/\*[\s\S]*?\*\//g, blank).replace(/(^|[^:'"`])\/\/[^\n]*/g, (all, lead) => lead + blank(all.slice(lead.length)));

const sources = walk(join(root, 'src'));
const cssFiles = sources.filter((file) => extname(file) === '.css');
const scriptFiles = sources.filter((file) => /\.(ts|tsx)$/.test(file) && !/\.test\.tsx?$/.test(file));

// ── colour literals ─────────────────────────────────────────────────────────

const COLOR_FUNCTION = /\b(?:rgb|rgba|hsl|hsla|hwb|lab|lch|oklab|oklch|color)\(/i;
const HEX = /#[0-9a-f]{3,8}\b/i;
const COLOR_NAMES = new Set(
  (
    'white black red green blue yellow orange purple pink gray grey silver gold navy teal cyan magenta brown lime ' +
    'maroon olive aqua fuchsia coral salmon violet indigo ivory beige lavender crimson tan khaki plum orchid ' +
    'turquoise azure snow linen'
  ).split(' '),
);
const COLOR_PROPERTIES = /^(?:color|background(?:-color)?|border(?:-[a-z]+)*-color|border(?:-[a-z]+)?|outline(?:-color)?|box-shadow|text-shadow|fill|stroke|caret-color|accent-color)$/;

// ── CSS rules ───────────────────────────────────────────────────────────────

const VAR_WITH_FALLBACK = /var\(\s*--[\w-]+\s*,[^)]*\)/g;
const VAR_PLAIN = /var\(\s*--[\w-]+\s*\)/g;
const TIME = /(?<![\w.-])(\d*\.?\d+)(m?s)\b/g;

/** A literal time is fine only when it is effectively zero (the reduced-motion reset). */
function hasLiteralTime(value) {
  return [...value.matchAll(TIME)].some(([, amount, unit]) => Number(amount) * (unit === 's' ? 1000 : 1) > 1);
}

function splitTopLevel(value) {
  const parts = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
    } else current += char;
  }
  parts.push(current.trim());
  return parts;
}

function checkDeclaration(file, line, property, rawValue) {
  const value = rawValue.replace(/!important/g, '').replace(/\s+/g, ' ').trim();
  const bare = value.replace(VAR_WITH_FALLBACK, 'VAR').replace(VAR_PLAIN, 'VAR');
  if (property.startsWith('--')) return;

  if (COLOR_FUNCTION.test(bare) || HEX.test(bare)) {
    fail(file, line, `${property}: colour literal "${value}" - add a token to ${TOKENS} and use var(--…)`);
  } else if (COLOR_PROPERTIES.test(property)) {
    const word = bare
      .replace(/url\([^)]*\)/g, '')
      .split(/[^a-z-]+/i)
      .find((candidate) => COLOR_NAMES.has(candidate.toLowerCase()));
    if (word) fail(file, line, `${property}: colour name "${word}" - use a token`);
  }

  if (/^border(?:-(?:top|bottom)-(?:left|right)|-(?:start|end)-(?:start|end))?-radius$/.test(property)) {
    if (!bare.includes('VAR') && !/^(?:(?:0|50%|inherit|unset)\s*)+$/.test(bare)) {
      fail(file, line, `${property}: literal radius "${value}" - use a --r-* token (or 0 / 50%)`);
    }
  }

  if (property === 'box-shadow') {
    for (const part of splitTopLevel(bare)) {
      const allowed = /^(?:none|inherit|initial|unset|VAR)$/.test(part) || /^(?:inset )?0 0 0 [\d.]+px VAR$/.test(part);
      if (!allowed) fail(file, line, `box-shadow: "${part}" - use a --shadow-* token or a ring in a token colour`);
    }
  }

  if (property === 'font') {
    if (!/^(?:VAR|inherit)$/.test(bare)) fail(file, line, `font: "${value}" - use a --type-* token`);
  } else if (/^(?:font-family|font-size|font-weight|line-height)$/.test(property)) {
    if (!/^(?:VAR|inherit|normal|0|1)$/.test(bare)) fail(file, line, `${property}: "${value}" - use a --type-* token`);
  } else if (property === 'letter-spacing') {
    if (!/^(?:VAR|inherit|normal|0)$/.test(bare)) fail(file, line, `letter-spacing: "${value}" - use a --tracking-* token`);
  }

  if (/^(?:transition|animation)(?:-(?:duration|delay|timing-function))?$/.test(property)) {
    if (hasLiteralTime(bare)) fail(file, line, `${property}: literal time in "${value}" - use a --dur-* or --stagger-* token`);
    if (/cubic-bezier\(|steps\(/.test(bare)) fail(file, line, `${property}: literal easing in "${value}" - use an --ease-* token`);
  }

  if (property === 'z-index') {
    const number = Number(bare);
    if (bare !== 'VAR' && !(Number.isInteger(number) && number >= -1 && number <= 3)) {
      fail(file, line, `z-index: "${value}" - global layers are --z-* tokens; local stacking stays within -1..3`);
    }
  }
}

function checkCss(file) {
  const text = stripCss(read(file));
  for (const match of text.matchAll(/([\w-]+)\s*:\s*([^;{}]+?)\s*(?:;|(?=}))/g)) {
    checkDeclaration(file, lineAt(text, match.index), match[1], match[2]);
  }
}

for (const file of cssFiles) if (file !== TOKENS) checkCss(file);

// ── colour literals in scripts and the page shell ───────────────────────────

for (const file of scriptFiles) {
  const text = stripScript(read(file));
  for (const match of text.matchAll(new RegExp(`${HEX.source}|${COLOR_FUNCTION.source}`, 'gi'))) {
    fail(file, lineAt(text, match.index), `colour literal "${match[0]}" - read it from a token instead`);
  }
}

const indexHtml = read('index.html');
const themeColor = /<meta\s+name="theme-color"\s+content="([^"]*)"/.exec(indexHtml)?.[1];
for (const match of indexHtml.replace(/<meta\s+name="theme-color"[^>]*>/, (all) => blank(all)).matchAll(new RegExp(HEX.source, 'gi'))) {
  fail('index.html', lineAt(indexHtml, match.index), `colour literal "${match[0]}" - only the theme-color meta may carry one`);
}

// ── custom properties: defined, used, overridden ────────────────────────────

const tokensText = stripCss(read(TOKENS));
const NAME_DEFINITION = /(--[\w-]+)\s*:/g;

const defined = new Set();
const tokenNames = new Set();
for (const match of tokensText.matchAll(NAME_DEFINITION)) {
  defined.add(match[1]);
  tokenNames.add(match[1]);
}
for (const file of cssFiles.filter((name) => name !== TOKENS)) {
  for (const match of stripCss(read(file)).matchAll(NAME_DEFINITION)) defined.add(match[1]);
}
for (const file of scriptFiles) {
  const text = stripScript(read(file));
  for (const match of text.matchAll(/['"](--[\w-]+)['"]\s*:/g)) defined.add(match[1]);
  for (const match of text.matchAll(/setProperty\(\s*['"](--[\w-]+)/g)) defined.add(match[1]);
}

const used = new Set();
const usedPrefixes = new Set();
for (const file of [...cssFiles, ...scriptFiles]) {
  const text = /\.css$/.test(file) ? stripCss(read(file)) : stripScript(read(file));
  for (const match of text.matchAll(/var\(\s*(--[\w-]*)(\$\{)?/g)) {
    const [, name, dynamic] = match;
    if (dynamic) {
      usedPrefixes.add(name);
      if (![...defined].some((known) => known.startsWith(name))) {
        fail(file, lineAt(text, match.index), `var(${name}\${…}) matches no token`);
      }
    } else {
      used.add(name);
      if (!defined.has(name)) fail(file, lineAt(text, match.index), `var(${name}) is not defined in ${TOKENS} or locally`);
    }
  }
}

// Every override (dark theme, zh type, small and large screens) must have a base value to override.
function baseBlock(text) {
  const open = text.search(/:root\s*\{/);
  let depth = 0;
  for (let index = text.indexOf('{', open); index < text.length; index += 1) {
    if (text[index] === '{') depth += 1;
    if (text[index] === '}' && --depth === 0) return { start: open, end: index };
  }
  return { start: open, end: text.length };
}
const base = baseBlock(tokensText);
const baseNames = new Set([...tokensText.slice(base.start, base.end).matchAll(NAME_DEFINITION)].map((match) => match[1]));
for (const match of tokensText.matchAll(NAME_DEFINITION)) {
  if (match.index > base.end && !baseNames.has(match[1])) {
    fail(TOKENS, lineAt(tokensText, match.index), `${match[1]} is overridden below but has no base value in the first :root`);
  }
}

// A token whose line says "reserved" mirrors the spec but has no screen using it yet.
const reserved = new Set(
  [...read(TOKENS).matchAll(/(--[\w-]+)\s*:[^;\n]*;[^\n]*\/\*\s*reserved/g)].map((match) => match[1]),
);
for (const name of tokenNames) {
  const isUsed = used.has(name) || reserved.has(name) || [...usedPrefixes].some((prefix) => name.startsWith(prefix));
  if (!isUsed) warnings.push(`${TOKENS}: ${name} is not used anywhere`);
}

// ── the page shell and PWA assets agree with the tokens ─────────────────────

const ground = /--ground\s*:\s*(#[0-9a-f]{6})/i.exec(tokensText.slice(base.start, base.end))?.[1];
const sameColor = (left, right) => left?.toLowerCase() === right?.toLowerCase();
if (!ground) fail(TOKENS, 1, 'the base :root has no --ground');
else {
  if (!sameColor(themeColor, ground)) fail('index.html', 1, `theme-color is ${themeColor}, --ground is ${ground}`);
  // One manifest per language, so the installed app is named in the person's language.
  for (const name of readdirSync(join(root, 'public')).filter((file) => file.endsWith('.webmanifest'))) {
    const manifest = JSON.parse(read(`public/${name}`));
    for (const key of ['background_color', 'theme_color']) {
      if (!sameColor(manifest[key], ground)) fail(`public/${name}`, 1, `${key} is ${manifest[key]}, --ground is ${ground}`);
    }
  }
}

const tokenHexes = new Set([...tokensText.matchAll(new RegExp(HEX.source, 'gi'))].map((match) => match[0].toUpperCase()));
const icon = read('public/icon.svg');
for (const match of icon.matchAll(new RegExp(HEX.source, 'gi'))) {
  if (!tokenHexes.has(match[0].toUpperCase())) {
    fail('public/icon.svg', lineAt(icon, match.index), `${match[0]} is not a colour in ${TOKENS}`);
  }
}

// ── report ──────────────────────────────────────────────────────────────────

for (const warning of warnings) console.warn(`warn  ${warning}`);
if (problems.length > 0) {
  for (const problem of problems) console.error(`error ${problem}`);
  console.error(`\n${problems.length} design-token problem${problems.length === 1 ? '' : 's'}.`);
  process.exit(1);
}
console.log(
  `design tokens ok: ${tokenNames.size} tokens, ${cssFiles.length} stylesheets and ${scriptFiles.length} scripts checked` +
    (warnings.length > 0 ? `, ${warnings.length} unused` : ''),
);
