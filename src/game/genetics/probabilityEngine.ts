import {
  AlleleCount,
  GeneticWarningInfo,
  PairingForecast,
  PairingOutcomeDistribution,
  VirtualGecko
} from '../types';
import {
  checkMixedAlbinoConflict,
  getLocusWarnings,
  LEOPARD_GECKO_LOCI,
  LOCUS_MAP,
  normalizeAlleles
} from './lociRegistry';
import {
  estimateVirtualGeckoValue,
  resolveVirtualMorph
} from './morphCatalogAdapter';
import { getExpectedPolygenicRanges } from './polygenicEngine';

export interface SingleLocusOutcome {
  alleles: AlleleCount;
  probFraction: number; // Exact fraction 0..1 (e.g. 0.25, 0.5, 0.75, 1)
}

/**
 * Generates gametes from a diploid parent allele count (0, 1, or 2).
 */
function gametes(count: AlleleCount): [0 | 1, 0 | 1] {
  if (count === 2) return [1, 1];
  if (count === 1) return [1, 0];
  return [0, 0];
}

/**
 * Exact 2x2 Mendelian Punnett cross for a single independent autosomal locus.
 */
export function crossSingleLocus(
  sireCount: AlleleCount,
  damCount: AlleleCount
): SingleLocusOutcome[] {
  const gA = gametes(sireCount);
  const gB = gametes(damCount);
  const counts: Record<AlleleCount, number> = { 0: 0, 1: 0, 2: 0 };

  for (const a of gA) {
    for (const b of gB) {
      const sum = (a + b) as AlleleCount;
      counts[sum] += 1;
    }
  }

  const out: SingleLocusOutcome[] = [];
  ([2, 1, 0] as AlleleCount[]).forEach(alleleCount => {
    if (counts[alleleCount] > 0) {
      out.push({
        alleles: alleleCount,
        probFraction: counts[alleleCount] / 4
      });
    }
  });
  return out;
}

/**
 * Returns the exact conditional probability (percentage, e.g. 66.67) that a non-visual
 * offspring of a recessive cross is a carrier (Het) rather than Normal non-carrier.
 * Returns null if unambiguous (e.g., 100% Het or 100% Normal non-carrier).
 */
export function getRecessiveConditionalHetPct(
  sireCount: AlleleCount,
  damCount: AlleleCount
): number | null {
  const dist = crossSingleLocus(sireCount, damCount);
  const hetFrac = dist.find(d => d.alleles === 1)?.probFraction || 0;
  const normalFrac = dist.find(d => d.alleles === 0)?.probFraction || 0;
  const nonVisualTotal = hetFrac + normalFrac;
  if (hetFrac > 0 && normalFrac > 0 && nonVisualTotal > 0) {
    return Math.round((hetFrac / nonVisualTotal) * 10000) / 100; // 2/3 -> 66.67, 1/2 -> 50
  }
  return null;
}

function roundPct(fraction: number): number {
  return Math.round(fraction * 10000) / 100;
}

/**
 * Calculates the EXACT theoretical breeding probability distribution (zero RNG).
 * Strictly separated from actual rolled clutch outcomes.
 */
