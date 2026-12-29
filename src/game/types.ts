export type VirtualSex = 'male' | 'female';
export type VirtualStage = 'hatchling' | 'juvenile' | 'adult';
export type VirtualRarity = 'Common' | 'Uncommon' | 'Rare' | 'Epic' | 'Legendary' | 'Mythic';
export type IncubationTemp = 'TSF' | 'MIX' | 'TSM';
export type InheritanceMode = 'recessive' | 'incomplete_dominant' | 'dominant' | 'polygenic';

export type PolygenicTraitKey =
  | 'tangerine'
  | 'hypo'
  | 'carrotTail'
  | 'melanistic'
  | 'stripe'
  | 'baldy';

export type PolygenicProfile = Record<PolygenicTraitKey, number>;

export type AlleleCount = 0 | 1 | 2;

export type GeneticWarningCode =
  | 'enigma_syndrome'
  | 'enigma_homozygous'
  | 'lemon_frost_tumor'
  | 'lemon_frost_homozygous'
  | 'wy_syndrome'
  | 'wy_homozygous'
  | 'mixed_albino_strain';

export interface GeneticWarningInfo {
  code: GeneticWarningCode;
  severity: 'caution' | 'high' | 'critical';
  title: string;
  description: string;
  source: string;
}

/**
 * Layer 1: Ground truth held by the simulation engine (and server in Phase 2).
 */
export interface ActualGenotype {
  alleles: Record<string, AlleleCount>; // True diploid allele count per locus (0, 1, or 2)
  carrierLoci: string[];                // True recessive carriers (allele === 1)
  nonCarrierLoci: string[];             // Explicitly tracked non-carriers (allele === 0) from relevant crosses
  visualLoci: string[];                 // Loci expressing visually according to each locus dosage rule
  superLoci: string[];                  // Loci at allele === 2 for incomplete dominant / dosage-distinct loci
}

/**
 * Layer 2: Facts confirmed and known to the player.
 */
export interface KnownToPlayerGenetics {
  visualLoci: string[];                 // Always observable visually
  confirmedHets: string[];              // 100% guaranteed het (e.g. Visual x Normal) or Genetic Test verified
  confirmedNonCarriers: string[];       // Proven 0-allele via Genetic Test or non-carrier parents
  testedLoci: string[];                 // Loci inspected via Genetic Test Kit
}

/**
 * Layer 3: Uncertainty inherited from parental cross BEFORE testing.
 * Never claims a gecko IS a carrier — only records the statistical chance from pedigree.
 */
export interface UnknownLocusChance {
  geneId: string;
  conditionalHetPct: number;            // e.g. 66.67 for Het x Het non-visual, 50 for Het x Normal non-visual
  reason: string;                       // e.g. "Non-visual dari Het x Het"
}

export interface UnknownToPlayerGenetics {
  possibleHets: UnknownLocusChance[];
}

export interface VirtualGeckoCare {
  hunger: number;        // 0..100 (internal satiety/fullness; UI Hunger meter = 100 - hunger)
  water?: number;        // 0..100 (hydration level; default 80 on legacy saves)
  love?: number;         // 0..100 (bond/interaction level; default 65 on legacy saves)
  health: number;        // 0..100
  happiness: number;     // 0..100
  lastCareAtMs: number;
  supplementedUntilMs: number; // Non-genetic condition boost only
  lastWaterAtMs?: number;
  lastInteractAtMs?: number;
  lastFeedAtMs?: number;
  waterCooldownUntilMs?: number;
  interactCooldownUntilMs?: number;
  feedCooldownUntilMs?: number;
}

export interface VirtualGecko {
  id: string;
  name: string;
  species: 'Leopard Gecko';
  sex: VirtualSex;
  stage: VirtualStage;
  birthAtMs: number;
  juvenileAtMs: number;
  adultAtMs: number;
  pairingReadyAtMs?: number;
  breedCooldownUntilMs: number;

  // Strictly separated 3-layer genetic model
  actualGenotype: ActualGenotype;
  knownToPlayer: KnownToPlayerGenetics;
  unknownToPlayer: UnknownToPlayerGenetics;

