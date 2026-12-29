import { VirtualRarity } from '../types';

export type TimerProfileMode = 'testing' | 'production';

/**
 * Toggle between fast testing timers (Phase 1) and balanced production timers (Phase 2).
 * All durations are centralized here so switching modes requires zero engine edits.
 */
export const ACTIVE_TIMER_MODE: TimerProfileMode = 'testing';

export const RARITY_ORDER: VirtualRarity[] = [
  'Common',
  'Uncommon',
  'Rare',
  'Epic',
  'Legendary',
  'Mythic'
];

export const RARITY_INCUBATION_MS: Record<VirtualRarity, number> = {
  Common: 15 * 1000,         // 15 seconds
  Uncommon: 10 * 60 * 1000,  // 10 minutes
  Rare: 40 * 60 * 1000,      // 40 minutes
  Epic: 80 * 60 * 1000,      // 80 minutes
  Legendary: 120 * 60 * 1000,// 120 minutes
  Mythic: 180 * 60 * 1000    // 180 minutes
};

export interface TimerProfileConfig {
  modeLabel: string;
  incubationMsByRarity: Record<VirtualRarity, number>;
  growthToJuvenileMs: number;
  growthToAdultMs: number; // total age from birth to adult (3h + 12h = 15h)
  adultPairingReadyDelayMs: number; // additional wait after adult before eligible for pairing (24h)
  growthMsByRarityExtra: Record<VirtualRarity, number>;
  maleBreedCooldownMs: number;
  femaleBreedCooldownMs: number;
  careDecayIntervalMs: number;
  hungerDecayPerInterval: number;
  waterDecayPerInterval: number;
  loveDecayPerInterval: number;
  happinessDecayPerInterval: number;
  healthDecayWhenStarving: number;
  waterActionCooldownMs: number;
  interactActionCooldownMs: number;
  feedActionCooldownMs: number;
  speedBoostReductionMs: number;
}

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

export const TIMER_PROFILES: Record<TimerProfileMode, TimerProfileConfig> = {
  testing: {
    modeLabel: 'Standar 39 Jam',
    incubationMsByRarity: { ...RARITY_INCUBATION_MS },
    growthToJuvenileMs: 3 * HOUR,
    growthToAdultMs: 15 * HOUR, // 3h Hatchling + 12h Juvenile
    adultPairingReadyDelayMs: 24 * HOUR, // +24h Adult before pairing (39h total)
    growthMsByRarityExtra: {
      Common: 0,
      Uncommon: 0,
      Rare: 0,
      Epic: 0,
      Legendary: 0,
      Mythic: 0
    },
    maleBreedCooldownMs: 1 * MIN,
    femaleBreedCooldownMs: 2 * MIN,
    careDecayIntervalMs: 28.8 * MIN, // 50 intervals = exact 24 hours
    hungerDecayPerInterval: 2,       // 0% FULL -> 100% hungry in exactly 24h
    waterDecayPerInterval: 2,        // 100% FULL -> 0% empty in exactly 24h
    loveDecayPerInterval: 1,         // -50% over 24h (cozy bond rhythm)
    happinessDecayPerInterval: 1,    // -50% over 24h
    healthDecayWhenStarving: 1,
    waterActionCooldownMs: 10 * 1000,
    interactActionCooldownMs: 15 * 1000,
    feedActionCooldownMs: 10 * 1000,
    speedBoostReductionMs: 2 * MIN
  },
  production: {
    modeLabel: 'Mode Produksi',
    incubationMsByRarity: { ...RARITY_INCUBATION_MS },
    growthToJuvenileMs: 3 * HOUR,
    growthToAdultMs: 15 * HOUR, // 3h Hatchling + 12h Juvenile
    adultPairingReadyDelayMs: 24 * HOUR, // +24h Adult before pairing (39h total)
    growthMsByRarityExtra: {
      Common: 0,
      Uncommon: 0,
      Rare: 0,
      Epic: 0,
      Legendary: 0,
      Mythic: 0
    },
    maleBreedCooldownMs: 30 * MIN,
    femaleBreedCooldownMs: 2 * HOUR,
    careDecayIntervalMs: 28.8 * MIN, // 50 intervals = exact 24 hours
    hungerDecayPerInterval: 2,       // 0% FULL -> 100% hungry in exactly 24h
    waterDecayPerInterval: 2,        // 100% FULL -> 0% empty in exactly 24h
    loveDecayPerInterval: 1,         // -50% over 24h (cozy bond rhythm)
    happinessDecayPerInterval: 1,    // -50% over 24h
    healthDecayWhenStarving: 1,
    waterActionCooldownMs: 30 * 1000,
    interactActionCooldownMs: 30 * 1000,
    feedActionCooldownMs: 30 * 1000,
    speedBoostReductionMs: 30 * MIN
  }
};

