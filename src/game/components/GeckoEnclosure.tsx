import { useMemo, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Bug, Droplets, Heart, Home, Moon, Sun } from 'lucide-react';
import { getGeckoPetStats, normalizeGeckoCare } from '../engine/timers';
import { GeckoPrimaryState, useGeckoBehavior } from '../hooks/useGeckoBehavior';
import { GameActionResult, VirtualGecko } from '../types';
import AnimatedGecko2D from './AnimatedGecko2D';

interface GeckoEnclosureProps {
  gecko: VirtualGecko;
  theme: 'default' | 'decor_desert' | 'decor_bioactive';
  nowMs: number;
  cricketStock: number;
  dubiaStock: number;
  onAddWater: () => Promise<GameActionResult | null>;
  onInteract: () => Promise<GameActionResult | null>;
  onFeed: (preferredItem?: 'crickets_pack' | 'dubia_pack') => Promise<GameActionResult | null>;
}

const ANIM_LABEL: Record<GeckoPrimaryState, string> = {
  idle: 'Santai',
  walking: 'Jalan',
  exploring: 'Eksplorasi',
  eating: 'Makan',
  drinking: 'Minum',
  interacting: 'Bereaksi',
  entering_hide: 'Masuk Hide',
  hiding: 'Di Hide',
  exiting_hide: 'Keluar Hide',
  resting: 'Istirahat',
  sleeping: 'Tidur'
};

interface ThemeVisuals {
  wallTop: string;
  wallBottom: string;
  ridgeBack: string;
  ridgeFront: string;
  substrateTop: string;
  substrateBottom: string;
  hideOuter: string;
  hideShade: string;
  hideOpening: string;
  dishRim: string;
  dishBase: string;
  plantLeaf: string;
  plantDark: string;
}

function getTerrariumPalette(theme: GeckoEnclosureProps['theme']): ThemeVisuals {
  if (theme === 'decor_desert') {
    return {
      wallTop: '#F8EFE1',
      wallBottom: '#EBD5B6',
      ridgeBack: '#DFC199',
      ridgeFront: '#CFA677',
      substrateTop: '#D9A96F',
      substrateBottom: '#BE894F',
      hideOuter: '#A76A47',
      hideShade: '#844F31',
      hideOpening: '#3E2315',
      dishRim: '#D6D3D1',
      dishBase: '#A8A29E',
      plantLeaf: '#6A8F6B',
      plantDark: '#4D6E4F'
    };
  }
  if (theme === 'decor_bioactive') {
    return {
      wallTop: '#ECF4EC',
      wallBottom: '#D2E5D3',
      ridgeBack: '#B8D4B7',
      ridgeFront: '#96B995',
      substrateTop: '#7B6048',
      substrateBottom: '#594330',
      hideOuter: '#6D655E',
      hideShade: '#4F4944',
      hideOpening: '#26221F',
      dishRim: '#C7D2CC',
      dishBase: '#94A39B',
      plantLeaf: '#4D8B55',
      plantDark: '#2F6437'
    };
  }
  return {
    wallTop: '#F3F5F7',
    wallBottom: '#E2E8EE',
    ridgeBack: '#D5DEE6',
    ridgeFront: '#C3CFD9',
    substrateTop: '#D8C7A8',
    substrateBottom: '#BFA984',
    hideOuter: '#8D7D6D',
    hideShade: '#6B5D50',
    hideOpening: '#302821',
    dishRim: '#CBD5E1',
    dishBase: '#94A3B8',
    plantLeaf: '#5F8D6A',
    plantDark: '#406A4B'
  };
}

function getJakartaHour(nowMs: number): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    hour: 'numeric',
    hour12: false,
    timeZone: 'Asia/Jakarta'
  }).formatToParts(new Date(nowMs));
  const h = Number(parts.find(p => p.type === 'hour')?.value ?? '12');
  return Number.isFinite(h) ? h % 24 : 12;
}

/** Deterministic purely visual shedding cycle (~1 day in 12 per gecko ID; zero save schema impact). */
function isGeckoVisualShedding(geckoId: string, nowMs: number): boolean {
  const dayNum = Math.floor((nowMs + 7 * 3600 * 1000) / (24 * 3600 * 1000));
  let hash = 0;
  for (let i = 0; i < geckoId.length; i++) {
    hash = (hash * 31 + geckoId.charCodeAt(i)) | 0;
  }
  return Math.abs(hash + dayNum) % 12 === 0;
}

