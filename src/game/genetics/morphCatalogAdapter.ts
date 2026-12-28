import morphDatabaseRaw from '../../../morph_database.json';
import { COMPLETE_MORPH_DATABASE } from '../../components/knowledge/data';
import { normalizeInheritance, normalizeRarity } from '../../lib/morphNormalizer';
import { ECONOMY_CONFIG } from '../constants/economyConfig';
import { AlleleCount, PolygenicProfile, VirtualRarity } from '../types';
import { LEOPARD_GECKO_LOCI, LOCUS_MAP } from './lociRegistry';
import { computePolygenicQualityScore } from './polygenicEngine';

export interface DexCatalogItem {
  slug: string;
  name: string;
  category: 'Base' | 'Albino' | 'Snow' | 'Recessive' | 'Dominant' | 'Line-bred' | 'Combo' | 'Special';
  rarity: VirtualRarity;
  description: string;
  inheritanceLabel: string;
  source: 'gfp_encyclopedia' | 'gfp_morph_db';
}

interface ComboRule {
  slug: string;
  name: string;
  rarity: VirtualRarity;
  category: DexCatalogItem['category'];
  requiredLoci: string[];
  requiredPolygenic?: (p: PolygenicProfile) => boolean;
  description: string;
  priority: number;
}

/**
 * Combo definitions aligned with GFP Morph Encyclopedia & morph_database.json.
 */
