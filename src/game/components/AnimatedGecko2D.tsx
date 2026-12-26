import { useId } from 'react';
import { motion, type MotionStyle, useReducedMotion } from 'motion/react';
import { resolveGeckoMorphVisuals } from '../genetics/morphVisuals';
import type { GeckoPrimaryState } from '../hooks/useGeckoBehavior';
import { VirtualGecko } from '../types';
import { GECKO_PATHS, GECKO_VIEWBOX } from './geckoAnatomyPaths';

export type { GeckoPrimaryState };

interface AnimatedGecko2DProps {
  gecko: Pick<VirtualGecko, 'actualGenotype' | 'polygenic' | 'displayMorph' | 'comboName' | 'stage' | 'name'>;
  animationState: GeckoPrimaryState;
  isBlinking?: boolean;
  facing: 'left' | 'right';
  hungerPct?: number;
  healthPct?: number;
  isShedding?: boolean;
  onTap?: () => void;
  className?: string;
}

/**
 * Anchors an SVG <motion.g> pivot to an EXACT viewBox coordinate.
 * Without `transformBox: 'view-box'`, motion@12 defaults SVG groups to `fill-box`,
 * which shifts pixel origins off the joint sockets and detaches head/legs/tail.
 */
function jointStyle(x: number, y: number): MotionStyle {
  return {
    originX: `${x}px`,
    originY: `${y}px`,
    transformBox: 'view-box'
  };
}

/**
 * Living 2D side/three-quarter profile Leopard Gecko built on shared anatomy paths.
 * Uses a connected skeletal hierarchy inside `postureGroup` so far legs, near legs,
 * tail, torso, neck, and head stay physically locked together in every animation state.
 */
