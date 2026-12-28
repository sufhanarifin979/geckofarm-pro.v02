import { ECONOMY_CONFIG, getActiveTimerConfig, getJakartaDayKey, xpRequiredForLevel } from '../constants/economyConfig';
import { ACHIEVEMENTS, DAILY_MISSIONS } from '../constants/missions';
import { QUIZ_POOL } from '../constants/quizPool';
import { BOOSTER_REDUCTION_MS_MAP, BoosterItemId, FARM_UPGRADES, SHOP_ITEM_MAP } from '../constants/shopItems';
import { createGeckoFromGenotype, revealUnknownGenetics, rollOffspringGecko } from '../genetics/breedingRoller';
import { createEmptyAlleles } from '../genetics/lociRegistry';
import { getGeckoDexCatalog } from '../genetics/morphCatalogAdapter';
import { computePolygenicQualityScore, createBaselinePolygenic } from '../genetics/polygenicEngine';
import { calculatePairingForecast } from '../genetics/probabilityEngine';
import {
  GameActionResult,
  GameLogEntry,
  GameSaveState,
  IncubationTemp,
  VirtualClutch,
  VirtualGecko
} from '../types';
import { generateDailyMarket } from './marketGenerator';
import {
  applyTimeTicks,
  getEggHatchAtMs,
  getFreeIncubatorEggSlots,
  isClutchReady,
  isEggReady,
  normalizeGeckoCare
} from './timers';

export type GameAction =
  | { type: 'SYNC_TIME'; actionId: string }
  | { type: 'CLAIM_DAILY_STREAK'; actionId: string }
  | { type: 'CARE_GECKO'; actionId: string; geckoId: string; itemId: 'crickets_pack' | 'dubia_pack' | 'calcium_d3' | 'free_clean' }
  | { type: 'WATER_GECKO'; actionId: string; geckoId: string }
  | { type: 'INTERACT_GECKO'; actionId: string; geckoId: string }
  | { type: 'FEED_PET'; actionId: string; geckoId: string; preferredItem?: 'crickets_pack' | 'dubia_pack' }
  | { type: 'CARE_ALL_FREE'; actionId: string }
  | { type: 'TOGGLE_LOCK_GECKO'; actionId: string; geckoId: string }
  | { type: 'RENAME_GECKO'; actionId: string; geckoId: string; name: string }
  | { type: 'START_PAIRING'; actionId: string; sireId: string; damId: string; incubationTemp: IncubationTemp }
  | { type: 'SPEEDUP_CLUTCH'; actionId: string; clutchId: string; boosterId?: BoosterItemId }
  | { type: 'REVEAL_CLUTCH'; actionId: string; clutchId: string }
  | { type: 'HATCH_CLUTCH'; actionId: string; clutchId: string; selectedEggId?: string }
  | { type: 'USE_GENETIC_TEST'; actionId: string; geckoId: string }
  | { type: 'USE_ENERGY_PACK'; actionId: string }
  | { type: 'BUY_SHOP_ITEM'; actionId: string; itemId: string; quantity?: number }
  | { type: 'EQUIP_DECOR'; actionId: string; decorId: string }
  | { type: 'BUY_UPGRADE'; actionId: string; upgradeId: 'rack_slot' | 'incubator_slot' | 'max_energy' }
  | { type: 'SELL_GECKO'; actionId: string; geckoId: string }
  | { type: 'BUY_MARKET_GECKO'; actionId: string; listingId: string }
  | { type: 'REFRESH_MARKET'; actionId: string }
  | { type: 'ANSWER_QUIZ'; actionId: string; questionId: string; selectedIndex: number }
  | { type: 'CLAIM_MISSION'; actionId: string; missionId: string }
  | { type: 'CLAIM_ACHIEVEMENT'; actionId: string; achievementId: string };

function createLog(
  type: GameLogEntry['type'],
  message: string,
  deltaCoin: number,
  deltaEnergy: number,
  nowMs: number,
  idSuffix: string
): GameLogEntry {
  return {
    id: `log-${nowMs}-${idSuffix}`,
    type,
    message,
    deltaCoin,
    deltaEnergy,
    atMs: nowMs
  };
}

function addXp(state: GameSaveState, amount: number, nowMs = state.lastSeenNowMs): GameSaveState {
  let xp = state.farm.xp + amount;
  let level = state.farm.level;
  let coins = state.economy.coins;
  let totalCoinsEarned = state.economy.totalCoinsEarned;
  let farmLevelEnergyBonus = state.economy.farmLevelEnergyBonus ?? 0;
  const energyUpgradeLevel = state.economy.energyUpgradeLevel ?? 0;
  let maxEnergy = state.economy.maxEnergy;
  let levelsGained = 0;
  let totalBonusCoins = 0;
  let totalEnergyCapGained = 0;

  while (xp >= xpRequiredForLevel(level) && level < ECONOMY_CONFIG.maxFarmLevel) {
    xp -= xpRequiredForLevel(level);
    level += 1;
    levelsGained += 1;

    const coinReward = ECONOMY_CONFIG.farmLevelUpCoins;
    coins += coinReward;
    totalCoinsEarned += coinReward;
    totalBonusCoins += coinReward;

    const prevMax = maxEnergy;
    farmLevelEnergyBonus += ECONOMY_CONFIG.farmLevelUpEnergyBonus;
    const computedMax = ECONOMY_CONFIG.baseMaxEnergy + energyUpgradeLevel + farmLevelEnergyBonus;
    maxEnergy = Math.min(ECONOMY_CONFIG.maxEnergyCap, Math.max(prevMax, computedMax));
    totalEnergyCapGained += Math.max(0, maxEnergy - prevMax);
  }

  let nextState: GameSaveState = {
    ...state,
    economy: {
      ...state.economy,
      coins,
      totalCoinsEarned,
      maxEnergy,
      energyUpgradeLevel,
      farmLevelEnergyBonus
    },
    farm: {
      ...state.farm,
      level,
      xp
    }
  };

  if (levelsGained > 0) {
    const capPart = totalEnergyCapGained > 0 ? `, +${totalEnergyCapGained} Max Energy` : '';
    nextState = pushLog(
      nextState,
      createLog(
        'system',
        `Naik ke Farm Level ${level} (+${totalBonusCoins} Coin${capPart})`,
        totalBonusCoins,
        0,
        nowMs,
        `lvl-${level}-${levelsGained}`
      )
    );
  }

  return nextState;
}

function advanceMission(
  state: GameSaveState,
  eventKey: 'care' | 'pair' | 'hatch' | 'quiz' | 'sell' | 'test_kit',
  amount = 1
): GameSaveState {
  const nextDaily = { ...state.missions.daily };
  for (const def of DAILY_MISSIONS) {
    if (def.eventKey === eventKey) {
      const current = nextDaily[def.id] || { progress: 0, target: def.target, claimed: false };
      if (!current.claimed) {
        nextDaily[def.id] = {
          ...current,
          progress: Math.min(current.target, current.progress + amount)
        };
      }
    }
  }
  return {
    ...state,
    missions: {
      ...state.missions,
      daily: nextDaily
    }
  };
}

function pushLog(state: GameSaveState, log: GameLogEntry): GameSaveState {
  return {
    ...state,
    recentLogs: [log, ...state.recentLogs].slice(0, ECONOMY_CONFIG.maxRecentLogs)
  };
}

function markActionProcessed(state: GameSaveState, actionId: string, nowMs: number): GameSaveState {
  return {
    ...state,
    revision: state.revision + 1,
    updatedAtMs: nowMs,
    lastSeenNowMs: Math.max(state.lastSeenNowMs, nowMs),
    processedActionIds: [actionId, ...state.processedActionIds].slice(0, ECONOMY_CONFIG.maxProcessedActionIds)
  };
}

/**
 * Atomically records a visual morph acquisition into Gecko Dex (for BOTH chosen hatchlings
 * and purchased Market geckos). Never counts Het / Possible Het or discarded hatchlings.
 * Grants First Discovery Reward once per morph and Category Completion Reward once per category.
 */
