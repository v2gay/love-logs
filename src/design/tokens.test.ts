import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { HUES, SWATCHES, isPastel } from './names';

/**
 * DESIGN.md is the spec; tokens.css is its implementation. These tests read both
 * and fail when a colour, radius, spacing step, type style, shadow or swatch in
 * the token file drifts from the document.
 */

const read = (file: string) => readFileSync(join(process.cwd(), file), 'utf8');
const designText = read('DESIGN.md');
const tokensText = read('src/design/tokens.css').replace(/\/\*[\s\S]*?\*\//g, '');

// ── DESIGN.md ───────────────────────────────────────────────────────────────

interface FrontMatter {
  colors: Record<string, string> & { light: Record<string, string>; dark: Record<string, string> };
  typography: Record<string, { fontSize: string; fontWeight: number; lineHeight: number; letterSpacing?: string }>;
  rounded: Record<string, string>;
  spacing: Record<string, string>;
}

const frontMatter = parse(/^---\n([\s\S]*?)\n---/.exec(designText)?.[1] ?? '') as FrontMatter;

// ── tokens.css ──────────────────────────────────────────────────────────────

/** The `--name: value` pairs inside the first block whose selector matches. */
function declarations(selector: RegExp): Map<string, string> {
  const start = tokensText.search(selector);
  if (start < 0) throw new Error(`No block matches ${selector}`);
  const open = tokensText.indexOf('{', start);
  let depth = 0;
  let end = open;
  for (; end < tokensText.length; end += 1) {
    if (tokensText[end] === '{') depth += 1;
    if (tokensText[end] === '}' && --depth === 0) break;
  }
  const found = new Map<string, string>();
  for (const [, name, value] of tokensText.slice(open + 1, end).matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
    found.set(name ?? '', (value ?? '').replace(/\s+/g, ' ').trim());
  }
  return found;
}

const light = declarations(/:root\s*\{/);
const dark = declarations(/:root\[data-theme='dark'\]\s*\{/);

const lower = (value: string | undefined) => value?.toLowerCase();
/** A token's value with one level of `var(--x)` resolved against the light theme. */
const resolved = (value: string | undefined) =>
  value?.replace(/var\((--[\w-]+)\)/g, (_, name: string) => light.get(name) ?? '');

describe('colours', () => {
  const accents: Array<[string, string]> = [
    ['primary', '--iris'],
    ['primary-top', '--iris-top'],
    ['primary-pale', '--iris-pale'],
    ['wash-top', '--wash-top'],
    ['wash-bottom', '--wash-bottom'],
    ['halo-pink', '--halo-pink'],
    ['halo-lilac', '--halo-lilac'],
    ['halo-ice', '--halo-ice'],
  ];
  it.each(accents)('%s is %s', (key, token) => {
    expect(lower(light.get(token))).toBe(lower(frontMatter.colors[key]));
  });

  it.each(Object.entries(frontMatter.colors.light))('light %s is --%s', (key, value) => {
    expect(lower(light.get(`--${key}`))).toBe(lower(value));
  });

  it.each(Object.entries(frontMatter.colors.dark))('dark %s is --%s', (key, value) => {
    expect(lower(dark.get(`--${key}`))).toBe(lower(value));
  });

  it('leaves iris and the wash unchanged in the dark theme (§2 Semantic)', () => {
    for (const token of ['--iris', '--iris-top', '--iris-pale', '--wash-top', '--wash-bottom']) {
      expect(dark.has(token), `${token} should not be overridden`).toBe(false);
    }
  });

  it('only overrides tokens that exist in the light theme', () => {
    for (const token of dark.keys()) expect(light.has(token), token).toBe(true);
  });
});

describe('shape and spacing', () => {
  it.each(Object.entries(frontMatter.rounded))('radius %s', (key, value) => {
    expect(light.get(`--r-${key}`)).toBe(value);
  });

  it.each(Object.entries(frontMatter.spacing))('spacing %s', (key, value) => {
    expect(light.get(`--${key}`)).toBe(value);
  });
});

describe('typography', () => {
  const roles: Array<[string, string, string?]> = [
    ['hero-figure', '--type-hero', '--tracking-hero'],
    ['screen-title', '--type-title', '--tracking-title'],
    ['side-figure', '--type-side-figure'],
    ['card-title', '--type-item-title'],
    ['body', '--type-card-body'],
    ['note', '--type-note'],
  ];
  it.each(roles)('%s is %s', (role, token, tracking) => {
    const spec = frontMatter.typography[role];
    const match = /^(\d+) ([\d.]+)px\/([\d.]+) /.exec(resolved(light.get(token)) ?? '');
    expect(match, `${token} should read "weight size/line family"`).not.toBeNull();
    expect(Number(match?.[1])).toBe(spec?.fontWeight);
    expect(`${match?.[2]}px`).toBe(spec?.fontSize);
    expect(Number(match?.[3])).toBeCloseTo(spec?.lineHeight ?? NaN, 5);
    if (tracking) expect(light.get(tracking)).toBe(spec?.letterSpacing);
  });

  it('sets only system faces, with PingFang SC for Chinese (§3)', () => {
    const family = light.get('--font-sans') ?? '';
    expect(family).toContain('-apple-system');
    expect(family).toContain('PingFang SC');
    expect(family.replace(/sans-serif/g, '')).not.toMatch(/serif|mono|rounded|Georgia|Times/i);
  });
});

// ── palettes written as prose or tables in DESIGN.md ────────────────────────

describe('swatches, hues and the chart spectrum', () => {
  const rows = [...designText.matchAll(/^\| (\w+) \| `(#[0-9A-F]{6})` \| `(#[0-9A-F]{6})` \| ([^|]+) \|$/gm)];

  it('finds the eight swatch pairs in DESIGN.md', () => {
    expect(rows.map((row) => row[1]?.toLowerCase())).toEqual([...SWATCHES]);
  });

  it.each(rows.map((row) => [row[1] ?? '', row[2] ?? '', row[3] ?? '', row[4] ?? ''] as const))(
    '%s swatch is %s to %s',
    (name, top, bottom, glyph) => {
      const swatch = name.toLowerCase();
      expect(lower(light.get(`--swatch-${swatch}-top`))).toBe(lower(top));
      expect(lower(light.get(`--swatch-${swatch}-bottom`))).toBe(lower(bottom));
      expect(light.get(`--grad-${swatch}`)).toContain(`--swatch-${swatch}-top`);
      // White glyph on the saturated pairs; Slate on the pastel ones.
      expect(isPastel(swatch as (typeof SWATCHES)[number])).toBe(/slate/i.test(glyph));
    },
  );

  it('gives every hue its colour', () => {
    const line = /Glyph hues[^\n]*/.exec(designText)?.[0] ?? '';
    const spec: Record<string, string | undefined> = {
      apricot: /apricot `(#[0-9A-F]{6})`/i.exec(line)?.[1],
      rose: /rose `(#[0-9A-F]{6})`/i.exec(line)?.[1],
      blue: /dusty blue `(#[0-9A-F]{6})`/i.exec(line)?.[1],
      iris: /iris `(#[0-9A-F]{6})`/i.exec(line)?.[1],
      teal: /teal `(#[0-9A-F]{6})`/i.exec(line)?.[1],
      neutral: /neutral `(#[0-9A-F]{6})`/i.exec(line)?.[1],
    };
    expect(Object.keys(spec).sort()).toEqual([...HUES].sort());
    for (const hue of HUES) expect(lower(light.get(`--hue-${hue}`))).toBe(lower(spec[hue]));
  });

  it('runs the chart spectrum in the order DESIGN.md gives', () => {
    const line = /Chart spectrum[^\n]*/.exec(designText)?.[0] ?? '';
    const stops = [...line.matchAll(/`(#[0-9A-F]{6})`/g)].map((match) => match[1]);
    expect(stops).toHaveLength(7);
    stops.forEach((hex, index) => expect(lower(light.get(`--chart-${index + 1}`))).toBe(lower(hex)));
  });

  it('fills the suggestion card like DESIGN.md', () => {
    const fill = /suggestion-card fill `(#[0-9A-F]{6}) → (#[0-9A-F]{6}) → (#[0-9A-F]{6})`/.exec(designText);
    expect(fill).not.toBeNull();
    [1, 2, 3].forEach((index) => {
      expect(lower(light.get(`--halo-fill-${index}`))).toBe(lower(fill?.[index]));
    });
  });
});

describe('shadows', () => {
  /** "0 6 28 rgba(58,46,92,0.07)" layers from a token or from the spec's table cell. */
  const layers = (text: string) =>
    [...text.matchAll(/(-?\d+(?:\.\d+)?)(?:px)? (-?\d+(?:\.\d+)?)(?:px)? (\d+(?:\.\d+)?)(?:px)? rgba\(([\d.,\s]+)\)/g)].map(
      (match) => `${match[1]} ${match[2]} ${match[3]} ${(match[4] ?? '').replace(/\s/g, '')}`,
    );
  /** In the table the colour comes first: "`rgba(58,46,92,0.07)` 0 6 28". */
  const specLayers = (cell: string) =>
    [...cell.replace(/−/g, '-').matchAll(/`rgba\(([\d.,]+)\)` (-?\d+) (-?\d+) (\d+)/g)].map(
      (match) => `${match[2]} ${match[3]} ${match[4]} ${match[1]}`,
    );

  const rows: Array<[string, string]> = [
    ['Card', '--shadow-card'],
    ['Control', '--shadow-control'],
    ['Wash', '--shadow-wash'],
    ['Iris float', '--shadow-iris-float'],
    ['Halo', '--shadow-halo'],
    ['Sheet', '--shadow-sheet'],
  ];
  it.each(rows)('%s matches %s', (level, token) => {
    const row = new RegExp(`^\\| ${level} \\| ([^|]+) \\|`, 'm').exec(designText)?.[1] ?? '';
    const spec = specLayers(row);
    expect(spec.length).toBeGreaterThan(0);
    expect(layers(light.get(token) ?? '')).toEqual(spec);
  });
});

describe('layout', () => {
  it('keeps the white-circle control at 38 with a 44 touch target, and the floating circle at 56', () => {
    expect(light.get('--control')).toBe('38px');
    expect(light.get('--control-hit')).toBe('44px');
    expect(light.get('--float')).toBe('56px');
  });

  it('stacks cards 12 apart and feed cards 14 apart', () => {
    expect(light.get('--card-gap')).toBe('12px');
    expect(light.get('--feed-gap')).toBe('14px');
  });

  it('makes the tab capsule 60 tall, 8 above the safe area, 12 from the floating circle', () => {
    expect(light.get('--tabbar-h')).toBe('60px');
    expect(light.get('--tabbar-bottom')).toBe('8px');
    expect(light.get('--tabbar-gap')).toBe('12px');
  });

  it('follows the responsive table for the wash card', () => {
    const media = /@media \(max-width: 389px\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(tokensText)?.[1] ?? '';
    expect(media).toMatch(/--wash-h:\s*126px/);
    expect(light.get('--wash-h')).toBe('140px');
    expect(tokensText).toMatch(/@media \(min-width: 420px\)\s*\{\s*:root\s*\{[^}]*--wash-h:\s*146px/);
    expect(light.get('--col-max')).toBe('560px');
  });
});