export default function AnimatedGecko2D({
  gecko,
  animationState,
  isBlinking = false,
  facing,
  hungerPct = 0,
  healthPct = 100,
  isShedding = false,
  onTap,
  className = ''
}: AnimatedGecko2DProps) {
  const uid = useId().replace(/:/g, '');
  const reduceMotion = useReducedMotion();
  const vis = resolveGeckoMorphVisuals(gecko);
  const tailConditionScaleY = hungerPct >= 75 || healthPct <= 40 ? 0.88 : healthPct >= 85 && hungerPct <= 35 ? 1.04 : 1;

  const isGiant = (gecko.actualGenotype.alleles['giant'] || 0) >= 1;
  const stageScale =
    gecko.stage === 'hatchling' ? 0.78 : gecko.stage === 'juvenile' ? 0.9 : isGiant ? 1.06 : 1;

  const isWalking = animationState === 'walking';
  const isExploring = animationState === 'exploring';
  const isEnteringHide = animationState === 'entering_hide';
  const isExitingHide = animationState === 'exiting_hide';
  const isLocomoting = isWalking || isExploring || isEnteringHide || isExitingHide;

  const isEating = animationState === 'eating';
  const isDrinking = animationState === 'drinking';
  const isInteracting = animationState === 'interacting';
  const isHiding = animationState === 'hiding';
  const isResting = animationState === 'resting';
  const isSleeping = animationState === 'sleeping';

  const eyesClosed = isSleeping || isBlinking;
  const isHalfLid = !eyesClosed && isResting;
  const isHappyEyes = !eyesClosed && isInteracting;
  const showTongue = isEating || isDrinking;

  const footFill = vis.hasWhiteFeet ? '#F8FAFC' : vis.bodyBase;
  const farFootFill = vis.hasWhiteFeet ? '#E2E8F0' : vis.bodyShade;

  // --- Gait speed scales smoothly by locomotion intent ---
  const gaitDuration = isExploring ? 0.62 : isEnteringHide || isExitingHide ? 0.56 : 0.46;

  // --- Whole-body posture (shared parent of ALL 4 legs, tail, torso, neck & head) ---
  // Eating & drinking bow the WHOLE body slightly forward so head reaches down naturally
  // without ever translating the head away from the neck socket.
  const postureAnimate = reduceMotion
    ? { y: 0, rotate: 0 }
    : isSleeping
      ? { y: 5, rotate: 1 }
      : isResting || isHiding
        ? { y: 3, rotate: 0 }
        : isDrinking
          ? { y: 1.5, rotate: [4, 10, 8, 10, 4] }
          : isEating
            ? { y: 1, rotate: [1, 7, 2.5, 6.5, 1] }
            : isInteracting
              ? { y: [0, -3.5, 0, -1.8, 0], rotate: [0, -2.5, 0, -1.2, 0] }
              : isLocomoting
                ? { y: [0, -1.2, 0], rotate: [0, 0.8, 0, -0.8, 0] }
                : { y: 0, rotate: 0 };

  const postureTransition = isDrinking
    ? { duration: 1.45, repeat: Infinity, ease: 'easeInOut' as const }
    : isEating
      ? { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const }
      : isInteracting
        ? { duration: 0.72, ease: 'easeOut' as const }
        : isLocomoting
          ? { duration: gaitDuration, repeat: Infinity, ease: 'easeInOut' as const }
          : { duration: 0.6, ease: 'easeInOut' as const };

  // --- Torso-only gentle ribcage breathing (does NOT stretch legs, neck, head, or tail) ---
  const breathAnimate = reduceMotion
    ? { scaleY: 1 }
    : isSleeping
      ? { scaleY: [0.97, 1.015, 0.97] }
      : isResting || isHiding
        ? { scaleY: [0.985, 1.02, 0.985] }
        : { scaleY: [1, 1.032, 1] };

  const breathTransition = isSleeping
    ? { duration: 4.1, repeat: Infinity, ease: 'easeInOut' as const }
    : isResting || isHiding
      ? { duration: 3.5, repeat: Infinity, ease: 'easeInOut' as const }
      : { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const };

  // --- Head rotation strictly around the neck socket (182, 72) with ZERO detached y offset ---
  const headAnimate = reduceMotion
    ? { rotate: 0 }
    : isSleeping
      ? { rotate: 5 }
      : isResting || isHiding
        ? { rotate: [2, 3.2, 2] }
        : isDrinking
          ? { rotate: [4, 11, 8, 11, 4] }
          : isEating
            ? { rotate: [2, 10, -2, 8.5, 2] }
            : isInteracting
              ? { rotate: [0, -7, 4, -2.5, 0] }
              : isEnteringHide
                ? { rotate: [3, 5, 3] }
                : isLocomoting
                  ? { rotate: [0, 1.8, 0, -1.6, 0] }
                  : { rotate: [0, -2.4, 0, 1.6, 0] };

  const headTransition = isDrinking
    ? { duration: 1.45, repeat: Infinity, ease: 'easeInOut' as const }
    : isEating
      ? { duration: 0.68, repeat: Infinity, ease: 'easeInOut' as const }
      : isInteracting
        ? { duration: 0.72, repeat: 2, ease: 'easeInOut' as const }
        : isLocomoting
          ? { duration: gaitDuration * 1.15, repeat: Infinity, ease: 'easeInOut' as const }
          : isSleeping
            ? { duration: 0.8, ease: 'easeInOut' as const }
            : { duration: 4.8, repeat: Infinity, ease: 'easeInOut' as const };

  // --- Independent plump tail sway anchored inside the pelvis (95, 84) ---
  const tailAnimate = reduceMotion
    ? { rotate: 0 }
    : isSleeping
      ? { rotate: [-2, -0.8, -2] }
      : isResting || isHiding
        ? { rotate: [0, -2, 0] }
        : isInteracting
          ? { rotate: [0, 8.5, -6.5, 7.5, -3.5, 0] }
          : isEating
            ? { rotate: [0, 5.5, -4.5, 5.5, 0] }
            : isLocomoting
              ? { rotate: [0, 4, -4, 0] }
              : { rotate: [0, 3, -2, 0] };

  const tailTransition = isInteracting
    ? { duration: 0.8, repeat: Infinity, ease: 'easeInOut' as const }
    : isEating
      ? { duration: 0.62, repeat: Infinity, ease: 'easeInOut' as const }
      : isLocomoting
        ? { duration: gaitDuration * 1.45, repeat: Infinity, ease: 'easeInOut' as const }
        : isSleeping
          ? { duration: 4.6, repeat: Infinity, ease: 'easeInOut' as const }
          : { duration: 4.4, repeat: Infinity, ease: 'easeInOut' as const };

  // --- Proper DIAGONAL quadruped gait locked strictly to hip & shoulder sockets ---
  // Pair A: nearFrontLeg (158,87) + farBackLeg (102,89)
  // Pair B: farFrontLeg (165,86) + nearBackLeg (111,90)
  const pairAAnimate = reduceMotion
    ? { rotate: 0 }
    : isLocomoting
      ? { rotate: [-14, 14, -14] }
      : isSleeping
        ? { rotate: 8 }
        : isResting || isHiding
          ? { rotate: 5 }
          : { rotate: [0, 0, 0, 3, 0] };

  const pairBAnimate = reduceMotion
    ? { rotate: 0 }
    : isLocomoting
      ? { rotate: [14, -14, 14] }
      : isSleeping
        ? { rotate: -7 }
        : isResting || isHiding
          ? { rotate: -4 }
          : { rotate: 0 };

  const legTransition = isLocomoting
    ? { duration: gaitDuration, repeat: Infinity, ease: 'easeInOut' as const }
    : {
        duration: isSleeping || isResting || isHiding ? 0.65 : 7.5,
        repeat: isSleeping || isResting || isHiding ? 0 : Infinity,
        ease: 'easeInOut' as const
      };

  const shadowScaleX = isSleeping ? 1.08 : isInteracting ? 0.94 : 1;

  const depthScale = isHiding ? 0.86 : isEnteringHide ? 0.94 : 1;

  return (
    <button
      type="button"
      onClick={onTap}
      aria-label={`Sentuh ${gecko.name} (${gecko.displayMorph})`}
      className={`relative block w-full select-none cursor-pointer bg-transparent border-0 p-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-2xl transition-transform duration-500 ${className}`}
      style={{
        transform: `scale(${stageScale * depthScale})`,
        transformOrigin: 'center bottom'
      }}
    >
      {/* Floating SVG hearts when interacting */}
      {isInteracting && !reduceMotion && (
        <motion.div
          initial={{ opacity: 0, y: 6, scale: 0.8 }}
          animate={{ opacity: [0, 1, 1, 0], y: -24, scale: [0.85, 1.08, 1] }}
          transition={{ duration: 1.45, ease: 'easeOut' }}
          className="pointer-events-none absolute -top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1"
          aria-hidden="true"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4 sm:w-5 sm:h-5 fill-rose-500 drop-shadow-sm">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
          <svg viewBox="0 0 24 24" className="w-3 h-3 sm:w-3.5 sm:h-3.5 fill-rose-400">
            <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
          </svg>
        </motion.div>
      )}

      {/* Subtle zZ indicator when sleeping */}
      {isSleeping && !reduceMotion && (
        <motion.div
          initial={{ opacity: 0.25, y: 0 }}
          animate={{ opacity: [0.25, 0.9, 0.25], y: [-2, -12, -20] }}
          transition={{ duration: 3.2, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute top-0 right-2 sm:right-4 z-20 font-bold text-slate-600/80 text-[11px] sm:text-sm tracking-tight select-none"
          aria-hidden="true"
        >
          zZ
        </motion.div>
      )}

      {/* Horizontal facing wrapper (scales proportionally with container on mobile & PC) */}
      <div
        className="w-full aspect-[260/132] transition-transform duration-300"
        style={{ transform: facing === 'left' ? 'scaleX(-1)' : 'scaleX(1)' }}
      >
        <svg viewBox={GECKO_VIEWBOX} className="block w-full h-full overflow-visible" role="img">
          <defs>
            <linearGradient id={`bodyGrad-${uid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={vis.bodyBase} />
              <stop offset="72%" stopColor={vis.bodyShade} />
              <stop offset="100%" stopColor={vis.bellyColor} />
            </linearGradient>
            <linearGradient id={`tailGrad-${uid}`} x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#F97316" stopOpacity={vis.showCarrotTail ? 0.95 : 0} />
              <stop offset="58%" stopColor="#EA580C" stopOpacity={vis.showCarrotTail ? vis.carrotTailStrength * 0.78 : 0} />
              <stop offset="100%" stopColor={vis.tailBase} stopOpacity="0" />
            </linearGradient>
            <radialGradient id={`shadowGrad-${uid}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#1E1B18" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#1E1B18" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Ground Contact Shadow */}
          <motion.ellipse
            cx="132"
            cy="114"
            rx="84"
            ry="9.5"
            fill={`url(#shadowGrad-${uid})`}
            animate={{ scaleX: shadowScaleX }}
            transition={{ duration: 0.45 }}
            style={jointStyle(132, 114)}
          />

          {/* CONNECTED SKELETAL ROOT: All 4 legs, tail, torso, neck, and head move together */}
          <motion.g
            style={jointStyle(132, 92)}
            animate={postureAnimate}
            transition={postureTransition}
          >
            {/* Far Back Leg (Pair A with Near Front Leg) */}
            <motion.g
              style={jointStyle(102, 89)}
              animate={pairAAnimate}
              transition={legTransition}
            >
              <circle cx="102" cy="89" r="5.5" fill={vis.bodyShade} />
              <path
                d={GECKO_PATHS.farBackLeg.limb}
                stroke={vis.bodyShade}
                strokeWidth="8.5"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={GECKO_PATHS.farBackLeg.foot}
                stroke={farFootFill}
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
              />
            </motion.g>

            {/* Far Front Leg (Pair B with Near Back Leg) */}
            <motion.g
              style={jointStyle(165, 86)}
              animate={pairBAnimate}
              transition={legTransition}
            >
              <circle cx="165" cy="86" r="5.2" fill={vis.bodyShade} />
              <path
                d={GECKO_PATHS.farFrontLeg.limb}
                stroke={vis.bodyShade}
                strokeWidth="8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={GECKO_PATHS.farFrontLeg.foot}
                stroke={farFootFill}
                strokeWidth="3.1"
                strokeLinecap="round"
                fill="none"
              />
            </motion.g>

            {/* Plump Tapered Segmented Leopard Gecko Tail */}
            <motion.g
              style={jointStyle(95, 84)}
              animate={tailAnimate}
              transition={tailTransition}
            >
              <g transform={`translate(95 84) scale(1 ${tailConditionScaleY}) translate(-95 -84)`}>
                <path
                  d={GECKO_PATHS.tail}
                  fill={vis.tailBase}
                  stroke={vis.outlineStroke}
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
                <path d={GECKO_PATHS.tailHighlight} fill="#FFFFFF" opacity={vis.patternStyle === 'velvet_dark' ? 0.28 : 0.22} />
                {isShedding && (
                  <path d={GECKO_PATHS.tail} fill="#F1F5F9" opacity="0.28" />
                )}
                <g stroke={vis.outlineStroke} strokeWidth="0.9" fill="none" opacity="0.22">
                  {GECKO_PATHS.tailRings.map(d => (
                    <path key={d} d={d} />
                  ))}
                </g>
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
                    fill={`url(#tailGrad-${uid})`}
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
                    {vis.spotDensity === 'dense' && (
                      <>
                        <circle cx="39" cy="88" r="1.6" />
                        <circle cx="58" cy="84" r="1.8" />
                        <circle cx="77" cy="88" r="1.7" />
                      </>
                    )}
                  </g>
                )}
                {vis.patternStyle === 'galaxy' && (
                  <g fill="#E2E8F0" opacity="0.72">
                    <circle cx="36" cy="83" r="1.2" />
                    <circle cx="56" cy="79" r="1.1" />
                    <circle cx="73" cy="83" r="1.2" />
                    <circle cx="88" cy="89" r="1.1" />
                  </g>
                )}
              </g>
            </motion.g>

            {/* Torso-only Breathing Group (keeps limb/head sockets unstretched) */}
            <motion.g
              style={jointStyle(136, 98)}
              animate={breathAnimate}
              transition={breathTransition}
            >
              <path
                d={GECKO_PATHS.torso}
                fill={`url(#bodyGrad-${uid})`}
                stroke={vis.outlineStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d={GECKO_PATHS.bellyHighlight} fill={vis.bellyColor} opacity="0.92" />
              <path d={GECKO_PATHS.dorsalHighlight} fill="#FFFFFF" opacity="0.2" />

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
                      <circle cx="128" cy="87" r="2.0" />
                      <circle cx="146" cy="86" r="2.0" />
                    </>
                  )}
                  {vis.spotDensity === 'dense' && (
                    <>
                      <circle cx="99" cy="79" r="1.7" />
                      <circle cx="113" cy="66" r="1.6" />
                      <circle cx="135" cy="64" r="1.7" />
                      <circle cx="144" cy="73" r="1.6" />
                      <circle cx="157" cy="66" r="1.7" />
                      <circle cx="167" cy="75" r="1.6" />
                      <circle cx="120" cy="74" r="1.5" />
                      <circle cx="141" cy="82" r="1.5" />
                    </>
                  )}
                </g>
              )}

              {/* Distinctive morph surface overlays */}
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
              {isShedding && (
                <path d={GECKO_PATHS.torso} fill="#F1F5F9" opacity="0.3" />
              )}
            </motion.g>

            {/* Seamless Neck Sleeve overlapping deep inside torso & head */}
            <path d={GECKO_PATHS.neckBridge} fill={vis.bodyBase} />
            <ellipse cx="182" cy="74" rx="14" ry="12.5" fill={vis.bodyBase} />

            {/* Near Back Leg (Pair B with Far Front Leg) */}
            <motion.g
              style={jointStyle(111, 90)}
              animate={pairBAnimate}
              transition={legTransition}
            >
              <path d={GECKO_PATHS.nearBackLeg.thigh} fill={vis.bodyBase} />
              <path
                d={GECKO_PATHS.nearBackLeg.limb}
                stroke={vis.outlineStroke}
                strokeWidth="10.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.32"
              />
              <path
                d={GECKO_PATHS.nearBackLeg.limb}
                stroke={vis.bodyBase}
                strokeWidth="8.2"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={GECKO_PATHS.nearBackLeg.foot}
                stroke={vis.outlineStroke}
                strokeWidth="4.4"
                strokeLinecap="round"
                fill="none"
                opacity="0.34"
              />
              <path
                d={GECKO_PATHS.nearBackLeg.foot}
                stroke={footFill}
                strokeWidth="3.0"
                strokeLinecap="round"
                fill="none"
              />
            </motion.g>

            {/* Near Front Leg (Pair A with Far Back Leg) */}
            <motion.g
              style={jointStyle(158, 87)}
              animate={pairAAnimate}
              transition={legTransition}
            >
              <path d={GECKO_PATHS.nearFrontLeg.shoulder} fill={vis.bodyBase} />
              <path
                d={GECKO_PATHS.nearFrontLeg.limb}
                stroke={vis.outlineStroke}
                strokeWidth="9.8"
                strokeLinecap="round"
                fill="none"
                opacity="0.32"
              />
              <path
                d={GECKO_PATHS.nearFrontLeg.limb}
                stroke={vis.bodyBase}
                strokeWidth="7.8"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d={GECKO_PATHS.nearFrontLeg.foot}
                stroke={vis.outlineStroke}
                strokeWidth="4.4"
                strokeLinecap="round"
                fill="none"
                opacity="0.34"
              />
              <path
                d={GECKO_PATHS.nearFrontLeg.foot}
                stroke={footFill}
                strokeWidth="2.9"
                strokeLinecap="round"
                fill="none"
              />
            </motion.g>

            {/* Broad Rounded-Triangular Head locked onto neck socket (182, 72) */}
            <motion.g
              style={jointStyle(182, 72)}
              animate={headAnimate}
              transition={headTransition}
            >
              <path
                d={GECKO_PATHS.head}
                fill={vis.headBase}
                stroke={vis.outlineStroke}
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <path d={GECKO_PATHS.headHighlight} fill="#FFFFFF" opacity={vis.patternStyle === 'velvet_dark' ? 0.3 : 0.22} />
              <path d={GECKO_PATHS.jawline} fill={vis.bellyColor} opacity="0.88" />
              {isShedding && (
                <path d={GECKO_PATHS.head} fill="#F1F5F9" opacity="0.28" />
              )}

              {vis.hasWhiteNose && (
                <path d={GECKO_PATHS.eclipseNose} fill="#F8FAFC" opacity="0.96" />
              )}

              <ellipse cx="187" cy="69" rx="2.3" ry="4.4" fill={vis.outlineStroke} opacity="0.34" />

              {vis.showHeadSpots && (
                <g fill={vis.spotColor} opacity={vis.spotDensity === 'dense' ? 0.9 : 0.76}>
                  <circle cx="195" cy="52" r="2.1" />
                  <circle cx="206" cy="50" r="1.9" />
                  <circle cx="199" cy="61" r="1.7" />
                  {vis.spotDensity === 'dense' && (
                    <>
                      <circle cx="190" cy="58" r="1.6" />
                      <circle cx="216" cy="54" r="1.5" />
                      <circle cx="211" cy="63" r="1.4" />
                    </>
                  )}
                </g>
              )}

              {showTongue && !reduceMotion && (
                <motion.path
                  initial={{ scaleX: 0.2, opacity: 0 }}
                  animate={{ scaleX: [0.3, 1.15, 0.2], opacity: [0, 1, 0] }}
                  transition={{ duration: isDrinking ? 0.68 : 0.56, repeat: Infinity, ease: 'easeInOut' }}
                  style={jointStyle(239, 76)}
                  d="M239 75 L253 79 C255 79.8, 254 82.6, 251 81.9 L238 77.5 Z"
                  fill="#FB7185"
                />
              )}

              <path
                d={GECKO_PATHS.smile}
                stroke={vis.mouthStroke}
                strokeWidth="1.5"
                strokeLinecap="round"
                fill="none"
              />

              <circle cx="236" cy="65" r="1.25" fill={vis.mouthStroke} opacity="0.65" />

              {isInteracting && (
                <ellipse cx="206" cy="73" rx="5.5" ry="2.8" fill="#FB7185" opacity="0.3" />
              )}

              {eyesClosed ? (
                <path
                  d="M202 62 Q210 66.5 218 62"
                  stroke={vis.mouthStroke}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : isHappyEyes ? (
                <path
                  d="M202 63 Q210 55 218 63"
                  stroke={vis.mouthStroke}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  fill="none"
                />
              ) : (
                <g>
                  <circle cx="210" cy="61" r="8.2" fill={vis.eyeSclera} stroke={vis.outlineStroke} strokeWidth="0.9" />
                  <circle cx="210.5" cy="61" r={vis.isSolidEye ? 7.6 : 6.1} fill={vis.eyeIris} />
                  {!vis.isSolidEye && (
                    <ellipse cx="211" cy="61" rx="2.0" ry="5.1" fill={vis.eyePupil} />
                  )}
                  <circle cx="207.8" cy="58.2" r="2.2" fill="#FFFFFF" opacity="0.92" />
                  <circle cx="213.4" cy="64.1" r="1.05" fill="#FFFFFF" opacity="0.7" />
                  {isHalfLid && (
                    <path
                      d="M201.5 59.5 C203.5 52, 216.5 52, 218.5 59.5 Q210 63.5 201.5 59.5 Z"
                      fill={vis.headBase}
                      stroke={vis.outlineStroke}
                      strokeWidth="0.9"
                    />
                  )}
                  <path
                    d={GECKO_PATHS.lowerLidArc}
                    stroke={vis.outlineStroke}
                    strokeWidth="0.9"
                    fill="none"
                    opacity="0.32"
                  />
                </g>
              )}
            </motion.g>
          </motion.g>
        </svg>
      </div>
    </button>
  );
}
