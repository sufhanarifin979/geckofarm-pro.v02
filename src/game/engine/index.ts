export {
  createInitialGameState,
  reduceGameAction,
  getUpgradeLevel,
  getUpgradeCost,
  getRackUpgradeRequiredLevel,
  getAchievementProgress
} from './gameReducer';
export type { GameAction } from './gameReducer';
export {
  DEFAULT_CARE_WATER,
  DEFAULT_CARE_LOVE,
  normalizeGeckoCare,
  getGeckoPetStats,
  formatDuration,
  getNextJakartaResetMs,
  computeGeckoStage,
  syncGeckoCondition,
  getEggHatchAtMs,
  getEggDurationMs,
  isEggReady,
  isClutchReady,
  getUsedIncubatorEggSlots,
  getFreeIncubatorEggSlots,
  syncClutchTimers,
  applyTimeTicks
} from './timers';
export {
  generateDailyMarket,
  countUniqueVisualMorphs,
  calculateMarketGeckoPrice
} from './marketGenerator';
export {
  computeDexOwnedCounts,
  resolveDexCardStatus,
  computeDexCategoryProgress
} from './dexHelpers';
export type { DexCardStatus, CategoryProgressSummary } from './dexHelpers';
