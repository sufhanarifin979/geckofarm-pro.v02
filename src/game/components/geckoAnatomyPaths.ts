/**
 * Single source of truth for anatomically faithful Leopard Gecko 2D vector geometry.
 * Shared across Terrarium (AnimatedGecko2D), Gecko Dex cards (DexCardIllustration),
 * and thumbnails (GeckoAvatar) so the character identity is consistent everywhere.
 *
 * Coordinate space: viewBox="0 0 260 132" (facing RIGHT by default; flip with scaleX(-1)).
 * Anatomy landmarks:
 * - Tail tip: x ~ 14, plump tail base joins torso around x ~ 92
 * - Horizontal torso: x ~ 88..178, streamlined dorsal arch & pale cream belly
 * - Short defined neck bridge: x ~ 166..190
 * - Broad rounded-triangular head: x ~ 172..244, prominent eye around (210, 62)
 * - Ground contact line: y ~ 112 (all 4 feet with visible splayed toes rest at y ~ 109..113)
 */
export const GECKO_VIEWBOX = '0 0 260 132';

export const GECKO_PATHS = {
  // Plump-based, tapered fleshy leopard gecko tail (fat near base, tapering smoothly to rounded tip)
  tail: 'M98 76 C84 68, 63 66, 44 74 C30 80, 17 86, 15 92 C14 96, 20 99, 30 98 C49 97, 74 100, 96 93 Z',
  tailHighlight: 'M89 75 C72 69, 54 70, 38 78 C55 74, 74 75, 89 79 Z',
  tailRings: [
    'M79 71 C76 79, 76 89, 79 97',
    'M64 69 C61 77, 61 88, 64 96',
    'M49 73 C46 80, 46 89, 49 96',
    'M35 79 C32 85, 32 91, 35 96'
  ],
  tailBands: [
    'M75 71 C72 79, 72 89, 76 96 L83 96 C79 89, 79 79, 82 72 Z',
    'M57 70 C54 78, 54 88, 58 96 L65 96 C62 88, 62 78, 65 70 Z',
    'M40 76 C37 82, 37 90, 41 97 L47 97 C44 90, 44 82, 47 74 Z'
  ],

  // Streamlined horizontal torso (not stacked circles, not turtle dome)
  torso: 'M90 79 C96 63, 121 57, 151 60 C166 62, 178 66, 185 73 C188 84, 180 96, 165 99 C141 104, 108 103, 92 94 C87 90, 86 84, 90 79 Z',
  bellyHighlight: 'M98 94 C118 102, 150 102, 172 95 C154 98, 122 98, 98 94 Z',
  dorsalHighlight: 'M102 67 C124 59, 152 60, 173 67 C154 63, 126 63, 102 67 Z',
  dorsalBands: [
    'M108 62 C105 71, 105 80, 109 88 L118 88 C114 80, 114 70, 117 61 Z',
    'M131 60 C128 69, 128 79, 132 88 L142 88 C138 79, 138 69, 141 60 Z',
    'M154 62 C152 70, 152 78, 155 85 L163 84 C161 77, 161 70, 163 63 Z'
  ],

  // Short defined neck bridging torso and broad triangular head
  neckBridge: 'M169 65 C177 62, 188 61, 196 65 L196 86 C188 90, 177 91, 169 87 Z',

  // Broad rounded-triangular leopard gecko skull profile
  head: 'M176 62 C182 47, 200 43, 219 49 C232 53, 244 63, 243 73 C242 82, 229 88, 211 88 C194 88, 179 83, 176 72 C175 68, 175 65, 176 62 Z',
  headHighlight: 'M190 50 C205 45, 221 48, 232 55 C219 51, 203 49, 190 50 Z',
  jawline: 'M189 83 C207 88, 228 85, 239 76 C227 81, 208 82, 189 83 Z',
  eclipseNose: 'M231 59 C239 63, 244 69, 241 76 C235 77, 228 73, 226 67 Z',
  smile: 'M203 78 Q223 81 241 73',
  lowerLidArc: 'M201 68 Q210 73 219 67',

  // Leg silhouettes WITH 4 visible splayed toes each (proper gecko feet!)
  farBackLeg: {
    limb: 'M102 89 C97 96, 94 102, 88 107',
    foot: 'M88 106 L80 109 M87 107 L82 112 M89 107 L87 113 M91 106 L93 111',
    pivot: '102px 89px'
  },
  farFrontLeg: {
    limb: 'M165 86 C171 94, 175 101, 181 106',
    foot: 'M181 106 L189 107 M182 107 L190 111 M181 108 L186 113 M179 107 L179 112',
    pivot: '165px 86px'
  },
  nearBackLeg: {
    limb: 'M111 91 C106 98, 104 104, 99 108',
    thigh: 'M105 88 C113 85, 118 91, 114 98 C109 102, 102 100, 102 95 Z',
    foot: 'M99 108 L90 109 M98 109 L92 113 M100 109 L98 114 M102 108 L106 112',
    pivot: '111px 91px'
  },
  nearFrontLeg: {
    limb: 'M158 88 C163 95, 166 102, 172 108',
    shoulder: 'M153 86 C160 83, 165 88, 162 95 C158 99, 152 97, 151 92 Z',
    foot: 'M172 108 L181 108 M173 109 L182 112 M172 110 L178 114 M170 109 L170 113',
    pivot: '158px 88px'
  }
} as const;

export const GECKO_SILHOUETTE_COMBINED = [
  GECKO_PATHS.tail,
  GECKO_PATHS.torso,
  GECKO_PATHS.neckBridge,
  GECKO_PATHS.head
];
