import { getActiveTimerConfig } from '../constants/economyConfig';
import {
  ActualGenotype,
  AlleleCount,
  IncubationTemp,
  KnownToPlayerGenetics,
  UnknownToPlayerGenetics,
  VirtualGecko,
  VirtualSex
} from '../types';
import {
  createEmptyAlleles,
  getLocusWarnings,
  LEOPARD_GECKO_LOCI,
  LOCUS_MAP,
  normalizeAlleles
} from './lociRegistry';
import {
  estimateVirtualGeckoValue,
  resolveVirtualMorph
} from './morphCatalogAdapter';
import { inheritPolygenic } from './polygenicEngine';
import { getRecessiveConditionalHetPct } from './probabilityEngine';

export function buildActualGenotype(alleles: Record<string, AlleleCount>): ActualGenotype {
  const full = normalizeAlleles(alleles);
  const carrierLoci: string[] = [];
  const nonCarrierLoci: string[] = [];
  const visualLoci: string[] = [];
  const superLoci: string[] = [];

  for (const locus of LEOPARD_GECKO_LOCI) {
    const count = full[locus.id];
    const dosage = locus.evaluateDosage(count);
    if (dosage.isVisual) visualLoci.push(locus.id);
    if (dosage.isSuper) superLoci.push(locus.id);
    if (locus.inheritance === 'recessive') {
      if (count === 1) carrierLoci.push(locus.id);
      if (count === 0) nonCarrierLoci.push(locus.id);
    }
  }

  return {
    alleles: full,
    carrierLoci,
    nonCarrierLoci,
    visualLoci,
    superLoci
  };
}

/**
 * Separates ground truth (actualGenotype) from player-visible certainty (knownToPlayer)
 * and pedigree-level statistical uncertainty (unknownToPlayer).
 */
export function buildKnowledgeLayers(params: {
  actual: ActualGenotype;
  sireAlleles?: Record<string, AlleleCount>;
  damAlleles?: Record<string, AlleleCount>;
  allKnownOnOrigin?: boolean;
}): {
  knownToPlayer: KnownToPlayerGenetics;
  unknownToPlayer: UnknownToPlayerGenetics;
} {
  const { actual, sireAlleles, damAlleles, allKnownOnOrigin } = params;

  const knownToPlayer: KnownToPlayerGenetics = {
    visualLoci: [...actual.visualLoci],
    confirmedHets: [],
    confirmedNonCarriers: [],
    testedLoci: []
  };

  const unknownToPlayer: UnknownToPlayerGenetics = {
    possibleHets: []
  };

  for (const locus of LEOPARD_GECKO_LOCI) {
    if (locus.inheritance !== 'recessive') continue;
    const count = actual.alleles[locus.id];

    // Visual recessives (2 alleles) are always directly observable
    if (count === 2) continue;

    if (allKnownOnOrigin || !sireAlleles || !damAlleles) {
      if (count === 1) knownToPlayer.confirmedHets.push(locus.id);
      continue;
    }

    const sC = sireAlleles[locus.id] || 0;
    const dC = damAlleles[locus.id] || 0;
    const condPct = getRecessiveConditionalHetPct(sC, dC);

    if (condPct === null) {
      // Mathematically certain outcome (e.g., Visual x Normal => 100% Het, Normal x Normal => 100% Non-Carrier)
      if (count === 1) {
        knownToPlayer.confirmedHets.push(locus.id);
      } else if (sC > 0 || dC > 0) {
        knownToPlayer.confirmedNonCarriers.push(locus.id);
      }
    } else {
      // Ambiguous non-visual outcome (e.g. Het x Het => 66.67% conditional chance among non-visuals).
      // Notice: actualGenotype keeps true count (0 or 1) SEPARATE from this pedigree uncertainty.
      // Player does not yet know whether this specific individual is Het or Normal non-carrier until tested!
      unknownToPlayer.possibleHets.push({
        geneId: locus.id,
        conditionalHetPct: condPct,
        reason:
          sC === 1 && dC === 1
            ? 'Non-visual dari Het × Het (belum dites)'
            : 'Non-visual dari Het × Normal (belum dites)'
      });
    }
  }

  return { knownToPlayer, unknownToPlayer };
}