const COMBO_RULES: ComboRule[] = [
  {
    slug: 'super-diablo-blanco',
    name: 'Super Diablo Blanco',
    rarity: 'Mythic',
    category: 'Combo',
    requiredLoci: ['super-snow', 'tremper-albino', 'blizzard', 'eclipse'],
    description: 'Kombinasi Super Snow, Tremper Albino, Blizzard, dan Eclipse bermata merah solid.',
    priority: 120
  },
  {
    slug: 'super-white-knight',
    name: 'Super White Knight',
    rarity: 'Mythic',
    category: 'Combo',
    requiredLoci: ['super-snow', 'bell-albino', 'blizzard', 'eclipse'],
    description: 'Kombinasi Super Snow, Bell Albino, Blizzard, dan Eclipse.',
    priority: 118
  },
  {
    slug: 'super-nova',
    name: 'Super Nova',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['super-snow', 'tremper-albino', 'eclipse', 'enigma'],
    description: 'Kombinasi homozigot Super Snow dengan Nova (RAPTOR + Enigma). Perhatikan risiko Enigma Syndrome.',
    priority: 115
  },
  {
    slug: 'snowflake',
    name: 'Snowflake',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'tremper-albino', 'murphy-patternless', 'eclipse'],
    description: 'Kombinasi Mack Snow dengan Ember (Tremper Albino + Murphy Patternless + Eclipse).',
    priority: 114
  },
  {
    slug: 'stealth',
    name: 'Stealth',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'enigma', 'bell-albino', 'eclipse'],
    description: 'Kombinasi Mack Snow, Enigma, dan RADAR (Bell Albino + Eclipse). Perhatikan risiko Enigma Syndrome.',
    priority: 112
  },
  {
    slug: 'super-raptor',
    name: 'Super RAPTOR',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['super-snow', 'tremper-albino', 'eclipse'],
    requiredPolygenic: (p) => p.tangerine >= 35 && p.stripe >= 45,
    description: 'Super Snow + Tremper Albino + Eclipse dengan pengaruh garis seleksi.',
    priority: 110
  },
  {
    slug: 'diablo-blanco',
    name: 'Diablo Blanco',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['tremper-albino', 'blizzard', 'eclipse'],
    description: 'Putih salju solid bermata merah darah (Tremper Albino + Blizzard + Eclipse).',
    priority: 105
  },
  {
    slug: 'white-knight',
    name: 'White Knight',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['bell-albino', 'blizzard', 'eclipse'],
    description: 'Paduan Bell Albino, Blizzard, dan Eclipse.',
    priority: 104
  },
  {
    slug: 'dreamsicle',
    name: 'Dreamsicle',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'tremper-albino', 'eclipse', 'enigma'],
    description: 'Mack Snow + RAPTOR + Enigma (memiliki risiko neurologis Enigma Syndrome).',
    priority: 102
  },
  {
    slug: 'universe',
    name: 'Universe',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'white-yellow', 'eclipse'],
    description: 'White & Yellow + Mack Snow + Eclipse dengan corak berbintang.',
    priority: 100
  },
  {
    slug: 'goblin',
    name: 'Goblin',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['tug-snow', 'tremper-albino', 'eclipse'],
    description: 'Kombinasi TUG Snow, Tremper Albino, dan Eclipse.',
    priority: 98
  },
  {
    slug: 'black-hole',
    name: 'Blackhole',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'enigma', 'eclipse'],
    description: 'Kombinasi Mack Snow, Enigma, dan Eclipse bermata hitam pekat (perhatikan risiko Enigma Syndrome).',
    priority: 97
  },
  {
    slug: 'total-eclipse',
    name: 'Total Eclipse (Galaxy)',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['super-snow', 'eclipse'],
    description: 'Kombinasi Super Snow + Eclipse bermata hitam solid (Galaxy merupakan variasi paradox-nya).',
    priority: 96
  },
  {
    slug: 'mack-snow-raptor',
    name: 'Mack Snow RAPTOR',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'tremper-albino', 'eclipse'],
    requiredPolygenic: (p) => p.stripe >= 45,
    description: 'Kombinasi Mack Snow, Tremper Albino, dan Eclipse dengan pola stripe bersih.',
    priority: 95
  },
  {
    slug: 'mack-snow-radar',
    name: 'Mack Snow RADAR',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'bell-albino', 'eclipse'],
    requiredPolygenic: (p) => p.stripe >= 45,
    description: 'Kombinasi Mack Snow, Bell Albino, dan Eclipse dengan pola stripe.',
    priority: 94
  },
  {
    slug: 'banana-blizzard',
    name: 'Banana Blizzard',
    rarity: 'Legendary',
    category: 'Combo',
    requiredLoci: ['murphy-patternless', 'blizzard'],
    description: 'Kombinasi dua gen resesif Murphy Patternless + Blizzard dengan warna kuning bersih tanpa pola.',
    priority: 93
  },
  {
    slug: 'ember',
    name: 'Ember',
    rarity: 'Epic',
    category: 'Combo',
    requiredLoci: ['tremper-albino', 'murphy-patternless', 'eclipse'],
    description: 'Kombinasi Tremper Albino, Murphy Patternless, dan Eclipse.',
    priority: 92
  },
  {
    slug: 'nova',
    name: 'Nova',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['tremper-albino', 'eclipse', 'enigma'],
    requiredPolygenic: (p) => p.tangerine >= 35 && p.stripe >= 45,
    description: 'Kombinasi RAPTOR + Enigma (perhatikan risiko Enigma Syndrome).',
    priority: 90
  },
  {
    slug: 'raptor',
    name: 'RAPTOR',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['tremper-albino', 'eclipse'],
    requiredPolygenic: (p) => p.tangerine >= 35 && p.stripe >= 45,
    description: 'Red-eyed Albino Patternless Tangerine Orange berbasis Tremper Albino.',
    priority: 86
  },
  {
    slug: 'radar',
    name: 'RADAR',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['bell-albino', 'eclipse'],
    requiredPolygenic: (p) => p.tangerine >= 35 && p.stripe >= 45,
    description: 'Padanan RAPTOR pada lini Bell Albino + Eclipse.',
    priority: 85
  },
  {
    slug: 'typhoon',
    name: 'Typhoon',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['rainwater-albino', 'eclipse'],
    requiredPolygenic: (p) => p.stripe >= 40,
    description: 'Padanan RAPTOR pada lini Rainwater Albino + Eclipse.',
    priority: 84
  },
  {
    slug: 'phantom',
    name: 'Phantom',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['tug-snow', 'tremper-albino'],
    description: 'Kombinasi TUG Snow dan Tremper Albino dengan warna pucat bersih.',
    priority: 82
  },
  {
    slug: 'blazing-blizzard',
    name: 'Blazing Blizzard',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['tremper-albino', 'blizzard'],
    description: 'Kombinasi Tremper Albino + Blizzard tanpa pola dengan rona kuning/putih bersih.',
    priority: 80
  },
  {
    slug: 'bee',
    name: 'Black Eyes Enigma',
    rarity: 'Rare',
    category: 'Special',
    requiredLoci: ['enigma', 'eclipse'],
    description: 'Enigma + Eclipse bermata hitam pekat (perhatikan risiko Enigma Syndrome).',
    priority: 79
  },
  {
    slug: 'snowglow',
    name: 'Snowglow',
    rarity: 'Rare',
    category: 'Combo',
    requiredLoci: ['mack-snow', 'tremper-albino'],
    requiredPolygenic: (p) => p.hypo >= 75 && p.tangerine >= 40,
    description: 'Kombinasi Mack Snow, Tremper Albino, Super Hypo, dan Tangerine.',
    priority: 78
  },
  {
    slug: 'sunglow',
    name: 'Sunglow',
    rarity: 'Uncommon',
    category: 'Combo',
    requiredLoci: ['tremper-albino'],
    requiredPolygenic: (p) => p.hypo >= 80 && p.tangerine >= 45,
    description: 'Super Hypo + Tangerine + Albino untuk tampilan oranye cerah bersih.',
    priority: 74
  },
  {
    slug: 'creamsicle',
    name: 'Creamsicle',
    rarity: 'Uncommon',
    category: 'Combo',
    requiredLoci: ['mack-snow'],
    requiredPolygenic: (p) => p.hypo >= 75 && p.tangerine >= 45,
    description: 'Mack Snow dengan seleksi SHTCT lembut berwarna krem-oranye.',
    priority: 72
  }
];

