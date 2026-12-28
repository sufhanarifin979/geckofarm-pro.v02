import { ECONOMY_CONFIG, getActiveTimerConfig, getJakartaDayKey } from '../constants/economyConfig';
import { GameSaveState, VirtualClutch, VirtualGecko, VirtualGeckoCare, VirtualStage } from '../types';

export const DEFAULT_CARE_WATER = 80;
export const DEFAULT_CARE_LOVE = 65;

/**
 * Safely fills missing Virtual Pet care fields on legacy saves without resetting or mutating genetics.
 */
export function normalizeGeckoCare(care: VirtualGeckoCare): Required<Pick<VirtualGeckoCare, 'hunger' | 'water' | 'love' | 'health' | 'happiness' | 'lastCareAtMs' | 'supplementedUntilMs'>> & VirtualGeckoCare {
  return {
    ...care,
    hunger: clampPct(care.hunger ?? 88),
    water: clampPct(typeof care.water === 'number' && !Number.isNaN(care.water) ? care.water : DEFAULT_CARE_WATER),
    love: clampPct(typeof care.love === 'number' && !Number.isNaN(care.love) ? care.love : DEFAULT_CARE_LOVE),
    health: clampPct(care.health ?? 96),
    happiness: clampPct(care.happiness ?? 86)
  };
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Returns display values for the 3 Virtual Pet gauges:
 * - water: 0..100 (higher = fuller water dish)
 * - love: 0..100 (higher = closer bond)
 * - hunger: 0..100 (higher = hungrier; drops when pressing FEEDING)
 */
export function getGeckoPetStats(care: VirtualGeckoCare): { water: number; love: number; hunger: number; fullness: number } {
  const norm = normalizeGeckoCare(care);
  return {
    water: norm.water,
    love: norm.love,
    hunger: clampPct(100 - norm.hunger),
    fullness: norm.hunger
  };
}

export function formatDuration(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}j ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `${minutes}m ${String(seconds).padStart(2, '0')}d`;
  }
  return `${seconds}d`;
}

export function getNextJakartaResetMs(nowMs: number): number {
  // Jakarta is fixed UTC+7 (no DST)
  const offsetMs = 7 * 60 * 60 * 1000;
  const jakartaNow = new Date(nowMs + offsetMs);
  const nextMidnightUtc = Date.UTC(
    jakartaNow.getUTCFullYear(),
    jakartaNow.getUTCMonth(),
    jakartaNow.getUTCDate() + 1,
    0,
    0,
    0
  );
  return nextMidnightUtc - offsetMs;
}

export function computeGeckoStage(gecko: VirtualGecko, nowMs: number): VirtualStage {
  if (nowMs >= gecko.adultAtMs) return 'adult';
  if (nowMs >= gecko.juvenileAtMs) return 'juvenile';
  return 'hatchling';
}

/**
 * Computes lazy care decay & growth stage progression strictly on non-genetic condition fields.
 * Never modifies actualGenotype, knownToPlayer, unknownToPlayer, or polygenic scores.
 */
export function syncGeckoCondition(gecko: VirtualGecko, nowMs: number): VirtualGecko {
  const timer = getActiveTimerConfig();
  const baseCare = normalizeGeckoCare(gecko.care);
  const missingLegacyFields = typeof gecko.care.water !== 'number' || typeof gecko.care.love !== 'number';
  const nextStage = computeGeckoStage(gecko, nowMs);
  const elapsed = Math.max(0, nowMs - baseCare.lastCareAtMs);
  const intervals = Math.floor(elapsed / timer.careDecayIntervalMs);

  if (intervals <= 0 && nextStage === gecko.stage && !missingLegacyFields) {
    return gecko;
  }

  let hunger = baseCare.hunger;
  let water = baseCare.water;
  let love = baseCare.love;
  let happiness = baseCare.happiness;
  let health = baseCare.health;
  let lastCareAtMs = baseCare.lastCareAtMs;

  if (intervals > 0) {
    // Cap decay intervals at 50 (= exact 24 hours) to reflect 1 full day accurately
    const cappedIntervals = Math.min(intervals, 50);
    const supplemented = baseCare.supplementedUntilMs > nowMs;
    const decayFactor = supplemented ? 0.65 : 1;

    hunger = Math.max(0, Math.round(hunger - cappedIntervals * timer.hungerDecayPerInterval * decayFactor));
    water = Math.max(0, Math.round(water - cappedIntervals * timer.waterDecayPerInterval * decayFactor));
    love = Math.max(15, Math.round(love - cappedIntervals * timer.loveDecayPerInterval));
    happiness = Math.max(15, Math.round(happiness - cappedIntervals * timer.happinessDecayPerInterval * decayFactor));
    if (hunger <= 20 || water <= 20) {
      health = Math.max(30, Math.round(health - cappedIntervals * timer.healthDecayWhenStarving));
    } else if (supplemented) {
      health = Math.min(100, health + 1);
    }
    lastCareAtMs = baseCare.lastCareAtMs + intervals * timer.careDecayIntervalMs;
  }

  return {
    ...gecko,
    stage: nextStage,
    care: {
      ...baseCare,
      hunger,
      water,
      love,
      happiness,
      health,
      lastCareAtMs
    }
  };
}