  // Quantitative polygenic traits (0..100), inherited strictly across generations
  polygenic: PolygenicProfile;

  // Resolved display info mapped read-only from GFP Morph Encyclopedia
  displayMorph: string;
  primarySlug: string;
  comboName: string | null;
  rarity: VirtualRarity;
  warnings: GeneticWarningInfo[];

  // Non-genetic care condition
  care: VirtualGeckoCare;

  // Lineage
  sireId?: string;
  damId?: string;
  sireName?: string;
  damName?: string;
  generation: number; // F0 starter/market, F1, F2, ...
  locked: boolean;
  origin: 'starter' | 'market' | 'hatched';
  estimatedValue: number;
}

export interface ProbabilityLocusState {
  geneId: string;
  alleles: AlleleCount;
  expression: 'normal' | 'het' | 'visual' | 'super' | 'pos_het_or_normal';
  label: string;
}

export interface PairingOutcomeDistribution {
  key: string;
  probabilityPct: number;        // Exact percentage of ALL offspring (0..100)
  displayName: string;
  comboName: string | null;
  primarySlug: string;
  rarity: VirtualRarity;
  category: 'visual' | 'het' | 'normal_non_carrier' | 'mixed';
  visualLoci: string[];
  superLoci: string[];
  confirmedHetLoci: string[];
  normalNonCarrierLoci: string[];
  possibleHetNote?: {
    geneId: string;
    geneName: string;
    conditionalPctAmongNonVisual: number; // e.g. 66.67 for Het x Het
  }[];
  warnings: GeneticWarningInfo[];
  estimatedValue: number;
}

export interface PairingForecast {
  sireId: string;
  damId: string;
  locusBreakdowns: {
    geneId: string;
    geneName: string;
    inheritance: InheritanceMode;
    sireAlleles: AlleleCount;
    damAlleles: AlleleCount;
    entries: {
      genotypeLabel: string;     // e.g. "aa (Visual)", "Aa (Het)", "AA (Normal)"
      alleles: AlleleCount;
      role: 'visual' | 'super' | 'het' | 'normal_non_carrier';
      probabilityPct: number;    // Exact share of total offspring
    }[];
    conditionalHetPctAmongNonVisual?: number; // Explicitly 66.67 for Recessive Het x Het
    punnettNote?: string;
  }[];
  combinedOutcomes: PairingOutcomeDistribution[];
  expectedPolygenicRange: Record<PolygenicTraitKey, { min: number; avg: number; max: number }>;
  warnings: GeneticWarningInfo[];
  hasMixedAlbinoConflict: boolean;
}

export interface VirtualEgg {
  eggId: string;
  status: 'incubating' | 'ready' | 'hatched' | 'discarded';
  hatchAtMs?: number;       // Individual egg incubation completion timestamp
  durationMs?: number;      // Individual egg incubation duration based on this egg's rarity
  // Stored in engine ground truth; never revealed in UI until both eggs are ready to reveal
  pendingGecko?: VirtualGecko;
  hatchedGeckoId?: string;
}

export interface VirtualClutch {
  id: string;
  sireId: string;
  damId: string;
  sireName: string;
  damName: string;
  pairedAtMs: number;
  hatchAtMs: number;
  durationMs: number;
  revealedAtMs?: number;
  incubationTemp: IncubationTemp;
  speedBoostMsApplied: number;
  eggs: VirtualEgg[];
  // Strictly separated from actual rolled eggs
  expectedProbabilities: PairingOutcomeDistribution[];
  hasMixedAlbinoConflict: boolean;
  warnings: GeneticWarningInfo[];
}

export interface ShopItemDefinition {
  id: string;
  name: string;
  category: 'food' | 'supplement' | 'genetics' | 'booster' | 'energy' | 'decor';
  description: string;
  price: number;
  packSize?: number;
  maxDailyBuy?: number;
  effectNote: string;
  nonGeneticNotice?: boolean;
}

export interface FarmUpgradeDefinition {
  id: 'rack_slot' | 'incubator_slot' | 'max_energy';
  name: string;
  description: string;
  baseCost: number;
  costIncrement: number;
  step: number;
  maxLevel: number;
}