/**
 * Draws one random gamete (0 or 1 mutant allele) from a diploid parent locus.
 */
function sampleGamete(count: AlleleCount, rng: () => number): 0 | 1 {
  if (count === 2) return 1;
  if (count === 0) return 0;
  return rng() < 0.5 ? 1 : 0;
}

function sampleSex(temp: IncubationTemp, rng: () => number): VirtualSex {
  if (temp === 'TSF') return rng() < 0.85 ? 'female' : 'male';
  if (temp === 'TSM') return rng() < 0.85 ? 'male' : 'female';
  return rng() < 0.5 ? 'male' : 'female';
}

export function createGeckoFromGenotype(params: {
  id: string;
  name: string;
  sex: VirtualSex;
  alleles: Record<string, AlleleCount>;
  polygenic: VirtualGecko['polygenic'];
  nowMs: number;
  startAsAdult?: boolean;
  generation: number;
  origin: VirtualGecko['origin'];
  sireId?: string;
  damId?: string;
  sireName?: string;
  damName?: string;
  sireAlleles?: Record<string, AlleleCount>;
  damAlleles?: Record<string, AlleleCount>;
  allKnownOnOrigin?: boolean;
}): VirtualGecko {
  const actual = buildActualGenotype(params.alleles);
  const { knownToPlayer, unknownToPlayer } = buildKnowledgeLayers({
    actual,
    sireAlleles: params.sireAlleles,
    damAlleles: params.damAlleles,
    allKnownOnOrigin: params.allKnownOnOrigin
  });

  const resolved = resolveVirtualMorph(actual.alleles, params.polygenic);
  const warnings = getLocusWarnings(actual.alleles);
  const timer = getActiveTimerConfig();

  const extraAdultMs = timer.growthMsByRarityExtra[resolved.rarity] || 0;
  const juvenileAtMs = params.startAsAdult ? params.nowMs : params.nowMs + timer.growthToJuvenileMs;
  const adultAtMs = params.startAsAdult ? params.nowMs : params.nowMs + timer.growthToAdultMs + extraAdultMs;
  const pairingReadyAtMs = params.startAsAdult ? params.nowMs : adultAtMs + timer.adultPairingReadyDelayMs;

  const hasMixedAlbino = warnings.some(w => w.code === 'mixed_albino_strain');
  const hasCritical = warnings.some(w => w.severity === 'critical');

  const estimatedValue = estimateVirtualGeckoValue({
    rarity: resolved.rarity,
    polygenic: params.polygenic,
    confirmedHetsCount: knownToPlayer.confirmedHets.length,
    generation: params.generation,
    hasMixedAlbino,
    hasCriticalHealthRisk: hasCritical
  });

  return {
    id: params.id,
    name: params.name,
    species: 'Leopard Gecko',
    sex: params.sex,
    stage: params.startAsAdult ? 'adult' : 'hatchling',
    birthAtMs: params.nowMs,
    juvenileAtMs,
    adultAtMs,
    pairingReadyAtMs,
    breedCooldownUntilMs: 0,
    actualGenotype: actual,
    knownToPlayer,
    unknownToPlayer,
    polygenic: params.polygenic,
    displayMorph: resolved.displayName,
    primarySlug: resolved.primarySlug,
    comboName: resolved.comboName,
    rarity: resolved.rarity,
    warnings,
    care: {
      hunger: 88,
      water: 85,
      love: 60,
      health: 96,
      happiness: 86,
      lastCareAtMs: params.nowMs,
      supplementedUntilMs: 0
    },
    sireId: params.sireId,
    damId: params.damId,
    sireName: params.sireName,
    damName: params.damName,
    generation: params.generation,
    locked: false,
    origin: params.origin,
    estimatedValue
  };
}

/**
 * Samples ONE actual offspring egg independently from exact parental diploid alleles.
 */
