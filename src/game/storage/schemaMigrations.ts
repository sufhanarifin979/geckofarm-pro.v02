import { ECONOMY_CONFIG, getJakartaDayKey } from '../constants/economyConfig';
import { DAILY_MISSIONS } from '../constants/missions';
import { normalizeGeckoCare } from '../engine/timers';
import { GameSaveState, VirtualClutch, VirtualGecko } from '../types';

export const CURRENT_SCHEMA_VERSION = 1 as const;
export const MIN_SUPPORTED_SCHEMA_VERSION = 1 as const;
export const ENVELOPE_FORMAT_VERSION = 1 as const;

export type MigrationFn = (raw: Record<string, any>, nowMs: number) => Record<string, any>;

/**
 * Sequential migration registry keyed by SOURCE schema version.
 * Example for future schema v2:
 *   1: (state, nowMs) => ({ ...state, schemaVersion: 2, newField: defaultValue })
 * Never remove historical migration entries so older player saves stay upgradeable.
 */
export const SCHEMA_MIGRATIONS: Record<number, MigrationFn> = {
  // v1 is the baseline schema; future transitions (1 -> 2, 2 -> 3, ...) register here.
};

export interface MigrationResult {
  ok: boolean;
  state: GameSaveState | null;
  sourceVersion: number;
  targetVersion: number;
  migrated: boolean;
  requiresSave: boolean;
  reason?: 'invalid_shape' | 'future_schema_version' | 'unsupported_schema_version';
  warning?: string;
}