export interface DailyMissionDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  eventKey: 'care' | 'pair' | 'hatch' | 'quiz' | 'sell' | 'test_kit';
}

export interface AchievementDefinition {
  id: string;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  metric: 'totalHatched' | 'totalPairs' | 'dexCount' | 'totalSales' | 'farmLevel' | 'streakDays' | 'maxGeneration';
}

export interface QuizQuestionItem {
  id: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  topic: string;
}

export interface VirtualMarketPricingMeta {
  basePrice: number;
  visualMorphCount: number;
  comboBonusPct: number;
  normalPrice: number;
  randomFactor: number;
  finalPrice: number;
}

export interface VirtualMarketListing {
  id: string;
  gecko: VirtualGecko;
  price: number;
  sold: boolean;
  pricing?: VirtualMarketPricingMeta;
}

export interface DexEntry {
  slug: string;
  name: string;
  rarity: VirtualRarity;
  count: number;
  firstHatchedAtMs: number;
  bestPolygenicScore: number;
  firstDiscoveryClaimed?: boolean;
}

export interface GameLogEntry {
  id: string;
  type: 'care' | 'pair' | 'hatch' | 'buy' | 'sell' | 'upgrade' | 'mission' | 'streak' | 'quiz' | 'test' | 'achievement' | 'system';
  message: string;
  deltaCoin: number;
  deltaEnergy: number;
  atMs: number;
}

export interface GameSaveState {
  schemaVersion: 1;
  uid: string;
  revision: number;
  updatedAtMs: number;
  lastSeenNowMs: number; // Monotonic clock rollback guard (Phase 1 soft deterrent)

  economy: {
    coins: number;
    totalCoinsEarned: number;
    totalCoinsSpent: number;
    energy: number;
    maxEnergy: number;
    energyUpgradeLevel?: number;
    farmLevelEnergyBonus?: number;
    energyDayKey: string; // YYYY-MM-DD Asia/Jakarta
    dailyBuyCounts: Record<string, number>;
  };

  streak: {
    currentDay: number;       // 1..7
    lastClaimDayKey: string;
    totalLoginDays: number;
  };

  farm: {
    name: string;
    level: number;
    xp: number;
    rackSlots: number;
    incubatorSlots: number;
    unlockedDecorIds: string[];
    activeDecorId: string;
  };

  stats: {
    totalHatched: number;
    totalPairs: number;
    totalSales: number;
    maxGeneration: number;
  };

  geckos: Record<string, VirtualGecko>;
  clutches: Record<string, VirtualClutch>;
  inventory: Record<string, number>;
  dex: Record<string, DexEntry>;
  dexRewards?: {
    completedCategories: Record<string, {
      completedAtMs: number;
      rewardCoins: number;
      rewardXp: number;
    }>;
  };

  missions: {
    dayKey: string;
    daily: Record<string, { progress: number; target: number; claimed: boolean }>;
    quizAttemptsToday: number;
    answeredQuizIdsToday: string[];
    quizScoreToday: number;
  };

  achievements: Record<string, { unlockedAtMs: number; claimed: boolean }>;

  market: {
    dayKey: string;
    listings: VirtualMarketListing[];
    refreshCount?: number;
    refreshResetAtMs?: number;
  };

  // Idempotency ring buffer (reused for server-authoritative Phase 2)
  processedActionIds: string[];
  recentLogs: GameLogEntry[];
}

export interface IntegrityEnvelope {
  payload: GameSaveState;
  checksum: string;
  savedAtMs: number;
}

export interface GameActionResult {
  ok: boolean;
  message: string;
  error?: string;
  state: GameSaveState;
  hatchedGeckos?: VirtualGecko[];
  quizFeedback?: {
    correct: boolean;
    explanation: string;
    rewardCoins: number;
  };
  testReveal?: {
    geckoId: string;
    results: { geneId: string; geneName: string; status: 'confirmed_het' | 'confirmed_non_carrier' }[];
  };
  petAction?: {
    geckoId: string;
    action: 'water' | 'interact' | 'eat';
    foodUsed?: 'crickets_pack' | 'dubia_pack';
  };
}
