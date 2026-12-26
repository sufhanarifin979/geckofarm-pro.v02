import { useState } from 'react';
import { ChevronLeft, ChevronRight, List, X } from 'lucide-react';
import { VirtualGecko } from '../types';
import GeckoAvatar from './GeckoAvatar';

interface GeckoPetSelectorProps {
  geckos: VirtualGecko[];
  activeGecko: VirtualGecko;
  theme: 'default' | 'decor_desert' | 'decor_bioactive';
  onSelect: (geckoId: string) => void;
}

export default function GeckoPetSelector({
  geckos,
  activeGecko,
  theme,
  onSelect
}: GeckoPetSelectorProps) {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentIdx = Math.max(0, geckos.findIndex(g => g.id === activeGecko.id));
  const hasMultiple = geckos.length > 1;

  const handlePrev = () => {
    if (!hasMultiple) return;
    const prevIdx = (currentIdx - 1 + geckos.length) % geckos.length;
    onSelect(geckos[prevIdx].id);
  };

  const handleNext = () => {
    if (!hasMultiple) return;
    const nextIdx = (currentIdx + 1) % geckos.length;
    onSelect(geckos[nextIdx].id);
  };

  return (
    <div className="space-y-3">
      {/* Compact Active Gecko Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>{activeGecko.sex === 'male' ? 'Jantan' : 'Betina'}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">{activeGecko.stage}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">F{activeGecko.generation}</span>
          </div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-900 truncate leading-tight">
            {activeGecko.name}
          </h2>
          <p className="text-xs sm:text-sm font-medium text-emerald-700 truncate">
            {activeGecko.displayMorph}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handlePrev}
            disabled={!hasMultiple}
            aria-label="Gecko sebelumnya"
            className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={!hasMultiple}
            aria-label="Gecko berikutnya"
            className="w-11 h-11 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="h-11 px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <List className="w-4 h-4 shrink-0" />
            <span>Pilih ({geckos.length})</span>
          </button>
        </div>
      </div>

      {/* Collection Switcher Drawer / Sheet */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/55 backdrop-blur-sm sm:p-4"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-2xl border border-slate-200 max-h-[80vh] flex flex-col overflow-hidden"
          >
            <div className="sm:hidden w-10 h-1.5 bg-slate-300 rounded-full mx-auto mt-3" aria-hidden="true" />
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">Pilih Gecko untuk Kandang</h3>
                <p className="text-xs text-slate-500 tabular-nums">{geckos.length} gecko virtual tersedia</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Tutup daftar gecko"
                className="w-10 h-10 rounded-xl border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 overflow-y-auto divide-y divide-slate-100">
              {geckos.map(g => {
                const isSelected = g.id === activeGecko.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      onSelect(g.id);
                      setDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 p-3 rounded-xl text-left transition-colors ${
                      isSelected ? 'bg-emerald-50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <GeckoAvatar gecko={g} size="sm" theme={theme} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{g.name}</p>
                        {isSelected && (
                          <span className="text-xs font-semibold text-emerald-700 shrink-0">Aktif</span>
                        )}
                      </div>
                      <p className="text-xs font-medium text-emerald-700 truncate">{g.displayMorph}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                        {g.sex === 'male' ? 'Jantan' : 'Betina'} · {g.stage} · F{g.generation}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
