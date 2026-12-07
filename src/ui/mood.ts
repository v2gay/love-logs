import type { Hue, Swatch } from '../design/names';
import type { Mood } from '../domain/types';
import type { GlyphName } from './Glyph';

interface MoodVisual {
  glyph: GlyphName;
  /** The colour of a glyph that stands alone (quick tiles). */
  hue: Hue;
  /** The gradient behind a disc, thumbnail or calendar mark. */
  swatch: Swatch;
}

/**
 * How each mood looks. Six moods, six distinct swatches, so a calendar of discs
 * tells them apart without a legend.
 */
const VISUALS: Record<Mood, MoodVisual> = {
  tender: { glyph: 'heart', hue: 'rose', swatch: 'rose' },
  playful: { glyph: 'confetti', hue: 'teal', swatch: 'dawn' },
  passionate: { glyph: 'flame', hue: 'apricot', swatch: 'dusk' },
  relaxed: { glyph: 'leaf', hue: 'blue', swatch: 'sea' },
  adventurous: { glyph: 'compass', hue: 'neutral', swatch: 'slate' },
  cozy: { glyph: 'moonStars', hue: 'iris', swatch: 'night' },
};

export function moodVisual(mood: Mood): MoodVisual {
  return VISUALS[mood];
}