function registerDexDiscovery(
  state: GameSaveState,
  gecko: VirtualGecko,
  nowMs: number
): {
  nextDex: GameSaveState['dex'];
  nextDexRewards: NonNullable<GameSaveState['dexRewards']>;
  isFirstDiscovery: boolean;
  discoveryCoins: number;
  discoveryXp: number;
  completedCategories: { category: string; coins: number; xp: number }[];
} {
  const nextDex = { ...state.dex };
  const prevCompleted = { ...(state.dexRewards?.completedCategories || {}) };
  const polyScore = computePolygenicQualityScore(gecko.polygenic);
  const slug = gecko.primarySlug;

  let isFirstDiscovery = false;
  let discoveryCoins = 0;
  let discoveryXp = 0;

  const existing = nextDex[slug];
  if (!existing) {
    isFirstDiscovery = true;
    nextDex[slug] = {
      slug,
      name: gecko.comboName || gecko.displayMorph,
      rarity: gecko.rarity,
      count: 1,
      firstHatchedAtMs: nowMs,
      bestPolygenicScore: polyScore,
      firstDiscoveryClaimed: true
    };
    discoveryCoins = ECONOMY_CONFIG.firstDexDiscoveryBonusCoins[gecko.rarity] || 30;
    discoveryXp = ECONOMY_CONFIG.xpPerNewDex;
  } else {
    nextDex[slug] = {
      ...existing,
      count: existing.count + 1,
      bestPolygenicScore: Math.max(existing.bestPolygenicScore, polyScore),
      firstDiscoveryClaimed: true
    };
  }

  // Check Category Completion Rewards ONLY when a new morph is discovered
  const completedCategories: { category: string; coins: number; xp: number }[] = [];
  if (isFirstDiscovery) {
    const catalog = getGeckoDexCatalog();
    const touchedCategories = new Set(
      catalog.filter(item => item.slug === slug).map(item => item.category)
    );
    for (const cat of touchedCategories) {
      if (prevCompleted[cat]) continue;
      const itemsInCat = catalog.filter(item => item.category === cat);
      if (itemsInCat.length > 0 && itemsInCat.every(item => Boolean(nextDex[item.slug]))) {
        const reward = ECONOMY_CONFIG.dexCategoryCompletionRewards[cat] || { coins: 100, xp: 100 };
        prevCompleted[cat] = {
          completedAtMs: nowMs,
          rewardCoins: reward.coins,
          rewardXp: reward.xp
        };
        completedCategories.push({ category: cat, coins: reward.coins, xp: reward.xp });
      }
    }
  }

  return {
    nextDex,
    nextDexRewards: { completedCategories: prevCompleted },
    isFirstDiscovery,
    discoveryCoins,
    discoveryXp,
    completedCategories
  };
}

export function getUpgradeLevel(state: GameSaveState, id: 'rack_slot' | 'incubator_slot' | 'max_energy'): number {
  if (id === 'rack_slot') return Math.floor((state.farm.rackSlots - ECONOMY_CONFIG.baseRackSlots) / 2);
  if (id === 'incubator_slot') return Math.floor((state.farm.incubatorSlots - ECONOMY_CONFIG.baseIncubatorSlots) / 2);
  // Strictly counts purchased Energy Capacity upgrades, isolated from Farm Level bonuses
  return state.economy.energyUpgradeLevel ?? 0;
}

export function getRackUpgradeRequiredLevel(currentUpgradeLevel: number): number | null {
  // Upgrade 1 (8->10): Farm Level 10, Upgrade 2 (10->12): Level 15, ..., Level 100 unlocks 46 slots.
  // After Level 100, no additional Farm Level requirement applies.
  const required = 10 + currentUpgradeLevel * 5;
  return required <= 100 ? required : null;
}

export function getUpgradeCost(state: GameSaveState, id: 'rack_slot' | 'incubator_slot' | 'max_energy'): number {
  const def = FARM_UPGRADES.find(u => u.id === id)!;
  const lvl = getUpgradeLevel(state, id);
  return def.baseCost + lvl * def.costIncrement;
}

export function createInitialGameState(uid: string, farmName: string, nowMs = Date.now()): GameSaveState {
  const dayKey = getJakartaDayKey(nowMs);

  // 2 Starter adult Leopard Geckos: Male Het Tremper + Female Het Tremper (high engagement first pairing!)
  const starterMale = createGeckoFromGenotype({
    id: 'starter-sire-1',
    name: 'Kairo',
    sex: 'male',
    alleles: { ...createEmptyAlleles(), 'tremper-albino': 1 },
    polygenic: createBaselinePolygenic({ tangerine: 42, hypo: 48, carrotTail: 22, stripe: 36, baldy: 32, melanistic: 16 }),
    nowMs,
    startAsAdult: true,
    generation: 0,
    origin: 'starter',
    allKnownOnOrigin: true
  });

  const starterFemale = createGeckoFromGenotype({
    id: 'starter-dam-1',
    name: 'Saffron',
    sex: 'female',
    alleles: { ...createEmptyAlleles(), 'tremper-albino': 1, 'eclipse': 1 },
    polygenic: createBaselinePolygenic({ tangerine: 46, hypo: 42, carrotTail: 26, stripe: 44, baldy: 28, melanistic: 12 }),
    nowMs,
    startAsAdult: true,
    generation: 0,
    origin: 'starter',
    allKnownOnOrigin: true
  });

  const daily: GameSaveState['missions']['daily'] = {};
  for (const m of DAILY_MISSIONS) {
    daily[m.id] = { progress: 0, target: m.target, claimed: false };
  }

  const initialDex: GameSaveState['dex'] = {
    [starterMale.primarySlug]: {
      slug: starterMale.primarySlug,
      name: 'Normal (Wild Type)',
      rarity: starterMale.rarity,
      count: 2,
      firstHatchedAtMs: nowMs,
      bestPolygenicScore: Math.max(computePolygenicQualityScore(starterMale.polygenic), computePolygenicQualityScore(starterFemale.polygenic)),
      firstDiscoveryClaimed: true
    }
  };

  return {
    schemaVersion: 1,
    uid,
    revision: 1,
    updatedAtMs: nowMs,
    lastSeenNowMs: nowMs,
    economy: {
      coins: ECONOMY_CONFIG.starterCoins,
      totalCoinsEarned: ECONOMY_CONFIG.starterCoins,
      totalCoinsSpent: 0,
      energy: ECONOMY_CONFIG.baseMaxEnergy,
      maxEnergy: ECONOMY_CONFIG.baseMaxEnergy,
      energyUpgradeLevel: 0,
      farmLevelEnergyBonus: 0,
      energyDayKey: dayKey,
      dailyBuyCounts: {}
    },
    streak: {
      currentDay: 1,
      lastClaimDayKey: '',
      totalLoginDays: 0
    },
    farm: {
      name: farmName || 'Virtual Farm',
      level: 1,
      xp: 0,
      rackSlots: ECONOMY_CONFIG.baseRackSlots,
      incubatorSlots: ECONOMY_CONFIG.baseIncubatorSlots,
      unlockedDecorIds: ['default'],
      activeDecorId: 'default'
    },
    stats: {
      totalHatched: 0,
      totalPairs: 0,
      totalSales: 0,
      maxGeneration: 0
    },
    geckos: {
      [starterMale.id]: starterMale,
      [starterFemale.id]: starterFemale
    },
    clutches: {},
    inventory: {
      crickets_pack: 4,
      calcium_d3: 1,
      incubator_boost: 1,
      genetic_test_kit: 1
    },
    dex: initialDex,
    dexRewards: { completedCategories: {} },
    missions: {
      dayKey,
      daily,
      quizAttemptsToday: 0,
      answeredQuizIdsToday: [],
      quizScoreToday: 0
    },
    achievements: {},
    market: {
      dayKey,
      listings: generateDailyMarket(uid, dayKey, nowMs, 0),
      refreshCount: 0
    },
    processedActionIds: [],
    recentLogs: [
      createLog('system', 'Selamat datang di Farm Sim! Dua indukan Het Tremper siap untuk pairing pertama.', 0, 0, nowMs, 'init')
    ]
  };
}

/**
 * Pure, deterministic state reducer with strict invariant validation.
 * Designed to execute identically inside client localStorage (Phase 1)
 * and server-authoritative API transactions (Phase 2).
 */
