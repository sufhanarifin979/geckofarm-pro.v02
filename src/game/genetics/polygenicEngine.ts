import { PolygenicProfile, PolygenicTraitKey } from '../types';

export interface PolygenicTraitMeta {
  key: PolygenicTraitKey;
  label: string;
  description: string;
  baseline: number;      // Population mean for gentle regression
  varianceRadius: number; // Max natural segregation swing (+/-)
  visualThreshold: number;
  highThreshold: number;
  highLabel: string;
}

export const POLYGENIC_TRAITS: PolygenicTraitMeta[] = [
  {
    key: 'tangerine',
    label: 'Tangerine',
    description: 'Saturasi pigmen oranye tubuh hasil seleksi multi-gen.',
    baseline: 28,
    varianceRadius: 11,
    visualThreshold: 40,
    highThreshold: 72,
    highLabel: 'High Tangerine'
  },
  {
    key: 'hypo',
    label: 'Hypo',
    description: 'Reduksi jumlah bintik gelap pada punggung (Super Hypo pada skor tinggi).',
    baseline: 22,
    varianceRadius: 12,
    visualThreshold: 45,
    highThreshold: 80,
    highLabel: 'Super Hypo'
  },
  {
    key: 'carrotTail',
    label: 'Carrot Tail',
    description: 'Persentase warna oranye pekat dari pangkal ekor.',
    baseline: 14,
    varianceRadius: 10,
    visualThreshold: 25,
    highThreshold: 60,
    highLabel: 'Strong Carrot Tail'
  },
  {
    key: 'melanistic',
    label: 'Melanistic',
    description: 'Kedalaman pigmen gelap/hitam seperti proyek Black Night.',
    baseline: 15,
    varianceRadius: 11,
    visualThreshold: 48,
    highThreshold: 76,
    highLabel: 'Black Night Expression'
  },
  {
    key: 'stripe',
    label: 'Stripe',
    description: 'Tendensi pola garis punggung (Bold / Reverse / Patternless Stripe).',
    baseline: 20,
    varianceRadius: 12,
    visualThreshold: 45,
    highThreshold: 75,
    highLabel: 'Patternless Stripe'
  },
  {
    key: 'baldy',
    label: 'Baldy',
    description: 'Kebersihan area kepala dari bintik melanin.',
    baseline: 18,
    varianceRadius: 11,
    visualThreshold: 55,
    highThreshold: 82,
    highLabel: 'Clean Baldy'
  }
];

export const POLYGENIC_KEYS: PolygenicTraitKey[] = POLYGENIC_TRAITS.map(t => t.key);

export function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function createBaselinePolygenic(overrides?: Partial<PolygenicProfile>): PolygenicProfile {
  return {
    tangerine: clampScore(overrides?.tangerine ?? 24),
    hypo: clampScore(overrides?.hypo ?? 20),
    carrotTail: clampScore(overrides?.carrotTail ?? 12),
    melanistic: clampScore(overrides?.melanistic ?? 14),
    stripe: clampScore(overrides?.stripe ?? 18),
    baldy: clampScore(overrides?.baldy ?? 16)
  };
}

/**
 * Computes approximate triangular-distributed offset in [-radius, +radius]
 * from two uniform RNG calls in [0, 1). Models polygenic bell-shaped segregation.
 */
function sampleCenteredOffset(rng: () => number, radius: number): number {
  const u1 = rng();
  const u2 = rng();
  return ((u1 + u2) - 1) * radius;
}

/**
 * Quantitative polygenic inheritance strictly across generations.
 * Care/food/supplements NEVER enter this calculation.
 */
export function inheritPolygenic(
  sire: PolygenicProfile,
  dam: PolygenicProfile,
  rng: () => number
): PolygenicProfile {
  const next: Partial<PolygenicProfile> = {};

  for (const trait of POLYGENIC_TRAITS) {
    const mid = (sire[trait.key] + dam[trait.key]) / 2;
    // Slight regression toward population mean (8%) models real quantitative heritability
    const heritableMean = mid * 0.92 + trait.baseline * 0.08;
    const offset = sampleCenteredOffset(rng, trait.varianceRadius);
    next[trait.key] = clampScore(heritableMean + offset);
  }

  return next as PolygenicProfile;
}

export function getExpectedPolygenicRanges(
  sire: PolygenicProfile,
  dam: PolygenicProfile
): Record<PolygenicTraitKey, { min: number; avg: number; max: number }> {
  const result = {} as Record<PolygenicTraitKey, { min: number; avg: number; max: number }>;

  for (const trait of POLYGENIC_TRAITS) {
    const mid = (sire[trait.key] + dam[trait.key]) / 2;
    const avg = clampScore(mid * 0.92 + trait.baseline * 0.08);
    result[trait.key] = {
      min: clampScore(avg - trait.varianceRadius),
      avg,
      max: clampScore(avg + trait.varianceRadius)
    };
  }

  return result;
}

export function computePolygenicQualityScore(profile: PolygenicProfile): number {
  // Best synergy: either high orange/hypo/ct OR high melanistic (Black Night)
  const orangeLine = profile.tangerine * 0.35 + profile.hypo * 0.3 + profile.carrotTail * 0.2 + profile.baldy * 0.15;
  const darkLine = profile.melanistic * 0.65 + profile.stripe * 0.2 + profile.baldy * 0.15;
  const patternLine = profile.stripe * 0.45 + profile.tangerine * 0.3 + profile.hypo * 0.25;
  return clampScore(Math.max(orangeLine, darkLine, patternLine));
}

export function getActivePolygenicTraits(profile: PolygenicProfile): string[] {
  const active: string[] = [];
  if (profile.hypo >= 80) active.push('Super Hypo');
  else if (profile.hypo >= 45) active.push('Hypo');

  if (profile.tangerine >= 72) active.push('High Tangerine');
  else if (profile.tangerine >= 40) active.push('Tangerine');

  if (profile.carrotTail >= 60) active.push('Strong Carrot Tail');
  else if (profile.carrotTail >= 25) active.push('Carrot Tail');

  if (profile.melanistic >= 76) active.push('Black Night');
  else if (profile.melanistic >= 48) active.push('Melanistic');

  if (profile.stripe >= 75) active.push('Patternless Stripe');
  else if (profile.stripe >= 45) active.push('Bold Stripe');

  if (profile.baldy >= 55) active.push('Baldy');

  return active;
}