export function getEggHatchAtMs(egg: VirtualClutch['eggs'][number], clutch: VirtualClutch): number {
  return typeof egg.hatchAtMs === 'number' ? egg.hatchAtMs : clutch.hatchAtMs;
}

export function getEggDurationMs(egg: VirtualClutch['eggs'][number], clutch: VirtualClutch): number {
  return typeof egg.durationMs === 'number' && egg.durationMs > 0 ? egg.durationMs : clutch.durationMs;
}

export function isEggReady(egg: VirtualClutch['eggs'][number], clutch: VirtualClutch, nowMs: number): boolean {
  return nowMs >= getEggHatchAtMs(egg, clutch);
}

export function isClutchReady(clutch: VirtualClutch, nowMs: number): boolean {
  if (clutch.eggs.length === 0) return false;
  return clutch.eggs.every(egg => isEggReady(egg, clutch, nowMs));
}

export function getUsedIncubatorEggSlots(clutches: Record<string, VirtualClutch>): number {
  return Object.values(clutches).reduce((sum, clutch) => sum + clutch.eggs.length, 0);
}

export function getFreeIncubatorEggSlots(state: Pick<GameSaveState, 'clutches' | 'farm'>): number {
  return Math.max(0, state.farm.incubatorSlots - getUsedIncubatorEggSlots(state.clutches));
}

export function syncClutchTimers(clutch: VirtualClutch, nowMs: number): VirtualClutch {
  let changed = false;
  const eggs = clutch.eggs.map(egg => {
    if (egg.status === 'incubating' && isEggReady(egg, clutch, nowMs)) {
      changed = true;
      return { ...egg, status: 'ready' as const };
    }
    return egg;
  });
  return changed ? { ...clutch, eggs } : clutch;
}

/**
 * Applies WIB daily reset for Energy, Daily Missions, Daily Shop purchase limits,
 * and market refresh markers. Preserves coins, geckos, inventory, and Dex.
 */
export function applyTimeTicks(
  state: GameSaveState,
  nowMs: number,
  onNewDay?: (state: GameSaveState, dayKey: string) => GameSaveState
): GameSaveState {
  // Monotonic soft guard: prevent rewinding device clock to exploit resets/timers
  const safeNow = Math.max(nowMs, state.lastSeenNowMs || 0);
  const currentDayKey = getJakartaDayKey(safeNow);

  let next: GameSaveState = {
    ...state,
    lastSeenNowMs: safeNow
  };

  // Update geckos & clutches lazily
  const nextGeckos: Record<string, VirtualGecko> = {};
  for (const [id, gecko] of Object.entries(next.geckos)) {
    nextGeckos[id] = syncGeckoCondition(gecko, safeNow);
  }
  next.geckos = nextGeckos;

  const nextClutches: Record<string, VirtualClutch> = {};
  for (const [id, clutch] of Object.entries(next.clutches)) {
    nextClutches[id] = syncClutchTimers(clutch, safeNow);
  }
  next.clutches = nextClutches;

  // Daily reset check (Asia/Jakarta)
  if (next.economy.energyDayKey !== currentDayKey) {
    next = {
      ...next,
      economy: {
        ...next.economy,
        energy: next.economy.maxEnergy,
        energyDayKey: currentDayKey,
        dailyBuyCounts: {}
      },
      missions: {
        ...next.missions,
        dayKey: currentDayKey,
        daily: Object.fromEntries(
          Object.entries(next.missions.daily).map(([k, v]) => [
            k,
            { progress: 0, target: v.target, claimed: false }
          ])
        ),
        quizAttemptsToday: 0,
        answeredQuizIdsToday: [],
        quizScoreToday: 0
      },
      recentLogs: [
        {
          id: `reset-${currentDayKey}`,
          type: 'system' as const,
          message: `Energy & misi harian direset (${currentDayKey} · ${ECONOMY_CONFIG.timezone}).`,
          deltaCoin: 0,
          deltaEnergy: next.economy.maxEnergy - state.economy.energy,
          atMs: safeNow
        },
        ...next.recentLogs
      ].slice(0, ECONOMY_CONFIG.maxRecentLogs)
    };
    if (onNewDay) {
      next = onNewDay(next, currentDayKey);
    }
  }

  return next;
}