function getVisualTokenSet(alleles: Record<string, AlleleCount>): Set<string> {
  const tokens = new Set<string>();
  for (const locus of LEOPARD_GECKO_LOCI) {
    const count = alleles[locus.id] || 0;
    const dosage = locus.evaluateDosage(count);
    if (dosage.isVisual) {
      if (dosage.isSuper && locus.superFormId) {
        tokens.add(locus.superFormId);
        // Super Snow also satisfies Mack Snow ancestry check when needed
        if (locus.id === 'mack-snow') tokens.add('mack-snow');
      } else {
        tokens.add(locus.id);
      }
    }
  }
  return tokens;
}

/**
 * Read-only lookup for morph descriptions from bundled GFP reference data.
 * Pure & browser-independent (no localStorage access) so genetics runs identically on server or client.
 * Note for standalone extraction: copy/replace the 3 read-only imports at the top of this file.
 */
function getEncyclopediaDescription(slug: string): string | null {
  const fromStaticDb = COMPLETE_MORPH_DATABASE.find(m => m.id === slug);
  if (fromStaticDb?.description) return fromStaticDb.description;

  const fromJson = (morphDatabaseRaw as Record<string, any>)[slug];
  if (fromJson?.description) return String(fromJson.description);

  return null;
}

export interface ResolvedMorphDisplay {
  displayName: string;
  primarySlug: string;
  comboName: string | null;
  rarity: VirtualRarity;
  visualLoci: string[];
  superLoci: string[];
}

