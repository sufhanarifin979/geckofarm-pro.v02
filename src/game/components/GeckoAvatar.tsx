import { useId } from 'react';
import { resolveGeckoMorphVisuals } from '../genetics/morphVisuals';
import { VirtualGecko } from '../types';
import { GECKO_PATHS, GECKO_VIEWBOX } from './geckoAnatomyPaths';

export type GeckoAvatarPose = 'default' | 'curious' | 'proud';

interface GeckoAvatarProps {
  gecko: Pick<VirtualGecko, 'actualGenotype' | 'polygenic' | 'displayMorph' | 'stage'> & {
    comboName?: string;
  };
  size?: 'sm' | 'md' | 'lg' | 'xl';
  theme?: 'default' | 'decor_desert' | 'decor_bioactive';
  pose?: GeckoAvatarPose;
  className?: string;
}

function getThemeBg(theme: GeckoAvatarProps['theme']): { bg: string; accent: string } {
  if (theme === 'decor_desert') {
    return { bg: '#FAF3E7', accent: '#E6D3B3' };
  }
  if (theme === 'decor_bioactive') {
    return { bg: '#EEF5EE', accent: '#C8DEC6' };
  }
  return { bg: '#F4F6F8', accent: '#E2E8F0' };
}

/**
 * Shared Leopard Gecko thumbnail/card avatar using the exact same anatomical paths
 * and morph resolver as the living terrarium character (AnimatedGecko2D).
 */
