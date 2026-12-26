import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, FlaskConical, Lock, Unlock, X, Pencil, Check, Search, Copy, GitBranch } from 'lucide-react';
import { formatDuration } from '../engine/timers';
import { LOCUS_MAP } from '../genetics/lociRegistry';
import { POLYGENIC_TRAITS } from '../genetics/polygenicEngine';
import { GameAction } from '../engine/gameReducer';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState, VirtualGecko, VirtualRarity } from '../types';
import GeckoAvatar from '../components/GeckoAvatar';
import PedigreeModal from '../components/PedigreeModal';

const RARITY_RANK: Record<VirtualRarity, number> = {
  Common: 1,
  Uncommon: 2,
  Rare: 3,
  Epic: 4,
  Legendary: 5,
  Mythic: 6
};

function buildGeneticSummaryText(g: VirtualGecko): string {
  const hets = g.knownToPlayer.confirmedHets.map(id => LOCUS_MAP[id]?.shortName || id);
  const posHets = g.unknownToPlayer.possibleHets.map(p => `${p.conditionalHetPct}% Pos Het ${LOCUS_MAP[p.geneId]?.shortName || p.geneId}`);
  const parts = [
    g.name,
    g.displayMorph,
    hets.length > 0 ? `100% Het ${hets.join(', ')}` : null,
    posHets.length > 0 ? posHets.join(', ') : null,
    `F${g.generation}`,
    g.sex === 'male' ? 'Jantan' : 'Betina',
    g.stage
  ].filter(Boolean);
  return parts.join(' · ');
}

interface GameCollectionPageProps {
  state: GameSaveState;
  nowMs: number;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
}

