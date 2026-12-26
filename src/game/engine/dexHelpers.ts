import { getGeckoDexCatalog, DexCatalogItem } from '../genetics/morphCatalogAdapter';
import { GameSaveState, VirtualGecko } from '../types';

export type DexCardStatus = 'undiscovered' | 'discovered' | 'owned';

/**
 * Computes current owned counts strictly from Collection (single source of truth).
 * Never stores a duplicate mutable owned-count copy that can drift out of sync on sales.
 * Only counts visual morph primarySlug — Het / Possible Het never create visual Dex counts.
 */
export function computeDexOwnedCounts(
  geckos: Record<string, VirtualGecko>
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const gecko of Object.values(geckos)) {
    const slug = gecko.primarySlug;
    if (!slug) continue;
    counts[slug] = (counts[slug] || 0) + 1;
  }
  return counts;
}

/**
 * Resolves the 3 official Gecko Dex card states:
 * - undiscovered: never discovered and not currently owned
 * - discovered: previously discovered, currently 0 owned (never reverts to undiscovered)
 * - owned: currently >= 1 gecko of this morph in Collection
 */
export function resolveDexCardStatus(
  state: Pick<GameSaveState, 'dex' | 'geckos'>,
  slug: string,
  ownedCounts?: Record<string, number>
): { status: DexCardStatus; ownedCount: number; everOwnedCount: number; isDiscovered: boolean } {
  const entry = state.dex[slug];
  const counts = ownedCounts || computeDexOwnedCounts(state.geckos);
  const ownedCount = counts[slug] || 0;
  const isDiscovered = Boolean(entry) || ownedCount > 0;
  const everOwnedCount = entry?.count ?? ownedCount;

  if (ownedCount > 0) {
    return { status: 'owned', ownedCount, everOwnedCount, isDiscovered: true };
  }
  if (isDiscovered) {
    return { status: 'discovered', ownedCount: 0, everOwnedCount, isDiscovered: true };
  }
  return { status: 'undiscovered', ownedCount: 0, everOwnedCount: 0, isDiscovered: false };
}

export interface CategoryProgressSummary {
  category: string;
  discovered: number;
  ownedUnique: number;
  total: number;
  completed: boolean;
  rewardClaimed: boolean;
}

/**
 * Computes discovery and completion summary for each catalog category (read-only).
 */
export function computeDexCategoryProgress(
  state: Pick<GameSaveState, 'dex' | 'geckos' | 'dexRewards'>,
  catalog: DexCatalogItem[] = getGeckoDexCatalog()
): Record<string, CategoryProgressSummary> {
  const ownedCounts = computeDexOwnedCounts(state.geckos);
  const completedMap = state.dexRewards?.completedCategories || {};
  const result: Record<string, CategoryProgressSummary> = {};

  for (const item of catalog) {
    if (!result[item.category]) {
      result[item.category] = {
        category: item.category,
        discovered: 0,
        ownedUnique: 0,
        total: 0,
        completed: false,
        rewardClaimed: Boolean(completedMap[item.category])
      };
    }
    const bucket = result[item.category];
    bucket.total += 1;
    const st = resolveDexCardStatus(state, item.slug, ownedCounts);
    if (st.isDiscovered) bucket.discovered += 1;
    if (st.ownedCount > 0) bucket.ownedUnique += 1;
  }

  for (const bucket of Object.values(result)) {
    bucket.completed = bucket.total > 0 && bucket.discovered >= bucket.total;
  }

  return result;
}