export default function GeckoAvatar({
  gecko,
  size = 'md',
  theme = 'default',
  pose = 'default',
  className = ''
}: GeckoAvatarProps) {
  const uid = useId().replace(/:/g, '');
  const vis = resolveGeckoMorphVisuals({
    actualGenotype: gecko.actualGenotype,
    polygenic: gecko.polygenic,
    displayMorph: gecko.displayMorph,
    comboName: gecko.comboName
  });
  const bg = getThemeBg(theme);
  const scale = gecko.stage === 'hatchling' ? 0.84 : gecko.stage === 'juvenile' ? 0.92 : 1;

  const sizeClass = {
    sm: 'w-14 h-14',
    md: 'w-20 h-20',
    lg: 'w-28 h-28',
    xl: 'w-36 h-36'
  }[size];

  const footFill = vis.hasWhiteFeet ? '#F8FAFC' : vis.bodyBase;
  const farFootFill = vis.hasWhiteFeet ? '#E2E8F0' : vis.bodyShade;

  // Curated subtle head/tail pose variety (pure static SVG transform, same anatomy)
  const headTransform =
    pose === 'curious'
      ? 'rotate(-6 182 72)'
      : pose === 'proud'
        ? 'translate(0 -3) rotate(-4 182 72)'
        : undefined;
  const tailTransform =
    pose === 'curious'
      ? 'rotate(5 95 84)'
      : pose === 'proud'
        ? 'rotate(-6 95 84)'
        : undefined;

  return (
    <div
      className={`relative rounded-xl overflow-hidden shrink-0 border border-slate-200/80 flex items-center justify-center ${sizeClass} ${className}`}
      style={{ backgroundColor: bg.bg }}
      aria-label={`Ilustrasi ${gecko.displayMorph}`}
    >
      <svg viewBox={GECKO_VIEWBOX} className="w-full h-full" role="img">
        <defs>
          <linearGradient id={`avBody-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={vis.bodyBase} />
            <stop offset="72%" stopColor={vis.bodyShade} />
            <stop offset="100%" stopColor={vis.bellyColor} />
          </linearGradient>
          <linearGradient id={`avTail-${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#F97316" stopOpacity={vis.showCarrotTail ? 0.95 : 0} />
            <stop offset="58%" stopColor="#EA580C" stopOpacity={vis.showCarrotTail ? vis.carrotTailStrength * 0.78 : 0} />
            <stop offset="100%" stopColor={vis.tailBase} stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Soft ground shadow matching terrarium perspective */}
        <ellipse cx="132" cy="113" rx="88" ry="10" fill={bg.accent} opacity="0.65" />

        <g transform={`translate(130 78) scale(${scale}) translate(-130 -78)`}>
          {/* Far Legs with splayed toes */}
          <path d={GECKO_PATHS.farBackLeg.limb} stroke={vis.bodyShade} strokeWidth="8.5" strokeLinecap="round" fill="none" />
          <path d={GECKO_PATHS.farBackLeg.foot} stroke={farFootFill} strokeWidth="3.2" strokeLinecap="round" fill="none" />
          <path d={GECKO_PATHS.farFrontLeg.limb} stroke={vis.bodyShade} strokeWidth="8" strokeLinecap="round" fill="none" />
          <path d={GECKO_PATHS.farFrontLeg.foot} stroke={farFootFill} strokeWidth="3.1" strokeLinecap="round" fill="none" />

          {/* Plump Tapered Tail */}
          <g transform={tailTransform}>
            <path d={GECKO_PATHS.tail} fill={vis.tailBase} stroke={vis.outlineStroke} strokeWidth="1.5" strokeLinejoin="round" />
            <path d={GECKO_PATHS.tailHighlight} fill="#FFFFFF" opacity="0.2" />
            {!vis.isDarkMorph && vis.spotDensity !== 'none' && (
              <g fill={vis.tailBand} opacity="0.48">
                {GECKO_PATHS.tailBands.map(d => (
                  <path key={d} d={d} />
                ))}
              </g>
            )}
            {vis.showCarrotTail && (
              <path
                d="M95 76 C81 70, 62 69, 49 74 C47 82, 48 91, 52 97 C67 98, 82 96, 95 92 Z"
                fill={`url(#avTail-${uid})`}
              />
            )}
            {vis.showTailSpots && (
              <g fill={vis.spotColor} opacity={vis.spotDensity === 'dense' ? 0.92 : 0.78}>
                <circle cx="31" cy="87" r="2.0" />
                <circle cx="45" cy="80" r="2.4" />
                <circle cx="52" cy="91" r="2.0" />
                <circle cx="64" cy="77" r="2.6" />
                <circle cx="71" cy="89" r="2.2" />
                <circle cx="84" cy="81" r="2.5" />
              </g>
            )}
          </g>

          {/* Horizontal Streamlined Torso */}
          <path d={GECKO_PATHS.torso} fill={`url(#avBody-${uid})`} stroke={vis.outlineStroke} strokeWidth="1.5" strokeLinejoin="round" />
          <path d={GECKO_PATHS.bellyHighlight} fill={vis.bellyColor} opacity="0.9" />

          {vis.showBands && (
            <g fill={vis.bandColor} opacity="0.42">
              {GECKO_PATHS.dorsalBands.map(d => (
                <path key={d} d={d} />
              ))}
            </g>
          )}

          {vis.showStripe && (
            <path
              d="M99 71 C121 64, 148 64, 171 71"
              stroke={vis.spotColor === 'transparent' ? vis.bodyShade : vis.spotColor}
              strokeWidth="3.1"
              strokeLinecap="round"
              fill="none"
              opacity="0.58"
            />
          )}

          {vis.showBodySpots && (
            <g fill={vis.spotColor} opacity={vis.spotDensity === 'dense' ? 0.92 : 0.8}>
              <circle cx="105" cy="72" r={vis.spotDensity === 'dense' ? 2.3 : 2.7} />
              <circle cx="126" cy="68" r={vis.spotDensity === 'dense' ? 2.2 : 2.6} />
              <circle cx="149" cy="70" r={vis.spotDensity === 'dense' ? 2.3 : 2.6} />
              {vis.spotDensity !== 'sparse' && (
                <>
                  <circle cx="115" cy="80" r="2.5" />
                  <circle cx="137" cy="77" r="2.4" />
                  <circle cx="160" cy="79" r="2.3" />
                </>
              )}
              {vis.spotDensity === 'dense' && (
                <>
                  <circle cx="99" cy="79" r="1.7" />
                  <circle cx="113" cy="66" r="1.6" />
                  <circle cx="135" cy="64" r="1.7" />
                  <circle cx="144" cy="73" r="1.6" />
                  <circle cx="157" cy="66" r="1.7" />
                </>
              )}
            </g>
          )}

          {vis.patternStyle === 'marble' && (
            <g stroke={vis.spotColor === 'transparent' ? vis.bodyShade : vis.spotColor} strokeWidth="1.8" strokeLinecap="round" fill="none" opacity="0.32">
              <path d="M104 78 Q112 68 122 76 T140 72" />
              <path d="M144 82 Q154 72 164 81" />
            </g>
          )}
          {vis.patternStyle === 'frost' && (
            <path
              d="M96 78 C102 64, 126 59, 152 62 C166 64, 176 68, 181 74"
              stroke={vis.frostRimColor || '#FEFDE2'}
              strokeWidth="3.2"
              strokeLinecap="round"
              fill="none"
              opacity="0.72"
            />
          )}
          {vis.patternStyle === 'velvet_dark' && (
            <path
              d="M98 73 C114 63, 142 61, 168 68"
              stroke={vis.frostRimColor || '#6B626E'}
              strokeWidth="2.4"
              strokeLinecap="round"
              fill="none"
              opacity="0.52"
            />
          )}
          {vis.patternStyle === 'pearl' && (
            <ellipse cx="136" cy="76" rx="34" ry="11" fill="#FFFFFF" opacity="0.28" />
          )}
          {vis.patternStyle === 'galaxy' && (
            <g fill="#F8FAFC" opacity="0.65">
              <circle cx="109" cy="76" r="1.2" />
              <circle cx="122" cy="83" r="1.1" />
              <circle cx="133" cy="72" r="1.2" />
              <circle cx="152" cy="78" r="1.3" />
              <circle cx="163" cy="71" r="1.1" />
            </g>
          )}

          {/* Short Neck Bridge */}
          <path d={GECKO_PATHS.neckBridge} fill={vis.bodyBase} />

          {/* Near Legs with splayed toes */}
          <path d={GECKO_PATHS.nearBackLeg.thigh} fill={vis.bodyBase} opacity="0.96" />
          <path d={GECKO_PATHS.nearBackLeg.limb} stroke={vis.bodyBase} strokeWidth="8.2" strokeLinecap="round" fill="none" />
          <path d={GECKO_PATHS.nearBackLeg.foot} stroke={footFill} strokeWidth="3.0" strokeLinecap="round" fill="none" />

          <path d={GECKO_PATHS.nearFrontLeg.shoulder} fill={vis.bodyBase} opacity="0.96" />
          <path d={GECKO_PATHS.nearFrontLeg.limb} stroke={vis.bodyBase} strokeWidth="7.8" strokeLinecap="round" fill="none" />
          <path d={GECKO_PATHS.nearFrontLeg.foot} stroke={footFill} strokeWidth="2.9" strokeLinecap="round" fill="none" />

          {/* Broad Rounded-Triangular Head */}
          <g transform={headTransform}>
            <path d={GECKO_PATHS.head} fill={vis.headBase} stroke={vis.outlineStroke} strokeWidth="1.5" strokeLinejoin="round" />
            <path d={GECKO_PATHS.headHighlight} fill="#FFFFFF" opacity="0.22" />
            <path d={GECKO_PATHS.jawline} fill={vis.bellyColor} opacity="0.86" />
            {vis.hasWhiteNose && <path d={GECKO_PATHS.eclipseNose} fill="#F8FAFC" opacity="0.96" />}
            <ellipse cx="187" cy="69" rx="2.3" ry="4.4" fill={vis.outlineStroke} opacity="0.32" />
            {vis.showHeadSpots && (
              <g fill={vis.spotColor} opacity={vis.spotDensity === 'dense' ? 0.9 : 0.76}>
                <circle cx="195" cy="52" r="2.1" />
                <circle cx="206" cy="50" r="1.9" />
                <circle cx="199" cy="61" r="1.7" />
              </g>
            )}
            <path d={GECKO_PATHS.smile} stroke={vis.mouthStroke} strokeWidth="1.5" strokeLinecap="round" fill="none" />
            <circle cx="236" cy="65" r="1.25" fill={vis.mouthStroke} opacity="0.65" />
            <circle cx="210" cy="61" r="8.2" fill={vis.eyeSclera} stroke={vis.outlineStroke} strokeWidth="0.9" />
            <circle cx="210.5" cy="61" r={vis.isSolidEye ? 7.6 : 6.1} fill={vis.eyeIris} />
            {!vis.isSolidEye && <ellipse cx="211" cy="61" rx="2.0" ry="5.1" fill={vis.eyePupil} />}
            <circle cx="207.8" cy="58.2" r="2.2" fill="#FFFFFF" opacity="0.92" />
            <circle cx="213.4" cy="64.1" r="1.05" fill="#FFFFFF" opacity="0.7" />
          </g>
        </g>
      </svg>
    </div>
  );
}
