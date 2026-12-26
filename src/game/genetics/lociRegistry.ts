import { AlleleCount, GeneticWarningInfo, InheritanceMode } from '../types';
import { GENETIC_WARNING_TEMPLATES } from '../../lib/morphNormalizer';

export interface LocusDosageResult {
  expression: 'normal' | 'het' | 'visual' | 'super';
  label: string;
  genotypeNotation: string;
  isVisual: boolean;
  isSuper: boolean;
  isCarrier: boolean;
  warnings: GeneticWarningInfo[];
}

export interface LocusDefinition {
  id: string;
  name: string;
  shortName: string;
  inheritance: InheritanceMode;
  species: 'Leopard Gecko';
  group?: 'albino';
  symbol: string;
  superFormId?: string;
  superFormName?: string;
  gfpEncyclopediaNote: string;
  hasHealthRisk?: boolean;
  marketWeight: number;
  evaluateDosage: (count: AlleleCount) => LocusDosageResult;
}

const makeWarning = (
  code: GeneticWarningInfo['code'],
  severity: GeneticWarningInfo['severity'],
  title: string,
  description: string,
  source: string
): GeneticWarningInfo => ({ code, severity, title, description, source });

function recessiveDosage(
  name: string,
  symbol: string,
  count: AlleleCount
): LocusDosageResult {
  const cap = symbol.toUpperCase();
  if (count === 2) {
    return {
      expression: 'visual',
      label: name,
      genotypeNotation: `${symbol}${symbol}`,
      isVisual: true,
      isSuper: false,
      isCarrier: false,
      warnings: []
    };
  }
  if (count === 1) {
    return {
      expression: 'het',
      label: `Het ${name}`,
      genotypeNotation: `${cap}${symbol}`,
      isVisual: false,
      isSuper: false,
      isCarrier: true,
      warnings: []
    };
  }
  return {
    expression: 'normal',
    label: `Normal (Non-Carrier ${name})`,
    genotypeNotation: `${cap}${cap}`,
    isVisual: false,
    isSuper: false,
    isCarrier: false,
    warnings: []
  };
}

/**
 * Verified single-locus registry for Leopard Gecko (Eublepharis macularius).
 * Each locus defines its own inheritance mode and exact allele-dosage rules.
 * References GFP Morph Encyclopedia & GENETIC_WARNING_TEMPLATES (read-only).
 */
