/**
 * Names of token families, so components can ask for "the rose swatch" in a
 * type-safe way. Only names live here; every value is in tokens.css, and a test
 * checks that each name below has its tokens.
 */

/** Content hues for glyphs (tokens `--hue-*`). */
export const HUES = ['apricot', 'rose', 'blue', 'iris', 'teal', 'neutral'] as const;
export type Hue = (typeof HUES)[number];

/** Two-stop gradient pairs for discs, squares and tiles (tokens `--grad-*`). */
export const SWATCHES = ['day', 'dusk', 'sea', 'night', 'slate', 'dawn', 'rose', 'mist'] as const;
export type Swatch = (typeof SWATCHES)[number];

/** Swatches light enough that their glyph is slate instead of white (§2). */
const PASTEL_SWATCHES: readonly Swatch[] = ['rose', 'mist'];

export function isPastel(swatch: Swatch): boolean {
  return PASTEL_SWATCHES.includes(swatch);
}

export function hueColor(hue: Hue): string {
  return `var(--hue-${hue})`;
}

export function swatchGradient(swatch: Swatch): string {
  return `var(--grad-${swatch})`;
}
