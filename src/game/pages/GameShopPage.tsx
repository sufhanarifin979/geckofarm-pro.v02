import { useState } from 'react';
import {
  AlertTriangle,
  ArrowUpCircle,
  Bug,
  Coins,
  FlaskConical,
  Flame,
  Lock,
  Palette,
  RefreshCw,
  ShieldPlus,
  Store,
  Zap,
  X
} from 'lucide-react';
import { ECONOMY_CONFIG, getMarketRefreshCost } from '../constants/economyConfig';
import { FARM_UPGRADES, SHOP_ITEMS } from '../constants/shopItems';
import {
  GameAction,
  getRackUpgradeRequiredLevel,
  getUpgradeCost,
  getUpgradeLevel
} from '../engine/gameReducer';
import { formatDuration } from '../engine/timers';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState, ShopItemDefinition } from '../types';
import GeckoAvatar from '../components/GeckoAvatar';

type ShopCategoryTab =
  | 'food'
  | 'supplement'
  | 'booster'
  | 'genetics'
  | 'energy'
  | 'decor'
  | 'upgrade'
  | 'market';

interface GameShopPageProps {
  state: GameSaveState;
  nowMs: number;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
}

interface PendingPurchase {
  title: string;
  subtitle: string;
  cost: number;
  effectText?: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

const SHOP_TABS: { key: ShopCategoryTab; label: string }[] = [
  { key: 'food', label: 'Feeder' },
  { key: 'supplement', label: 'Supplement' },
  { key: 'booster', label: 'Incubation Booster' },
  { key: 'genetics', label: 'Genetic Test Kit' },
  { key: 'energy', label: 'Energy' },
  { key: 'decor', label: 'Decoration' },
  { key: 'upgrade', label: 'Upgrade' },
  { key: 'market', label: 'Market' }
];

function ItemVisual({ item }: { item: ShopItemDefinition }) {
  if (item.category === 'food') {
    const isDubia = item.id === 'dubia_pack';
    return (
      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${isDubia ? 'bg-amber-50 border-amber-200 text-amber-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
        <Bug className="w-7 h-7" />
      </div>
    );
  }
  if (item.category === 'supplement') {
    return (
      <div className="w-14 h-14 rounded-2xl border bg-sky-50 border-sky-200 text-sky-700 flex items-center justify-center shrink-0">
        <ShieldPlus className="w-7 h-7" />
      </div>
    );
  }
  if (item.category === 'booster') {
    const tone =
      item.id === 'booster_super'
        ? 'bg-rose-50 border-rose-200 text-rose-700'
        : item.id === 'booster_l'
          ? 'bg-orange-50 border-orange-200 text-orange-700'
          : item.id === 'booster_m'
            ? 'bg-amber-50 border-amber-200 text-amber-700'
            : 'bg-slate-100 border-slate-200 text-slate-700';
    return (
      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${tone}`}>
        <Flame className="w-7 h-7" />
      </div>
    );
  }
  if (item.category === 'genetics') {
    return (
      <div className="w-14 h-14 rounded-2xl border bg-violet-50 border-violet-200 text-violet-700 flex items-center justify-center shrink-0">
        <FlaskConical className="w-7 h-7" />
      </div>
    );
  }
  if (item.category === 'energy') {
    return (
      <div className="w-14 h-14 rounded-2xl border bg-emerald-50 border-emerald-200 text-emerald-700 flex items-center justify-center shrink-0">
        <Zap className="w-7 h-7" />
      </div>
    );
  }
  if (item.id === 'decor_desert') {
    return (
      <div
        className="w-14 h-14 rounded-2xl border border-amber-300 shrink-0 flex items-end justify-center overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #f6e7c8 0%, #e0b878 65%, #b88142 100%)' }}
        aria-hidden="true"
      >
        <div className="w-9 h-4 rounded-t-full bg-amber-900/25 mb-1" />
      </div>
    );
  }
  if (item.id === 'decor_bioactive') {
    return (
      <div
        className="w-14 h-14 rounded-2xl border border-emerald-300 shrink-0 flex items-end justify-center overflow-hidden"
        style={{ background: 'linear-gradient(180deg, #dcefdc 0%, #86b47e 65%, #4d6b47 100%)' }}
        aria-hidden="true"
      >
        <div className="w-10 h-3 rounded-t-full bg-amber-950/35 mb-1" />
      </div>
    );
  }
  return (
    <div className="w-14 h-14 rounded-2xl border bg-slate-100 border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
      <Palette className="w-7 h-7" />
    </div>
  );
}

export default function GameShopPage({ state, nowMs, dispatch }: GameShopPageProps) {
  const [tab, setTab] = useState<ShopCategoryTab>('food');
  const [pendingPurchase, setPendingPurchase] = useState<PendingPurchase | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const theme =
    state.farm.activeDecorId === 'decor_desert' || state.farm.activeDecorId === 'decor_bioactive'
      ? state.farm.activeDecorId
      : 'default';

  const runConfirmed = async () => {
    if (!pendingPurchase || isProcessing) return;
    setIsProcessing(true);
    try {
      await pendingPurchase.onConfirm();
      setPendingPurchase(null);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleUseEnergyPack = async () => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await dispatch({ type: 'USE_ENERGY_PACK', actionId: makeActionId('useen') }, { sound: 'pop' });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEquipDecor = async (decorId: string) => {
    if (isProcessing) return;
    setIsProcessing(true);
    try {
      await dispatch({ type: 'EQUIP_DECOR', actionId: makeActionId('eq'), decorId });
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRefreshMarket = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    try {
      await dispatch({ type: 'REFRESH_MARKET', actionId: makeActionId('refmkt') }, { sound: 'soft' });
    } finally {
      setIsRefreshing(false);
    }
  };

  const visibleItems = SHOP_ITEMS.filter(item => item.category === tab);
  const energyFull = state.economy.energy >= state.economy.maxEnergy;

  return (
    <div className="space-y-5">
      {/* Header + Player Coin */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Store className="w-5 h-5 text-emerald-700" />
            Virtual Shop
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Belanja perlengkapan, tema terrarium, upgrade farm, dan indukan Adult dengan Gecko Coin.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex items-center gap-2.5 self-start sm:self-auto">
          <Coins className="w-4 h-4 text-amber-600 shrink-0" />
          <div>
            <p className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 leading-none">
              Gecko Coin
            </p>
            <p className="text-base font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
              {state.economy.coins.toLocaleString('id-ID')}
            </p>
          </div>
        </div>
      </div>

      {/* 8-Category Navigation */}
      <div className="flex items-center gap-1 p-1.5 bg-slate-100 border border-slate-200/80 rounded-xl overflow-x-auto max-w-full no-scrollbar">
        {SHOP_TABS.map(t => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              tab === t.key
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-200/70 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Standard Item Categories (Feeder, Supplement, Booster, Genetic Test Kit, Energy, Decoration) */}
      {tab !== 'upgrade' && tab !== 'market' && (
        <div className="space-y-4">
          {/* Default Terrarium Switcher inside Decoration Category */}
          {tab === 'decor' && (
            <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center gap-4">
              <div
                className="w-14 h-14 rounded-2xl border border-slate-200 shrink-0 flex items-end justify-center overflow-hidden"
                style={{ background: 'linear-gradient(180deg, #f8fafc 0%, #e2e8f0 65%, #cbd5e1 100%)' }}
                aria-hidden="true"
              >
                <div className="w-9 h-3 rounded-t-full bg-slate-500/30 mb-1" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <span>Tema Bawaan</span>
                  <span aria-hidden="true">·</span>
                  <span>Dimiliki</span>
                </div>
                <h3 className="text-base font-bold text-slate-900 mt-0.5">Tema Terrarium Default</h3>
                <p className="text-xs text-slate-600 mt-0.5">
                  Latar terrarium standar bawaan Farm Sim. Dapat diaktifkan kembali kapan saja tanpa biaya.
                </p>
              </div>
              <button
                type="button"
                disabled={isProcessing || state.farm.activeDecorId === 'default'}
                onClick={() => handleEquipDecor('default')}
                className={`px-4 py-2 rounded-lg text-xs font-semibold shrink-0 transition-colors ${
                  state.farm.activeDecorId === 'default'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                    : 'bg-slate-900 hover:bg-slate-800 text-white'
                }`}
              >
                {state.farm.activeDecorId === 'default' ? 'Sedang Aktif' : 'Aktifkan'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visibleItems.map(item => {
              const isDecor = item.category === 'decor';
              const isEnergyItem = item.id === 'electrolyte_drink';
              const owned = isDecor
                ? state.farm.unlockedDecorIds.includes(item.id)
                : state.inventory[item.id] || 0;
              const isEquipped = isDecor && state.farm.activeDecorId === item.id;
              const canAfford = state.economy.coins >= item.price;
              const blockedByFullEnergy = isEnergyItem && energyFull;
              const buyDisabled = isProcessing || !canAfford || blockedByFullEnergy;

              return (
                <div key={item.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
                  <div className="flex items-start gap-3.5">
                    <ItemVisual item={item} />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                        <span className="font-medium tabular-nums">
                          {isDecor
                            ? owned
                              ? isEquipped ? 'Aktif' : 'Sudah Dimiliki'
                              : 'Belum Dimiliki'
                            : `Stok: ${owned}`}
                        </span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-0.5 leading-snug">{item.name}</h3>
                      <p className="text-xs font-medium text-emerald-700 mt-1">{item.effectNote}</p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>

                  {blockedByFullEnergy && (
                    <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                      Energy sudah penuh ({state.economy.energy}/{state.economy.maxEnergy}). Gunakan Energy terlebih dahulu sebelum membeli atau memakai refill.
                    </p>
                  )}

                  <div className="mt-auto pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-base font-bold text-slate-900 tabular-nums">
                      {item.price.toLocaleString('id-ID')} Coin
                    </span>

                    <div className="flex items-center gap-2">
                      {isEnergyItem && (state.inventory.electrolyte_drink || 0) > 0 && (
                        <button
                          type="button"
                          disabled={isProcessing || energyFull}
                          onClick={handleUseEnergyPack}
                          className={`px-3 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1 transition-colors ${
                            !energyFull
                              ? 'border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800'
                              : 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          <Zap className="w-3.5 h-3.5" /> Pakai
                        </button>
                      )}

                      {isDecor && owned ? (
                        <button
                          type="button"
                          disabled={isProcessing || isEquipped}
                          onClick={() => handleEquipDecor(item.id)}
                          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                            isEquipped
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                              : 'bg-slate-900 text-white hover:bg-slate-800'
                          }`}
                        >
                          {isEquipped ? 'Sedang Aktif' : 'Aktifkan'}
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={buyDisabled}
                          onClick={() =>
                            setPendingPurchase({
                              title: `Beli ${item.name}?`,
                              subtitle: item.description,
                              cost: item.price,
                              effectText: item.effectNote,
                              confirmLabel: 'Konfirmasi Beli',
                              onConfirm: async () => {
                                await dispatch(
                                  { type: 'BUY_SHOP_ITEM', actionId: makeActionId('buy'), itemId: item.id, quantity: 1 },
                                  { sound: 'chime' }
                                );
                              }
                            })
                          }
                          className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                            !buyDisabled
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          }`}
                        >
                          {blockedByFullEnergy ? 'Energy Penuh' : !canAfford ? 'Coin Kurang' : 'Beli'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* 7. Upgrade Tab */}
      {tab === 'upgrade' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {FARM_UPGRADES.map(upg => {
            const level = getUpgradeLevel(state, upg.id);
            const cost = getUpgradeCost(state, upg.id);
            const isMax = level >= upg.maxLevel || (upg.id === 'max_energy' && state.economy.maxEnergy >= ECONOMY_CONFIG.maxEnergyCap);
            const requiredFarmLevel = upg.id === 'rack_slot' && !isMax ? getRackUpgradeRequiredLevel(level) : null;
            const levelLocked = requiredFarmLevel !== null && state.farm.level < requiredFarmLevel;
            const canAfford = state.economy.coins >= cost;
            const disabled = isProcessing || isMax || levelLocked || !canAfford;

            const currentLabel =
              upg.id === 'rack_slot'
                ? `${state.farm.rackSlots} slot gecko`
                : upg.id === 'incubator_slot'
                  ? `${state.farm.incubatorSlots} slot telur`
                  : `${state.economy.maxEnergy} Energy maks`;

            const nextValue =
              upg.id === 'rack_slot'
                ? `${Math.min(ECONOMY_CONFIG.maxRackSlots, state.farm.rackSlots + upg.step)} slot gecko`
                : upg.id === 'incubator_slot'
                  ? `${Math.min(ECONOMY_CONFIG.maxIncubatorSlots, state.farm.incubatorSlots + upg.step)} slot telur`
                  : `${Math.min(ECONOMY_CONFIG.maxEnergyCap, state.economy.maxEnergy + upg.step)} Energy maks`;

            return (
              <div key={upg.id} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-2xl border bg-slate-100 border-slate-200 text-slate-700 flex items-center justify-center shrink-0">
                    <ArrowUpCircle className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs text-slate-500 tabular-nums">
                      Level {level}/{upg.maxLevel}
                    </div>
                    <h3 className="text-base font-bold text-slate-900 leading-snug">{upg.name}</h3>
                  </div>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed">{upg.description}</p>

                <div className="bg-slate-50 border border-slate-200/80 rounded-xl px-3 py-2 text-xs text-slate-700 tabular-nums flex items-center justify-between gap-2">
                  <span>Saat ini: <strong>{currentLabel}</strong></span>
                  {!isMax && (
                    <span className="text-emerald-700 font-semibold">→ {nextValue}</span>
                  )}
                </div>

                {requiredFarmLevel !== null && (
                  <p className={`text-[11px] flex items-center gap-1.5 ${levelLocked ? 'text-amber-800' : 'text-emerald-700'}`}>
                    {levelLocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>
                      {levelLocked
                        ? `Terbuka di Farm Level ${requiredFarmLevel} (saat ini Level ${state.farm.level})`
                        : `Syarat Farm Level ${requiredFarmLevel} terpenuhi`}
                    </span>
                  </p>
                )}

                {upg.id === 'rack_slot' && requiredFarmLevel === null && !isMax && (
                  <p className="text-[11px] text-emerald-700">
                    Farm Level &gt; 100: bebas upgrade tanpa syarat level tambahan.
                  </p>
                )}

                <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-base font-bold text-slate-900 tabular-nums">
                    {isMax ? 'Maksimal' : `${cost.toLocaleString('id-ID')} Coin`}
                  </span>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      setPendingPurchase({
                        title: `Upgrade ${upg.name}?`,
                        subtitle: `${currentLabel} → ${nextValue}`,
                        cost,
                        effectText: upg.id === 'max_energy' ? 'Kapasitas bertambah +1 (Energy saat ini tidak otomatis terisi).' : undefined,
                        confirmLabel: 'Konfirmasi Upgrade',
                        onConfirm: async () => {
                          await dispatch(
                            { type: 'BUY_UPGRADE', actionId: makeActionId('upg'), upgradeId: upg.id },
                            { sound: 'chime' }
                          );
                        }
                      })
                    }
                    className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors ${
                      !disabled
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                    }`}
                  >
                    {isMax
                      ? 'Level Maks'
                      : levelLocked
                        ? `Lv ${requiredFarmLevel}`
                        : !canAfford
                          ? 'Coin Kurang'
                          : 'Upgrade'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 8. Daily Breeder Market Tab */}
      {tab === 'market' && (() => {
        const rawResetAtMs = state.market.refreshResetAtMs;
        const cycleExpired = typeof rawResetAtMs === 'number' && nowMs >= rawResetAtMs;
        const usedRefreshes = cycleExpired ? 0 : Math.max(0, state.market.refreshCount ?? 0);
        const refreshCost = getMarketRefreshCost(usedRefreshes);
        const nextRefreshCost = getMarketRefreshCost(usedRefreshes + 1);
        const remainingResetMs =
          !cycleExpired && typeof rawResetAtMs === 'number'
            ? Math.max(0, rawResetAtMs - nowMs)
            : 0;
        const enoughCoinsForRefresh = state.economy.coins >= refreshCost;
        const canRefreshMarket = !isRefreshing && enoughCoinsForRefresh;

        return (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <p className="text-xs text-slate-600 tabular-nums">
                Rotasi harian WIB ({state.market.dayKey}) · Tepat {state.market.listings.length} gecko Adult · Sisa slot rack: {state.farm.rackSlots - Object.keys(state.geckos).length}.
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                Refresh ke-{usedRefreshes + 1}: <strong className="text-slate-700">{refreshCost} Coin</strong> (berikutnya {nextRefreshCost} Coin)
                {remainingResetMs > 0
                  ? ` · Reset ke 2 Coin dalam ${formatDuration(remainingResetMs)}`
                  : ' · Reset kembali ke 2 Coin otomatis 24 jam setelah refresh pertama'}
              </p>
            </div>
            <button
              type="button"
              disabled={!canRefreshMarket}
              onClick={handleRefreshMarket}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border flex items-center gap-1.5 transition-colors tabular-nums ${
                canRefreshMarket
                  ? 'bg-white border-slate-300 text-slate-800 hover:bg-slate-50'
                  : 'bg-slate-100 border-slate-200 text-slate-400 cursor-not-allowed'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
              {!enoughCoinsForRefresh
                ? `Coin Kurang (${refreshCost} Coin)`
                : `Refresh (${refreshCost} Coin)`}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {state.market.listings.map(listing => {
              const g = listing.gecko;
              const rackFull = Object.keys(state.geckos).length >= state.farm.rackSlots;
              const enoughCoins = state.economy.coins >= listing.price;
              const canBuy = !listing.sold && !rackFull && enoughCoins && !isProcessing;
              const visualCount = listing.pricing?.visualMorphCount ?? Math.max(1, g.knownToPlayer.visualLoci.length);
              const comboBonusPct = listing.pricing?.comboBonusPct ?? 0;

              return (
                <div key={listing.id} className="bg-white border border-slate-200 rounded-2xl p-4 flex items-center gap-4">
                  <GeckoAvatar gecko={g} size="lg" theme={theme} />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-x-1.5 text-xs text-slate-500">
                      <span>{g.sex === 'male' ? 'Jantan' : 'Betina'}</span>
                      <span aria-hidden="true">·</span>
                      <span>Adult</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-slate-700">{g.rarity}</span>
                    </div>
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-base font-bold text-slate-900 truncate">{g.name}</h3>
                      <span className="text-[11px] font-mono text-slate-400 shrink-0">{g.id}</span>
                    </div>
                    <p className="text-xs font-semibold text-emerald-700 truncate">
                      {g.displayMorph}
                    </p>
                    <p className="text-[11px] text-slate-500 tabular-nums">
                      {visualCount} visual morph{comboBonusPct > 0 ? ` (+${comboBonusPct}% combo)` : ''}
                    </p>
                    {g.knownToPlayer.confirmedHets.length > 0 && (
                      <p className="text-[11px] text-slate-600 truncate">
                        100% Het {g.knownToPlayer.confirmedHets.join(', ')}
                      </p>
                    )}
                    {g.warnings.length > 0 && (
                      <p className="text-[11px] text-amber-800 flex items-center gap-1">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        <span className="truncate">{g.warnings[0].title}</span>
                      </p>
                    )}
                    <div className="pt-2 mt-1 border-t border-slate-100 flex items-center justify-between gap-2">
                      <span className="text-base font-bold text-slate-900 tabular-nums">
                        {listing.price.toLocaleString('id-ID')} Coin
                      </span>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() =>
                          setPendingPurchase({
                            title: `Beli ${g.name}?`,
                            subtitle: `${g.displayMorph} · ${g.sex === 'male' ? 'Jantan' : 'Betina'} Adult · ${g.rarity}`,
                            cost: listing.price,
                            effectText: `ID permanen: ${g.id}. Masuk langsung ke Collection.`,
                            confirmLabel: 'Buy Gecko',
                            onConfirm: async () => {
                              await dispatch(
                                { type: 'BUY_MARKET_GECKO', actionId: makeActionId('bmkt'), listingId: listing.id },
                                { sound: 'chime' }
                              );
                            }
                          })
                        }
                        className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                          canBuy
                            ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                            : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                        }`}
                      >
                        {listing.sold
                          ? 'Terjual'
                          : rackFull
                            ? 'Rack Penuh'
                            : !enoughCoins
                              ? 'Coin Kurang'
                              : 'Buy'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        );
      })()}

      {/* Custom Purchase Confirmation Modal (avoids window.confirm) */}
      {pendingPurchase && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => {
            if (!isProcessing) setPendingPurchase(null);
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-lg font-bold text-slate-900 leading-snug">{pendingPurchase.title}</h3>
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setPendingPurchase(null)}
                className="text-slate-400 hover:text-slate-700 shrink-0"
                aria-label="Tutup konfirmasi"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{pendingPurchase.subtitle}</p>
            {pendingPurchase.effectText && (
              <p className="text-xs font-medium text-emerald-700">{pendingPurchase.effectText}</p>
            )}

            <div className="bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between text-sm tabular-nums">
              <span className="text-slate-600">Total Pembayaran</span>
              <span className="font-bold text-slate-900">{pendingPurchase.cost.toLocaleString('id-ID')} Coin</span>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isProcessing}
                onClick={() => setPendingPurchase(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={isProcessing}
                onClick={runConfirmed}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:bg-slate-200 disabled:text-slate-400 text-white text-sm font-semibold"
              >
                {isProcessing ? 'Memproses...' : pendingPurchase.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
