import { VirtualGecko } from '../types';

export interface GeckoMorphVisualProfile {
  key: string;
  bodyBase: string;
  bodyShade: string;
  bellyColor: string;
  bandColor: string;
  spotColor: string;
  tailBase: string;
  tailBand: string;
  headBase: string;
  eyeSclera: string;
  eyeIris: string;
  eyePupil: string;
  isSolidEye: boolean;
  hasWhiteNose: boolean;
  hasWhiteFeet: boolean;
  showBands: boolean;
  showBodySpots: boolean;
  showHeadSpots: boolean;
  showTailSpots: boolean;
  spotDensity: 'none' | 'sparse' | 'normal' | 'dense';
  showCarrotTail: boolean;
  carrotTailStrength: number; // 0..1
  showStripe: boolean;
  mouthStroke: string;
  outlineStroke: string;
  isDarkMorph: boolean;
  patternStyle: 'standard' | 'marble' | 'velvet_dark' | 'frost' | 'pearl' | 'galaxy';
  frostRimColor?: string;
}

/**
 * Resolves accurate 2D colors and markings strictly from verified GFP Leopard Gecko
 * diploid alleles + quantitative polygenic traits. Never invents unsupported morph patterns.
 */
export function resolveGeckoMorphVisuals(
  gecko: Pick<VirtualGecko, 'actualGenotype' | 'polygenic' | 'displayMorph' | 'comboName'>
): GeckoMorphVisualProfile {
  const a = gecko.actualGenotype.alleles;
  const p = gecko.polygenic;

  const isTremper = (a['tremper-albino'] || 0) === 2;
  const isBell = (a['bell-albino'] || 0) === 2;
  const isRainwater = (a['rainwater-albino'] || 0) === 2;
  const isAlbino = isTremper || isBell || isRainwater;

  const isEclipse = (a['eclipse'] || 0) === 2;
  const isBlizzard = (a['blizzard'] || 0) === 2;
  const isMurphy = (a['murphy-patternless'] || 0) === 2;
  const isSuperSnow = (a['mack-snow'] || 0) === 2;
  const isMackSnow = (a['mack-snow'] || 0) === 1;
  const isTugSnow = (a['tug-snow'] || 0) >= 1;
  const isWY = (a['white-yellow'] || 0) >= 1;
  const isLF = (a['lemon-frost'] || 0) >= 1;
  const isRaptor = isTremper && isEclipse && (p.hypo >= 55 || p.stripe >= 45 || (gecko.comboName || '').toLowerCase().includes('raptor'));
  const isBlackNight = !isBlizzard && !isAlbino && p.melanistic >= 52;
  const isTangerine = !isBlizzard && p.tangerine >= 42;
  const isHypo = p.hypo >= 45;
  const isSuperHypo = p.hypo >= 80;
  const isBaldy = p.baldy >= 55;

  // Baseline: Normal (Wild Type) Leopard Gecko
  let bodyBase = '#F4C95D';
  let bodyShade = '#DEAE3D';
  let bellyColor = '#FAF1DC';
  let bandColor = '#B68932';
  let spotColor = '#2E231D';
  let tailBase = '#E5D3B3';
  let tailBand = '#C5AC88';
  let headBase = '#F4C95D';
  let eyeSclera = '#C4A87E';
  let eyeIris = '#C8A569';
  let eyePupil = '#181412';
  let isSolidEye = false;
  let mouthStroke = '#6E503C';
  let outlineStroke = '#9E7A2E';
  let showBands = !isHypo && !isBlizzard && !isMurphy && !isSuperSnow;
  let spotDensity: GeckoMorphVisualProfile['spotDensity'] = isSuperHypo ? 'none' : isHypo ? 'sparse' : 'normal';
  let showHeadSpots = !isBaldy;
  let showTailSpots = true;
  let showStripe = p.stripe >= 45;

  // 1. Primary pigment / pattern-modifying genes
  if (isBlizzard) {
    bodyBase = isAlbino ? '#FBF5F1' : '#DCE0E8';
    bodyShade = isAlbino ? '#EDE1D8' : '#C3C9D6';
    bellyColor = '#FCFDFE';
    bandColor = bodyShade;
    headBase = bodyBase;
    tailBase = bodyShade;
    tailBand = bodyShade;
    spotColor = 'transparent';
    outlineStroke = isAlbino ? '#CBBAB0' : '#9AA3B5';
    showBands = false;
    showHeadSpots = false;
    showTailSpots = false;
    showStripe = false;
    spotDensity = 'none';
  } else if (isMurphy) {
    bodyBase = isAlbino ? '#FBEFD7' : '#EFE092';
    bodyShade = isAlbino ? '#EEDBB8' : '#D7C46C';
    bellyColor = '#FCF8EC';
    bandColor = bodyShade;
    headBase = bodyBase;
    tailBase = isAlbino ? '#F0DCCE' : '#C7C1D1';
    tailBand = isAlbino ? '#E2CAB9' : '#B1AAC0';
    spotColor = 'transparent';
    outlineStroke = isAlbino ? '#C7AE8B' : '#A99652';
    showBands = false;
    showHeadSpots = false;
    showTailSpots = false;
    showStripe = false;
    spotDensity = 'none';
  } else if (isSuperSnow) {
    bodyBase = '#F2F4F7';
    bodyShade = '#DCE1E8';
    bellyColor = '#FFFFFF';
    bandColor = '#D2D7E0';
    headBase = '#F2F4F7';
    tailBase = '#EAECEF';
    tailBand = '#D0D5DE';
    spotColor = isAlbino ? '#B87C56' : '#1E242B';
    outlineStroke = isAlbino ? '#B69A87' : '#8A94A3';
    showBands = false;
    spotDensity = 'dense';
    showHeadSpots = true;
    showTailSpots = true;
    showStripe = false;
    isSolidEye = true;
  } else if (isMackSnow || isTugSnow) {
    bodyBase = '#F5F1E4';
    bodyShade = '#E2DBC4';
    bellyColor = '#FCFBF6';
    bandColor = '#CFC7B0';
    headBase = '#F5F1E4';
    tailBase = '#EAE5D7';
    tailBand = '#D0C8B5';
    spotColor = isAlbino ? '#B77B4E' : '#2D2926';
    outlineStroke = isAlbino ? '#BA9776' : '#9B927D';
    if (isSuperHypo) {
      spotDensity = 'none';
    }
  }

  // 2. Tangerine quantitative intensity
  if (isTangerine && !isBlizzard) {
    const t = Math.min(1, (p.tangerine - 35) / 60);
    if (isMackSnow || isSuperSnow) {
      bodyBase = t > 0.6 ? '#F6CFA8' : '#F4E2C6';
      bodyShade = t > 0.6 ? '#E4B180' : '#E2CAA4';
      headBase = bodyBase;
    } else if (isRainwater) {
      bodyBase = t > 0.6 ? '#F4B474' : '#F6CC98';
      bodyShade = t > 0.6 ? '#E09752' : '#E4B27A';
      headBase = bodyBase;
      outlineStroke = '#BF7F43';
    } else if (isRaptor) {
      bodyBase = t > 0.55 ? '#F28B32' : '#F4A24B';
      bodyShade = t > 0.55 ? '#D86C1B' : '#DB842C';
      headBase = bodyBase;
      outlineStroke = '#B85A17';
    } else {
      bodyBase = t > 0.72 ? '#EB7826' : t > 0.42 ? '#F39E38' : '#F7B94B';
      bodyShade = t > 0.72 ? '#CD5C16' : '#DC8224';
      headBase = bodyBase;
      bandColor = t > 0.6 ? '#C9651E' : '#C78A2A';
      outlineStroke = t > 0.6 ? '#A64D14' : '#B56E1D';
    }
  }

  // 3. White & Yellow clean high sides
  if (isWY && !isBlizzard && !isBlackNight) {
    bellyColor = '#FFFFFF';
    tailBase = '#F5F2EB';
  }

  // 4. Lemon Frost bright neon yellow (still preserves verified warning in data)
  if (isLF && !isBlizzard) {
    bodyBase = '#F4EC6A';
    bodyShade = '#DFD646';
    headBase = '#F6F07A';
    eyeSclera = '#ECF5C6';
    outlineStroke = '#B7AE33';
  }

  // 5. Black Night quantitative melanism (recesses under Albino/Blizzard)
  if (isBlackNight) {
    const darkTier = p.melanistic >= 76 ? 2 : 1;
    bodyBase = darkTier === 2 ? '#252326' : '#584E48';
    bodyShade = darkTier === 2 ? '#161417' : '#3C3430';
    bellyColor = darkTier === 2 ? '#3C393D' : '#85776F';
    bandColor = darkTier === 2 ? '#111012' : '#2C2623';
    headBase = bodyBase;
    tailBase = darkTier === 2 ? '#211F22' : '#4C433E';
    tailBand = darkTier === 2 ? '#111012' : '#2C2522';
    spotColor = darkTier === 2 ? '#0A090B' : '#1E1A18';
    outlineStroke = darkTier === 2 ? '#0B0A0C' : '#2A2320';
    mouthStroke = darkTier === 2 ? '#5E595F' : '#2E2522';
    eyeIris = darkTier === 2 ? '#5B4D46' : '#8E7354';
  }

  // 6. Three distinct Albino strain pigments (replaces black melanin)
  if (isAlbino && !isBlizzard) {
    if (isTremper) {
      spotColor = '#B07442';
      bandColor = '#D29B6B';
      eyeSclera = '#EDD2C2';
      eyeIris = '#D89E7A';
      eyePupil = '#6D3520';
      mouthStroke = '#A96B49';
      if (!isTangerine && !isMurphy) outlineStroke = '#BE864A';
    } else if (isBell) {
      spotColor = '#8E4E5E';
      bandColor = '#C48A94';
      eyeSclera = '#F8CCD4';
      eyeIris = '#D95E76';
      eyePupil = '#7F1D32';
      mouthStroke = '#965664';
      if (!isTangerine && !isMurphy) outlineStroke = '#AE707D';
    } else if (isRainwater) {
      spotColor = '#BC936C';
      bandColor = '#DCC09D';
      eyeSclera = '#E5C6B7';
      eyeIris = '#7C5A46';
      eyePupil = '#36231B';
      mouthStroke = '#9D745C';
      if (!isTangerine && !isMurphy) outlineStroke = '#C0966C';
    }
  }

  // 7. Eclipse / RAPTOR / Super Snow eye override
  if (isEclipse || isRaptor) {
    isSolidEye = true;
    if (isAlbino) {
      eyeSclera = '#E11D48';
      eyeIris = '#B91C1C';
      eyePupil = '#7F1D1D';
    } else {
      eyeSclera = '#18181B';
      eyeIris = '#09090B';
      eyePupil = '#09090B';
    }
  } else if (isSuperSnow) {
    isSolidEye = true;
    if (isAlbino) {
      eyeSclera = '#D9485F';
      eyeIris = '#9F1239';
      eyePupil = '#4C0519';
    } else {
      eyeSclera = '#18181B';
      eyeIris = '#09090B';
      eyePupil = '#09090B';
    }
  }

  // 8. RAPTOR smooth patternless/reduced tangerine appearance
  if (isRaptor && !isBlizzard) {
    showBands = false;
    spotDensity = isSuperHypo ? 'none' : 'sparse';
    showHeadSpots = false;
  }

  // 9. Carrot Tail overlay
  const showCarrotTail = !isBlizzard && !isMurphy && p.carrotTail >= 25;
  const carrotTailStrength = Math.min(1, Math.max(0.25, p.carrotTail / 95));

  // 10. Specific visual refinements for newly added Dex line-bred & combo entries
  const normName = (gecko.displayMorph || '').toLowerCase();
  if (normName === 'red stripe') {
    bodyBase = '#F4A24B';
    bodyShade = '#DA7B2E';
    headBase = '#F4A24B';
    bandColor = '#C2410C';
    spotColor = '#9A3412';
    showStripe = true;
    showBands = false;
  } else if (normName === 'lavender') {
    bodyBase = '#DCD3EE';
    bodyShade = '#B8A8DB';
    bellyColor = '#F8F6FC';
    headBase = '#E2DAF2';
    tailBase = '#CFC4E8';
    tailBand = '#9F8EC9';
    bandColor = '#9F8EC9';
    outlineStroke = '#7E6FA8';
    spotColor = '#463E59';
  } else if (normName === 'emerine') {
    bodyBase = '#C5CA74';
    bodyShade = '#9FA855';
    headBase = '#CFD47D';
    bandColor = '#6B7C38';
    outlineStroke = '#6E7A38';
    spotColor = '#3A3A24';
  } else if (isBlizzard && isMurphy) {
    // Banana Blizzard: clean soft yellow without spots
    bodyBase = '#F8E88C';
    bodyShade = '#E4CE64';
    headBase = '#FAF0A5';
    tailBase = '#EFE29C';
    outlineStroke = '#B59E45';
  } else if (normName.includes('total eclipse')) {
    // Total Eclipse (Galaxy): crisp white feet & nose with contrast speckling
    tailBase = '#F1F5F9';
    spotDensity = 'dense';
  }

  // Build clean morph key for subtle DOM keying
  const key = [
    isBlizzard ? 'blz' : isMurphy ? 'mur' : isSuperSnow ? 'ss' : isMackSnow ? 'ms' : isTugSnow ? 'ts' : 'nm',
    isTremper ? 'tr' : isBell ? 'bl' : isRainwater ? 'rw' : 'na',
    isEclipse ? 'ec' : 'ne',
    isBlackNight ? 'bn' : isTangerine ? 'tg' : 'nt',
    spotDensity,
    showCarrotTail ? 'ct' : 'nc'
  ].join('-');

  const isEnigma = (a['enigma'] || 0) >= 1;
  let patternStyle: GeckoMorphVisualProfile['patternStyle'] = 'standard';
  let frostRimColor: string | undefined;

  if (normName.includes('total eclipse') || normName.includes('galaxy')) {
    patternStyle = 'galaxy';
  } else if (isBlackNight) {
    patternStyle = 'velvet_dark';
    frostRimColor = '#6B626E';
  } else if (isLF && !isBlizzard) {
    patternStyle = 'frost';
    frostRimColor = '#FEFDE2';
  } else if (isEnigma || normName.includes('blackhole') || normName.includes('nova') || normName.includes('stealth')) {
    patternStyle = 'marble';
  } else if (isBlizzard || isMurphy || normName.includes('diablo blanco') || normName.includes('white knight')) {
    patternStyle = 'pearl';
  }

  return {
    key,
    bodyBase,
    bodyShade,
    bellyColor,
    bandColor,
    spotColor,
    tailBase,
    tailBand,
    headBase,
    eyeSclera,
    eyeIris,
    eyePupil,
    isSolidEye,
    hasWhiteNose: isEclipse || isRaptor,
    hasWhiteFeet: isEclipse || isRaptor || isWY,
    showBands,
    showBodySpots: spotDensity !== 'none' && spotColor !== 'transparent',
    showHeadSpots: showHeadSpots && spotColor !== 'transparent',
    showTailSpots: showTailSpots && spotColor !== 'transparent',
    spotDensity,
    showCarrotTail,
    carrotTailStrength,
    showStripe: showStripe && !isBlizzard && !isMurphy && !isSuperSnow,
    mouthStroke,
    outlineStroke,
    isDarkMorph: isBlackNight,
    patternStyle,
    frostRimColor
  };
}