/**
 * Interactive Leopard Gecko terrarium enclosure.
 * Displays strictly ONE active gecko layered between back cave interior (z-0)
 * and front rock arch shell (z-20) so entering/exiting hide reads physically true.
 * Connects WATER, LOVE, and HUNGER action buttons plus read-only Health/Happiness line.
 */
export default function GeckoEnclosure({
  gecko,
  theme,
  nowMs,
  cricketStock,
  dubiaStock,
  onAddWater,
  onInteract,
  onFeed
}: GeckoEnclosureProps) {
  const reduceMotion = useReducedMotion();
  const pal = getTerrariumPalette(theme);
  const stats = getGeckoPetStats(gecko.care);
  const normCare = normalizeGeckoCare(gecko.care);
  const totalFood = cricketStock + dubiaStock;

  const behavior = useGeckoBehavior(gecko.id, reduceMotion);
  const [busyAction, setBusyAction] = useState(false);
  const [lightingOverride, setLightingOverride] = useState<'auto' | 'day' | 'night'>('auto');
  const [preferredFood, setPreferredFood] = useState<'auto' | 'crickets_pack' | 'dubia_pack'>('auto');

  const wibHour = getJakartaHour(nowMs);
  const autoIsNight = wibHour >= 19 || wibHour < 5;
  const isNight = lightingOverride === 'auto' ? autoIsNight : lightingOverride === 'night';
  const isDusk = lightingOverride === 'auto' && !isNight && (wibHour >= 17 || wibHour === 5);

  const isShedding = useMemo(() => isGeckoVisualShedding(gecko.id, nowMs), [gecko.id, nowMs]);

  const tempLabel =
    theme === 'decor_desert'
      ? isNight ? '25°C · 40%' : '30°C · 42%'
      : theme === 'decor_bioactive'
        ? isNight ? '24°C · 66%' : '28°C · 60%'
        : isNight ? '25°C · 52%' : '29°C · 48%';

  // Per-gecko live cooldown seconds remaining
  const waterCooldownSec = Math.max(0, Math.ceil(((gecko.care.waterCooldownUntilMs || 0) - nowMs) / 1000));
  const interactCooldownSec = Math.max(0, Math.ceil(((gecko.care.interactCooldownUntilMs || 0) - nowMs) / 1000));
  const feedCooldownSec = Math.max(0, Math.ceil(((gecko.care.feedCooldownUntilMs || 0) - nowMs) / 1000));

  const handleWaterClick = async () => {
    if (busyAction || waterCooldownSec > 0) return;
    setBusyAction(true);
    const res = await onAddWater();
    setBusyAction(false);
    if (res?.ok) behavior.triggerWaterSequence();
  };

  const handleInteractClick = async () => {
    if (busyAction || interactCooldownSec > 0) return;
    setBusyAction(true);
    const res = await onInteract();
    setBusyAction(false);
    if (res?.ok) behavior.triggerInteractSequence();
  };

  const handleFeedClick = async () => {
    if (busyAction || feedCooldownSec > 0) return;
    setBusyAction(true);
    const chosen = preferredFood === 'auto' ? undefined : preferredFood;
    const res = await onFeed(chosen);
    setBusyAction(false);
    if (res?.ok) {
      behavior.triggerEatSequence(res.petAction?.foodUsed === 'dubia_pack' ? 'dubia' : 'cricket');
    }
  };

  // Direct tap plays visual reaction on cooldown, or triggers engine reward when ready
  const handleDirectTap = async () => {
    if (interactCooldownSec > 0) {
      behavior.triggerInteractSequence();
      return;
    }
    await handleInteractClick();
  };

  const cycleLighting = () => {
    setLightingOverride(prev => (prev === 'auto' ? (autoIsNight ? 'day' : 'night') : prev === 'day' ? 'night' : 'auto'));
  };

  const dishWaterLevelRatio = Math.max(0.08, Math.min(1, stats.water / 100));
  const isAmbientDim = behavior.state === 'sleeping' || behavior.state === 'hiding';
  const isInOrEnteringHide = behavior.state === 'hiding' || behavior.state === 'entering_hide';
  const isRestingOrSleeping = behavior.state === 'resting' || behavior.state === 'sleeping';

  const hungerBarColor =
    stats.hunger >= 70 ? 'bg-rose-500' : stats.hunger >= 36 ? 'bg-amber-500' : 'bg-emerald-600';
  const waterBarColor = stats.water <= 25 ? 'bg-amber-500' : 'bg-sky-500';

  return (
    <div className="space-y-3.5">
      {/* Main Interactive Terrarium Frame (locked 16:9 across mobile & PC for exact prop/gecko scale) */}
      <div
        className={`relative w-full max-w-[764px] mx-auto aspect-[16/9] rounded-2xl sm:rounded-3xl overflow-hidden border-[3px] border-slate-800/90 shadow-inner select-none transition-[filter] duration-700 ${
          isAmbientDim ? 'brightness-[0.93]' : 'brightness-100'
        }`}
        aria-label={`Kandang virtual ${gecko.name}`}
      >
        {/* BACK LAYER (z-0): Wall, ridges, succulent, substrate, hide interior cavity, dishes */}
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 z-0 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="terrariumWall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={pal.wallTop} />
              <stop offset="100%" stopColor={pal.wallBottom} />
            </linearGradient>
            <linearGradient id="terrariumFloor" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={pal.substrateTop} />
              <stop offset="100%" stopColor={pal.substrateBottom} />
            </linearGradient>
            <radialGradient id="baskLight" cx="68%" cy="6%" r="58%">
              <stop offset="0%" stopColor="#FFF7D6" stopOpacity="0.58" />
              <stop offset="100%" stopColor="#FFF7D6" stopOpacity="0" />
            </radialGradient>
          </defs>

          <rect width="640" height="360" fill="url(#terrariumWall)" />

          <path
            d="M0 205 Q110 150 235 190 T470 175 Q560 155 640 198 L640 270 L0 270 Z"
            fill={pal.ridgeBack}
            opacity="0.72"
          />
          <path
            d="M0 232 Q165 188 320 220 T640 208 L640 275 L0 275 Z"
            fill={pal.ridgeFront}
            opacity="0.65"
          />

          {/* Theme-specific background props */}
          {theme === 'decor_desert' && (
            <g opacity="0.82">
              {/* Saguaro cactus silhouette */}
              <g transform="translate(462, 160)" fill="#587A57">
                <rect x="-5" y="18" width="10" height="80" rx="5" />
                <path d="M-5 56 H-17 C-21 56 -21 52 -21 48 V34" stroke="#587A57" strokeWidth="7" strokeLinecap="round" fill="none" />
                <path d="M5 48 H15 C19 48 19 44 19 40 V30" stroke="#587A57" strokeWidth="6.5" strokeLinecap="round" fill="none" />
              </g>
              {/* Weathered desert driftwood branch */}
              <path
                d="M202 252 Q278 214 358 242 Q404 256 442 238"
                stroke="#8B6342"
                strokeWidth="11"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M286 226 Q304 202 324 198"
                stroke="#8B6342"
                strokeWidth="6"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M210 250 Q278 216 355 240"
                stroke="#B68B64"
                strokeWidth="2.2"
                strokeLinecap="round"
                fill="none"
                opacity="0.55"
              />
            </g>
          )}

          {theme === 'decor_bioactive' && (
            <g>
              {/* Cork bark climbing log */}
              <path
                d="M214 254 Q282 222 362 248 Q402 258 432 242"
                stroke="#5A4231"
                strokeWidth="13"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M226 249 Q280 226 346 242"
                stroke="#7B5E47"
                strokeWidth="3"
                strokeLinecap="round"
                fill="none"
                opacity="0.6"
              />
              {/* Moss patches on log & floor */}
              <ellipse cx="268" cy="233" rx="18" ry="4.5" fill="#4D8B55" opacity="0.88" />
              <ellipse cx="322" cy="239" rx="14" ry="3.5" fill="#65A362" opacity="0.8" />
              {/* Back fern cluster */}
              <g transform="translate(454, 240)" fill="#3C7644" opacity="0.88">
                <path d="M0 16 C-14 0, -28 -12, -32 -28 C-18 -20, -6 -6, 0 14 Z" />
                <path d="M0 16 C12 -2, 24 -14, 26 -30 C14 -20, 4 -6, 0 14 Z" />
                <path d="M0 16 C-4 -6, -4 -22, 4 -36 C10 -20, 6 -4, 0 14 Z" />
              </g>
              {/* Hanging pothos vines along upper glass */}
              <g stroke="#2F6437" strokeWidth="2.2" fill="none">
                <path d="M510 8 Q514 48 504 82" />
                <path d="M566 8 Q576 58 560 108" />
                <path d="M608 8 Q600 44 612 78" />
              </g>
              <g fill="#4D8B55">
                <ellipse cx="508" cy="36" rx="8" ry="4.5" transform="rotate(-24 508 36)" />
                <ellipse cx="506" cy="64" rx="7.5" ry="4" transform="rotate(20 506 64)" />
                <ellipse cx="570" cy="40" rx="8.5" ry="4.5" transform="rotate(26 570 40)" />
                <ellipse cx="566" cy="72" rx="8" ry="4.2" transform="rotate(-20 566 72)" />
                <ellipse cx="561" cy="100" rx="7" ry="4" transform="rotate(14 561 100)" />
                <ellipse cx="606" cy="42" rx="8" ry="4.2" transform="rotate(-22 606 42)" />
                <ellipse cx="611" cy="68" rx="7" ry="3.8" transform="rotate(18 611 68)" />
              </g>
            </g>
          )}

          {theme === 'default' && (
            <g opacity="0.82">
              {/* Clean smooth cork branch */}
              <path
                d="M214 252 Q284 226 364 250"
                stroke="#9B7C5C"
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
              />
              <path
                d="M224 248 Q282 227 352 246"
                stroke="#C2A382"
                strokeWidth="2.5"
                strokeLinecap="round"
                fill="none"
                opacity="0.55"
              />
            </g>
          )}

          {/* Subtle digital thermometer / hygrometer readout mounted on back glass */}
          <g transform="translate(362, 56)" opacity="0.86">
            <rect x="0" y="0" width="84" height="30" rx="7" fill="#1E293B" opacity="0.82" />
            <circle cx="11" cy="15" r="3" fill={isNight ? '#38BDF8' : '#F59E0B'} />
            <text x="19" y="19" fontSize="9.5" fontWeight="600" fill="#F1F5F9" fontFamily="ui-sans-serif, system-ui, sans-serif">
              {tempLabel}
            </text>
          </g>

          {/* Terrarium Plant / Succulent */}
          <g transform="translate(534, 212)">
            <ellipse cx="0" cy="40" rx="22" ry="6" fill="#000000" opacity="0.1" />
            <path d="M-2 38 C-14 22, -26 16, -24 6 C-12 8, -4 20, 0 36 Z" fill={pal.plantDark} />
            <path d="M2 38 C16 20, 28 14, 26 2 C12 6, 4 19, 0 36 Z" fill={pal.plantDark} />
            <path d="M-3 36 C-10 12, -16 -2, -8 -12 C-1 0, 2 18, 0 36 Z" fill={pal.plantLeaf} />
            <path d="M2 36 C8 12, 16 0, 12 -10 C4 2, 1 20, 0 36 Z" fill={pal.plantLeaf} />
            <path d="M0 36 C-4 14, -4 -4, 2 -16 C6 -2, 6 16, 0 36 Z" fill={pal.plantLeaf} />
          </g>

          <rect width="640" height="360" fill="url(#baskLight)" opacity={isNight ? 0.12 : isDusk ? 0.55 : 1} />

          {/* Substrate Floor */}
          <path d="M0 256 Q320 248 640 256 L640 360 L0 360 Z" fill="url(#terrariumFloor)" />
          <path d="M0 256 Q320 248 640 256" stroke="#8C7355" strokeWidth="1.5" opacity="0.35" fill="none" />

          {/* Bioactive soft moss patches on floor */}
          {theme === 'decor_bioactive' && (
            <g fill="#4D8B55" opacity="0.46">
              <ellipse cx="352" cy="274" rx="22" ry="4.5" />
              <ellipse cx="478" cy="268" rx="18" ry="4" />
              <ellipse cx="242" cy="316" rx="15" ry="3.5" />
            </g>
          )}

          {/* Substrate Pebbles */}
          <g opacity="0.24" fill={theme === 'decor_desert' ? '#8C4D2D' : '#5B4631'}>
            <ellipse cx="95" cy="322" rx="7" ry="2.5" />
            <ellipse cx="220" cy="312" rx="5" ry="2" />
            <ellipse cx="288" cy="336" rx="9" ry="3" />
            <ellipse cx="362" cy="308" rx="6" ry="2" />
            <ellipse cx="478" cy="338" rx="8" ry="2.6" />
            <ellipse cx="590" cy="318" rx="6" ry="2.2" />
          </g>

          {/* Flat Basking Slate */}
          <ellipse cx="308" cy="296" rx="56" ry="11" fill="#9AA3AC" opacity="0.34" />

          {/* Hide Cave Dark Interior Cavity (behind gecko; sized generously for adult & Giant geckos) */}
          <g transform="translate(10, 174)">
            <ellipse cx="114" cy="131" rx="112" ry="16" fill="#1E1B18" opacity="0.16" />
            <path
              d="M6 130 C4 48, 42 12, 114 12 C184 12, 222 50, 222 130 Z"
              fill={pal.hideOpening}
            />
          </g>

          {/* Flat Feeding Stone */}
          <g transform="translate(415, 294)">
            <ellipse cx="28" cy="10" rx="30" ry="9" fill="#1E1B18" opacity="0.14" />
            <ellipse cx="28" cy="7" rx="28" ry="7.5" fill="#9CA3AF" opacity="0.6" />
            <ellipse cx="28" cy="5" rx="25" ry="5.5" fill="#D1D5DB" opacity="0.65" />
          </g>

          {/* Ceramic Water Dish (dynamic water level tracks stats.water) */}
          <g transform="translate(486, 272)">
            <ellipse cx="52" cy="34" rx="50" ry="12" fill="#1E1B18" opacity="0.16" />
            <path d="M6 16 L12 34 C14 41, 90 41, 92 34 L98 16 Z" fill={pal.dishBase} />
            <ellipse cx="52" cy="16" rx="46" ry="13" fill={pal.dishRim} />
            <ellipse cx="52" cy="16" rx="37" ry="9.5" fill="#64748B" opacity="0.55" />
            <ellipse
              cx="52"
              cy={19.5 - dishWaterLevelRatio * 4}
              rx={26 + dishWaterLevelRatio * 10}
              ry={5 + dishWaterLevelRatio * 4}
              fill={stats.water <= 20 ? '#93C5FD' : '#38BDF8'}
              opacity={0.78 + dishWaterLevelRatio * 0.16}
            />
            <ellipse
              cx="44"
              cy={18 - dishWaterLevelRatio * 4}
              rx={12 + dishWaterLevelRatio * 5}
              ry={2.2}
              fill="#E0F2FE"
              opacity="0.7"
            />
          </g>

          {/* Top frame trim */}
          <rect x="0" y="0" width="640" height="8" fill="#1E293B" opacity="0.82" />
        </svg>

        {/* GECKO LAYER (z-10): strictly ONE living gecko, fluidly scaled to terrarium width */}
        <motion.div
          animate={{ left: `${behavior.posX}%` }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { duration: behavior.moveDurationSec, ease: 'easeInOut' }
          }
          className="absolute bottom-[13%] z-10 w-[33%] -translate-x-1/2"
        >
          <AnimatedGecko2D
            key={gecko.id}
            gecko={gecko}
            animationState={behavior.state}
            isBlinking={behavior.isBlinking}
            facing={behavior.facing}
            hungerPct={stats.hunger}
            healthPct={normCare.health}
            isShedding={isShedding}
            onTap={handleDirectTap}
          />
        </motion.div>

        {/* FRONT HIDE CAVE ROCK ARCH OVERLAY (z-20):
            Gecko physically walks behind this front rock shell when entering_hide/hiding! */}
        <svg
          viewBox="0 0 640 360"
          preserveAspectRatio="xMidYMid meet"
          className="absolute inset-0 z-20 w-full h-full pointer-events-none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id="glassReflect" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.22" />
              <stop offset="22%" stopColor="#FFFFFF" stopOpacity="0.06" />
              <stop offset="23%" stopColor="#FFFFFF" stopOpacity="0" />
            </linearGradient>
          </defs>
          <g transform="translate(10, 174)">
            {/* Outer dome minus arched doorway using evenodd fillRule */}
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M2 130 C0 46, 40 10, 114 10 C186 10, 226 48, 226 130 Z M132 130 C132 76, 152 50, 174 50 C196 50, 212 76, 212 130 Z"
              fill={pal.hideOuter}
            />
            <path
              d="M2 130 C8 78, 36 40, 76 26 C52 54, 42 90, 42 130 Z"
              fill={pal.hideShade}
              opacity="0.58"
            />
            {/* Arch inner shadow rim */}
            <path
              d="M132 130 C132 76, 152 50, 174 50 C196 50, 212 76, 212 130"
              stroke={pal.hideShade}
              strokeWidth="4.5"
              fill="none"
              opacity="0.68"
            />
            {/* Rock ridge highlight */}
            <path
              d="M52 28 Q112 12 172 30"
              stroke="#FFFFFF"
              strokeWidth="2.2"
              strokeLinecap="round"
              fill="none"
              opacity="0.22"
            />
            {theme === 'decor_bioactive' && (
              <path
                d="M42 40 Q76 18 118 20 Q92 34 62 46 Z"
                fill="#4D8B55"
                opacity="0.82"
              />
            )}
          </g>
          {/* Subtle dusk / night ambient tint overlay (keeps morph colors readable) */}
          {isNight && (
            <rect width="640" height="360" fill="#0F172A" opacity="0.24" />
          )}
          {isDusk && (
            <rect width="640" height="360" fill="#F59E0B" opacity="0.09" />
          )}
          {/* Subtle glass reflection over entire enclosure */}
          <rect width="640" height="360" fill="url(#glassReflect)" />
        </svg>

        {/* Quiet Activity Label + Optional Shedding Cue (top-left) */}
        <div className="pointer-events-none absolute top-2.5 left-2.5 sm:top-3.5 sm:left-4 z-30 flex items-center gap-1.5">
          <span className="text-[10px] sm:text-xs font-semibold text-slate-800/85 bg-white/85 backdrop-blur-sm px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg">
            {ANIM_LABEL[behavior.state]}
          </span>
          {isShedding && (
            <span className="text-[10px] sm:text-xs font-semibold text-slate-700 bg-sky-50/90 border border-sky-200/80 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg">
              Ganti Kulit
            </span>
          )}
        </div>

        {/* Lighting Cycle Toggle (top-right) */}
        <button
          type="button"
          onClick={cycleLighting}
          className="absolute top-2.5 right-2.5 sm:top-3.5 sm:right-4 z-30 inline-flex items-center gap-1 text-[10px] sm:text-xs font-semibold text-slate-800 bg-white/85 hover:bg-white backdrop-blur-sm px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-slate-200/70 transition-colors"
          title="Atur pencahayaan kandang (Otomatis WIB / Siang / Malam)"
        >
          {isNight ? <Moon className="w-3 h-3 text-indigo-600" /> : <Sun className="w-3 h-3 text-amber-500" />}
          <span>{lightingOverride === 'auto' ? (isNight ? 'Malam' : isDusk ? 'Sore' : 'Siang') : lightingOverride === 'day' ? 'Siang' : 'Malam'}</span>
        </button>

        {/* FX LAYER (z-30): Water pouring droplets (centered on water dish cx=538 / 640 = 84.1%) */}
        {behavior.isPouringWater && !reduceMotion && (
          <div className="pointer-events-none absolute left-[84.1%] -translate-x-1/2 bottom-[25%] w-[10%] h-[36%] z-30 flex flex-col items-center justify-end" aria-hidden="true">
            {[0, 1, 2].map(idx => (
              <motion.div
                key={idx}
                initial={{ opacity: 0, y: -56, scaleY: 0.7 }}
                animate={{ opacity: [0, 1, 1, 0], y: [-56, 0, 12], scaleY: [0.8, 1.3, 0.4] }}
                transition={{
                  duration: 0.65,
                  repeat: Infinity,
                  delay: idx * 0.2,
                  ease: 'easeIn'
                }}
                className="absolute bottom-2 w-2 h-3.5 sm:w-2.5 sm:h-4 rounded-full bg-sky-400"
              />
            ))}
            <motion.div
              initial={{ scale: 0.4, opacity: 0.9 }}
              animate={{ scale: [0.4, 1.4], opacity: [0.85, 0] }}
              transition={{ duration: 0.75, repeat: Infinity, ease: 'easeOut' }}
              className="w-full h-2.5 sm:h-3 rounded-full border-2 border-sky-300"
            />
          </div>
        )}

        {/* FX LAYER (z-30): Dropped Feeder Insect (centered on feeding stone cx=443 / 640 = 69.2%) */}
        {behavior.foodDrop !== 'none' && (
          <motion.div
            initial={reduceMotion ? { opacity: 1, y: 0 } : { opacity: 0, y: -40, scale: 0.9 }}
            animate={
              reduceMotion
                ? { opacity: 1, y: 0 }
                : { opacity: 1, y: 0, x: [0, -2.5, 2, 0] }
            }
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="pointer-events-none absolute left-[69.2%] -translate-x-1/2 bottom-[16.5%] w-[5.4%] z-30"
            aria-hidden="true"
          >
            {behavior.foodDrop === 'cricket' ? (
              <svg viewBox="0 0 40 24" className="w-full aspect-[40/24] drop-shadow-sm">
                <ellipse cx="20" cy="14" rx="10" ry="5" fill="#785130" />
                <circle cx="29" cy="11" r="3.5" fill="#5D3D23" />
                <path d="M12 14 L5 8 L2 15" stroke="#5D3D23" strokeWidth="2" fill="none" strokeLinecap="round" />
                <path d="M18 17 L15 22 M23 17 L24 22" stroke="#5D3D23" strokeWidth="1.6" strokeLinecap="round" />
                <path d="M32 9 L39 4" stroke="#5D3D23" strokeWidth="1.1" strokeLinecap="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 40 24" className="w-full aspect-[40/24] drop-shadow-sm">
                <ellipse cx="20" cy="14" rx="13" ry="6.5" fill="#4B3626" />
                <ellipse cx="19" cy="12.5" rx="9" ry="3.5" fill="#6D4F37" opacity="0.65" />
                <path d="M11 18 L8 22 M20 19 L20 23 M28 18 L31 22" stroke="#2D1F15" strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            )}
          </motion.div>
        )}
      </div>

      {/* Three Core Tamagotchi Status Gauges & One-Hand Action Buttons: WATER | LOVE | HUNGER */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-4">
        {/* A. WATER */}
        <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Droplets className="w-4 h-4 text-sky-600 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold text-slate-800 tracking-wide truncate">
                WATER
              </span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums shrink-0 inline-flex items-center gap-1">
              {stats.water >= 100 && <span className="text-[10px] font-bold text-sky-700 bg-sky-100 px-1.5 py-0.5 rounded">FULL</span>}
              {stats.water}%
            </span>
          </div>
          <div
            className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={stats.water}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Water level"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${waterBarColor}`}
              style={{ width: `${stats.water}%` }}
            />
          </div>
          <button
            type="button"
            disabled={busyAction || waterCooldownSec > 0}
            onClick={handleWaterClick}
            className={`w-full min-h-[44px] px-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              waterCooldownSec > 0
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : stats.water >= 100
                  ? 'bg-sky-100 hover:bg-sky-200 text-sky-800'
                  : 'bg-sky-600 hover:bg-sky-700 active:bg-sky-800 text-white'
            }`}
          >
            {waterCooldownSec > 0 ? `${waterCooldownSec}d` : 'ADD WATER'}
          </button>
        </div>

        {/* B. LOVE */}
        <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Heart className="w-4 h-4 text-rose-500 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold text-slate-800 tracking-wide truncate">
                LOVE
              </span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums shrink-0 inline-flex items-center gap-1">
              {stats.love >= 100 && <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-1.5 py-0.5 rounded">FULL</span>}
              {stats.love}%
            </span>
          </div>
          <div
            className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={stats.love}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Love level"
          >
            <div
              className="h-full bg-rose-500 rounded-full transition-all duration-500"
              style={{ width: `${stats.love}%` }}
            />
          </div>
          <button
            type="button"
            disabled={busyAction || interactCooldownSec > 0}
            onClick={handleInteractClick}
            className={`w-full min-h-[44px] px-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              interactCooldownSec > 0
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : 'bg-rose-500 hover:bg-rose-600 active:bg-rose-700 text-white'
            }`}
          >
            {interactCooldownSec > 0 ? `${interactCooldownSec}d` : 'INTERACT'}
          </button>
        </div>

        {/* C. HUNGER (0% = FULL, rises to 100% hungry over 24h; drops when FEEDING is pressed) */}
        <div className="bg-slate-50/80 border border-slate-200/80 rounded-2xl p-3 sm:p-4 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-1.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <Bug className="w-4 h-4 text-amber-600 shrink-0" />
              <span className="text-[11px] sm:text-xs font-bold text-slate-800 tracking-wide truncate">
                HUNGER
              </span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-slate-900 tabular-nums shrink-0 inline-flex items-center gap-1">
              {stats.hunger <= 0 && <span className="text-[10px] font-bold text-emerald-700 bg-emerald-100 px-1.5 py-0.5 rounded">FULL</span>}
              {stats.hunger}%
            </span>
          </div>
          <div
            className="w-full h-2.5 bg-slate-200/80 rounded-full overflow-hidden"
            role="progressbar"
            aria-valuenow={stats.hunger}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Hunger level"
          >
            <div
              className={`h-full rounded-full transition-all duration-500 ${hungerBarColor}`}
              style={{ width: `${stats.hunger}%` }}
            />
          </div>
          <button
            type="button"
            disabled={busyAction || feedCooldownSec > 0}
            onClick={handleFeedClick}
            className={`w-full min-h-[44px] px-2 rounded-xl text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors ${
              feedCooldownSec > 0
                ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                : stats.hunger <= 0
                  ? 'bg-emerald-100 hover:bg-emerald-200 text-emerald-800'
                  : totalFood === 0
                    ? 'bg-slate-700 hover:bg-slate-800 text-white'
                    : 'bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white'
            }`}
          >
            {feedCooldownSec > 0 ? `${feedCooldownSec}d` : 'FEEDING'}
          </button>
        </div>
      </div>

      {/* Quiet Read-Only Health/Happiness Line, Direct Feeder Picker & Optional Visual Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 text-xs text-slate-500 px-0.5 tabular-nums">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
          <span>
            Health <strong className="text-slate-700 font-semibold">{normCare.health}%</strong>
          </span>
          <span className="text-slate-300">·</span>
          <span>
            Happiness <strong className="text-slate-700 font-semibold">{normCare.happiness}%</strong>
          </span>
          <span className="text-slate-300 hidden sm:inline">·</span>
          <div className="inline-flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg" role="group" aria-label="Pilih pakan">
            {([
              { id: 'auto', label: 'Otomatis' },
              { id: 'crickets_pack', label: `Jangkrik (${cricketStock})` },
              { id: 'dubia_pack', label: `Dubia (${dubiaStock})` }
            ] as const).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPreferredFood(opt.id)}
                className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  preferredFood === opt.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={behavior.isPlayerActionActive}
            onClick={behavior.triggerToggleHide}
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1 transition-colors"
            title="Arahkan gecko masuk atau keluar hide (visual saja)"
          >
            <Home className="w-3.5 h-3.5 shrink-0" />
            <span>{isInOrEnteringHide ? 'Keluar Hide' : 'Hide'}</span>
          </button>
          <button
            type="button"
            disabled={behavior.isPlayerActionActive}
            onClick={behavior.triggerRestToggle}
            className="min-h-[34px] px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-45 text-[11px] font-semibold text-slate-600 inline-flex items-center gap-1 transition-colors"
            title="Atur pose istirahat gecko (visual saja)"
          >
            <Moon className="w-3.5 h-3.5 shrink-0" />
            <span>{isRestingOrSleeping ? 'Bangun' : 'Istirahat'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