export function rollOffspringGecko(params: {
  id: string;
  name: string;
  sire: VirtualGecko;
  dam: VirtualGecko;
  incubationTemp: IncubationTemp;
  hatchAtMs: number;
  rng?: () => number;
}): VirtualGecko {
  const rng = params.rng || Math.random;
  const sAlleles = normalizeAlleles(params.sire.actualGenotype.alleles);
  const dAlleles = normalizeAlleles(params.dam.actualGenotype.alleles);

  const childAlleles = createEmptyAlleles();
  for (const locus of LEOPARD_GECKO_LOCI) {
    const fromSire = sampleGamete(sAlleles[locus.id], rng);
    const fromDam = sampleGamete(dAlleles[locus.id], rng);
    childAlleles[locus.id] = (fromSire + fromDam) as AlleleCount;
  }

  const childPolygenic = inheritPolygenic(params.sire.polygenic, params.dam.polygenic, rng);
  const sex = sampleSex(params.incubationTemp, rng);
  const generation = Math.max(params.sire.generation, params.dam.generation) + 1;

  return createGeckoFromGenotype({
    id: params.id,
    name: params.name,
    sex,
    alleles: childAlleles,
    polygenic: childPolygenic,
    nowMs: params.hatchAtMs,
    startAsAdult: false,
    generation,
    origin: 'hatched',
    sireId: params.sire.id,
    damId: params.dam.id,
    sireName: params.sire.name,
    damName: params.dam.name,
    sireAlleles: sAlleles,
    damAlleles: dAlleles,
    allKnownOnOrigin: false
  });
}

/**
 * Applies a Genetic Test Kit to reveal all uncertain recessive loci on a gecko.
 * Converts unknownToPlayer.possibleHets into either confirmedHets (allele === 1)
 * or confirmedNonCarriers (allele === 0) strictly based on actualGenotype.
 */
export function revealUnknownGenetics(gecko: VirtualGecko): {
  updated: VirtualGecko;
  results: { geneId: string; geneName: string; status: 'confirmed_het' | 'confirmed_non_carrier' }[];
} {
  const results: { geneId: string; geneName: string; status: 'confirmed_het' | 'confirmed_non_carrier' }[] = [];
  const confirmedHets = new Set(gecko.knownToPlayer.confirmedHets);
  const confirmedNonCarriers = new Set(gecko.knownToPlayer.confirmedNonCarriers);
  const testedLoci = new Set(gecko.knownToPlayer.testedLoci);

  for (const item of gecko.unknownToPlayer.possibleHets) {
    const count = gecko.actualGenotype.alleles[item.geneId] || 0;
    testedLoci.add(item.geneId);
    if (count === 1) {
      confirmedHets.add(item.geneId);
      results.push({
        geneId: item.geneId,
        geneName: LOCUS_MAP[item.geneId]?.name || item.geneId,
        status: 'confirmed_het'
      });
    } else {
      confirmedNonCarriers.add(item.geneId);
      results.push({
        geneId: item.geneId,
        geneName: LOCUS_MAP[item.geneId]?.name || item.geneId,
        status: 'confirmed_non_carrier'
      });
    }
  }

  const nextKnown: KnownToPlayerGenetics = {
    visualLoci: [...gecko.knownToPlayer.visualLoci],
    confirmedHets: Array.from(confirmedHets),
    confirmedNonCarriers: Array.from(confirmedNonCarriers),
    testedLoci: Array.from(testedLoci)
  };

  const hasMixedAlbino = gecko.warnings.some(w => w.code === 'mixed_albino_strain');
  const hasCritical = gecko.warnings.some(w => w.severity === 'critical');

  const estimatedValue = estimateVirtualGeckoValue({
    rarity: gecko.rarity,
    polygenic: gecko.polygenic,
    confirmedHetsCount: nextKnown.confirmedHets.length,
    generation: gecko.generation,
    hasMixedAlbino,
    hasCriticalHealthRisk: hasCritical
  });

  return {
    updated: {
      ...gecko,
      knownToPlayer: nextKnown,
      unknownToPlayer: { possibleHets: [] },
      estimatedValue
    },
    results
  };
}