export function resolveVirtualMorph(
  alleles: Record<string, AlleleCount>,
  polygenic: PolygenicProfile
): ResolvedMorphDisplay {
  const visualLoci: string[] = [];
  const superLoci: string[] = [];

  for (const locus of LEOPARD_GECKO_LOCI) {
    const count = alleles[locus.id] || 0;
    const d = locus.evaluateDosage(count);
    if (d.isVisual) visualLoci.push(locus.id);
    if (d.isSuper) superLoci.push(locus.id);
  }

  const visualTokens = getVisualTokenSet(alleles);

  // Evaluate official combos from highest priority
  const sortedCombos = [...COMBO_RULES].sort((a, b) => b.priority - a.priority);
  for (const combo of sortedCombos) {
    const hasAllLoci = combo.requiredLoci.every(req => visualTokens.has(req));
    const passesPoly = combo.requiredPolygenic ? combo.requiredPolygenic(polygenic) : true;
    if (hasAllLoci && passesPoly) {
      // Append any extra visual loci not covered by the combo
      const covered = new Set(combo.requiredLoci);
      const extras: string[] = [];
      for (const locusId of visualLoci) {
        const locus = LOCUS_MAP[locusId];
        if (!locus) continue;
        const isSuper = superLoci.includes(locusId);
        const token = isSuper && locus.superFormId ? locus.superFormId : locusId;
        if (!covered.has(token) && !covered.has(locusId)) {
          extras.push(locus.evaluateDosage(alleles[locusId] || 0).label);
        }
      }
      const displayName = extras.length > 0 ? `${extras.join(' ')} ${combo.name}` : combo.name;
      return {
        displayName,
        primarySlug: combo.slug,
        comboName: combo.name,
        rarity: combo.rarity,
        visualLoci,
        superLoci
      };
    }
  }

  // Check pure polygenic visual labels if no Mendelian visual genes
  if (visualLoci.length === 0) {
    if (polygenic.melanistic >= 76) {
      return {
        displayName: 'Black Night',
        primarySlug: 'black-night',
        comboName: null,
        rarity: 'Mythic',
        visualLoci,
        superLoci
      };
    }
    if (polygenic.hypo >= 80 && polygenic.tangerine >= 45 && polygenic.carrotTail >= 25) {
      return {
        displayName: 'SHTCT',
        primarySlug: 'shtct',
        comboName: null,
        rarity: 'Uncommon',
        visualLoci,
        superLoci
      };
    }
    if (polygenic.hypo >= 80) {
      return {
        displayName: 'Super Hypo',
        primarySlug: 'super-hypo',
        comboName: null,
        rarity: 'Common',
        visualLoci,
        superLoci
      };
    }
    if (polygenic.tangerine >= 68) {
      return {
        displayName: 'Tangerine',
        primarySlug: 'tangerine',
        comboName: null,
        rarity: 'Uncommon',
        visualLoci,
        superLoci
      };
    }
    if (polygenic.stripe >= 65 && polygenic.tangerine >= 45) {
      return {
        displayName: 'Red Stripe',
        primarySlug: 'red-stripe',
        comboName: null,
        rarity: 'Common',
        visualLoci,
        superLoci
      };
    }
    if (polygenic.stripe >= 72) {
      return {
        displayName: 'Bold Stripe',
        primarySlug: 'bold-stripe',
        comboName: null,
        rarity: 'Common',
        visualLoci,
        superLoci
      };
    }
    return {
      displayName: 'Normal (Wild Type)',
      primarySlug: 'normal',
      comboName: null,
      rarity: 'Common',
      visualLoci,
      superLoci
    };
  }

  // Assemble name from active single-locus dosages
  const parts = visualLoci.map(id => LOCUS_MAP[id].evaluateDosage(alleles[id] || 0).label);
  const firstLocus = LOCUS_MAP[visualLoci[0]];
  const firstIsSuper = superLoci.includes(visualLoci[0]);
  const primarySlug = firstIsSuper && firstLocus.superFormId ? firstLocus.superFormId : firstLocus.id;

  let rarity: VirtualRarity = 'Common';
  if (visualLoci.length >= 5 || (visualLoci.length >= 4 && superLoci.length > 0)) rarity = 'Mythic';
  else if (visualLoci.length === 4) rarity = 'Legendary';
  else if (visualLoci.length === 3) rarity = 'Epic';
  else if (visualLoci.length === 2 || superLoci.length > 0) rarity = 'Rare';
  else if (firstLocus.inheritance === 'recessive' || firstLocus.hasHealthRisk) rarity = 'Uncommon';

  // Boost rarity if exceptional polygenic Black Night line
  if (polygenic.melanistic >= 76 && rarity === 'Common') rarity = 'Uncommon';

  return {
    displayName: parts.join(' '),
    primarySlug,
    comboName: null,
    rarity,
    visualLoci,
    superLoci
  };
}

/**
 * Full Gecko Dex catalog built read-only from GFP loci, combos, and encyclopedia references.
 */