export function reduceGameAction(
  currentState: GameSaveState,
  action: GameAction,
  nowMs = Date.now(),
  rng: () => number = Math.random
): GameActionResult {
  const safeNow = Math.max(nowMs, currentState.lastSeenNowMs || 0);

  // Sync timers & daily reset first
  let state = applyTimeTicks(currentState, safeNow, (s, dayKey) => ({
    ...s,
    market: {
      dayKey,
      listings: generateDailyMarket(s.uid, dayKey, safeNow, 0),
      refreshCount: 0
    }
  }));

  // Idempotency guard (skip for passive SYNC_TIME)
  if (action.type !== 'SYNC_TIME' && state.processedActionIds.includes(action.actionId)) {
    return { ok: true, message: 'Aksi sudah diproses sebelumnya.', state };
  }

  const dayKey = getJakartaDayKey(safeNow);

  // Seamless upgrade for existing same-day saves created when market had < 6 listings
  if (
    state.market.dayKey === dayKey &&
    state.market.listings.length < ECONOMY_CONFIG.marketListingsPerDay
  ) {
    const regenerated = generateDailyMarket(
      state.uid,
      dayKey,
      safeNow,
      state.market.refreshCount ?? 0
    );
    const existingIds = new Set(state.market.listings.map(l => l.id));
    const extras = regenerated
      .filter(l => !existingIds.has(l.id))
      .slice(0, ECONOMY_CONFIG.marketListingsPerDay - state.market.listings.length);
    if (extras.length > 0) {
      state = {
        ...state,
        market: {
          ...state.market,
          listings: [...state.market.listings, ...extras]
        }
      };
    }
  }

  switch (action.type) {
    case 'SYNC_TIME': {
      return { ok: true, message: 'Waktu tersinkron.', state };
    }

    case 'CLAIM_DAILY_STREAK': {
      if (state.streak.lastClaimDayKey === dayKey) {
        return { ok: false, error: 'Bonus login harian sudah diklaim hari ini.', message: 'Sudah diklaim.', state };
      }
      const nextDay =
        state.streak.lastClaimDayKey === ''
          ? 1
          : state.streak.currentDay >= 7
            ? 1
            : state.streak.currentDay + 1;
      const rewardCoins = ECONOMY_CONFIG.streakCoinsByDay[nextDay - 1] || 35;
      const rewardXp = ECONOMY_CONFIG.streakXpByDay[nextDay - 1] || 20;

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins + rewardCoins,
          totalCoinsEarned: state.economy.totalCoinsEarned + rewardCoins
        },
        streak: {
          currentDay: nextDay,
          lastClaimDayKey: dayKey,
          totalLoginDays: state.streak.totalLoginDays + 1
        }
      };
      state = addXp(state, rewardXp);
      state = pushLog(state, createLog('streak', `Bonus Login Hari ke-${nextDay} (+${rewardCoins} Coin)`, rewardCoins, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Bonus login hari ke-${nextDay} diterima: +${rewardCoins} Coin.`, state };
    }

    case 'CARE_GECKO': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Gecko tidak ditemukan.', state };

      // Care items strictly affect NON-GENETIC condition only! Never touch polygenic or alleles.
      let hunger = gecko.care.hunger;
      let health = gecko.care.health;
      let happiness = gecko.care.happiness;
      let supplementedUntilMs = gecko.care.supplementedUntilMs;
      let label = 'Pembersihan kandang';
      const nextInventory = { ...state.inventory };

      if ((action.itemId === 'crickets_pack' || action.itemId === 'dubia_pack') && hunger >= 100) {
        return {
          ok: false,
          error: `${gecko.name} sudah kenyang (Full)! Tunggu hingga mulai lapar sebelum memberi makan lagi.`,
          message: `${gecko.name} sudah kenyang (Full)!`,
          state
        };
      }

      if (action.itemId !== 'free_clean') {
        const qty = nextInventory[action.itemId] || 0;
        if (qty <= 0) {
          return { ok: false, error: 'Stok item habis. Beli terlebih dahulu di Toko.', message: 'Stok habis.', state };
        }
        nextInventory[action.itemId] = qty - 1;
      }

      if (action.itemId === 'calcium_d3' && supplementedUntilMs > safeNow) {
        const remainMin = Math.ceil((supplementedUntilMs - safeNow) / 60000);
        return {
          ok: false,
          error: `Suplemen Kalsium + D3 masih aktif pada ${gecko.name} (±${remainMin} menit tersisa). Tidak dapat ditumpuk.`,
          message: 'Suplemen masih aktif.',
          state
        };
      }

      if (action.itemId === 'crickets_pack') {
        hunger = Math.min(100, hunger + 34);
        happiness = Math.min(100, happiness + 8);
        health = Math.min(100, health + 5);
        label = `Memberi Jangkrik ke ${gecko.name}`;
      } else if (action.itemId === 'dubia_pack') {
        hunger = Math.min(100, hunger + 55);
        happiness = Math.min(100, happiness + 14);
        health = Math.min(100, health + 12);
        label = `Memberi Dubia Roach ke ${gecko.name}`;
      } else if (action.itemId === 'calcium_d3') {
        health = Math.min(100, health + 20);
        supplementedUntilMs = safeNow + 15 * 60 * 1000;
        label = `Memberi Kalsium + D3 ke ${gecko.name} (aktif 15 menit)`;
      } else {
        happiness = Math.min(100, happiness + 12);
        health = Math.min(100, health + 4);
      }

      const updatedGecko: VirtualGecko = {
        ...gecko,
        care: {
          ...gecko.care,
          hunger,
          health,
          happiness,
          lastCareAtMs: safeNow,
          supplementedUntilMs
        }
      };

      state = {
        ...state,
        inventory: nextInventory,
        geckos: { ...state.geckos, [gecko.id]: updatedGecko }
      };
      state = addXp(state, ECONOMY_CONFIG.xpPerCareAction);
      state = advanceMission(state, 'care', 1);
      state = pushLog(state, createLog('care', label, 0, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `${label} berhasil.`, state };
    }

    case 'WATER_GECKO': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Gecko tidak ditemukan.', state };

      const care = normalizeGeckoCare(gecko.care);
      const cooldownUntil = care.waterCooldownUntilMs || 0;
      if (safeNow < cooldownUntil) {
        const waitSec = Math.ceil((cooldownUntil - safeNow) / 1000);
        return { ok: false, error: `Tunggu ${waitSec} detik sebelum mengisi air lagi.`, message: `Cooldown ${waitSec}d.`, state };
      }

      const timer = getActiveTimerConfig();
      const waterBefore = care.water;
      if (waterBefore >= 100) {
        return {
          ok: false,
          error: `Air minum ${gecko.name} masih penuh (Full)!`,
          message: `Air minum ${gecko.name} masih penuh (Full)!`,
          state
        };
      }

      const nextWater = Math.min(100, waterBefore + 34);
      const nextHealth = Math.min(100, care.health + (waterBefore < 90 ? 3 : 0));
      const nextHappiness = Math.min(100, care.happiness + (waterBefore < 95 ? 4 : 0));
      const meaningful = waterBefore < 100;

      const updatedGecko: VirtualGecko = {
        ...gecko,
        care: {
          ...care,
          water: nextWater,
          health: nextHealth,
          happiness: nextHappiness,
          lastCareAtMs: safeNow,
          lastWaterAtMs: safeNow,
          waterCooldownUntilMs: safeNow + timer.waterActionCooldownMs
        }
      };

      state = {
        ...state,
        geckos: { ...state.geckos, [gecko.id]: updatedGecko }
      };
      if (meaningful) {
        state = addXp(state, 6);
        if (waterBefore < 90) {
          state = advanceMission(state, 'care', 1);
        }
      }
      state = pushLog(
        state,
        createLog('care', `Mengisi air minum ${gecko.name} (${waterBefore}% → ${nextWater}%)`, 0, 0, safeNow, action.actionId)
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: nextWater >= 100 ? `Water dish ${gecko.name} sudah penuh (Full)!` : `Water dish ${gecko.name} terisi (+${nextWater - waterBefore}%).`,
        state,
        petAction: { geckoId: gecko.id, action: 'water' }
      };
    }

    case 'INTERACT_GECKO': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Gecko tidak ditemukan.', state };

      const care = normalizeGeckoCare(gecko.care);
      const cooldownUntil = care.interactCooldownUntilMs || 0;
      if (safeNow < cooldownUntil) {
        const waitSec = Math.ceil((cooldownUntil - safeNow) / 1000);
        return { ok: false, error: `Tunggu ${waitSec} detik sebelum berinteraksi lagi.`, message: `Cooldown ${waitSec}d.`, state };
      }

      const timer = getActiveTimerConfig();
      const loveBefore = care.love;
      const nextLove = Math.min(100, loveBefore + 25);
      const nextHappiness = Math.min(100, care.happiness + (loveBefore < 100 ? 6 : 0));
      const meaningful = loveBefore < 100;

      const updatedGecko: VirtualGecko = {
        ...gecko,
        care: {
          ...care,
          love: nextLove,
          happiness: nextHappiness,
          lastCareAtMs: safeNow,
          lastInteractAtMs: safeNow,
          interactCooldownUntilMs: safeNow + timer.interactActionCooldownMs
        }
      };

      state = {
        ...state,
        geckos: { ...state.geckos, [gecko.id]: updatedGecko }
      };
      if (meaningful) {
        state = addXp(state, 5);
      }
      state = pushLog(
        state,
        createLog('care', `Berinteraksi dengan ${gecko.name} (Love ${loveBefore}% → ${nextLove}%)`, 0, 0, safeNow, action.actionId)
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: meaningful ? `${gecko.name} senang! Love +${nextLove - loveBefore}%.` : `${gecko.name} sangat menyukaimu (Love Full)!`,
        state,
        petAction: { geckoId: gecko.id, action: 'interact' }
      };
    }

    case 'FEED_PET': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Gecko tidak ditemukan.', state };

      const care = normalizeGeckoCare(gecko.care);
      if (care.hunger >= 100) {
        return {
          ok: false,
          error: `${gecko.name} sudah kenyang (Full)! Tunggu hingga mulai lapar sebelum memberi makan lagi.`,
          message: `${gecko.name} sudah kenyang (Full)!`,
          state
        };
      }

      const cooldownUntil = care.feedCooldownUntilMs || 0;
      if (safeNow < cooldownUntil) {
        const waitSec = Math.ceil((cooldownUntil - safeNow) / 1000);
        return { ok: false, error: `Tunggu ${waitSec} detik sebelum memberi makan lagi.`, message: `Cooldown ${waitSec}d.`, state };
      }

      const preferred = action.preferredItem === 'dubia_pack' ? 'dubia_pack' : 'crickets_pack';
      const fallback = preferred === 'crickets_pack' ? 'dubia_pack' : 'crickets_pack';
      const chosenFood: 'crickets_pack' | 'dubia_pack' | null =
        (state.inventory[preferred] || 0) > 0
          ? preferred
          : (state.inventory[fallback] || 0) > 0
            ? fallback
            : null;

      if (!chosenFood) {
        return {
          ok: false,
          error: 'Stok pakan habis. Beli Jangkrik atau Dubia di menu Toko.',
          message: 'Stok pakan habis.',
          state
        };
      }

      const timer = getActiveTimerConfig();
      const fullnessGain = chosenFood === 'dubia_pack' ? 55 : 34;
      const healthGain = chosenFood === 'dubia_pack' ? 12 : 5;
      const happyGain = chosenFood === 'dubia_pack' ? 14 : 8;
      const loveGain = chosenFood === 'dubia_pack' ? 5 : 3;
      const prevHungerDisplay = Math.max(0, 100 - care.hunger);
      const nextFullness = Math.min(100, care.hunger + fullnessGain);
      const nextHungerDisplay = Math.max(0, 100 - nextFullness);
      const foodLabel = chosenFood === 'dubia_pack' ? 'Dubia' : 'Jangkrik';

      const updatedGecko: VirtualGecko = {
        ...gecko,
        care: {
          ...care,
          hunger: nextFullness,
          love: Math.min(100, care.love + loveGain),
          health: Math.min(100, care.health + healthGain),
          happiness: Math.min(100, care.happiness + happyGain),
          lastCareAtMs: safeNow,
          lastFeedAtMs: safeNow,
          feedCooldownUntilMs: safeNow + timer.feedActionCooldownMs
        }
      };

      state = {
        ...state,
        inventory: {
          ...state.inventory,
          [chosenFood]: Math.max(0, (state.inventory[chosenFood] || 0) - 1)
        },
        geckos: { ...state.geckos, [gecko.id]: updatedGecko }
      };
      if (prevHungerDisplay > 0) {
        state = addXp(state, ECONOMY_CONFIG.xpPerCareAction);
        state = advanceMission(state, 'care', 1);
      }
      state = pushLog(
        state,
        createLog('care', `Memberi ${foodLabel} ke ${gecko.name} (Hunger ${prevHungerDisplay}% → ${nextHungerDisplay}%)`, 0, 0, safeNow, action.actionId)
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: `${gecko.name} memakan ${foodLabel}! Hunger berkurang menjadi ${nextHungerDisplay}%.`,
        state,
        petAction: { geckoId: gecko.id, action: 'eat', foodUsed: chosenFood }
      };
    }

    case 'CARE_ALL_FREE': {
      const ids = Object.keys(state.geckos);
      if (ids.length === 0) return { ok: false, error: 'Belum ada gecko.', message: 'Belum ada gecko.', state };
      const nextGeckos: Record<string, VirtualGecko> = {};
      for (const id of ids) {
        const g = state.geckos[id];
        nextGeckos[id] = {
          ...g,
          care: {
            ...g.care,
            happiness: Math.min(100, g.care.happiness + 10),
            health: Math.min(100, g.care.health + 3),
            lastCareAtMs: safeNow
          }
        };
      }
      state = { ...state, geckos: nextGeckos };
      state = addXp(state, ECONOMY_CONFIG.xpPerCareAction);
      state = advanceMission(state, 'care', 1);
      state = pushLog(state, createLog('care', `Cek & bersihkan seluruh kandang (${ids.length} gecko)`, 0, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Semua ${ids.length} kandang dibersihkan.`, state };
    }

    case 'TOGGLE_LOCK_GECKO': {
      const g = state.geckos[action.geckoId];
      if (!g) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Tidak ditemukan.', state };
      state = {
        ...state,
        geckos: { ...state.geckos, [g.id]: { ...g, locked: !g.locked } }
      };
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: g.locked ? `${g.name} dibuka kuncinya.` : `${g.name} dikunci sebagai holdback.`, state };
    }

    case 'RENAME_GECKO': {
      const g = state.geckos[action.geckoId];
      const cleanName = action.name.trim().slice(0, 24);
      if (!g || !cleanName) return { ok: false, error: 'Nama tidak valid.', message: 'Nama tidak valid.', state };
      state = {
        ...state,
        geckos: { ...state.geckos, [g.id]: { ...g, name: cleanName } }
      };
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Nama diperbarui menjadi ${cleanName}.`, state };
    }

    case 'START_PAIRING': {
      const sire = state.geckos[action.sireId];
      const dam = state.geckos[action.damId];
      if (!sire || !dam) return { ok: false, error: 'Pilih indukan jantan dan betina yang valid.', message: 'Indukan tidak valid.', state };
      if (sire.id === dam.id || sire.sex !== 'male' || dam.sex !== 'female') {
        return { ok: false, error: 'Pairing wajib 1 Jantan (Sire) × 1 Betina (Dam).', message: 'Jenis kelamin tidak sesuai.', state };
      }
      if (sire.locked || dam.locked) {
        return { ok: false, error: 'Indukan sedang dikunci. Buka kunci terlebih dahulu di halaman Koleksi.', message: 'Indukan terkunci.', state };
      }
      if (sire.stage !== 'adult' || dam.stage !== 'adult') {
        return { ok: false, error: 'Kedua indukan harus berstatus Adult untuk pairing.', message: 'Belum dewasa.', state };
      }
      const sirePairingReadyAt = sire.pairingReadyAtMs ?? sire.adultAtMs;
      const damPairingReadyAt = dam.pairingReadyAtMs ?? dam.adultAtMs;
      if (safeNow < sirePairingReadyAt || safeNow < damPairingReadyAt) {
        return {
          ok: false,
          error: 'Indukan Adult harus menunggu masa siap pairing (24 jam setelah Adult) sebelum dapat digunakan.',
          message: 'Belum siap pairing.',
          state
        };
      }
      if (sire.breedCooldownUntilMs > safeNow || dam.breedCooldownUntilMs > safeNow) {
        return { ok: false, error: 'Salah satu indukan masih dalam masa istirahat (cooldown).', message: 'Sedang cooldown.', state };
      }
      // Dual Egg System strictly requires at least 2 free egg slots in the incubator
      if (getFreeIncubatorEggSlots(state) < 2) {
        return {
          ok: false,
          error: 'Slot Inkubator tidak cukup (dibutuhkan 2 slot telur kosong untuk pairing).',
          message: 'Inkubator kurang dari 2 slot.',
          state
        };
      }
      if (state.economy.energy < ECONOMY_CONFIG.pairingEnergyCost) {
        return { ok: false, error: `Energy tidak cukup (butuh ${ECONOMY_CONFIG.pairingEnergyCost} Energy).`, message: 'Energy kurang.', state };
      }

      const forecast = calculatePairingForecast(sire, dam);
      const timer = getActiveTimerConfig();
      let clutchId = `cl-${safeNow}-${Math.floor(rng() * 100000)}`;
      let clutchAttempt = 0;
      while (state.clutches[clutchId]) {
        clutchAttempt += 1;
        clutchId = `cl-${safeNow}-${Math.floor(rng() * 100000)}-${clutchAttempt}`;
      }
      const eggCount = 2; // Dual Egg System: every pairing strictly produces 2 independent eggs

      const rolledEggs: VirtualClutch['eggs'] = [];
      let maxHatchAtMs = safeNow;
      let maxDurationMs = 0;

      for (let i = 0; i < eggCount; i++) {
        const eggId = `${clutchId}-e${i + 1}`;
        const baby = rollOffspringGecko({
          id: `gk-pending-${clutchId}-${i + 1}`,
          name: `Hatchling #${i + 1}`,
          sire,
          dam,
          incubationTemp: action.incubationTemp,
          hatchAtMs: safeNow, // Finalized when confirmed into collection
          rng
        });
        const eggDurationMs = timer.incubationMsByRarity[baby.rarity] || timer.incubationMsByRarity.Common;
        const eggHatchAtMs = safeNow + eggDurationMs;
        maxHatchAtMs = Math.max(maxHatchAtMs, eggHatchAtMs);
        maxDurationMs = Math.max(maxDurationMs, eggDurationMs);

        rolledEggs.push({
          eggId,
          status: 'incubating',
          durationMs: eggDurationMs,
          hatchAtMs: eggHatchAtMs,
          pendingGecko: baby
        });
      }

      const clutch: VirtualClutch = {
        id: clutchId,
        sireId: sire.id,
        damId: dam.id,
        sireName: sire.name,
        damName: dam.name,
        pairedAtMs: safeNow,
        hatchAtMs: maxHatchAtMs,
        durationMs: maxDurationMs,
        incubationTemp: action.incubationTemp,
        speedBoostMsApplied: 0,
        eggs: rolledEggs,
        expectedProbabilities: forecast.combinedOutcomes,
        hasMixedAlbinoConflict: forecast.hasMixedAlbinoConflict,
        warnings: forecast.warnings
      };

      state = {
        ...state,
        economy: {
          ...state.economy,
          energy: state.economy.energy - ECONOMY_CONFIG.pairingEnergyCost
        },
        stats: {
          ...state.stats,
          totalPairs: state.stats.totalPairs + 1
        },
        geckos: {
          ...state.geckos,
          [sire.id]: { ...sire, breedCooldownUntilMs: safeNow + timer.maleBreedCooldownMs },
          [dam.id]: { ...dam, breedCooldownUntilMs: safeNow + timer.femaleBreedCooldownMs }
        },
        clutches: {
          ...state.clutches,
          [clutch.id]: clutch
        }
      };

      // Pairing reward granted strictly ONCE per pairing (never doubled for 2 eggs)
      state = addXp(state, ECONOMY_CONFIG.xpPerPair);
      state = advanceMission(state, 'pair', 1);
      state = pushLog(state, createLog('pair', `Pairing ${sire.name} × ${dam.name} menghasilkan 2 telur di Inkubator.`, 0, -ECONOMY_CONFIG.pairingEnergyCost, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: 'Pairing berhasil! 2 telur masuk Inkubator Virtual.', state };
    }

    case 'SPEEDUP_CLUTCH': {
      const clutch = state.clutches[action.clutchId];
      if (!clutch) return { ok: false, error: 'Clutch tidak ditemukan.', message: 'Tidak ditemukan.', state };
      if (isClutchReady(clutch, safeNow)) return { ok: false, error: 'Kedua telur sudah siap menetas!', message: 'Sudah siap.', state };

      const boosterId = action.boosterId || 'incubator_boost';
      const reduction = BOOSTER_REDUCTION_MS_MAP[boosterId];
      const boosterDef = SHOP_ITEM_MAP[boosterId];
      if (!reduction || !boosterDef) {
        return { ok: false, error: 'Jenis booster tidak valid.', message: 'Booster tidak valid.', state };
      }

      const qty = state.inventory[boosterId] || 0;
      if (qty <= 0) {
        return { ok: false, error: `Stok ${boosterDef.name} habis. Beli di Virtual Shop.`, message: 'Item habis.', state };
      }

      let maxNextHatchAt = safeNow;
      let totalAppliedReduction = 0;
      const updatedEggs = clutch.eggs.map(egg => {
        // If this egg is already ready, leave it untouched and only reduce still-incubating egg(s)
        if (isEggReady(egg, clutch, safeNow)) {
          return { ...egg, status: egg.status === 'incubating' ? ('ready' as const) : egg.status };
        }
        const curHatchAt = getEggHatchAtMs(egg, clutch);
        const nextEggHatchAt = Math.max(safeNow, curHatchAt - reduction);
        totalAppliedReduction = Math.max(totalAppliedReduction, Math.max(0, curHatchAt - nextEggHatchAt));
        maxNextHatchAt = Math.max(maxNextHatchAt, nextEggHatchAt);
        return {
          ...egg,
          hatchAtMs: nextEggHatchAt,
          status: nextEggHatchAt <= safeNow && egg.status === 'incubating' ? ('ready' as const) : egg.status
        };
      });

      const updatedClutch: VirtualClutch = {
        ...clutch,
        hatchAtMs: maxNextHatchAt,
        speedBoostMsApplied: clutch.speedBoostMsApplied + totalAppliedReduction,
        eggs: updatedEggs
      };

      state = {
        ...state,
        inventory: { ...state.inventory, [boosterId]: qty - 1 },
        clutches: { ...state.clutches, [clutch.id]: updatedClutch }
      };
      state = pushLog(state, createLog('care', `${boosterDef.name} digunakan pada clutch ${clutch.sireName} × ${clutch.damName}.`, 0, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: maxNextHatchAt <= safeNow
          ? `${boosterDef.name} digunakan! Kedua telur siap menetas.`
          : `${boosterDef.name} berhasil mengurangi waktu inkubasi telur yang berjalan.`,
        state
      };
    }

    case 'REVEAL_CLUTCH': {
      const clutch = state.clutches[action.clutchId];
      if (!clutch) return { ok: false, error: 'Clutch tidak ditemukan.', message: 'Tidak ditemukan.', state };
      if (!isClutchReady(clutch, safeNow)) {
        return { ok: false, error: 'Kedua telur belum selesai diinkubasi.', message: 'Belum siap.', state };
      }
      if (!clutch.revealedAtMs) {
        const updatedClutch: VirtualClutch = {
          ...clutch,
          revealedAtMs: safeNow,
          eggs: clutch.eggs.map(e => ({ ...e, status: e.status === 'incubating' ? 'ready' : e.status }))
        };
        state = {
          ...state,
          clutches: { ...state.clutches, [clutch.id]: updatedClutch }
        };
        state = markActionProcessed(state, action.actionId, safeNow);
      }
      return { ok: true, message: 'Hasil kedua telur siap dipilih.', state };
    }

    case 'HATCH_CLUTCH': {
      const clutch = state.clutches[action.clutchId];
      if (!clutch) return { ok: false, error: 'Clutch tidak ditemukan atau sudah diselesaikan.', message: 'Tidak ditemukan.', state };
      if (!isClutchReady(clutch, safeNow)) {
        return { ok: false, error: 'Kedua telur belum selesai diinkubasi.', message: 'Belum waktunya menetas.', state };
      }

      const validEggs = clutch.eggs.filter(e => Boolean(e.pendingGecko));
      if (validEggs.length === 0) {
        return { ok: false, error: 'Data telur tidak valid.', message: 'Data tidak valid.', state };
      }

      // One-Gecko Selection Rule: player MUST select exactly 1 hatchling when clutch has 2 eggs
      const targetEgg =
        action.selectedEggId
          ? validEggs.find(e => e.eggId === action.selectedEggId)
          : validEggs.length === 1
            ? validEggs[0]
            : undefined;

      if (!targetEgg || !targetEgg.pendingGecko) {
        return {
          ok: false,
          error: 'Pilih tepat 1 hatchling untuk disimpan ke koleksi.',
          message: 'Pilih 1 hatchling.',
          state
        };
      }

      // Capacity check: strictly requires 1 free collection slot before confirming
      const currentCount = Object.keys(state.geckos).length;
      if (currentCount + 1 > state.farm.rackSlots) {
        return {
          ok: false,
          error: 'Slot koleksi penuh (butuh minimal 1 slot kosong). Jual gecko atau upgrade rack.',
          message: 'Rack penuh.',
          state
        };
      }

      const timer = getActiveTimerConfig();
      const baseBaby = targetEgg.pendingGecko;
      let permanentId = `gk-${safeNow}-${Math.floor(rng() * 999999)}`;
      let idAttempt = 0;
      while (state.geckos[permanentId]) {
        idAttempt += 1;
        permanentId = `gk-${safeNow}-${Math.floor(rng() * 999999)}-${idAttempt}`;
      }
      const extraAdultMs = timer.growthMsByRarityExtra[baseBaby.rarity] || 0;
      const adultAtMs = safeNow + timer.growthToAdultMs + extraAdultMs;
      const savedBaby: VirtualGecko = {
        ...baseBaby,
        id: permanentId,
        name: `Hatch #${state.stats.totalHatched + 1}`,
        birthAtMs: safeNow,
        juvenileAtMs: safeNow + timer.growthToJuvenileMs,
        adultAtMs,
        pairingReadyAtMs: adultAtMs + timer.adultPairingReadyDelayMs,
        care: {
          ...normalizeGeckoCare(baseBaby.care),
          lastCareAtMs: safeNow
        }
      };

      const nextGeckos = {
        ...state.geckos,
        [savedBaby.id]: savedBaby
      };
      // Collection, Dex discovery, and rewards apply ONLY to the 1 chosen hatchling
      const dexOutcome = registerDexDiscovery(state, savedBaby, safeNow);
      const categoryCoins = dexOutcome.completedCategories.reduce((sum, c) => sum + c.coins, 0);
      const categoryXp = dexOutcome.completedCategories.reduce((sum, c) => sum + c.xp, 0);
      const totalDexCoins = dexOutcome.discoveryCoins + categoryCoins;
      const totalDexXp = dexOutcome.discoveryXp + categoryXp;
      const hasAdoptedOutEgg = validEggs.length > 1;
      const adoptionBonusCoins = hasAdoptedOutEgg ? ECONOMY_CONFIG.adoptionReleaseCoins : 0;
      const adoptionBonusXp = hasAdoptedOutEgg ? ECONOMY_CONFIG.adoptionReleaseXp : 0;
      const totalCoinsEarnedNow = totalDexCoins + adoptionBonusCoins;

      // Permanently remove clutch so unchosen hatchling is adopted out and choice cannot be undone
      const nextClutches = { ...state.clutches };
      delete nextClutches[clutch.id];

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins + totalCoinsEarnedNow,
          totalCoinsEarned: state.economy.totalCoinsEarned + totalCoinsEarnedNow
        },
        stats: {
          ...state.stats,
          totalHatched: state.stats.totalHatched + 1,
          maxGeneration: Math.max(state.stats.maxGeneration, savedBaby.generation)
        },
        geckos: nextGeckos,
        clutches: nextClutches,
        dex: dexOutcome.nextDex,
        dexRewards: dexOutcome.nextDexRewards
      };

      // Hatch XP & mission progress granted strictly ONCE; unchosen 2nd egg grants adoption release bonus
      state = addXp(state, ECONOMY_CONFIG.xpPerHatch + totalDexXp + adoptionBonusXp);
      state = advanceMission(state, 'hatch', 1);
      const adoptNotice = hasAdoptedOutEgg
        ? ` · Telur ke-2 dilepas adopsi (+${adoptionBonusCoins} Coin, +${adoptionBonusXp} XP)`
        : '';
      const catNotice = dexOutcome.completedCategories.length > 0
        ? ` · Kategori ${dexOutcome.completedCategories.map(c => c.category).join(', ')} selesai (+${categoryCoins} Coin)!`
        : '';
      state = pushLog(
        state,
        createLog(
          'hatch',
          `Menyimpan ${savedBaby.name} (${savedBaby.displayMorph} · ${savedBaby.rarity}) dari clutch ${clutch.sireName} × ${clutch.damName}${adoptNotice}${dexOutcome.discoveryCoins > 0 ? ` · Dex baru +${dexOutcome.discoveryCoins} Coin!` : ''}${catNotice}`,
          totalCoinsEarnedNow,
          0,
          safeNow,
          action.actionId
        )
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: `${savedBaby.name} (${savedBaby.displayMorph}) disimpan ke koleksi!${hasAdoptedOutEgg ? ` Telur ke-2 dilepas adopsi (+${adoptionBonusCoins} Coin, +${adoptionBonusXp} XP).` : ''}${dexOutcome.discoveryCoins > 0 ? ` Dex baru: +${dexOutcome.discoveryCoins} Coin.` : ''}${catNotice}`,
        state,
        hatchedGeckos: [savedBaby]
      };
    }

    case 'USE_GENETIC_TEST': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Tidak ditemukan.', state };
      if (gecko.unknownToPlayer.possibleHets.length === 0) {
        return { ok: false, error: 'Seluruh status genetik gecko ini sudah diketahui.', message: 'Sudah terverifikasi.', state };
      }
      const qty = state.inventory.genetic_test_kit || 0;
      if (qty <= 0) {
        return { ok: false, error: 'Stok Genetic Test Kit habis. Beli di Toko.', message: 'Stok habis.', state };
      }

      const { updated, results } = revealUnknownGenetics(gecko);
      state = {
        ...state,
        inventory: { ...state.inventory, genetic_test_kit: qty - 1 },
        geckos: { ...state.geckos, [updated.id]: updated }
      };
      state = pushLog(
        state,
        createLog(
          'test',
          `Genetic Test ${updated.name}: ${results.map(r => `${r.geneName} = ${r.status === 'confirmed_het' ? '100% Het' : 'Non-Carrier'}`).join(', ')}`,
          0,
          0,
          safeNow,
          action.actionId
        )
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: `Hasil Genetic Test ${updated.name} berhasil diungkap.`,
        state,
        testReveal: { geckoId: updated.id, results }
      };
    }

    case 'USE_ENERGY_PACK': {
      const qty = state.inventory.electrolyte_drink || 0;
      if (qty <= 0) return { ok: false, error: 'Stok Energy Refill Pack habis.', message: 'Stok habis.', state };
      if (state.economy.energy >= state.economy.maxEnergy) {
        return { ok: false, error: 'Energy sudah penuh.', message: 'Energy penuh.', state };
      }
      const gained = Math.min(3, state.economy.maxEnergy - state.economy.energy);
      state = {
        ...state,
        inventory: { ...state.inventory, electrolyte_drink: qty - 1 },
        economy: { ...state.economy, energy: state.economy.energy + gained }
      };
      state = pushLog(state, createLog('care', `Menggunakan Energy Refill Pack (+${gained} Energy)`, 0, gained, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Energy bertambah +${gained}.`, state };
    }

    case 'BUY_SHOP_ITEM': {
      const item = SHOP_ITEM_MAP[action.itemId];
      const qty = Math.max(1, Math.min(10, Math.floor(action.quantity || 1)));
      if (!item) return { ok: false, error: 'Item tidak ditemukan.', message: 'Item tidak valid.', state };

      if (item.category === 'decor') {
        if (state.farm.unlockedDecorIds.includes(item.id)) {
          return { ok: false, error: 'Dekorasi ini sudah dimiliki.', message: 'Sudah dimiliki.', state };
        }
        if (state.economy.coins < item.price) {
          return { ok: false, error: 'Gecko Coin tidak cukup.', message: 'Coin kurang.', state };
        }
        state = {
          ...state,
          economy: {
            ...state.economy,
            coins: state.economy.coins - item.price,
            totalCoinsSpent: state.economy.totalCoinsSpent + item.price
          },
          farm: {
            ...state.farm,
            unlockedDecorIds: [...state.farm.unlockedDecorIds, item.id],
            activeDecorId: item.id
          }
        };
        state = pushLog(state, createLog('buy', `Membeli tema ${item.name}`, -item.price, 0, safeNow, action.actionId));
        state = markActionProcessed(state, action.actionId, safeNow);
        return { ok: true, message: `Tema ${item.name} berhasil dibuka dan diaktifkan.`, state };
      }

      if (item.id === 'electrolyte_drink' && state.economy.energy >= state.economy.maxEnergy) {
        return {
          ok: false,
          error: 'Energy sudah penuh. Pembelian Energy Refill Pack ditolak sampai Energy digunakan.',
          message: 'Energy sudah penuh.',
          state
        };
      }

      const boughtToday = state.economy.dailyBuyCounts[item.id] || 0;
      if (item.maxDailyBuy && boughtToday + qty > item.maxDailyBuy) {
        return { ok: false, error: `Batas beli harian item ini adalah ${item.maxDailyBuy}x.`, message: 'Batas harian tercapai.', state };
      }

      const totalCost = item.price * qty;
      if (state.economy.coins < totalCost) {
        return { ok: false, error: `Gecko Coin tidak cukup (butuh ${totalCost}).`, message: 'Coin kurang.', state };
      }

      const packSize = item.packSize && item.packSize > 1 ? item.packSize : 1;
      const unitsGranted = qty * packSize;

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins - totalCost,
          totalCoinsSpent: state.economy.totalCoinsSpent + totalCost,
          dailyBuyCounts: {
            ...state.economy.dailyBuyCounts,
            [item.id]: boughtToday + qty
          }
        },
        inventory: {
          ...state.inventory,
          [item.id]: (state.inventory[item.id] || 0) + unitsGranted
        }
      };
      state = pushLog(state, createLog('buy', `Membeli ${unitsGranted}× ${item.name}`, -totalCost, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Berhasil membeli ${unitsGranted}× ${item.name}.`, state };
    }

    case 'EQUIP_DECOR': {
      if (!state.farm.unlockedDecorIds.includes(action.decorId)) {
        return { ok: false, error: 'Tema belum dimiliki.', message: 'Belum dimiliki.', state };
      }
      state = { ...state, farm: { ...state.farm, activeDecorId: action.decorId } };
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: 'Tema terrarium diperbarui.', state };
    }

    case 'BUY_UPGRADE': {
      const def = FARM_UPGRADES.find(u => u.id === action.upgradeId);
      if (!def) return { ok: false, error: 'Upgrade tidak valid.', message: 'Tidak valid.', state };
      const lvl = getUpgradeLevel(state, action.upgradeId);
      if (lvl >= def.maxLevel) return { ok: false, error: 'Upgrade sudah di level maksimal.', message: 'Maksimal.', state };

      if (action.upgradeId === 'rack_slot') {
        const requiredFarmLevel = getRackUpgradeRequiredLevel(lvl);
        if (requiredFarmLevel !== null && state.farm.level < requiredFarmLevel) {
          return {
            ok: false,
            error: `Rack Collection upgrade berikutnya terbuka di Farm Level ${requiredFarmLevel} (saat ini Level ${state.farm.level}).`,
            message: `Butuh Farm Level ${requiredFarmLevel}.`,
            state
          };
        }
      }

      if (action.upgradeId === 'max_energy' && state.economy.maxEnergy >= ECONOMY_CONFIG.maxEnergyCap) {
        return {
          ok: false,
          error: `Kapasitas Energy sudah mencapai batas maksimal (${ECONOMY_CONFIG.maxEnergyCap}).`,
          message: 'Kapasitas maksimal.',
          state
        };
      }

      const cost = getUpgradeCost(state, action.upgradeId);
      if (state.economy.coins < cost) return { ok: false, error: `Gecko Coin tidak cukup (butuh ${cost}).`, message: 'Coin kurang.', state };

      const prevUpgradeLvl = state.economy.energyUpgradeLevel ?? 0;
      const prevFarmBonus = state.economy.farmLevelEnergyBonus ?? 0;
      const nextUpgradeLvl = action.upgradeId === 'max_energy' ? prevUpgradeLvl + 1 : prevUpgradeLvl;
      const nextMaxEnergy = action.upgradeId === 'max_energy'
        ? Math.min(
            ECONOMY_CONFIG.maxEnergyCap,
            Math.max(state.economy.maxEnergy + def.step, ECONOMY_CONFIG.baseMaxEnergy + nextUpgradeLvl + prevFarmBonus)
          )
        : state.economy.maxEnergy;

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins - cost,
          totalCoinsSpent: state.economy.totalCoinsSpent + cost,
          // Capacity upgrade does NOT automatically refill current Energy
          maxEnergy: nextMaxEnergy,
          energyUpgradeLevel: nextUpgradeLvl,
          farmLevelEnergyBonus: prevFarmBonus
        },
        farm: {
          ...state.farm,
          rackSlots: action.upgradeId === 'rack_slot' ? Math.min(ECONOMY_CONFIG.maxRackSlots, state.farm.rackSlots + def.step) : state.farm.rackSlots,
          incubatorSlots: action.upgradeId === 'incubator_slot' ? Math.min(ECONOMY_CONFIG.maxIncubatorSlots, state.farm.incubatorSlots + def.step) : state.farm.incubatorSlots
        }
      };
      state = pushLog(state, createLog('upgrade', `Upgrade ${def.name} (+${def.step})`, -cost, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `${def.name} berhasil ditingkatkan!`, state };
    }

    case 'SELL_GECKO': {
      const gecko = state.geckos[action.geckoId];
      if (!gecko) return { ok: false, error: 'Gecko tidak ditemukan.', message: 'Tidak ditemukan.', state };
      if (gecko.locked) return { ok: false, error: 'Buka kunci holdback terlebih dahulu sebelum menjual.', message: 'Gecko terkunci.', state };
      if (Object.keys(state.geckos).length <= 1) {
        return { ok: false, error: 'Sisakan minimal 1 gecko di farm Anda.', message: 'Minimal 1 gecko.', state };
      }

      const sellPrice = gecko.estimatedValue;
      const nextGeckos = { ...state.geckos };
      delete nextGeckos[gecko.id];

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins + sellPrice,
          totalCoinsEarned: state.economy.totalCoinsEarned + sellPrice
        },
        stats: {
          ...state.stats,
          totalSales: state.stats.totalSales + 1
        },
        geckos: nextGeckos
      };
      state = addXp(state, ECONOMY_CONFIG.xpPerSale);
      state = advanceMission(state, 'sell', 1);
      state = pushLog(state, createLog('sell', `Menjual ${gecko.name} (${gecko.displayMorph})`, sellPrice, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `${gecko.name} terjual seharga ${sellPrice} Coin.`, state };
    }

    case 'BUY_MARKET_GECKO': {
      const listing = state.market.listings.find(l => l.id === action.listingId);
      if (!listing || listing.sold) return { ok: false, error: 'Listing tidak tersedia.', message: 'Sudah terjual.', state };
      if (Object.keys(state.geckos).length >= state.farm.rackSlots) {
        return { ok: false, error: 'Slot rack penuh. Jual gecko atau upgrade rack.', message: 'Rack penuh.', state };
      }
      if (state.economy.coins < listing.price) {
        return { ok: false, error: `Gecko Coin tidak cukup (butuh ${listing.price}).`, message: 'Coin kurang.', state };
      }

      // Preserve permanent ID, actual genotype, rarity, pedigree, and metadata intact without regenerating genetics
      const permanentId = state.geckos[listing.gecko.id]
        ? `${listing.gecko.id}-${safeNow}`
        : listing.gecko.id;
      const boughtGecko: VirtualGecko = {
        ...listing.gecko,
        id: permanentId,
        care: { ...listing.gecko.care, lastCareAtMs: safeNow }
      };

      const dexOutcome = registerDexDiscovery(state, boughtGecko, safeNow);
      const categoryCoins = dexOutcome.completedCategories.reduce((sum, c) => sum + c.coins, 0);
      const categoryXp = dexOutcome.completedCategories.reduce((sum, c) => sum + c.xp, 0);
      const totalDexCoins = dexOutcome.discoveryCoins + categoryCoins;
      const totalDexXp = dexOutcome.discoveryXp + categoryXp;

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins - listing.price + totalDexCoins,
          totalCoinsSpent: state.economy.totalCoinsSpent + listing.price,
          totalCoinsEarned: state.economy.totalCoinsEarned + totalDexCoins
        },
        geckos: { ...state.geckos, [boughtGecko.id]: boughtGecko },
        dex: dexOutcome.nextDex,
        dexRewards: dexOutcome.nextDexRewards,
        market: {
          ...state.market,
          listings: state.market.listings.map(l => (l.id === listing.id ? { ...l, sold: true } : l))
        }
      };
      if (totalDexXp > 0) {
        state = addXp(state, totalDexXp);
      }
      const catNotice = dexOutcome.completedCategories.length > 0
        ? ` · Kategori ${dexOutcome.completedCategories.map(c => c.category).join(', ')} selesai (+${categoryCoins} Coin)!`
        : '';
      state = pushLog(
        state,
        createLog(
          'buy',
          `Membeli ${boughtGecko.name} (${boughtGecko.displayMorph})${dexOutcome.discoveryCoins > 0 ? ` · Dex baru +${dexOutcome.discoveryCoins} Coin!` : ''}${catNotice}`,
          -listing.price + totalDexCoins,
          0,
          safeNow,
          action.actionId
        )
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: `${boughtGecko.name} bergabung ke koleksi Anda!${dexOutcome.discoveryCoins > 0 ? ` Dex baru: +${dexOutcome.discoveryCoins} Coin.` : ''}${catNotice}`,
        state
      };
    }

    case 'REFRESH_MARKET': {
      const usedRefreshes = state.market.refreshCount ?? 0;
      if (usedRefreshes >= ECONOMY_CONFIG.marketRefreshLimitPerDay) {
        return {
          ok: false,
          error: `Batas refresh market harian (${ECONOMY_CONFIG.marketRefreshLimitPerDay}×/hari) sudah terpakai.`,
          message: 'Refresh harian habis.',
          state
        };
      }
      const refreshCost = ECONOMY_CONFIG.marketRefreshCoinCost;
      if (state.economy.coins < refreshCost) {
        return {
          ok: false,
          error: `Coin tidak cukup untuk refresh market (butuh ${refreshCost} Coin).`,
          message: 'Coin kurang.',
          state
        };
      }
      const nextRefreshCount = usedRefreshes + 1;
      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins - refreshCost,
          totalCoinsSpent: state.economy.totalCoinsSpent + refreshCost
        },
        market: {
          dayKey,
          listings: generateDailyMarket(state.uid, dayKey, safeNow, nextRefreshCount),
          refreshCount: nextRefreshCount
        }
      };
      state = pushLog(
        state,
        createLog(
          'system',
          `Daftar indukan Market virtual diperbarui (-${refreshCost} Coin).`,
          -refreshCost,
          0,
          safeNow,
          action.actionId
        )
      );
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Market virtual berhasil di-refresh (-${refreshCost} Coin).`, state };
    }

    case 'ANSWER_QUIZ': {
      if (state.missions.quizAttemptsToday >= ECONOMY_CONFIG.maxQuizPerDay) {
        return { ok: false, error: `Batas kuis harian (${ECONOMY_CONFIG.maxQuizPerDay}/hari) sudah tercapai.`, message: 'Batas tercapai.', state };
      }
      if (state.missions.answeredQuizIdsToday.includes(action.questionId)) {
        return { ok: false, error: 'Pertanyaan ini sudah dijawab hari ini.', message: 'Sudah dijawab.', state };
      }
      if (state.economy.energy < ECONOMY_CONFIG.quizEnergyCost) {
        return { ok: false, error: 'Energy tidak cukup untuk bermain kuis.', message: 'Energy kurang.', state };
      }
      const question = QUIZ_POOL.find(q => q.id === action.questionId);
      if (!question) return { ok: false, error: 'Pertanyaan tidak ditemukan.', message: 'Tidak valid.', state };

      const correct = action.selectedIndex === question.correctIndex;
      const rewardCoins = correct ? ECONOMY_CONFIG.quizRewardCoinsCorrect : ECONOMY_CONFIG.quizRewardCoinsWrong;

      state = {
        ...state,
        economy: {
          ...state.economy,
          energy: state.economy.energy - ECONOMY_CONFIG.quizEnergyCost,
          coins: state.economy.coins + rewardCoins,
          totalCoinsEarned: state.economy.totalCoinsEarned + rewardCoins
        },
        missions: {
          ...state.missions,
          quizAttemptsToday: state.missions.quizAttemptsToday + 1,
          answeredQuizIdsToday: [...state.missions.answeredQuizIdsToday, question.id],
          quizScoreToday: state.missions.quizScoreToday + (correct ? 1 : 0)
        }
      };
      if (correct) state = addXp(state, ECONOMY_CONFIG.xpPerQuizCorrect);
      state = advanceMission(state, 'quiz', 1);
      state = pushLog(state, createLog('quiz', correct ? `Kuis benar (+${rewardCoins} Coin)` : `Kuis selesai (+${rewardCoins} Coin)`, rewardCoins, -ECONOMY_CONFIG.quizEnergyCost, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return {
        ok: true,
        message: correct ? `Benar! +${rewardCoins} Coin.` : `Belum tepat. +${rewardCoins} Coin partisipasi.`,
        state,
        quizFeedback: { correct, explanation: question.explanation, rewardCoins }
      };
    }

    case 'CLAIM_MISSION': {
      const def = DAILY_MISSIONS.find(m => m.id === action.missionId);
      const prog = state.missions.daily[action.missionId];
      if (!def || !prog) return { ok: false, error: 'Misi tidak ditemukan.', message: 'Tidak valid.', state };
      if (prog.claimed) return { ok: false, error: 'Hadiah misi sudah diklaim.', message: 'Sudah diklaim.', state };
      if (prog.progress < prog.target) return { ok: false, error: 'Misi belum selesai.', message: 'Belum selesai.', state };

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins + def.rewardCoins,
          totalCoinsEarned: state.economy.totalCoinsEarned + def.rewardCoins
        },
        missions: {
          ...state.missions,
          daily: {
            ...state.missions.daily,
            [def.id]: { ...prog, claimed: true }
          }
        }
      };
      state = addXp(state, def.rewardXp);
      state = pushLog(state, createLog('mission', `Klaim misi "${def.title}" (+${def.rewardCoins} Coin)`, def.rewardCoins, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Hadiah misi diterima: +${def.rewardCoins} Coin.`, state };
    }

    case 'CLAIM_ACHIEVEMENT': {
      const def = ACHIEVEMENTS.find(a => a.id === action.achievementId);
      if (!def) return { ok: false, error: 'Achievement tidak ditemukan.', message: 'Tidak valid.', state };
      if (state.achievements[def.id]?.claimed) return { ok: false, error: 'Achievement sudah diklaim.', message: 'Sudah diklaim.', state };

      const metricValue = getAchievementProgress(state, def.metric);
      if (metricValue < def.target) return { ok: false, error: 'Target achievement belum tercapai.', message: 'Belum tercapai.', state };

      state = {
        ...state,
        economy: {
          ...state.economy,
          coins: state.economy.coins + def.rewardCoins,
          totalCoinsEarned: state.economy.totalCoinsEarned + def.rewardCoins
        },
        achievements: {
          ...state.achievements,
          [def.id]: { unlockedAtMs: safeNow, claimed: true }
        }
      };
      state = addXp(state, def.rewardXp);
      state = pushLog(state, createLog('achievement', `Achievement "${def.title}" (+${def.rewardCoins} Coin)`, def.rewardCoins, 0, safeNow, action.actionId));
      state = markActionProcessed(state, action.actionId, safeNow);
      return { ok: true, message: `Achievement "${def.title}" diklaim: +${def.rewardCoins} Coin!`, state };
    }

    default:
      return { ok: false, error: 'Aksi tidak dikenal.', message: 'Aksi tidak dikenal.', state };
  }
}

export function getAchievementProgress(state: GameSaveState, metric: string): number {
  switch (metric) {
    case 'totalHatched': return state.stats.totalHatched;
    case 'totalPairs': return state.stats.totalPairs;
    case 'dexCount': return Object.keys(state.dex).length;
    case 'totalSales': return state.stats.totalSales;
    case 'farmLevel': return state.farm.level;
    case 'streakDays': return state.streak.totalLoginDays;
    case 'maxGeneration': return state.stats.maxGeneration;
    default: return 0;
  }
}
