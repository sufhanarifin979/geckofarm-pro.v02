import { useMemo, useState } from 'react';
import { BookOpen, CheckCircle2, ChevronLeft, ChevronRight, Lock, X } from 'lucide-react';
import { ECONOMY_CONFIG } from '../constants/economyConfig';
import {
  computeDexCategoryProgress,
  computeDexOwnedCounts,
  DexCardStatus,
  resolveDexCardStatus
} from '../engine/dexHelpers';
import { DexCatalogItem, getGeckoDexCatalog } from '../genetics/morphCatalogAdapter';
import { GameSaveState, VirtualRarity } from '../types';
import DexCardIllustration from '../components/DexCardIllustration';

interface GameDexPageProps {
  state: GameSaveState;
}

type StatusFilter = 'all' | DexCardStatus;

const CARDS_PER_PAGE = 6;

const RARITY_ACCENT_BORDER: Record<VirtualRarity, string> = {
  Common: 'border-slate-200 hover:border-slate-300',
  Uncommon: 'border-emerald-200 hover:border-emerald-300',
  Rare: 'border-sky-200 hover:border-sky-300',
  Epic: 'border-violet-200 hover:border-violet-300',
  Legendary: 'border-amber-300 hover:border-amber-400',
  Mythic: 'border-rose-300 hover:border-rose-400'
};

const RARITY_TEXT_COLOR: Record<VirtualRarity, string> = {
  Common: 'text-slate-600',
  Uncommon: 'text-emerald-700',
  Rare: 'text-sky-700',
  Epic: 'text-violet-700',
  Legendary: 'text-amber-700',
  Mythic: 'text-rose-700'
};

function formatDateId(ms?: number): string {
  if (!ms) return '-';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    }).format(new Date(ms));
  } catch {
    return '-';
  }
}