export function getGeckoDexCatalog(): DexCatalogItem[] {
  const baseEntries: DexCatalogItem[] = [
    {
      slug: 'normal',
      name: 'Normal (Wild Type)',
      category: 'Base',
      rarity: 'Common',
      description: getEncyclopediaDescription('normal') || 'Pola dasar kuning dengan bintik hitam khas Leopard Gecko.',
      inheritanceLabel: 'Base',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'super-hypo',
      name: 'Super Hypo',
      category: 'Line-bred',
      rarity: 'Common',
      description: getEncyclopediaDescription('super-hypo') || 'Seleksi line-bred dengan pengurangan bintik tubuh sangat tinggi.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'shtct',
      name: 'SHTCT',
      category: 'Line-bred',
      rarity: 'Uncommon',
      description: getEncyclopediaDescription('shtct') || 'Super Hypo Tangerine Carrot Tail hasil seleksi intensif antargenerasi.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'tangerine',
      name: 'Tangerine',
      category: 'Line-bred',
      rarity: 'Uncommon',
      description: getEncyclopediaDescription('tangerine') || 'Seleksi pigmen oranye cerah tinggi.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'bold-stripe',
      name: 'Bold Stripe',
      category: 'Line-bred',
      rarity: 'Common',
      description: getEncyclopediaDescription('bold-stripe') || 'Pola garis dorsal tebal hasil seleksi pola.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'red-stripe',
      name: 'Red Stripe',
      category: 'Line-bred',
      rarity: 'Common',
      description: getEncyclopediaDescription('red-stripe') || 'Pola garis dorsal kemerahan-oranye hasil seleksi line-bred.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'lavender',
      name: 'Lavender',
      category: 'Line-bred',
      rarity: 'Rare',
      description: getEncyclopediaDescription('lavender') || 'Seleksi rona warna keunguan lembut di antara corak tubuh.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'emerine',
      name: 'Emerine',
      category: 'Line-bred',
      rarity: 'Uncommon',
      description: getEncyclopediaDescription('emerine') || 'Seleksi pigmen tangerine dengan semburat kehijauan khas.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    },
    {
      slug: 'black-night',
      name: 'Black Night',
      category: 'Line-bred',
      rarity: 'Mythic',
      description: getEncyclopediaDescription('black-night') || 'Lini melanistik gelap ekstrem hasil seleksi multi-generasi.',
      inheritanceLabel: 'Polygenic / Line-bred',
      source: 'gfp_encyclopedia'
    }
  ];

  const resolveLocusDexCategory = (
    locusId: string,
    group?: string,
    inheritance?: string
  ): DexCatalogItem['category'] => {
    if (group === 'albino') return 'Albino';
    if (locusId === 'mack-snow' || locusId === 'tug-snow') return 'Snow';
    if (
      locusId === 'lemon-frost' ||
      locusId === 'white-yellow' ||
      locusId === 'enigma' ||
      locusId === 'giant'
    ) {
      return 'Dominant';
    }
    if (inheritance === 'recessive') return 'Recessive';
    return 'Dominant';
  };

  const locusEntries: DexCatalogItem[] = [];
  for (const locus of LEOPARD_GECKO_LOCI) {
    const inhLabel = normalizeInheritance(
      locus.inheritance === 'incomplete_dominant'
        ? 'Incomplete Dominant'
        : locus.inheritance === 'dominant'
          ? 'Dominant'
          : 'Recessive'
    ).join(', ');
    locusEntries.push({
      slug: locus.id,
      name: locus.name,
      category: resolveLocusDexCategory(locus.id, locus.group, locus.inheritance),
      rarity: locus.hasHealthRisk ? 'Rare' : locus.inheritance === 'recessive' ? 'Uncommon' : 'Common',
      description: getEncyclopediaDescription(locus.id) || locus.gfpEncyclopediaNote,
      inheritanceLabel: inhLabel,
      source: 'gfp_encyclopedia'
    });
    if (locus.superFormId && locus.superFormName) {
      locusEntries.push({
        slug: locus.superFormId,
        name: locus.superFormName,
        category: 'Special',
        rarity: 'Rare',
        description: getEncyclopediaDescription(locus.superFormId) || `Bentuk homozigot dari ${locus.name}.`,
        inheritanceLabel: 'Incomplete Dominant (Homozigot)',
        source: 'gfp_encyclopedia'
      });
    }
  }

  const comboEntries: DexCatalogItem[] = COMBO_RULES.map(c => {
    const jsonEntry = (morphDatabaseRaw as Record<string, any>)[c.slug];
    // Preserve Mythic directly (morphNormalizer.normalizeRarity only spans Common..Legendary)
    const rarity: VirtualRarity =
      c.rarity === 'Mythic' ? 'Mythic' : (normalizeRarity(c.rarity) as VirtualRarity);
    return {
      slug: c.slug,
      name: c.name,
      category: c.category,
      rarity,
      description: getEncyclopediaDescription(c.slug) || jsonEntry?.description || c.description,
      inheritanceLabel: 'Combo',
      source: jsonEntry ? 'gfp_morph_db' : 'gfp_encyclopedia'
    };
  });

  // Deduplicate by slug
  const map = new Map<string, DexCatalogItem>();
  for (const entry of [...baseEntries, ...locusEntries, ...comboEntries]) {
    if (!map.has(entry.slug)) map.set(entry.slug, entry);
  }
  return Array.from(map.values());
}

export function estimateVirtualGeckoValue(params: {
  rarity: VirtualRarity;
  polygenic: PolygenicProfile;
  confirmedHetsCount: number;
  generation: number;
  hasMixedAlbino: boolean;
  hasCriticalHealthRisk: boolean;
}): number {
  const base = ECONOMY_CONFIG.baseSellValueByRarity[params.rarity] || 45;
  const polyQuality = computePolygenicQualityScore(params.polygenic);
  const polyMultiplier = 0.85 + (polyQuality / 100) * 0.7; // 0.85x..1.55x
  const hetBonus = params.confirmedHetsCount * 16;
  const genMultiplier = 1 + Math.min(params.generation, 5) * 0.08;
  let value = (base * polyMultiplier + hetBonus) * genMultiplier;

  if (params.hasMixedAlbino) value *= 0.55; // Educational penalty for cross-strain albino
  if (params.hasCriticalHealthRisk) value *= 0.75; // Ethical risk reflection

  return Math.max(20, Math.round(value));
}

/**
 * Returns a verified diploid allele + polygenic preview spec strictly for known catalog slugs
 * (base polygenic morphs, verified loci/super forms, and official COMBO_RULES).
 * Returns null if no verified visual spec exists so UI shows an honest neutral fallback.
 */
export function getVerifiedDexVisualSpec(
  slug: string
): { alleles: Record<string, AlleleCount>; polygenic: PolygenicProfile } | null {
  const baseAlleles: Record<string, AlleleCount> = {};
  for (const locus of LEOPARD_GECKO_LOCI) {
    baseAlleles[locus.id] = 0;
  }
  const basePoly: PolygenicProfile = {
    tangerine: 24,
    hypo: 24,
    carrotTail: 10,
    melanistic: 14,
    stripe: 20,
    baldy: 16
  };

  if (slug === 'normal') return { alleles: baseAlleles, polygenic: basePoly };
  if (slug === 'super-hypo') return { alleles: baseAlleles, polygenic: { ...basePoly, hypo: 88, baldy: 60 } };
  if (slug === 'shtct') return { alleles: baseAlleles, polygenic: { ...basePoly, hypo: 88, tangerine: 68, carrotTail: 55, baldy: 65 } };
  if (slug === 'tangerine') return { alleles: baseAlleles, polygenic: { ...basePoly, tangerine: 78, carrotTail: 25 } };
  if (slug === 'bold-stripe') return { alleles: baseAlleles, polygenic: { ...basePoly, stripe: 82 } };
  if (slug === 'red-stripe') return { alleles: baseAlleles, polygenic: { ...basePoly, stripe: 80, tangerine: 62 } };
  if (slug === 'lavender') return { alleles: baseAlleles, polygenic: { ...basePoly, hypo: 48, baldy: 35 } };
  if (slug === 'emerine') return { alleles: baseAlleles, polygenic: { ...basePoly, tangerine: 64, hypo: 58, carrotTail: 28 } };
  if (slug === 'black-night') return { alleles: baseAlleles, polygenic: { ...basePoly, melanistic: 88, hypo: 35 } };

  const singleLocus = LOCUS_MAP[slug];
  if (singleLocus) {
    return {
      alleles: {
        ...baseAlleles,
        [singleLocus.id]: singleLocus.inheritance === 'recessive' ? 2 : 1
      },
      polygenic: basePoly
    };
  }

  const superParent = LEOPARD_GECKO_LOCI.find(l => l.superFormId === slug);
  if (superParent) {
    return {
      alleles: {
        ...baseAlleles,
        [superParent.id]: 2
      },
      polygenic: basePoly
    };
  }

  const combo = COMBO_RULES.find(c => c.slug === slug);
  if (combo) {
    const comboAlleles = { ...baseAlleles };
    for (const token of combo.requiredLoci) {
      const locus = LOCUS_MAP[token];
      if (locus) {
        comboAlleles[locus.id] = locus.inheritance === 'recessive' ? 2 : 1;
      } else {
        const sp = LEOPARD_GECKO_LOCI.find(l => l.superFormId === token);
        if (sp) comboAlleles[sp.id] = 2;
      }
    }
    const comboPoly = { ...basePoly };
    if (slug === 'sunglow') {
      comboPoly.hypo = 86;
      comboPoly.tangerine = 66;
      comboPoly.carrotTail = 36;
      comboPoly.baldy = 60;
    } else if (slug === 'creamsicle') {
      comboPoly.hypo = 82;
      comboPoly.tangerine = 56;
    } else if (slug === 'snowglow') {
      comboPoly.hypo = 84;
      comboPoly.tangerine = 54;
    } else if (slug.includes('raptor') || slug === 'radar' || slug === 'typhoon' || slug === 'nova' || slug === 'super-nova') {
      comboPoly.tangerine = 52;
      comboPoly.hypo = 68;
      comboPoly.stripe = 56;
    }
    return { alleles: comboAlleles, polygenic: comboPoly };
  }

  return null;
}
