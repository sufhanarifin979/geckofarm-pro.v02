import { ECONOMY_CONFIG } from '../constants/economyConfig';
import { createGeckoFromGenotype } from '../genetics/breedingRoller';
import { createEmptyAlleles } from '../genetics/lociRegistry';
import { createBaselinePolygenic } from '../genetics/polygenicEngine';
import { AlleleCount, GameSaveState, VirtualGecko, VirtualMarketListing, VirtualMarketPricingMeta, VirtualSex } from '../types';

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s += 0x6d2b79f5;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Counts unique expressed visual morph loci ONLY.
 * Confirmed Het, Possible Het, and Normal Non-Carrier loci are strictly excluded.
 * Deduplicates via Set so one visual morph is never counted more than once.
 */
export function countUniqueVisualMorphs(
  gecko: Pick<VirtualGecko, 'actualGenotype'>
): number {
  const uniqueVisuals = new Set(
    (gecko.actualGenotype?.visualLoci || []).filter(
      id => typeof id === 'string' && id.trim().length > 0
    )
  );
  // Pure Wild Type / polygenic-only display morph counts as 1 visual baseline (0% combo bonus)
  return Math.max(1, uniqueVisuals.size);
}

/**
 * Computes a single Market gecko price once at generation time:
 *   basePrice       = marketBasePriceByRarity[rarity]
 *   comboMultiplier = 1 + (0.20 * min(visualMorphCount - 1, 3))
 *   normalPrice     = basePrice * comboMultiplier
 *   randomFactor    = clamped [0.90, 1.10]
 *   finalPrice      = round((normalPrice * randomFactor) / 5) * 5
 */
export function calculateMarketGeckoPrice(
  gecko: Pick<VirtualGecko, 'rarity' | 'actualGenotype'>,
  rng: () => number
): VirtualMarketPricingMeta {
  const basePrice = ECONOMY_CONFIG.marketBasePriceByRarity[gecko.rarity] ?? ECONOMY_CONFIG.marketBasePriceByRarity.Common;
  const visualMorphCount = countUniqueVisualMorphs(gecko);
  const bonusSteps = Math.min(Math.max(visualMorphCount - 1, 0), ECONOMY_CONFIG.marketMaxComboBonusSteps);
  const comboMultiplier = 1 + ECONOMY_CONFIG.marketComboBonusPerExtraVisual * bonusSteps;
  const comboBonusPct = Math.round(bonusSteps * ECONOMY_CONFIG.marketComboBonusPerExtraVisual * 100);
  const normalPrice = Math.round(basePrice * comboMultiplier * 100) / 100;

  const minF = ECONOMY_CONFIG.marketRandomMinFactor;
  const maxF = ECONOMY_CONFIG.marketRandomMaxFactor;
  const rawRoll = rng();
  const clampedRoll = Number.isFinite(rawRoll) ? Math.max(0, Math.min(1, rawRoll)) : 0.5;
  const randomFactor = Math.round((minF + clampedRoll * (maxF - minF)) * 10000) / 10000;

  const step = ECONOMY_CONFIG.marketPriceRoundingStep;
  const finalPrice = Math.max(step, Math.round((normalPrice * randomFactor) / step) * step);

  return {
    basePrice,
    visualMorphCount,
    comboBonusPct,
    normalPrice,
    randomFactor,
    finalPrice
  };
}

interface MarketTemplate {
  namePrefix: string;
  alleles: Partial<Record<string, AlleleCount>>;
  poly: Partial<{
    tangerine: number;
    hypo: number;
    carrotTail: number;
    melanistic: number;
    stripe: number;
    baldy: number;
  }>;
  weight: number;
}

const MARKET_TEMPLATES: MarketTemplate[] = [
  { namePrefix: 'Amber', alleles: { 'tremper-albino': 1 }, poly: { tangerine: 42, hypo: 48, carrotTail: 22 }, weight: 16 },
  { namePrefix: 'Surya', alleles: { 'tremper-albino': 2 }, poly: { tangerine: 52, hypo: 65, carrotTail: 30, stripe: 46 }, weight: 11 },
  { namePrefix: 'Ruby', alleles: { 'bell-albino': 1 }, poly: { tangerine: 38, hypo: 35, stripe: 44 }, weight: 12 },
  { namePrefix: 'Ember', alleles: { 'eclipse': 1 }, poly: { tangerine: 44, hypo: 55, stripe: 48 }, weight: 13 },
  { namePrefix: 'Frost', alleles: { 'mack-snow': 1 }, poly: { hypo: 52, baldy: 40 }, weight: 15 },
  { namePrefix: 'Glacier', alleles: { 'mack-snow': 1, 'tremper-albino': 1 }, poly: { tangerine: 34, hypo: 62 }, weight: 9 },
  { namePrefix: 'Cloud', alleles: { 'blizzard': 1 }, poly: { hypo: 40, baldy: 45 }, weight: 10 },
  { namePrefix: 'Quartz', alleles: { 'murphy-patternless': 1 }, poly: { tangerine: 30, hypo: 55 }, weight: 10 },
  { namePrefix: 'Titan', alleles: { 'giant': 1 }, poly: { tangerine: 36, hypo: 42 }, weight: 9 },
  { namePrefix: 'Obsidian', alleles: {}, poly: { melanistic: 62, stripe: 48, baldy: 32 }, weight: 7 },
  { namePrefix: 'Solaris', alleles: {}, poly: { tangerine: 68, hypo: 82, carrotTail: 46, baldy: 58 }, weight: 9 },
  { namePrefix: 'Rain', alleles: { 'rainwater-albino': 1 }, poly: { tangerine: 35, stripe: 45 }, weight: 8 },
  { namePrefix: 'Alabaster', alleles: { 'tug-snow': 1 }, poly: { hypo: 48 }, weight: 8 },
  { namePrefix: 'Aurora', alleles: { 'white-yellow': 1 }, poly: { tangerine: 46, hypo: 58, baldy: 52 }, weight: 5 },
  { namePrefix: 'Vortex', alleles: { 'enigma': 1 }, poly: { tangerine: 38, hypo: 40 }, weight: 2 },
  { namePrefix: 'Prism', alleles: { 'lemon-frost': 1 }, poly: { tangerine: 30, hypo: 50 }, weight: 2 }
];

