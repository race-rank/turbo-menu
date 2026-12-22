import { ADDON_PRICES, type AddonKey } from './addons';
import type { TobaccoKind } from './hookahStrength';

export type AddonSelection = Record<AddonKey, boolean>;

/** The running price of a custom build: the hookah plus each chosen add-on. */
export const buildPrice = (hookahPrice: number | undefined, addons: AddonSelection): number =>
  (Object.keys(ADDON_PRICES) as AddonKey[]).reduce(
    (total, key) => total + (addons[key] ? ADDON_PRICES[key] : 0),
    hookahPrice || 0,
  );

const TYPE_NAMES: Record<TobaccoKind, string> = {
  virginia: 'Virginia',
  darkblend: 'Darkblend',
  cigarleaf: 'Cigar leaf',
  mix: 'Mix',
};

/**
 * The tobacco's menu name, looked up by `type`. The builder used to match on
 * the document id, which never equals the type, hence "Tobacco: undefined".
 */
export const tobaccoDisplayName = (
  type: TobaccoKind,
  tobaccoTypes: ReadonlyArray<{ type: TobaccoKind; name?: string }>,
): string => tobaccoTypes.find((t) => t.type === type)?.name?.trim() || TYPE_NAMES[type];

/**
 * The hookah and tobacco lines of a custom cart item. Hookahs are mostly named
 * after their tobacco, which read "Hookah: Darkblend / Tobacco: Darkblend ·
 * Standard"; then one line, "Darkblend · Standard".
 */
export const hookahLines = (item: { hookah?: string; tobaccoType?: TobaccoKind; strengthLabel?: string }): string[] => {
  const hookah = item.hookah?.trim() ?? '';
  const strength = item.strengthLabel ? ` · ${item.strengthLabel}` : '';
  if (!item.tobaccoType) return hookah ? [`Hookah: ${hookah}`] : [];
  const tobacco = tobaccoDisplayName(item.tobaccoType, []);
  if (!hookah || hookah.toLowerCase() === tobacco.toLowerCase()) return [`${tobacco}${strength}`];
  return [`Hookah: ${hookah}`, `Tobacco: ${tobacco}${strength}`];
};