export function getActiveTimerConfig(): TimerProfileConfig {
  return TIMER_PROFILES[ACTIVE_TIMER_MODE];
}

export const ECONOMY_CONFIG = {
  timezone: 'Asia/Jakarta',
  starterCoins: 220,
  baseMaxEnergy: 10,
  maxEnergyCap: 20,
  baseRackSlots: 8,
  maxRackSlots: 60,
  baseIncubatorSlots: 2,
  maxIncubatorSlots: 12,
  maxActiveGeckosHardCap: 60,
  maxProcessedActionIds: 40,
  maxRecentLogs: 25,

  // Energy costs
  pairingEnergyCost: 2,
  quizEnergyCost: 1,
  marketRefreshEnergyCost: 0,
  marketRefreshBaseCosts: [2, 5] as readonly number[],
  marketRefreshIncrementAfterBase: 5,
  marketRefreshResetMs: 24 * HOUR,
  maxQuizPerDay: 3,

  // XP & Leveling
  xpPerCareAction: 10,
  xpPerPair: 35,
  xpPerHatch: 50,
  xpPerNewDex: 120,
  xpPerQuizCorrect: 25,
  xpPerSale: 15,
  adoptionReleaseCoins: 5,
  adoptionReleaseXp: 10,
  maxFarmLevel: 150,
  farmLevelUpCoins: 50,
  farmLevelUpEnergyBonus: 2,

  // Base valuation by rarity (Gecko Coin)
  baseSellValueByRarity: {
    Common: 45,
    Uncommon: 95,
    Rare: 190,
    Epic: 360,
    Legendary: 650,
    Mythic: 1100
  } as Record<VirtualRarity, number>,

  // Market dynamic pricing config (separate from sell valuation & shop item prices)
  marketBasePriceByRarity: {
    Common: 60,
    Uncommon: 90,
    Rare: 130,
    Epic: 180,
    Legendary: 250,
    Mythic: 350
  } as Record<VirtualRarity, number>,
  marketComboBonusPerExtraVisual: 0.2,
  marketMaxComboBonusSteps: 3, // Max +60% at 4+ visual morphs
  marketRandomMinFactor: 0.9,
  marketRandomMaxFactor: 1.1,
  marketPriceRoundingStep: 5,
  marketPriceMultiplier: 1.65,
  marketListingsPerDay: 6,

  // Rewards
  streakCoinsByDay: [35, 50, 65, 85, 110, 140, 220],
  streakXpByDay: [20, 25, 30, 35, 45, 55, 100],
  quizRewardCoinsCorrect: 40,
  quizRewardCoinsWrong: 5,
  firstDexDiscoveryBonusCoins: {
    Common: 30,
    Uncommon: 60,
    Rare: 110,
    Epic: 180,
    Legendary: 300,
    Mythic: 450
  } as Record<VirtualRarity, number>,
  dexCategoryCompletionRewards: {
    Base: { coins: 60, xp: 60 },
    Albino: { coins: 150, xp: 150 },
    Snow: { coins: 160, xp: 160 },
    Recessive: { coins: 160, xp: 160 },
    Dominant: { coins: 140, xp: 140 },
    'Line-bred': { coins: 180, xp: 180 },
    Combo: { coins: 450, xp: 350 },
    Special: { coins: 220, xp: 200 }
  } as Record<string, { coins: number; xp: number }>
};

export function xpRequiredForLevel(level: number): number {
  return Math.round(120 + (level - 1) * 90 + Math.pow(level - 1, 1.4) * 35);
}

/**
 * Progressive Market refresh cost within a 24-hour cycle:
 * 1st refresh = 2 Coin, 2nd = 5 Coin, 3rd = 10 Coin, 4th = 15 Coin, (+5 each step).
 */
export function getMarketRefreshCost(usedRefreshes: number): number {
  const safeCount = Math.max(0, Math.floor(usedRefreshes));
  const baseCosts = ECONOMY_CONFIG.marketRefreshBaseCosts;
  if (safeCount < baseCosts.length) {
    return baseCosts[safeCount];
  }
  const lastBase = baseCosts[baseCosts.length - 1];
  const extraSteps = safeCount - baseCosts.length + 1;
  return lastBase + extraSteps * ECONOMY_CONFIG.marketRefreshIncrementAfterBase;
}

export function getJakartaDayKey(timestampMs: number): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: ECONOMY_CONFIG.timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    });
    return formatter.format(new Date(timestampMs)); // YYYY-MM-DD
  } catch {
    const d = new Date(timestampMs + 7 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }
}
