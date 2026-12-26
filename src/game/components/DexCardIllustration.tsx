import { HelpCircle } from 'lucide-react';
import { getVerifiedDexVisualSpec } from '../genetics/morphCatalogAdapter';
import { DexCardStatus } from '../engine/dexHelpers';
import GeckoAvatar, { GeckoAvatarPose } from './GeckoAvatar';
import { GECKO_PATHS, GECKO_SILHOUETTE_COMBINED, GECKO_VIEWBOX } from './geckoAnatomyPaths';

interface DexCardIllustrationProps {
  slug: string;
  name: string;
  status: DexCardStatus;
  poseIndex?: number;
  className?: string;
}

const POSES: GeckoAvatarPose[] = ['default', 'curious', 'proud'];

function AnatomicalSilhouette({ className = '' }: { className?: string }) {
  return (
    <svg viewBox={GECKO_VIEWBOX} className={className} role="img" aria-hidden="true">
      <g fill="currentColor">
        {GECKO_SILHOUETTE_COMBINED.map(d => (
          <path key={d} d={d} />
        ))}
      </g>
      <g stroke="currentColor" strokeLinecap="round" fill="none">
        <path d={GECKO_PATHS.farBackLeg.limb} strokeWidth="8.5" />
        <path d={GECKO_PATHS.farBackLeg.foot} strokeWidth="3.2" />
        <path d={GECKO_PATHS.farFrontLeg.limb} strokeWidth="8" />
        <path d={GECKO_PATHS.farFrontLeg.foot} strokeWidth="3.1" />
        <path d={GECKO_PATHS.nearBackLeg.limb} strokeWidth="8.5" />
        <path d={GECKO_PATHS.nearBackLeg.foot} strokeWidth="3.2" />
        <path d={GECKO_PATHS.nearFrontLeg.limb} strokeWidth="8" />
        <path d={GECKO_PATHS.nearFrontLeg.foot} strokeWidth="3.1" />
      </g>
    </svg>
  );
}

/**
 * Renders the focal illustration window of a Gecko Dex binder card using the exact
 * same Leopard Gecko anatomy as the terrarium:
 * - undiscovered: muted mystery silhouette (zero morph/color spoilers)
 * - verified morph: GeckoAvatar from verified GFP alleles/polygenic with curated pose
 * - unverified spec: honest neutral silhouette without invented patterns
 */
export default function DexCardIllustration({
  slug,
  name,
  status,
  poseIndex = 0,
  className = ''
}: DexCardIllustrationProps) {
  if (status === 'undiscovered') {
    return (
      <div
        className={`relative aspect-[16/10] w-full rounded-xl bg-slate-100 border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5 ${className}`}
        aria-label="Morph belum ditemukan"
      >
        <AnatomicalSilhouette className="w-full h-full max-w-[168px] text-slate-300" />
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="w-8 h-8 rounded-full bg-white/90 border border-slate-200 flex items-center justify-center text-slate-500">
            <HelpCircle className="w-4 h-4" />
          </span>
        </span>
      </div>
    );
  }

  const verifiedSpec = getVerifiedDexVisualSpec(slug);

  if (!verifiedSpec) {
    return (
      <div
        className={`relative aspect-[16/10] w-full rounded-xl bg-stone-100 border border-stone-200 flex flex-col items-center justify-center overflow-hidden p-2 ${className}`}
        aria-label={`Ilustrasi netral untuk ${name}`}
      >
        <AnatomicalSilhouette className="w-full h-full max-w-[152px] text-stone-400/90" />
        <span className="text-[11px] font-medium text-stone-500 -mt-1">Ilustrasi netral</span>
      </div>
    );
  }

  const pose = POSES[Math.abs(poseIndex) % POSES.length];

  return (
    <div
      className={`relative aspect-[16/10] w-full rounded-xl bg-stone-50 border border-slate-200/80 flex items-center justify-center overflow-hidden p-1.5 ${className}`}
    >
      <GeckoAvatar
        pose={pose}
        gecko={{
          actualGenotype: {
            alleles: verifiedSpec.alleles,
            carrierLoci: [],
            nonCarrierLoci: [],
            visualLoci: [],
            superLoci: []
          },
          polygenic: verifiedSpec.polygenic,
          displayMorph: name,
          stage: 'adult'
        }}
        size="lg"
        className="!border-0 !bg-transparent !w-full !h-full max-w-[196px] max-h-[124px]"
      />
    </div>
  );
}