export default function GameDexPage({ state }: GameDexPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [selectedItem, setSelectedItem] = useState<DexCatalogItem | null>(null);

  const catalog = useMemo(() => getGeckoDexCatalog(), []);
  const indexedCatalog = useMemo(
    () => catalog.map((item, index) => ({ item, cardNumber: index + 1 })),
    [catalog]
  );

  const categories = useMemo(
    () => ['all', ...Array.from(new Set(catalog.map(c => c.category)))],
    [catalog]
  );

  const ownedCounts = useMemo(() => computeDexOwnedCounts(state.geckos), [state.geckos]);
  const categoryProgress = useMemo(
    () => computeDexCategoryProgress(state, catalog),
    [state, catalog]
  );

  const totals = useMemo(() => {
    let discovered = 0;
    let ownedUnique = 0;
    for (const item of catalog) {
      const st = resolveDexCardStatus(state, item.slug, ownedCounts);
      if (st.isDiscovered) discovered += 1;
      if (st.ownedCount > 0) ownedUnique += 1;
    }
    const completedCategoriesCount = Object.values(categoryProgress).filter(c => c.completed).length;
    const totalCategoriesCount = Object.keys(categoryProgress).length;
    const pct = catalog.length > 0 ? Math.round((discovered / catalog.length) * 100) : 0;
    return { discovered, ownedUnique, completedCategoriesCount, totalCategoriesCount, pct };
  }, [catalog, state, ownedCounts, categoryProgress]);

  const filteredCards = useMemo(() => {
    return indexedCatalog.filter(({ item }) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) return false;
      if (statusFilter !== 'all') {
        const st = resolveDexCardStatus(state, item.slug, ownedCounts);
        if (st.status !== statusFilter) return false;
      }
      return true;
    });
  }, [indexedCatalog, selectedCategory, statusFilter, state, ownedCounts]);

  const totalPages = Math.max(1, Math.ceil(filteredCards.length / CARDS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);
  const pageCards = useMemo(() => {
    const start = (safePage - 1) * CARDS_PER_PAGE;
    return filteredCards.slice(start, start + CARDS_PER_PAGE);
  }, [filteredCards, safePage]);

  const activeCategorySummary = selectedCategory !== 'all' ? categoryProgress[selectedCategory] : null;
  const activeCategoryReward = selectedCategory !== 'all'
    ? ECONOMY_CONFIG.dexCategoryCompletionRewards[selectedCategory]
    : null;

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    setCurrentPage(1);
  };

  const handleStatusFilterChange = (next: StatusFilter) => {
    setStatusFilter(next);
    setCurrentPage(1);
  };

  const selectedStatus = selectedItem
    ? resolveDexCardStatus(state, selectedItem.slug, ownedCounts)
    : null;
  const selectedEntry = selectedItem ? state.dex[selectedItem.slug] : undefined;

  return (
    <div className="space-y-4">
      {/* Compact Binder Progress Header */}
      <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="space-y-0.5 min-w-0">
          <div className="flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-amber-700 shrink-0" />
            <h2 className="text-lg font-bold text-slate-900">Gecko Dex</h2>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-slate-600 tabular-nums">
            <span>Ditemukan: <strong className="text-slate-900">{totals.discovered}/{catalog.length}</strong></span>
            <span className="text-slate-300">·</span>
            <span>Dimiliki: <strong className="text-emerald-700">{totals.ownedUnique} morph</strong></span>
            <span className="text-slate-300">·</span>
            <span>Bab selesai: <strong className="text-slate-900">{totals.completedCategoriesCount}/{totals.totalCategoriesCount}</strong></span>
          </div>
        </div>

        <div className="w-full lg:w-60 space-y-1 shrink-0">
          <div className="flex justify-between text-xs font-semibold text-slate-700 tabular-nums">
            <span>Progres Binder</span>
            <span>{totals.pct}%</span>
          </div>
          <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-emerald-600 transition-all duration-500"
              style={{ width: `${totals.pct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Compact Category Tabs & Status Filter */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto max-w-full">
          {categories.map(cat => {
            const summary = cat === 'all' ? null : categoryProgress[cat];
            const isActive = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => handleCategoryChange(cat)}
                className={`px-2.5 py-1.5 min-h-[38px] text-xs font-semibold rounded-lg whitespace-nowrap transition-colors flex items-center gap-1.5 tabular-nums ${
                  isActive
                    ? 'bg-white text-slate-900 border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent'
                }`}
              >
                <span>{cat === 'all' ? 'Semua' : cat}</span>
                {summary && (
                  <span className={summary.completed ? 'text-emerald-700' : 'text-slate-500'}>
                    {summary.discovered}/{summary.total}
                  </span>
                )}
                {summary?.completed && (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: 'all', label: 'Semua Status' },
              { id: 'undiscovered', label: 'Belum Ditemukan' },
              { id: 'discovered', label: 'Ditemukan' },
              { id: 'owned', label: 'Dimiliki' }
            ] as { id: StatusFilter; label: string }[]).map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleStatusFilterChange(opt.id)}
                className={`px-2.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg border transition-colors ${
                  statusFilter === opt.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {activeCategorySummary && activeCategoryReward && (
            <div className="text-xs text-slate-600 tabular-nums">
              <span>{activeCategorySummary.category}: </span>
              <strong className="text-slate-900">
                {activeCategorySummary.discovered}/{activeCategorySummary.total}
              </strong>
              <span className="text-slate-300 mx-1.5">·</span>
              {activeCategorySummary.rewardClaimed ? (
                <span className="font-semibold text-emerald-700">Hadiah diklaim</span>
              ) : (
                <span>+{activeCategoryReward.coins} Coin, +{activeCategoryReward.xp} XP</span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Binder Album Spread */}
      <section
        className="relative bg-stone-100 border-2 border-stone-300 rounded-2xl sm:rounded-3xl p-3 sm:p-5"
        aria-label="Halaman binder Gecko Dex"
      >
        <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-stone-200/90 text-xs font-semibold text-stone-600 tabular-nums">
          <span>
            {selectedCategory === 'all' ? 'Album Lengkap' : `Bab ${selectedCategory}`}
          </span>
          <span>
            Halaman {safePage} / {totalPages}
          </span>
        </div>

        {/* Center Binder Spine Seam on Desktop */}
        <div
          aria-hidden="true"
          className="hidden lg:flex flex-col justify-evenly items-center pointer-events-none absolute top-14 bottom-20 left-1/2 -translate-x-1/2 w-5 z-0 opacity-45"
        >
          <span className="w-3 h-1 rounded-full bg-stone-400" />
          <span className="w-3 h-1 rounded-full bg-stone-400" />
          <span className="w-3 h-1 rounded-full bg-stone-400" />
          <span className="w-3 h-1 rounded-full bg-stone-400" />
        </div>

        {pageCards.length === 0 ? (
          <div className="py-14 text-center bg-white/80 rounded-2xl border border-dashed border-stone-300">
            <p className="text-sm font-semibold text-slate-700">Tidak ada kartu pada filter ini.</p>
            <p className="text-xs text-slate-500 mt-1">
              Ubah filter kategori atau status untuk melihat slot kartu lainnya.
            </p>
          </div>
        ) : (
          <div className="relative z-10 grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3.5 lg:gap-4">
            {pageCards.map(({ item, cardNumber }) => {
              const cardState = resolveDexCardStatus(state, item.slug, ownedCounts);
              const isUndiscovered = cardState.status === 'undiscovered';
              const isOwned = cardState.status === 'owned';

              const cardBorderClass = isUndiscovered
                ? 'border-slate-200/90 bg-slate-50/95'
                : `bg-white ${RARITY_ACCENT_BORDER[item.rarity]}`;

              const formattedNo = `No. ${String(cardNumber).padStart(3, '0')}`;

              return (
                <button
                  key={item.slug}
                  type="button"
                  disabled={isUndiscovered}
                  onClick={() => !isUndiscovered && setSelectedItem(item)}
                  className={`group h-full text-left rounded-xl sm:rounded-2xl border-2 p-2 sm:p-3 flex flex-col gap-2 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${cardBorderClass} ${
                    isUndiscovered ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  {/* Card Top Row */}
                  <div className="flex items-center justify-between gap-1.5 text-[11px] font-semibold tabular-nums">
                    <span className={isUndiscovered ? 'text-slate-400' : 'text-slate-500'}>
                      {formattedNo}
                    </span>
                    {isUndiscovered ? (
                      <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <span className={isOwned ? 'text-emerald-700' : 'text-amber-700'}>
                        {isOwned ? 'Dimiliki' : 'Ditemukan'}
                      </span>
                    )}
                  </div>

                  {/* Focal Illustration Window */}
                  <DexCardIllustration
                    slug={item.slug}
                    name={item.name}
                    status={cardState.status}
                    poseIndex={cardNumber}
                  />

                  {/* Card Name & Metadata */}
                  <div className="space-y-0.5 flex-1 min-w-0">
                    <h3
                      className={`text-sm sm:text-[15px] font-bold leading-snug truncate ${
                        isUndiscovered ? 'text-slate-400 tracking-wider' : 'text-slate-900'
                      }`}
                    >
                      {isUndiscovered ? '???' : item.name}
                    </h3>

                    {isUndiscovered ? (
                      <p className="text-[11px] text-slate-400">Belum ditemukan</p>
                    ) : (
                      <p className="text-[11px] text-slate-500 leading-snug truncate">
                        <span className={`font-semibold ${RARITY_TEXT_COLOR[item.rarity]}`}>
                          {item.rarity}
                        </span>
                        <span className="mx-1 text-slate-300">·</span>
                        <span>{item.category}</span>
                      </p>
                    )}
                  </div>

                  {/* Footer Counts */}
                  <div className="pt-1.5 border-t border-slate-100 text-[11px] tabular-nums flex items-center justify-between gap-1 text-slate-600">
                    {isUndiscovered ? (
                      <span className="text-slate-400">Target koleksi</span>
                    ) : (
                      <>
                        <span>
                          Dimiliki: <strong className={isOwned ? 'text-emerald-700' : 'text-slate-700'}>{cardState.ownedCount}</strong>
                        </span>
                        <span className="text-slate-500">
                          Pernah: {cardState.everOwnedCount}×
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}

        {/* Binder Pagination Controls */}
        <div className="mt-4 pt-3 border-t border-stone-200/90 flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-stone-300 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Sebelumnya</span>
          </button>

          <div className="text-xs sm:text-sm font-semibold text-stone-700 tabular-nums">
            Page {safePage}/{totalPages}
          </div>

          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            className="min-h-[42px] px-3.5 rounded-xl bg-white border border-stone-300 text-xs sm:text-sm font-semibold text-slate-800 hover:bg-stone-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-1 transition-colors"
          >
            <span>Berikutnya</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </section>

      {/* Unlocked Card Detail Modal */}
      {selectedItem && selectedStatus && selectedStatus.status !== 'undiscovered' && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4"
          onClick={() => setSelectedItem(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Detail kartu ${selectedItem.name}`}
        >
          <div
            className="w-full max-w-md bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 space-y-4"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-slate-500">
                  <span className={RARITY_TEXT_COLOR[selectedItem.rarity]}>{selectedItem.rarity}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{selectedItem.category}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span>{selectedStatus.status === 'owned' ? 'Dimiliki' : 'Ditemukan'}</span>
                </p>
                <h3 className="text-xl font-bold text-slate-900 mt-0.5">{selectedItem.name}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedItem(null)}
                className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 shrink-0"
                aria-label="Tutup detail"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <DexCardIllustration
              slug={selectedItem.slug}
              name={selectedItem.name}
              status={selectedStatus.status}
              poseIndex={0}
              className="aspect-[16/10]"
            />

            <p className="text-sm text-slate-600 leading-relaxed">
              {selectedItem.description}
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3">
                <span className="text-slate-500 block">Dimiliki saat ini</span>
                <span className="text-base font-bold text-slate-900">{selectedStatus.ownedCount}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3">
                <span className="text-slate-500 block">Pernah dimiliki</span>
                <span className="text-base font-bold text-slate-900">{selectedStatus.everOwnedCount}×</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3">
                <span className="text-slate-500 block">Pewarisan</span>
                <span className="font-semibold text-slate-800">{selectedItem.inheritanceLabel}</span>
              </div>
              <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3">
                <span className="text-slate-500 block">Skor polygenic terbaik</span>
                <span className="font-semibold text-slate-800">{selectedEntry?.bestPolygenicScore ?? 0}</span>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 tabular-nums">
              <span>Ditemukan: {formatDateId(selectedEntry?.firstHatchedAtMs)}</span>
              {selectedEntry?.firstDiscoveryClaimed && (
                <span className="font-medium text-emerald-700">Hadiah penemuan sudah diterima</span>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