function isObjectRecord(value: unknown): value is Record<string, any> {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isNonNegativeFinite(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

/**
 * Validates the minimum structural integrity required to safely migrate and hydrate
 * a Farm Sim save without discarding real player progress.
 */
export function hasMigratableStateShape(obj: unknown): obj is Record<string, any> {
  if (!isObjectRecord(obj)) return false;
  if (typeof obj.uid !== 'string' || !obj.uid.trim()) return false;
  if (!isObjectRecord(obj.economy)) return false;
  if (!isNonNegativeFinite(obj.economy.coins) || !isNonNegativeFinite(obj.economy.energy)) return false;
  if (!isObjectRecord(obj.farm) || !isNonNegativeFinite(obj.farm.rackSlots)) return false;
  if (!isObjectRecord(obj.geckos)) return false;
  if (!isObjectRecord(obj.clutches)) return false;
  if (!isObjectRecord(obj.dex)) return false;
  return true;
}

/**
 * Non-destructively fills optional or newly introduced fields inside v1 saves
 * (e.g., Virtual Pet water/love stats, per-egg timers, missing daily mission keys)
 * while strictly preserving all existing geckos, genetics, coins, XP, and Dex records.
 */
function normalizeCurrentSchemaFields(
  raw: Record<string, any>,
  uid: string,
  farmName: string,
  nowMs: number
): { state: GameSaveState; changed: boolean } {
  let changed = false;
  const dayKey = getJakartaDayKey(nowMs);

  // Normalize geckos (care water/love fields added backward-compatibly)
  const nextGeckos: Record<string, VirtualGecko> = {};
  for (const [id, rawGecko] of Object.entries(raw.geckos)) {
    if (!isObjectRecord(rawGecko) || !rawGecko.care) continue;
    const rawCare = rawGecko.care;
    const needsCareFill =
      typeof rawCare.water !== 'number' ||
      Number.isNaN(rawCare.water) ||
      typeof rawCare.love !== 'number' ||
      Number.isNaN(rawCare.love);

    if (needsCareFill) changed = true;

    nextGeckos[id] = {
      ...(rawGecko as VirtualGecko),
      care: needsCareFill ? normalizeGeckoCare(rawCare) : rawCare
    };
  }

  // Normalize clutches (per-egg hatchAtMs/durationMs fallback from legacy clutch fields)
  const nextClutches: Record<string, VirtualClutch> = {};
  for (const [id, rawClutch] of Object.entries(raw.clutches)) {
    if (!isObjectRecord(rawClutch) || !Array.isArray(rawClutch.eggs)) continue;
    let clutchChanged = false;
    const clutchHatchAt = typeof rawClutch.hatchAtMs === 'number' ? rawClutch.hatchAtMs : nowMs;
    const clutchDuration = typeof rawClutch.durationMs === 'number' && rawClutch.durationMs > 0 ? rawClutch.durationMs : 15000;

    const eggs = rawClutch.eggs.map((egg: any) => {
      if (!isObjectRecord(egg)) return egg;
      const needsHatchAt = typeof egg.hatchAtMs !== 'number';
      const needsDuration = typeof egg.durationMs !== 'number' || egg.durationMs <= 0;
      if (needsHatchAt || needsDuration) {
        clutchChanged = true;
        return {
          ...egg,
          hatchAtMs: needsHatchAt ? clutchHatchAt : egg.hatchAtMs,
          durationMs: needsDuration ? clutchDuration : egg.durationMs
        };
      }
      return egg;
    });

    if (clutchChanged) changed = true;
    nextClutches[id] = clutchChanged
      ? { ...(rawClutch as VirtualClutch), eggs }
      : (rawClutch as VirtualClutch);
  }

  // Ensure daily mission map contains all defined missions without overwriting existing progress
  const existingMissions = isObjectRecord(raw.missions) ? raw.missions : {};
  const existingDaily = isObjectRecord(existingMissions.daily) ? existingMissions.daily : {};
  const nextDaily: GameSaveState['missions']['daily'] = { ...existingDaily };
  for (const def of DAILY_MISSIONS) {
    if (!isObjectRecord(nextDaily[def.id])) {
      nextDaily[def.id] = { progress: 0, target: def.target, claimed: false };
      changed = true;
    }
  }

  if (raw.schemaVersion !== CURRENT_SCHEMA_VERSION) changed = true;
  if (!Array.isArray(raw.processedActionIds)) changed = true;
  if (!Array.isArray(raw.recentLogs)) changed = true;
  if (!isObjectRecord(raw.inventory)) changed = true;
  if (!isObjectRecord(raw.achievements)) changed = true;
  if (!isObjectRecord(raw.stats)) changed = true;
  if (!isObjectRecord(raw.streak)) changed = true;
  if (!isObjectRecord(raw.market) || !Array.isArray(raw.market.listings)) changed = true;
  if (!isObjectRecord(raw.economy.dailyBuyCounts)) changed = true;
  if (!Array.isArray(raw.farm.unlockedDecorIds)) changed = true;

  const maxEnergy = isNonNegativeFinite(raw.economy.maxEnergy) && raw.economy.maxEnergy > 0
    ? Math.min(ECONOMY_CONFIG.maxEnergyCap, Math.floor(raw.economy.maxEnergy))
    : ECONOMY_CONFIG.baseMaxEnergy;
  const hasEnergySplit =
    isNonNegativeFinite(raw.economy.energyUpgradeLevel) &&
    isNonNegativeFinite(raw.economy.farmLevelEnergyBonus);
  if (!hasEnergySplit) changed = true;
  const energyUpgradeLevel = isNonNegativeFinite(raw.economy.energyUpgradeLevel)
    ? Math.floor(raw.economy.energyUpgradeLevel)
    : 0;
  const farmLevelEnergyBonus = isNonNegativeFinite(raw.economy.farmLevelEnergyBonus)
    ? Math.floor(raw.economy.farmLevelEnergyBonus)
    : Math.max(0, maxEnergy - ECONOMY_CONFIG.baseMaxEnergy - energyUpgradeLevel);

  const state: GameSaveState = {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    uid: raw.uid || uid,
    revision: typeof raw.revision === 'number' && Number.isFinite(raw.revision) ? raw.revision : 1,
    updatedAtMs: typeof raw.updatedAtMs === 'number' && Number.isFinite(raw.updatedAtMs) ? raw.updatedAtMs : nowMs,
    lastSeenNowMs: typeof raw.lastSeenNowMs === 'number' && Number.isFinite(raw.lastSeenNowMs) ? raw.lastSeenNowMs : nowMs,
    economy: {
      coins: Math.max(0, Math.floor(raw.economy.coins)),
      totalCoinsEarned: isNonNegativeFinite(raw.economy.totalCoinsEarned) ? Math.floor(raw.economy.totalCoinsEarned) : Math.max(0, Math.floor(raw.economy.coins)),
      totalCoinsSpent: isNonNegativeFinite(raw.economy.totalCoinsSpent) ? Math.floor(raw.economy.totalCoinsSpent) : 0,
      energy: Math.max(0, Math.min(maxEnergy, Math.floor(raw.economy.energy))),
      maxEnergy,
      energyUpgradeLevel,
      farmLevelEnergyBonus,
      energyDayKey: typeof raw.economy.energyDayKey === 'string' && raw.economy.energyDayKey ? raw.economy.energyDayKey : dayKey,
      dailyBuyCounts: isObjectRecord(raw.economy.dailyBuyCounts) ? raw.economy.dailyBuyCounts : {}
    },
    streak: isObjectRecord(raw.streak)
      ? {
          currentDay: typeof raw.streak.currentDay === 'number' ? raw.streak.currentDay : 1,
          lastClaimDayKey: typeof raw.streak.lastClaimDayKey === 'string' ? raw.streak.lastClaimDayKey : '',
          totalLoginDays: isNonNegativeFinite(raw.streak.totalLoginDays) ? raw.streak.totalLoginDays : 0
        }
      : { currentDay: 1, lastClaimDayKey: '', totalLoginDays: 0 },
    farm: {
      name: typeof raw.farm.name === 'string' && raw.farm.name.trim() ? raw.farm.name : (farmName || 'Virtual Farm'),
      level: typeof raw.farm.level === 'number' && raw.farm.level >= 1 ? Math.floor(raw.farm.level) : 1,
      xp: isNonNegativeFinite(raw.farm.xp) ? Math.floor(raw.farm.xp) : 0,
      rackSlots: Math.max(ECONOMY_CONFIG.baseRackSlots, Math.floor(raw.farm.rackSlots)),
      incubatorSlots: isNonNegativeFinite(raw.farm.incubatorSlots) && raw.farm.incubatorSlots >= 2
        ? Math.floor(raw.farm.incubatorSlots)
        : ECONOMY_CONFIG.baseIncubatorSlots,
      unlockedDecorIds: Array.isArray(raw.farm.unlockedDecorIds) ? raw.farm.unlockedDecorIds : ['default'],
      activeDecorId: typeof raw.farm.activeDecorId === 'string' && raw.farm.activeDecorId ? raw.farm.activeDecorId : 'default'
    },
    stats: isObjectRecord(raw.stats)
      ? {
          totalHatched: isNonNegativeFinite(raw.stats.totalHatched) ? raw.stats.totalHatched : 0,
          totalPairs: isNonNegativeFinite(raw.stats.totalPairs) ? raw.stats.totalPairs : 0,
          totalSales: isNonNegativeFinite(raw.stats.totalSales) ? raw.stats.totalSales : 0,
          maxGeneration: isNonNegativeFinite(raw.stats.maxGeneration) ? raw.stats.maxGeneration : 0
        }
      : { totalHatched: 0, totalPairs: 0, totalSales: 0, maxGeneration: 0 },
    geckos: nextGeckos,
    clutches: nextClutches,
    inventory: isObjectRecord(raw.inventory) ? raw.inventory : {},
    dex: (() => {
      const out: GameSaveState['dex'] = {};
      for (const [slug, rawEntry] of Object.entries(raw.dex)) {
        if (!isObjectRecord(rawEntry)) continue;
        if (rawEntry.firstDiscoveryClaimed !== true) changed = true;
        out[slug] = {
          ...(rawEntry as GameSaveState['dex'][string]),
          slug: typeof rawEntry.slug === 'string' && rawEntry.slug ? rawEntry.slug : slug,
          count: isNonNegativeFinite(rawEntry.count) ? Math.floor(rawEntry.count) : 1,
          bestPolygenicScore: isNonNegativeFinite(rawEntry.bestPolygenicScore) ? rawEntry.bestPolygenicScore : 0,
          firstDiscoveryClaimed: true
        };
      }
      return out;
    })(),
    dexRewards: isObjectRecord(raw.dexRewards) && isObjectRecord(raw.dexRewards.completedCategories)
      ? { completedCategories: raw.dexRewards.completedCategories }
      : { completedCategories: {} },
    missions: {
      dayKey: typeof existingMissions.dayKey === 'string' && existingMissions.dayKey ? existingMissions.dayKey : dayKey,
      daily: nextDaily,
      quizAttemptsToday: isNonNegativeFinite(existingMissions.quizAttemptsToday) ? existingMissions.quizAttemptsToday : 0,
      answeredQuizIdsToday: Array.isArray(existingMissions.answeredQuizIdsToday) ? existingMissions.answeredQuizIdsToday : [],
      quizScoreToday: isNonNegativeFinite(existingMissions.quizScoreToday) ? existingMissions.quizScoreToday : 0
    },
    achievements: isObjectRecord(raw.achievements) ? raw.achievements : {},
    market: isObjectRecord(raw.market) && Array.isArray(raw.market.listings)
      ? {
          dayKey: typeof raw.market.dayKey === 'string' ? raw.market.dayKey : dayKey,
          listings: raw.market.listings,
          refreshCount: isNonNegativeFinite(raw.market.refreshCount) ? Math.floor(raw.market.refreshCount) : 0,
          ...(isNonNegativeFinite(raw.market.refreshResetAtMs) && raw.market.refreshResetAtMs > 0
            ? { refreshResetAtMs: raw.market.refreshResetAtMs }
            : {})
        }
      : { dayKey, listings: [], refreshCount: 0 },
    processedActionIds: Array.isArray(raw.processedActionIds) ? raw.processedActionIds : [],
    recentLogs: Array.isArray(raw.recentLogs) ? raw.recentLogs : []
  };

  return { state, changed };
}

/**
 * Safely migrates any supported raw save payload up to CURRENT_SCHEMA_VERSION.
 * Never resets or deletes a future-version save automatically.
 */
export function migrateGameState(
  rawState: unknown,
  uid: string,
  farmName: string,
  nowMs: number
): MigrationResult {
  if (!hasMigratableStateShape(rawState)) {
    return {
      ok: false,
      state: null,
      sourceVersion: 0,
      targetVersion: CURRENT_SCHEMA_VERSION,
      migrated: false,
      requiresSave: false,
      reason: 'invalid_shape',
      warning: 'Struktur data lokal tidak dikenali.'
    };
  }

  const rawVersion =
    typeof rawState.schemaVersion === 'number' && Number.isInteger(rawState.schemaVersion)
      ? rawState.schemaVersion
      : MIN_SUPPORTED_SCHEMA_VERSION;

  if (rawVersion > CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      state: null,
      sourceVersion: rawVersion,
      targetVersion: CURRENT_SCHEMA_VERSION,
      migrated: false,
      requiresSave: false,
      reason: 'future_schema_version',
      warning: `Data tersimpan menggunakan schema v${rawVersion} yang lebih baru dari versi aplikasi (v${CURRENT_SCHEMA_VERSION}). Data asli tidak diubah.`
    };
  }

  if (rawVersion < MIN_SUPPORTED_SCHEMA_VERSION) {
    return {
      ok: false,
      state: null,
      sourceVersion: rawVersion,
      targetVersion: CURRENT_SCHEMA_VERSION,
      migrated: false,
      requiresSave: false,
      reason: 'unsupported_schema_version',
      warning: `Schema data v${rawVersion} tidak didukung.`
    };
  }

  let working: Record<string, any> = rawState;
  let currentVersion = rawVersion;
  let migrated = rawState.schemaVersion !== CURRENT_SCHEMA_VERSION;

  while (currentVersion < CURRENT_SCHEMA_VERSION) {
    const step = SCHEMA_MIGRATIONS[currentVersion];
    if (!step) {
      return {
        ok: false,
        state: null,
        sourceVersion: rawVersion,
        targetVersion: CURRENT_SCHEMA_VERSION,
        migrated: false,
        requiresSave: false,
        reason: 'unsupported_schema_version',
        warning: `Fungsi migrasi dari schema v${currentVersion} tidak tersedia.`
      };
    }
    working = step(working, nowMs);
    currentVersion += 1;
    migrated = true;
  }

  const normalized = normalizeCurrentSchemaFields(working, uid, farmName, nowMs);

  return {
    ok: true,
    state: normalized.state,
    sourceVersion: rawVersion,
    targetVersion: CURRENT_SCHEMA_VERSION,
    migrated,
    requiresSave: migrated || normalized.changed
  };
}
