import { useEffect, useState } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, AlertTriangle, HelpCircle, Check, Egg } from 'lucide-react';
import { ECONOMY_CONFIG } from '../constants/economyConfig';
import { LOCUS_MAP } from '../genetics/lociRegistry';
import { VirtualClutch, VirtualRarity } from '../types';
import GeckoAvatar from './GeckoAvatar';

interface EggHatchModalProps {
  clutch: VirtualClutch | null;
  freeRackSlots: number;
  decorId: string;
  isConfirming: boolean;
  onConfirm: (clutchId: string, selectedEggId: string) => Promise<void>;
  onClose: () => void;
}

const RARITY_TEXT_CLASS: Record<VirtualRarity, string> = {
  Common: 'text-slate-600',
  Uncommon: 'text-emerald-700',
  Rare: 'text-sky-700',
  Epic: 'text-violet-700',
  Legendary: 'text-amber-700',
  Mythic: 'text-rose-700'
};

export default function EggHatchModal({
  clutch,
  freeRackSlots,
  decorId,
  isConfirming,
  onConfirm,
  onClose
}: EggHatchModalProps) {
  const reduceMotion = useReducedMotion();
  const theme = decorId === 'decor_desert' || decorId === 'decor_bioactive' ? decorId : 'default';
  const [phase, setPhase] = useState<'cracking' | 'revealed'>('revealed');
  const [selectedEggId, setSelectedEggId] = useState<string>('');

  // Run crisp synchronized hatching reveal animation once when opening a clutch
  useEffect(() => {
    if (!clutch) {
      setSelectedEggId('');
      return;
    }
    setSelectedEggId('');
    if (reduceMotion) {
      setPhase('revealed');
      return;
    }
    setPhase('cracking');
    const timer = window.setTimeout(() => {
      setPhase('revealed');
    }, 1050);
    return () => window.clearTimeout(timer);
  }, [clutch?.id, reduceMotion]);

  const eggs = clutch ? clutch.eggs.filter(e => Boolean(e.pendingGecko)) : [];
  const hasRackSpace = freeRackSlots >= 1;
  const canConfirm = Boolean(clutch && selectedEggId && hasRackSpace && !isConfirming && phase === 'revealed');

  return (
    <AnimatePresence>
      {clutch && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-sm"
          onClick={isConfirming ? undefined : onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-emerald-700">
                  Hasil Penetasan · {clutch.sireName} × {clutch.damName}
                </p>
                <h2 className="text-lg sm:text-xl font-bold text-slate-900 mt-0.5">
                  {phase === 'cracking'
                    ? 'Kedua Telur Sedang Menetas...'
                    : 'Pilih 1 Hatchling untuk Disimpan'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Setiap pairing menetaskan 2 telur, dan Anda menyimpan 1 ekor ke koleksi. Telur ke-2 otomatis dilepas / dijual adopsi (+{ECONOMY_CONFIG.adoptionReleaseCoins} Coin, +{ECONOMY_CONFIG.adoptionReleaseXp} XP). Pilihan bersifat permanen.
                </p>
              </div>
              <button
                type="button"
                disabled={isConfirming}
                onClick={onClose}
                className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 disabled:opacity-40 shrink-0"
                aria-label="Tutup sementara"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Dual Eggs Reveal Grid */}
            {phase === 'cracking' ? (
              <div className="grid grid-cols-2 gap-4 py-8">
                {eggs.map((egg, idx) => (
                  <div
                    key={egg.eggId}
                    className="flex flex-col items-center justify-center gap-3 p-6 rounded-2xl bg-slate-50 border border-slate-200"
                  >
                    <motion.div
                      animate={{ rotate: [-8, 8, -10, 10, -5, 5, 0], scale: [1, 1.06, 1] }}
                      transition={{ duration: 0.9, ease: 'easeInOut' }}
                      className="w-20 h-24 rounded-full bg-amber-50 border-2 border-amber-300 flex items-center justify-center text-amber-600"
                    >
                      <Egg className="w-10 h-10" />
                    </motion.div>
                    <span className="text-xs font-bold text-slate-700 tabular-nums">
                      Telur #{idx + 1}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {eggs.map((egg, idx) => {
                  const g = egg.pendingGecko!;
                  const isSelected = selectedEggId === egg.eggId;

                  return (
                    <motion.button
                      key={egg.eggId}
                      type="button"
                      initial={reduceMotion ? false : { opacity: 0, y: 12, scale: 0.97 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      transition={{ duration: 0.28, delay: idx * 0.08, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => setSelectedEggId(egg.eggId)}
                      disabled={isConfirming}
                      aria-pressed={isSelected}
                      className={`text-left border-2 rounded-2xl p-4 space-y-3 transition-colors flex flex-col ${
                        isSelected
                          ? 'border-emerald-600 bg-emerald-50/40'
                          : 'border-slate-200 bg-slate-50/40 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span className="text-xs font-bold text-slate-500 tabular-nums">
                          Telur #{idx + 1}
                        </span>
                        <span
                          className={`text-xs font-bold flex items-center gap-1 ${
                            isSelected ? 'text-emerald-700' : 'text-slate-400'
                          }`}
                        >
                          {isSelected ? (
                            <>
                              <Check className="w-3.5 h-3.5" /> Dipilih
                            </>
                          ) : selectedEggId && eggs.length > 1 ? (
                            `Lepas Adopsi (+${ECONOMY_CONFIG.adoptionReleaseCoins} Coin, +${ECONOMY_CONFIG.adoptionReleaseXp} XP)`
                          ) : (
                            'Klik untuk pilih'
                          )}
                        </span>
                      </div>

                      <div className="flex items-center gap-3 w-full">
                        <GeckoAvatar gecko={g} size="lg" theme={theme} />
                        <div className="min-w-0 flex-1">
                          <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
                            <span>{g.sex === 'male' ? 'Jantan' : 'Betina'}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">F{g.generation}</span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 leading-snug mt-0.5">
                            {g.displayMorph}
                          </h3>
                          <p className={`text-xs font-bold mt-0.5 ${RARITY_TEXT_CLASS[g.rarity]}`}>
                            {g.rarity}
                          </p>
                          <p className="text-xs text-slate-500 tabular-nums mt-1">
                            Estimasi nilai: {g.estimatedValue} Coin
                          </p>
                        </div>
                      </div>

                      {/* Layer 2: Known Genetics (NEVER leaks actual hidden alleles!) */}
                      <div className="text-xs space-y-1 pt-2.5 border-t border-slate-200/70 w-full">
                        <p className="font-semibold text-slate-700">Genetik Diketahui:</p>
                        <p className="text-slate-600 leading-relaxed">
                          {g.knownToPlayer.visualLoci.length > 0
                            ? `Visual: ${g.knownToPlayer.visualLoci.map(id => LOCUS_MAP[id]?.shortName || id).join(', ')}`
                            : 'Visual: Normal base'}
                        </p>
                        <p className="text-slate-600 leading-relaxed">
                          {g.knownToPlayer.confirmedHets.length > 0
                            ? `100% Het ${g.knownToPlayer.confirmedHets.map(id => LOCUS_MAP[id]?.shortName || id).join(', ')}`
                            : g.knownToPlayer.confirmedNonCarriers.length > 0
                              ? `Terverifikasi non-carrier: ${g.knownToPlayer.confirmedNonCarriers.map(id => LOCUS_MAP[id]?.shortName || id).join(', ')}`
                              : 'Tidak ada het terkonfirmasi.'}
                        </p>
                      </div>

                      {/* Layer 3: Pedigree Uncertainty (Possible Het only) */}
                      {g.unknownToPlayer.possibleHets.length > 0 && (
                        <div className="text-xs text-slate-600 flex items-start gap-1.5 w-full">
                          <HelpCircle className="w-3.5 h-3.5 mt-0.5 text-slate-400 shrink-0" />
                          <span>
                            Belum dites:{' '}
                            {g.unknownToPlayer.possibleHets
                              .map(p => `${LOCUS_MAP[p.geneId]?.shortName || p.geneId} (${p.conditionalHetPct}% Poss. Het)`)
                              .join(', ')}
                            .
                          </span>
                        </div>
                      )}

                      {g.warnings.length > 0 && (
                        <div className="text-xs text-amber-800 flex items-start gap-1.5 w-full">
                          <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                          <span>{g.warnings.map(w => w.title).join(' · ')}</span>
                        </div>
                      )}
                    </motion.button>
                  );
                })}
              </div>
            )}

            {/* Capacity Warning & Irreversible Notice */}
            {phase === 'revealed' && !hasRackSpace && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>
                  Slot koleksi penuh (0 slot kosong). Jual 1 gecko atau upgrade rack sebelum mengonfirmasi pilihan. Hasil kedua telur tetap tersimpan aman dan tidak akan berubah.
                </span>
              </div>
            )}

            {/* Footer Controls */}
            <div className="pt-3 border-t border-slate-100 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-3">
              <p className="text-xs text-slate-500">
                {selectedEggId
                  ? eggs.length > 1
                    ? `Hatchling yang tidak dipilih akan dilepas / dijual adopsi (+${ECONOMY_CONFIG.adoptionReleaseCoins} Coin, +${ECONOMY_CONFIG.adoptionReleaseXp} XP).`
                    : 'Pilihan bersifat permanen.'
                  : 'Tutup sementara aman — hasil kedua telur tidak akan diacak ulang.'}
              </p>

              <div className="flex items-center gap-2 justify-end">
                <button
                  type="button"
                  disabled={isConfirming}
                  onClick={onClose}
                  className="px-4 py-2.5 min-h-[44px] rounded-xl border border-slate-200 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 whitespace-nowrap"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  disabled={!canConfirm}
                  onClick={() => clutch && selectedEggId && onConfirm(clutch.id, selectedEggId)}
                  className={`px-5 py-2.5 min-h-[44px] rounded-xl text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                    canConfirm
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                  }`}
                >
                  {isConfirming ? 'Menyimpan...' : 'Konfirmasi Pilihan'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
