/**
 * What each tobacco is, for first-timers: a one-line description and a
 * strength badge per tobacco `type`. The descriptions are drafts shipped in
 * code. A description typed in admin wins, unless it only repeats the
 * tobacco's name (as every one did on 2026-12-22). Pure.
 */
import { normalizeSearch } from './drinkSearch';
import type { TobaccoKind } from './hookahStrength';

export type TobaccoBadge = 'Light' | 'Medium' | 'Strong' | 'Very strong';

export interface TobaccoGuideEntry {
  description: string;
  badge: TobaccoBadge;
}

export const TOBACCO_GUIDE: Readonly<Record<TobaccoKind, TobaccoGuideEntry>> = {
  virginia: { description: 'Light and sweet, the easiest start for first-timers.', badge: 'Light' },
  mix: { description: 'A balanced blend, medium strength.', badge: 'Medium' },
  darkblend: { description: 'Dark-leaf tobacco: strong, rich and long-lasting.', badge: 'Strong' },
  cigarleaf: { description: 'Cigar-leaf tobacco: very strong and dry, for experienced smokers.', badge: 'Very strong' },
};

/** Case, spacing and diacritics ignored: "Dark Blend" repeats "Darkblend" too. */
const sameText = (a: string, b: string) =>
  normalizeSearch(a).replace(/ /g, '') === normalizeSearch(b).replace(/ /g, '');

/** The admin description when it says something, else the draft. */
export const tobaccoGuide = (
  type: TobaccoKind,
  tobaccoTypes: ReadonlyArray<{ type: TobaccoKind; name?: string; description?: string }>,
): TobaccoGuideEntry => {
  const draft = TOBACCO_GUIDE[type];
  const doc = tobaccoTypes.find((t) => t.type === type);
  const typed = doc?.description?.trim() ?? '';
  const meaningful = typed !== '' && !sameText(typed, doc?.name ?? '');
  return { description: meaningful ? typed : draft.description, badge: draft.badge };
};
