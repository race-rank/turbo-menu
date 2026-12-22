/**
 * Tobacco strength on the hookah builder: one label per value, relative to the
 * tobacco's own range. The old labels were absolute (1-2 "Very Mild", 3-4
 * "Mild", ...), so Virginia's 1-3 range read "3 - Mild" with the thumb at the
 * Strong end. Pure, so the slider, the summary, the footer and the cart line all
 * agree.
 */
export type TobaccoKind = 'virginia' | 'darkblend' | 'cigarleaf' | 'mix';
/**
 * Relative words, not absolute ones: the Step 1 tiles already badge Virginia
 * "Light" and Darkblend "Strong", so a Darkblend slider reading "Light" (or a
 * Virginia one reading "Strong") contradicted them. "Standard" is the middle,
 * the default, how the house serves it.
 */
export type StrengthLabel = 'Milder' | 'Standard' | 'Stronger';

export interface StrengthRange {
  min: number;
  max: number;
}

/**
 * Bottom third Milder, top third Stronger, the rest Standard; a single-value
 * range is Standard. Integer comparisons (3·offset against span), so a value sitting
 * exactly on a third never flips on a rounding error.
 */
export const strengthLabel = (value: number, range: StrengthRange): StrengthLabel => {
  const span = range.max - range.min;
  if (span <= 0) return 'Standard';
  const offset = Math.min(span, Math.max(0, value - range.min));
  if (3 * offset < span) return 'Milder';
  if (3 * offset > 2 * span) return 'Stronger';
  return 'Standard';
};

/** The middle of the range, rounded down. */
export const defaultStrength = (range: StrengthRange): number =>
  range.min + Math.floor((range.max - range.min) / 2);

/** The ranges the builder hard-coded before it read them from the menu. */
const FALLBACK: Record<TobaccoKind, StrengthRange> = {
  virginia: { min: 1, max: 5 },
  darkblend: { min: 1, max: 5 },
  cigarleaf: { min: 1, max: 5 },
  mix: { min: 3, max: 7 },
};

export const strengthRangeFor = (
  type: TobaccoKind,
  tobaccoTypes: ReadonlyArray<{ type: TobaccoKind; strengthRange?: { min: number; max: number } }>,
): StrengthRange => {
  const range = tobaccoTypes.find((t) => t.type === type)?.strengthRange;
  if (!range || !Number.isFinite(range.min) || !Number.isFinite(range.max)) return FALLBACK[type];
  return { min: Math.min(range.min, range.max), max: Math.max(range.min, range.max) };
};

/** What a screen reader hears for the slider: "3, Stronger". */
export const strengthValueText = (value: number, range: StrengthRange): string =>
  `${value}, ${strengthLabel(value, range)}`;