export default function GameCollectionPage({ state, nowMs, dispatch }: GameCollectionPageProps) {
  const [sexFilter, setSexFilter] = useState<'all' | 'male' | 'female'>('all');
  const [stageFilter, setStageFilter] = useState<'all' | 'adult' | 'young'>('all');
  const [hetOnly, setHetOnly] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'value' | 'rarity' | 'gen' | 'name'>('value');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [pedigreeId, setPedigreeId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');
  const [isRenaming, setIsRenaming] = useState(false);

  const theme = state.farm.activeDecorId === 'decor_desert' || state.farm.activeDecorId === 'decor_bioactive'
    ? state.farm.activeDecorId
    : 'default';

  const geckos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.values(state.geckos)
      .filter(g => (sexFilter === 'all' ? true : g.sex === sexFilter))
      .filter(g => (stageFilter === 'all' ? true : stageFilter === 'adult' ? g.stage === 'adult' : g.stage !== 'adult'))
      .filter(g => (hetOnly ? g.knownToPlayer.confirmedHets.length > 0 || g.unknownToPlayer.possibleHets.length > 0 : true))
      .filter(g => {
        if (!q) return true;
        const hetText = g.knownToPlayer.confirmedHets.map(id => LOCUS_MAP[id]?.name || id).join(' ').toLowerCase();
        return g.name.toLowerCase().includes(q) || g.displayMorph.toLowerCase().includes(q) || hetText.includes(q);
      })
      .sort((a, b) => {
        if (sortBy === 'rarity') return (RARITY_RANK[b.rarity] - RARITY_RANK[a.rarity]) || (b.estimatedValue - a.estimatedValue);
        if (sortBy === 'gen') return (b.generation - a.generation) || (b.estimatedValue - a.estimatedValue);
        if (sortBy === 'name') return a.name.localeCompare(b.name);
        return b.estimatedValue - a.estimatedValue;
      });
  }, [state.geckos, sexFilter, stageFilter, hetOnly, searchQuery, sortBy]);

  const selected = selectedId ? state.geckos[selectedId] || null : null;
  const pedigreeGecko = pedigreeId ? state.geckos[pedigreeId] || null : null;

  const openDetail = (g: VirtualGecko) => {
    setSelectedId(g.id);
    setEditingName(g.name);
    setIsRenaming(false);
    setCopiedId(null);
  };

  const handleCopyGenetics = async (g: VirtualGecko) => {
    const text = buildGeneticSummaryText(g);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(g.id);
    window.setTimeout(() => setCopiedId(prev => (prev === g.id ? null : prev)), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Search & Filter Toolbar */}
      <div className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder="Cari nama, morph, atau het..."
              className="w-full h-9 pl-9 pr-3 rounded-lg border border-slate-200 bg-white text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={e => setSortBy(e.target.value as 'value' | 'rarity' | 'gen' | 'name')}
              className="h-9 px-2.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700"
              aria-label="Urutkan koleksi"
            >
              <option value="value">Urut: Nilai Tertinggi</option>
              <option value="rarity">Urut: Rarity</option>
              <option value="gen">Urut: Generasi</option>
              <option value="name">Urut: Nama A–Z</option>
            </select>
            <button
              type="button"
              onClick={() => setHetOnly(prev => !prev)}
              className={`h-9 px-3 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                hetOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              Punya Het
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'male', 'female'] as const).map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setSexFilter(opt)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    sexFilter === opt ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt === 'all' ? 'Semua Sex' : opt === 'male' ? 'Jantan' : 'Betina'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['all', 'adult', 'young'] as const).map(opt => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setStageFilter(opt)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    stageFilter === opt ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt === 'all' ? 'Semua Umur' : opt === 'adult' ? 'Adult' : 'Hatchling/Juv'}
                </button>
              ))}
            </div>
          </div>

          <div className="text-xs text-slate-500 tabular-nums">
            Stok: Jangkrik {state.inventory.crickets_pack || 0} · Dubia {state.inventory.dubia_pack || 0} · Kalsium {state.inventory.calcium_d3 || 0} · Test Kit {state.inventory.genetic_test_kit || 0}
          </div>
        </div>
      </div>

      {/* Collection Grid */}
      {geckos.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
          Tidak ada gecko virtual yang cocok dengan filter ini.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {geckos.map(g => {
            const cooldownRemain = Math.max(0, g.breedCooldownUntilMs - nowMs);
            const growthRemain = g.stage !== 'adult' ? Math.max(0, g.adultAtMs - nowMs) : 0;

            return (
              <div
                key={g.id}
                className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-col gap-3 hover:border-slate-300 transition-colors"
              >
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => openDetail(g)}
                    className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 rounded-xl"
                  >
                    <GeckoAvatar gecko={g} size="lg" theme={theme} />
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        {g.sex === 'male' ? 'Jantan' : 'Betina'} · F{g.generation} · {g.rarity}
                      </span>
                      {g.locked && <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                    </div>

                    <button
                      type="button"
                      onClick={() => openDetail(g)}
                      className="text-left block w-full mt-0.5"
                    >
                      <h3 className="text-base font-bold text-slate-900 truncate hover:text-emerald-700 transition-colors">
                        {g.name}
                      </h3>
                      <p className="text-sm font-medium text-emerald-700 truncate">{g.displayMorph}</p>
                    </button>

                    <div className="text-xs text-slate-600 mt-1 leading-relaxed">
                      {g.knownToPlayer.confirmedHets.length > 0 && (
                        <span>
                          100% Het {g.knownToPlayer.confirmedHets.map(id => LOCUS_MAP[id]?.shortName || id).join(', ')}
                        </span>
                      )}
                      {g.knownToPlayer.confirmedHets.length > 0 && g.unknownToPlayer.possibleHets.length > 0 && ' · '}
                      {g.unknownToPlayer.possibleHets.length > 0 && (
                        <span className="text-slate-500">
                          {g.unknownToPlayer.possibleHets.length} lokus belum dites
                        </span>
                      )}
                      {g.knownToPlayer.confirmedHets.length === 0 && g.unknownToPlayer.possibleHets.length === 0 && (
                        <span className="text-slate-400">
                          {g.knownToPlayer.confirmedNonCarriers.length > 0 ? 'Non-Carrier terverifikasi' : 'Tidak ada het tercatat'}
                        </span>
                      )}
                    </div>

                    <div className="mt-1.5 text-xs text-slate-500 tabular-nums">
                      {g.stage === 'adult' ? 'Adult' : `${g.stage} (Adult dlm ${formatDuration(growthRemain)})`}
                      {cooldownRemain > 0 && ` · Istirahat ${formatDuration(cooldownRemain)}`}
                    </div>
                  </div>
                </div>

                {/* Condition bars (strictly non-genetic) */}
                <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100 text-[11px] tabular-nums">
                  <div>
                    <span className="text-slate-500">Hunger</span>
                    <div className="h-1 bg-slate-100 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-amber-500" style={{ width: `${g.care.hunger}%` }} />
                    </div>
                    <span className="font-semibold text-slate-700">{g.care.hunger}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Health</span>
                    <div className="h-1 bg-slate-100 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-emerald-600" style={{ width: `${g.care.health}%` }} />
                    </div>
                    <span className="font-semibold text-slate-700">{g.care.health}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Happy</span>
                    <div className="h-1 bg-slate-100 rounded-full mt-1 overflow-hidden">
                      <div className="h-full bg-sky-600" style={{ width: `${g.care.happiness}%` }} />
                    </div>
                    <span className="font-semibold text-slate-700">{g.care.happiness}%</span>
                  </div>
                </div>

                {g.warnings.length > 0 && (
                  <p className="text-xs text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{g.warnings.map(w => w.title).join(' · ')}</span>
                  </p>
                )}

                {/* Quick Actions */}
                <div className="flex flex-wrap items-center gap-2 pt-1 mt-auto">
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'CARE_GECKO', actionId: makeActionId('feed'), geckoId: g.id, itemId: 'crickets_pack' }, { sound: 'pop' })}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
                  >
                    Beri Pakan
                  </button>
                  <button
                    type="button"
                    onClick={() => openDetail(g)}
                    className="min-h-[38px] px-3 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                  >
                    Detail
                  </button>
                  <button
                    type="button"
                    onClick={() => dispatch({ type: 'TOGGLE_LOCK_GECKO', actionId: makeActionId('lock'), geckoId: g.id }, { silent: true })}
                    className="min-h-[38px] w-9 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-600 flex items-center justify-center transition-colors"
                    title={g.locked ? 'Buka kunci holdback' : 'Kunci sebagai holdback'}
                  >
                    {g.locked ? <Lock className="w-3.5 h-3.5 text-slate-900" /> : <Unlock className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detailed Gecko Modal (Shows 3-Layer Genetic Separation Clearly) */}
      {selected && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setSelectedId(null)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white rounded-2xl border border-slate-200 max-w-xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-4 min-w-0">
                <GeckoAvatar gecko={selected} size="xl" theme={theme} />
                <div className="min-w-0">
                  <p className="text-xs text-slate-500">
                    {selected.sex === 'male' ? 'Jantan' : 'Betina'} · {selected.stage} · F{selected.generation} · {selected.rarity}
                  </p>
                  {isRenaming ? (
                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="text"
                        value={editingName}
                        onChange={e => setEditingName(e.target.value)}
                        maxLength={24}
                        className="px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg w-40"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          await dispatch({ type: 'RENAME_GECKO', actionId: makeActionId('ren'), geckoId: selected.id, name: editingName });
                          setIsRenaming(false);
                        }}
                        className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 mt-0.5">
                      <h2 className="text-xl font-bold text-slate-900 truncate">{selected.name}</h2>
                      <button
                        type="button"
                        onClick={() => setIsRenaming(true)}
                        className="text-slate-400 hover:text-slate-700"
                        title="Ubah nama"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                  <p className="text-sm font-semibold text-emerald-700 mt-0.5">{selected.displayMorph}</p>
                  <p className="text-xs text-slate-500 tabular-nums mt-1">
                    Estimasi nilai jual: <strong className="text-slate-800">{selected.estimatedValue} Coin</strong>
                  </p>
                  {selected.sireName && selected.damName && (
                    <p className="text-xs text-slate-500 mt-0.5">
                      Indukan: {selected.sireName} × {selected.damName}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    <button
                      type="button"
                      onClick={() => handleCopyGenetics(selected)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors"
                    >
                      {copiedId === selected.id ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                      {copiedId === selected.id ? 'Tersalin!' : 'Salin Genetik'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPedigreeId(selected.id)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 inline-flex items-center gap-1 transition-colors"
                    >
                      <GitBranch className="w-3 h-3 text-emerald-700" />
                      Lihat Silsilah
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="w-9 h-9 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Genetic Layers */}
            <div className="border-t border-slate-100 pt-4 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">Profil Genetik Terpisah</h3>

              <div className="space-y-2 text-xs">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                  <p className="font-semibold text-slate-800">Diketahui Pemain (Visual & Terkonfirmasi)</p>
                  <p className="text-slate-600 mt-1">
                    Visual: {selected.knownToPlayer.visualLoci.length > 0
                      ? selected.knownToPlayer.visualLoci.map(id => LOCUS_MAP[id]?.name || id).join(', ')
                      : 'Tidak ada (Normal base)'}
                  </p>
                  <p className="text-slate-600 mt-0.5">
                    100% Het Terkonfirmasi: {selected.knownToPlayer.confirmedHets.length > 0
                      ? selected.knownToPlayer.confirmedHets.map(id => LOCUS_MAP[id]?.name || id).join(', ')
                      : 'Tidak ada'}
                  </p>
                  {selected.knownToPlayer.confirmedNonCarriers.length > 0 && (
                    <p className="text-emerald-700 mt-0.5">
                      Terverifikasi Non-Carrier: {selected.knownToPlayer.confirmedNonCarriers.map(id => LOCUS_MAP[id]?.name || id).join(', ')}
                    </p>
                  )}
                </div>

                {selected.unknownToPlayer.possibleHets.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div className="space-y-1">
                      <p className="font-semibold text-amber-900">Belum Diketahui / Belum Dites</p>
                      {selected.unknownToPlayer.possibleHets.map(p => (
                        <p key={p.geneId} className="text-amber-900/90">
                          {LOCUS_MAP[p.geneId]?.name || p.geneId}: {p.reason} — peluang statistik carrier {p.conditionalHetPct}%.
                        </p>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => dispatch({ type: 'USE_GENETIC_TEST', actionId: makeActionId('test'), geckoId: selected.id }, { sound: 'crystal' })}
                      className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shrink-0 flex items-center gap-1.5"
                    >
                      <FlaskConical className="w-3.5 h-3.5" />
                      Test Kit ({state.inventory.genetic_test_kit || 0})
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Polygenic Quantitative Scores (strictly genetic) */}
            <div className="border-t border-slate-100 pt-4 space-y-2.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">Nilai Polygenic / Line-Bred</h3>
                <span className="text-[11px] text-slate-500">Diwariskan antargenerasi · tidak berubah oleh pakan</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {POLYGENIC_TRAITS.map(t => (
                  <div key={t.key} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">{t.label}</span>
                      <span className="font-bold text-slate-900 tabular-nums">{selected.polygenic[t.key]}</span>
                    </div>
                    <div className="h-1 bg-slate-200 rounded-full mt-1.5 overflow-hidden">
                      <div className="h-full bg-emerald-600" style={{ width: `${selected.polygenic[t.key]}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selected.warnings.length > 0 && (
              <div className="border border-amber-200 bg-amber-50 rounded-xl p-3 space-y-1 text-xs text-amber-900">
                <p className="font-semibold flex items-center gap-1.5">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> Catatan Risiko Kesehatan / Etika
                </p>
                {selected.warnings.map(w => (
                  <p key={w.code}>{w.title}: {w.description}</p>
                ))}
              </div>
            )}

            {/* Care & Management Buttons */}
            <div className="border-t border-slate-100 pt-4 flex flex-wrap gap-2">
              <Link
                to={`/game?pet=${encodeURIComponent(selected.id)}`}
                className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center"
              >
                Rawat di Kandang
              </Link>
              <button
                type="button"
                onClick={() => dispatch({ type: 'CARE_GECKO', actionId: makeActionId('c1'), geckoId: selected.id, itemId: 'crickets_pack' }, { sound: 'pop' })}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Jangkrik ({state.inventory.crickets_pack || 0})
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'CARE_GECKO', actionId: makeActionId('c2'), geckoId: selected.id, itemId: 'dubia_pack' }, { sound: 'pop' })}
                className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
              >
                Dubia ({state.inventory.dubia_pack || 0})
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'CARE_GECKO', actionId: makeActionId('c3'), geckoId: selected.id, itemId: 'calcium_d3' }, { sound: 'pop' })}
                className="px-3.5 py-2 rounded-lg border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-semibold"
              >
                Kalsium+D3 ({state.inventory.calcium_d3 || 0})
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'CARE_GECKO', actionId: makeActionId('c4'), geckoId: selected.id, itemId: 'free_clean' }, { sound: 'soft' })}
                className="px-3.5 py-2 rounded-lg border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold"
              >
                Bersihkan Kandang
              </button>
              <button
                type="button"
                disabled={selected.locked}
                onClick={async () => {
                  const res = await dispatch({ type: 'SELL_GECKO', actionId: makeActionId('sell'), geckoId: selected.id }, { sound: 'chime' });
                  if (res?.ok) setSelectedId(null);
                }}
                className={`ml-auto px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  selected.locked
                    ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    : 'bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200'
                }`}
              >
                {selected.locked ? 'Terkunci' : `Jual (+${selected.estimatedValue} Coin)`}
              </button>
            </div>
          </div>
        </div>
      )}

      {pedigreeGecko && (
        <PedigreeModal
          gecko={pedigreeGecko}
          geckosById={state.geckos}
          theme={theme}
          onClose={() => setPedigreeId(null)}
          onSelectGecko={nextId => {
            setPedigreeId(nextId);
            setSelectedId(nextId);
          }}
        />
      )}
    </div>
  );
}