export function calculatePairingForecast(
  sire: Pick<VirtualGecko, 'id' | 'actualGenotype' | 'polygenic'>,
  dam: Pick<VirtualGecko, 'id' | 'actualGenotype' | 'polygenic'>
): PairingForecast {
  const sireAlleles = normalizeAlleles(sire.actualGenotype.alleles);
  const damAlleles = normalizeAlleles(dam.actualGenotype.alleles);

  const activeLoci = LEOPARD_GECKO_LOCI.filter(
    l => sireAlleles[l.id] > 0 || damAlleles[l.id] > 0
  );

  const polyRanges = getExpectedPolygenicRanges(sire.polygenic, dam.polygenic);
  const avgPoly = {
    tangerine: polyRanges.tangerine.avg,
    hypo: polyRanges.hypo.avg,
    carrotTail: polyRanges.carrotTail.avg,
    melanistic: polyRanges.melanistic.avg,
    stripe: polyRanges.stripe.avg,
    baldy: polyRanges.baldy.avg
  };

  const mixedAlbinoWarn = checkMixedAlbinoConflict(sireAlleles, damAlleles);

  // 1. Per-locus Punnett breakdown
  const locusBreakdowns: PairingForecast['locusBreakdowns'] = activeLoci.map(locus => {
    const sC = sireAlleles[locus.id];
    const dC = damAlleles[locus.id];
    const dist = crossSingleLocus(sC, dC);
    const conditionalPct =
      locus.inheritance === 'recessive' ? getRecessiveConditionalHetPct(sC, dC) : null;

    const entries = dist.map(item => {
      const dosage = locus.evaluateDosage(item.alleles);
      let role: 'visual' | 'super' | 'het' | 'normal_non_carrier' = 'normal_non_carrier';
      if (dosage.isSuper) role = 'super';
      else if (dosage.isVisual) role = 'visual';
      else if (dosage.isCarrier) role = 'het';

      return {
        genotypeLabel: `${dosage.genotypeNotation} — ${dosage.label}`,
        alleles: item.alleles,
        role,
        probabilityPct: roundPct(item.probFraction)
      };
    });

    let punnettNote: string | undefined;
    if (locus.inheritance === 'recessive' && conditionalPct !== null) {
      punnettNote = `Di antara keturunan non-visual, peluang sebenarnya carrier (Het) adalah ${conditionalPct.toFixed(2).replace('.00', '')}%.`;
    } else if (locus.inheritance === 'recessive' && sC !== dC && (sC === 2 || dC === 2) && (sC === 0 || dC === 0)) {
      punnettNote = 'Seluruh keturunan non-visual adalah 100% Het pasti.';
    }

    return {
      geneId: locus.id,
      geneName: locus.name,
      inheritance: locus.inheritance,
      sireAlleles: sC,
      damAlleles: dC,
      entries,
      conditionalHetPctAmongNonVisual: conditionalPct ?? undefined,
      punnettNote
    };
  });

  // 2. Cartesian product of active loci for exact combined genotype probabilities
  let states: { prob: number; alleles: Record<string, AlleleCount> }[] = [
    { prob: 1, alleles: {} }
  ];

  for (const locus of activeLoci) {
    const dist = crossSingleLocus(sireAlleles[locus.id], damAlleles[locus.id]);
    const nextStates: { prob: number; alleles: Record<string, AlleleCount> }[] = [];
    for (const prev of states) {
      for (const d of dist) {
        nextStates.push({
          prob: prev.prob * d.probFraction,
          alleles: { ...prev.alleles, [locus.id]: d.alleles }
        });
      }
    }
    states = nextStates;
  }

  // Convert exact genotype states into grouped readable distribution entries
  // Note: keeps Het (1) and Normal non-carrier (0) STRICTLY distinct!
  const combinedOutcomes: PairingOutcomeDistribution[] = states
    .sort((a, b) => b.prob - a.prob)
    .map((st, idx) => {
      const fullAlleles = normalizeAlleles(st.alleles);
      const resolved = resolveVirtualMorph(fullAlleles, avgPoly);
      const confirmedHetLoci: string[] = [];
      const normalNonCarrierLoci: string[] = [];
      const possibleHetNote: PairingOutcomeDistribution['possibleHetNote'] = [];

      for (const locus of activeLoci) {
        const count = fullAlleles[locus.id];
        if (locus.inheritance === 'recessive') {
          if (count === 1) {
            confirmedHetLoci.push(locus.id);
          } else if (count === 0) {
            normalNonCarrierLoci.push(locus.id);
          }
          const cond = getRecessiveConditionalHetPct(sireAlleles[locus.id], damAlleles[locus.id]);
          if (count !== 2 && cond !== null) {
            possibleHetNote.push({
              geneId: locus.id,
              geneName: locus.shortName,
              conditionalPctAmongNonVisual: cond
            });
          }
        }
      }

      const labelParts: string[] = [resolved.displayName];
      if (confirmedHetLoci.length > 0) {
        labelParts.push(
          `Het ${confirmedHetLoci.map(id => LOCUS_MAP[id]?.shortName || id).join(', ')}`
        );
      } else if (normalNonCarrierLoci.length > 0 && resolved.visualLoci.length === 0) {
        labelParts.push('(Non-Carrier)');
      }

      const warnings = getLocusWarnings(fullAlleles);
      const hasCritical = warnings.some(w => w.severity === 'critical');

      let category: PairingOutcomeDistribution['category'] = 'normal_non_carrier';
      if (resolved.visualLoci.length > 0 && confirmedHetLoci.length > 0) category = 'mixed';
      else if (resolved.visualLoci.length > 0) category = 'visual';
      else if (confirmedHetLoci.length > 0) category = 'het';

      const estVal = estimateVirtualGeckoValue({
        rarity: resolved.rarity,
        polygenic: avgPoly,
        confirmedHetsCount: confirmedHetLoci.length,
        generation: 1,
        hasMixedAlbino: Boolean(mixedAlbinoWarn),
        hasCriticalHealthRisk: hasCritical
      });

      const key = activeLoci.map(l => `${l.id}:${fullAlleles[l.id]}`).join('|') || `base-${idx}`;

      return {
        key,
        probabilityPct: roundPct(st.prob),
        displayName: labelParts.join(' · '),
        comboName: resolved.comboName,
        primarySlug: resolved.primarySlug,
        rarity: resolved.rarity,
        category,
        visualLoci: resolved.visualLoci,
        superLoci: resolved.superLoci,
        confirmedHetLoci,
        normalNonCarrierLoci,
        possibleHetNote: possibleHetNote.length > 0 ? possibleHetNote : undefined,
        warnings,
        estimatedValue: estVal
      };
    });

  // Collect all warnings across cross
  const allWarningMap = new Map<string, GeneticWarningInfo>();
  if (mixedAlbinoWarn) allWarningMap.set(mixedAlbinoWarn.code, mixedAlbinoWarn);
  for (const w of getLocusWarnings(sireAlleles)) allWarningMap.set(w.code, w);
  for (const w of getLocusWarnings(damAlleles)) allWarningMap.set(w.code, w);
  for (const outcome of combinedOutcomes) {
    for (const w of outcome.warnings) allWarningMap.set(w.code, w);
  }

  return {
    sireId: sire.id,
    damId: dam.id,
    locusBreakdowns,
    combinedOutcomes,
    expectedPolygenicRange: polyRanges,
    warnings: Array.from(allWarningMap.values()),
    hasMixedAlbinoConflict: Boolean(mixedAlbinoWarn)
  };
}