function pickWeighted<T extends { weight: number }>(items: T[], rng: () => number): T {
  const total = items.reduce((sum, i) => sum + i.weight, 0);
  let roll = rng() * total;
  for (const item of items) {
    roll -= item.weight;
    if (roll <= 0) return item;
  }
  return items[0];
}

export function generateDailyMarket(
  uid: string,
  dayKey: string,
  nowMs: number,
  refreshNonce = 0
): VirtualMarketListing[] {
  const rng = createSeededRng(hashString(`${uid}:${dayKey}:${refreshNonce}`));
  const listings: VirtualMarketListing[] = [];

  for (let i = 0; i < ECONOMY_CONFIG.marketListingsPerDay; i++) {
    const tpl = pickWeighted(MARKET_TEMPLATES, rng);
    const sex: VirtualSex = i === 0 ? 'male' : i === 1 ? 'female' : (rng() < 0.5 ? 'male' : 'female');
    const id = `mkt-${dayKey}-${refreshNonce}-${i}`;
    const alleles = { ...createEmptyAlleles(), ...tpl.alleles };
    const polygenic = createBaselinePolygenic({
      tangerine: (tpl.poly.tangerine ?? 28) + Math.round((rng() - 0.5) * 14),
      hypo: (tpl.poly.hypo ?? 24) + Math.round((rng() - 0.5) * 14),
      carrotTail: (tpl.poly.carrotTail ?? 14) + Math.round((rng() - 0.5) * 12),
      melanistic: (tpl.poly.melanistic ?? 14) + Math.round((rng() - 0.5) * 10),
      stripe: (tpl.poly.stripe ?? 20) + Math.round((rng() - 0.5) * 14),
      baldy: (tpl.poly.baldy ?? 18) + Math.round((rng() - 0.5) * 12)
    });

    const gecko = createGeckoFromGenotype({
      id,
      name: `${tpl.namePrefix} #${String(Math.floor(rng() * 89) + 10)}`,
      sex,
      alleles,
      polygenic,
      nowMs,
      startAsAdult: true,
      generation: 0,
      origin: 'market',
      allKnownOnOrigin: true
    });

    const pricing = calculateMarketGeckoPrice(gecko, rng);
    listings.push({ id, gecko, price: pricing.finalPrice, sold: false, pricing });
  }

  return listings;
}

/**
 * Keeps market listings at exactly ECONOMY_CONFIG.marketListingsPerDay (6),
 * rotates listings when dayKey advances, and resets progressive refresh cost
 * back to step 0 (2 Coin) once 24 hours have passed since the first refresh.
 */
export function syncMarketState(
  market: GameSaveState['market'],
  uid: string,
  dayKey: string,
  nowMs: number
): { market: GameSaveState['market']; changed: boolean } {
  let changed = false;
  let refreshCount = Math.max(0, Math.floor(market.refreshCount ?? 0));
  let refreshResetAtMs =
    typeof market.refreshResetAtMs === 'number' && Number.isFinite(market.refreshResetAtMs) && market.refreshResetAtMs > 0
      ? market.refreshResetAtMs
      : undefined;

  if (refreshResetAtMs !== undefined && nowMs >= refreshResetAtMs) {
    refreshCount = 0;
    refreshResetAtMs = undefined;
    changed = true;
  } else if (refreshCount > 0 && refreshResetAtMs === undefined) {
    refreshResetAtMs = nowMs + ECONOMY_CONFIG.marketRefreshResetMs;
    changed = true;
  } else if (refreshCount === 0 && refreshResetAtMs !== undefined) {
    refreshResetAtMs = undefined;
    changed = true;
  }

  let nextDayKey = market.dayKey;
  let nextListings = Array.isArray(market.listings) ? market.listings : [];

  if (nextDayKey !== dayKey) {
    nextDayKey = dayKey;
    nextListings = generateDailyMarket(uid, dayKey, nowMs, refreshCount);
    changed = true;
  } else if (nextListings.length < ECONOMY_CONFIG.marketListingsPerDay) {
    const regenerated = generateDailyMarket(uid, dayKey, nowMs, refreshCount);
    const existingIds = new Set(nextListings.map(l => l.id));
    const extras = regenerated
      .filter(l => !existingIds.has(l.id))
      .slice(0, ECONOMY_CONFIG.marketListingsPerDay - nextListings.length);
    if (extras.length > 0) {
      nextListings = [...nextListings, ...extras];
      changed = true;
    }
  }

  if (!changed) {
    return { market, changed: false };
  }

  return {
    market: {
      dayKey: nextDayKey,
      listings: nextListings,
      refreshCount,
      ...(refreshResetAtMs !== undefined ? { refreshResetAtMs } : {})
    },
    changed: true
  };
}