export const LEOPARD_GECKO_LOCI: LocusDefinition[] = [
  // --- RECESSIVE: 3 Distinct Incompatible Albino Strains ---
  {
    id: 'tremper-albino',
    name: 'Tremper Albino',
    shortName: 'Tremper',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    group: 'albino',
    symbol: 't',
    marketWeight: 18,
    gfpEncyclopediaNote: 'Strain albino resesif pertama (Ron Tremper, 1996). Tidak kompatibel dengan Bell maupun Rainwater.',
    evaluateDosage: (count) => recessiveDosage('Tremper Albino', 't', count)
  },
  {
    id: 'bell-albino',
    name: 'Bell Albino',
    shortName: 'Bell',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    group: 'albino',
    symbol: 'b',
    marketWeight: 22,
    gfpEncyclopediaNote: 'Strain albino resesif (Mark Bell) dengan mata pink/merah khas. Tidak kompatibel dengan Tremper maupun Rainwater.',
    evaluateDosage: (count) => recessiveDosage('Bell Albino', 'b', count)
  },
  {
    id: 'rainwater-albino',
    name: 'Rainwater Albino',
    shortName: 'Rainwater',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    group: 'albino',
    symbol: 'r',
    marketWeight: 24,
    gfpEncyclopediaNote: 'Strain albino resesif (Las Vegas Albino, 1998). Tidak kompatibel dengan Tremper maupun Bell.',
    evaluateDosage: (count) => recessiveDosage('Rainwater Albino', 'r', count)
  },
  // --- RECESSIVE: Other Verified Core Loci ---
  {
    id: 'eclipse',
    name: 'Eclipse',
    shortName: 'Eclipse',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    symbol: 'e',
    marketWeight: 26,
    gfpEncyclopediaNote: 'Resesif yang memengaruhi pigmen mata (solid/snake eyes), ujung hidung, dan kaki putih.',
    evaluateDosage: (count) => recessiveDosage('Eclipse', 'e', count)
  },
  {
    id: 'blizzard',
    name: 'Blizzard',
    shortName: 'Blizzard',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    symbol: 'z',
    marketWeight: 25,
    gfpEncyclopediaNote: 'Resesif penghilang pola dan bintik sejak lahir (putih/abu-abu/keunguan solid).',
    evaluateDosage: (count) => recessiveDosage('Blizzard', 'z', count)
  },
  {
    id: 'murphy-patternless',
    name: 'Murphy Patternless',
    shortName: 'Murphy Pat.',
    inheritance: 'recessive',
    species: 'Leopard Gecko',
    symbol: 'p',
    marketWeight: 22,
    gfpEncyclopediaNote: 'Resesif yang menghilangkan pola tubuh saat dewasa menjadi warna krem/kuning solid.',
    evaluateDosage: (count) => recessiveDosage('Murphy Patternless', 'p', count)
  },

  // --- INCOMPLETE DOMINANT: Distinct Heterozygous & Super Dosage ---
  {
    id: 'mack-snow',
    name: 'Mack Snow',
    shortName: 'Mack Snow',
    inheritance: 'incomplete_dominant',
    species: 'Leopard Gecko',
    symbol: 'MS',
    superFormId: 'super-snow',
    superFormName: 'Super Snow',
    marketWeight: 24,
    gfpEncyclopediaNote: 'Incomplete Dominant: 1 salinan alel menghasilkan Mack Snow, 2 salinan alel (homozigot) menghasilkan Super Snow.',
    evaluateDosage: (count) => {
      if (count === 2) {
        return {
          expression: 'super',
          label: 'Super Snow',
          genotypeNotation: 'MS/MS',
          isVisual: true,
          isSuper: true,
          isCarrier: false,
          warnings: []
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'Mack Snow',
          genotypeNotation: 'MS/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: []
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  },
  {
    id: 'giant',
    name: 'Giant',
    shortName: 'Giant',
    inheritance: 'incomplete_dominant',
    species: 'Leopard Gecko',
    symbol: 'G',
    superFormId: 'super-giant',
    superFormName: 'Super Giant',
    marketWeight: 28,
    gfpEncyclopediaNote: 'Incomplete Dominant: 1 salinan alel = Giant, 2 salinan alel = Super Giant (ukuran tubuh ekstra besar).',
    evaluateDosage: (count) => {
      if (count === 2) {
        return {
          expression: 'super',
          label: 'Super Giant',
          genotypeNotation: 'G/G',
          isVisual: true,
          isSuper: true,
          isCarrier: false,
          warnings: []
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'Giant',
          genotypeNotation: 'G/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: []
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  },

  // --- DOMINANT: Distinct Individual Dosage & Health Flags ---
  {
    id: 'tug-snow',
    name: 'TUG Snow',
    shortName: 'TUG Snow',
    inheritance: 'dominant',
    species: 'Leopard Gecko',
    symbol: 'TS',
    marketWeight: 20,
    gfpEncyclopediaNote: 'Model pewarisan dominan tunggal untuk simulasi; catatan GFP Encyclopedia juga menyoroti sifat seleksi pada lini TUG Snow.',
    evaluateDosage: (count) => {
      if (count === 2) {
        return {
          expression: 'visual',
          label: 'TUG Snow (Homozygous)',
          genotypeNotation: 'TS/TS',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: []
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'TUG Snow',
          genotypeNotation: 'TS/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: []
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  },
  {
    id: 'white-yellow',
    name: 'White & Yellow',
    shortName: 'W&Y',
    inheritance: 'dominant',
    species: 'Leopard Gecko',
    symbol: 'WY',
    hasHealthRisk: true,
    marketWeight: 24,
    gfpEncyclopediaNote: 'Dominan. Bentuk homozigot (WY/WY) dilaporkan kontroversial dengan risiko neurologis lebih tinggi pada beberapa bloodline.',
    evaluateDosage: (count) => {
      const baseWarn = GENETIC_WARNING_TEMPLATES.white_yellow;
      if (count === 2) {
        return {
          expression: 'super',
          label: 'White & Yellow (Homozygous)',
          genotypeNotation: 'WY/WY',
          isVisual: true,
          isSuper: true,
          isCarrier: false,
          warnings: [
            makeWarning(
              'wy_homozygous',
              'high',
              'Super W&Y Neurological Caution',
              'Individu homozigot White & Yellow (WY/WY) memiliki risiko gangguan keseimbangan/neurologis yang lebih sering dilaporkan dalam literatur breeding.',
              'GFP Morph Encyclopedia · data/genetic.ts'
            )
          ]
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'White & Yellow',
          genotypeNotation: 'WY/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: [
            makeWarning(
              'wy_syndrome',
              'caution',
              baseWarn.title,
              baseWarn.description,
              'GFP Morph Encyclopedia · morphNormalizer.ts'
            )
          ]
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  },
  {
    id: 'enigma',
    name: 'Enigma',
    shortName: 'Enigma',
    inheritance: 'dominant',
    species: 'Leopard Gecko',
    symbol: 'EN',
    hasHealthRisk: true,
    marketWeight: 18,
    gfpEncyclopediaNote: 'Dominan dengan risiko Enigma Syndrome (gangguan neurologis bawaan). Diperlukan pertimbangan etika breeding ketat.',
    evaluateDosage: (count) => {
      const baseWarn = GENETIC_WARNING_TEMPLATES.enigma;
      if (count === 2) {
        return {
          expression: 'super',
          label: 'Enigma (Homozygous)',
          genotypeNotation: 'EN/EN',
          isVisual: true,
          isSuper: true,
          isCarrier: false,
          warnings: [
            makeWarning(
              'enigma_homozygous',
              'critical',
              'Homozygous Enigma Critical Risk',
              'Kombinasi homozigot Enigma (EN/EN) sangat tidak disarankan karena potensi keparahan Enigma Syndrome yang lebih tinggi.',
              'GFP Morph Encyclopedia · data/special.ts'
            )
          ]
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'Enigma',
          genotypeNotation: 'EN/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: [
            makeWarning(
              'enigma_syndrome',
              'high',
              baseWarn.title,
              baseWarn.description,
              'GFP Morph Encyclopedia · morphNormalizer.ts'
            )
          ]
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  },
  {
    id: 'lemon-frost',
    name: 'Lemon Frost',
    shortName: 'Lemon Frost',
    inheritance: 'incomplete_dominant',
    species: 'Leopard Gecko',
    symbol: 'LF',
    hasHealthRisk: true,
    marketWeight: 14,
    gfpEncyclopediaNote: 'Mutasi warna neon kuning yang terkait risiko tinggi tumor iridophoroma; bentuk homozigot sangat berisiko tinggi.',
    evaluateDosage: (count) => {
      const baseWarn = GENETIC_WARNING_TEMPLATES.lemon_frost;
      if (count === 2) {
        return {
          expression: 'super',
          label: 'Super Lemon Frost',
          genotypeNotation: 'LF/LF',
          isVisual: true,
          isSuper: true,
          isCarrier: false,
          warnings: [
            makeWarning(
              'lemon_frost_homozygous',
              'critical',
              'Super Lemon Frost Severe Tumor Risk',
              'Bentuk homozigot Lemon Frost (LF/LF) memiliki risiko sangat tinggi tumor kulit iridophoroma dan gangguan kesehatan berat. Hindari pairing LF × LF.',
              'GFP Morph Encyclopedia · data/special.ts'
            )
          ]
        };
      }
      if (count === 1) {
        return {
          expression: 'visual',
          label: 'Lemon Frost',
          genotypeNotation: 'LF/+',
          isVisual: true,
          isSuper: false,
          isCarrier: false,
          warnings: [
            makeWarning(
              'lemon_frost_tumor',
              'critical',
              baseWarn.title,
              baseWarn.description,
              'GFP Morph Encyclopedia · morphNormalizer.ts'
            )
          ]
        };
      }
      return {
        expression: 'normal',
        label: 'Normal',
        genotypeNotation: '+/+',
        isVisual: false,
        isSuper: false,
        isCarrier: false,
        warnings: []
      };
    }
  }
];

export const LOCUS_MAP: Record<string, LocusDefinition> = Object.fromEntries(
  LEOPARD_GECKO_LOCI.map(locus => [locus.id, locus])
);

export const RECESSIVE_LOCI = LEOPARD_GECKO_LOCI.filter(l => l.inheritance === 'recessive');
export const ALBINO_LOCI = LEOPARD_GECKO_LOCI.filter(l => l.group === 'albino');

export function createEmptyAlleles(): Record<string, AlleleCount> {
  const map: Record<string, AlleleCount> = {};
  for (const locus of LEOPARD_GECKO_LOCI) {
    map[locus.id] = 0;
  }
  return map;
}

export function normalizeAlleles(partial?: Partial<Record<string, AlleleCount>>): Record<string, AlleleCount> {
  const base = createEmptyAlleles();
  if (!partial) return base;
  for (const locus of LEOPARD_GECKO_LOCI) {
    const val = partial[locus.id];
    if (val === 0 || val === 1 || val === 2) {
      base[locus.id] = val;
    }
  }
  return base;
}

export function getAlbinoStrainsPresent(alleles: Record<string, AlleleCount>): string[] {
  return ALBINO_LOCI.filter(l => (alleles[l.id] || 0) > 0).map(l => l.id);
}

export function checkMixedAlbinoConflict(
  sireAlleles: Record<string, AlleleCount>,
  damAlleles: Record<string, AlleleCount>
): GeneticWarningInfo | null {
  const allStrains = new Set<string>([
    ...getAlbinoStrainsPresent(sireAlleles),
    ...getAlbinoStrainsPresent(damAlleles)
  ]);

  if (allStrains.size >= 2) {
    const names = Array.from(allStrains)
      .map(id => LOCUS_MAP[id]?.name || id)
      .join(' × ');
    return makeWarning(
      'mixed_albino_strain',
      'high',
      'Mixed Albino Strain Conflict',
      `Persilangan lintas strain albino (${names}) melibatkan lokus gen berbeda. Anakan berisiko menjadi non-albino double-het yang tidak kompatibel dan menurunkan nilai proyek.`,
      'GFP Panduan Genetika · Materi 3 & 5'
    );
  }
  return null;
}

export function getLocusWarnings(alleles: Record<string, AlleleCount>): GeneticWarningInfo[] {
  const warnings: GeneticWarningInfo[] = [];
  for (const locus of LEOPARD_GECKO_LOCI) {
    const count = alleles[locus.id] || 0;
    if (count > 0) {
      const res = locus.evaluateDosage(count);
      warnings.push(...res.warnings);
    }
  }
  // Check if individual itself carries multiple albino strains
  const albinoStrains = getAlbinoStrainsPresent(alleles);
  if (albinoStrains.length >= 2) {
    warnings.push(
      makeWarning(
        'mixed_albino_strain',
        'high',
        'Mixed Albino Carrier',
        `Individu membawa lebih dari satu strain albino (${albinoStrains.map(id => LOCUS_MAP[id]?.shortName || id).join(' + ')}). Pisahkan dari proyek breeding murni.`,
        'GFP Panduan Genetika · Materi 3'
      )
    );
  }
  return warnings;
}
