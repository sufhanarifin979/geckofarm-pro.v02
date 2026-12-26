import { GitBranch, X } from 'lucide-react';
import { VirtualGecko } from '../types';
import GeckoAvatar from './GeckoAvatar';

interface PedigreeModalProps {
  gecko: VirtualGecko;
  geckosById: Record<string, VirtualGecko>;
  theme: 'default' | 'decor_desert' | 'decor_bioactive';
  onClose: () => void;
  onSelectGecko?: (geckoId: string) => void;
}

function AncestorNode({
  label,
  gecko,
  fallbackName,
  theme,
  onSelect
}: {
  label: string;
  gecko: VirtualGecko | null;
  fallbackName?: string;
  theme: PedigreeModalProps['theme'];
  onSelect?: (geckoId: string) => void;
}) {
  if (!gecko && !fallbackName) {
    return (
      <div className="p-2.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/60 text-xs text-slate-400">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="mt-1">Tidak tercatat (F0 / Awal)</p>
      </div>
    );
  }

  if (!gecko) {
    return (
      <div className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-600">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="font-semibold text-slate-700 mt-1 truncate">{fallbackName}</p>
        <p className="text-[11px] text-slate-400">Sudah terjual / di luar rack</p>
      </div>
    );
  }

  const content = (
    <>
      <GeckoAvatar gecko={gecko} size="sm" theme={theme} />
      <div className="min-w-0 text-left">
        <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
        <p className="text-xs font-bold text-slate-900 truncate">{gecko.name}</p>
        <p className="text-[11px] text-emerald-700 truncate">{gecko.displayMorph}</p>
        <p className="text-[10px] text-slate-500">
          F{gecko.generation} · {gecko.rarity}
        </p>
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={() => onSelect(gecko.id)}
        className="w-full p-2.5 rounded-xl border border-slate-200 bg-white hover:border-emerald-300 hover:bg-emerald-50/30 transition-colors flex items-center gap-2.5"
      >
        {content}
      </button>
    );
  }

  return (
    <div className="p-2.5 rounded-xl border border-slate-200 bg-white flex items-center gap-2.5">
      {content}
    </div>
  );
}

/**
 * Interactive 3-generation pedigree tree modal (Gecko -> Sire/Dam -> Grandparents)
 * derived safely from existing lineage metadata (sireId, damId, sireName, damName).
 */
export default function PedigreeModal({
  gecko,
  geckosById,
  theme,
  onClose,
  onSelectGecko
}: PedigreeModalProps) {
  const sire = gecko.sireId ? geckosById[gecko.sireId] || null : null;
  const dam = gecko.damId ? geckosById[gecko.damId] || null : null;

  const patGrandSire = sire?.sireId ? geckosById[sire.sireId] || null : null;
  const patGrandDam = sire?.damId ? geckosById[sire.damId] || null : null;
  const matGrandSire = dam?.sireId ? geckosById[dam.sireId] || null : null;
  const matGrandDam = dam?.damId ? geckosById[dam.damId] || null : null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        onClick={e => e.stopPropagation()}
        className="bg-white border border-slate-200 rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <GitBranch className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-bold text-slate-900">Silsilah Keluarga — {gecko.name}</h3>
              <p className="text-xs text-slate-500">
                Asal: {gecko.origin === 'hatched' ? 'Hasil Breeding' : gecko.origin === 'market' ? 'Market Breeder' : 'Starter Farm'} · Generasi F{gecko.generation}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 shrink-0"
            aria-label="Tutup silsilah"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Generation 0 (Subject) */}
        <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-3.5">
          <GeckoAvatar gecko={gecko} size="md" theme={theme} />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">Individu Utama</p>
            <p className="text-base font-bold text-slate-900 truncate">{gecko.name}</p>
            <p className="text-xs font-medium text-emerald-800 truncate">{gecko.displayMorph}</p>
            <p className="text-[11px] text-slate-600">
              {gecko.sex === 'male' ? 'Jantan' : 'Betina'} · F{gecko.generation} · {gecko.rarity}
            </p>
          </div>
        </div>

        {/* Parents */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-slate-700">Orang Tua (Indukan)</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <AncestorNode
              label="Sire (Jantan)"
              gecko={sire}
              fallbackName={gecko.sireName}
              theme={theme}
              onSelect={onSelectGecko}
            />
            <AncestorNode
              label="Dam (Betina)"
              gecko={dam}
              fallbackName={gecko.damName}
              theme={theme}
              onSelect={onSelectGecko}
            />
          </div>
        </div>

        {/* Grandparents */}
        {(sire || dam) && (
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-700">Kakek & Nenek</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-500">Garis Sire ({sire?.name || gecko.sireName || '-'})</p>
                <AncestorNode
                  label="Kakek (Sire)"
                  gecko={patGrandSire}
                  fallbackName={sire?.sireName}
                  theme={theme}
                  onSelect={onSelectGecko}
                />
                <AncestorNode
                  label="Nenek (Sire)"
                  gecko={patGrandDam}
                  fallbackName={sire?.damName}
                  theme={theme}
                  onSelect={onSelectGecko}
                />
              </div>
              <div className="space-y-2">
                <p className="text-[11px] font-medium text-slate-500">Garis Dam ({dam?.name || gecko.damName || '-'})</p>
                <AncestorNode
                  label="Kakek (Dam)"
                  gecko={matGrandSire}
                  fallbackName={dam?.sireName}
                  theme={theme}
                  onSelect={onSelectGecko}
                />
                <AncestorNode
                  label="Nenek (Dam)"
                  gecko={matGrandDam}
                  fallbackName={dam?.damName}
                  theme={theme}
                  onSelect={onSelectGecko}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
