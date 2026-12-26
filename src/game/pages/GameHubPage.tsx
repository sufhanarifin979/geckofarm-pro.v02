import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Circle, Gift, Sparkles, X } from 'lucide-react';
import { ECONOMY_CONFIG, getJakartaDayKey } from '../constants/economyConfig';
import { formatDuration, isClutchReady } from '../engine/timers';
import { GameAction } from '../engine/gameReducer';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState } from '../types';
import GeckoEnclosure from '../components/GeckoEnclosure';
import GeckoPetSelector from '../components/GeckoPetSelector';

interface GameHubPageProps {
  state: GameSaveState;
  nowMs: number;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
  getPreference: (key: string) => string | null;
  setPreference: (key: string, value: string) => void;
}

const ACTIVE_PET_PREF_KEY = 'activePetId';
const ONBOARDING_DISMISSED_KEY = 'onboardingDismissed';

export default function GameHubPage({ state, nowMs, dispatch, getPreference, setPreference }: GameHubPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const geckos = useMemo(() => Object.values(state.geckos), [state.geckos]);

  const [selectedGeckoId, setSelectedGeckoId] = useState<string>(() => {
    const paramId = searchParams.get('pet');
    if (paramId && state.geckos[paramId]) return paramId;
    const savedId = getPreference(ACTIVE_PET_PREF_KEY);
    if (savedId && state.geckos[savedId]) return savedId;
    return geckos[0]?.id || '';
  });

  // Sync when navigated from Collection via ?pet=<id>
  useEffect(() => {
    const paramId = searchParams.get('pet');
    if (paramId && state.geckos[paramId]) {
      setSelectedGeckoId(paramId);
      setPreference(ACTIVE_PET_PREF_KEY, paramId);
      const next = new URLSearchParams(searchParams);
      next.delete('pet');
      setSearchParams(next, { replace: true });
    }
  }, [searchParams, setSearchParams, state.geckos, setPreference]);

  // Fallback safely if active gecko was sold or removed
  useEffect(() => {
    if (!state.geckos[selectedGeckoId] && geckos.length > 0) {
      setSelectedGeckoId(geckos[0].id);
    }
  }, [geckos, selectedGeckoId, state.geckos]);

  const handleSelectGecko = (geckoId: string) => {
    if (!state.geckos[geckoId]) return;
    setSelectedGeckoId(geckoId);
    setPreference(ACTIVE_PET_PREF_KEY, geckoId);
  };

  const activeGecko = state.geckos[selectedGeckoId] || geckos[0] || null;
  const theme =
    state.farm.activeDecorId === 'decor_desert' || state.farm.activeDecorId === 'decor_bioactive'
      ? state.farm.activeDecorId
      : 'default';

  const todayKey = getJakartaDayKey(nowMs);
  const canClaimStreak = state.streak.lastClaimDayKey !== todayKey;
  const nextStreakDay =
    state.streak.lastClaimDayKey === '' ? 1 : state.streak.currentDay >= 7 ? 1 : state.streak.currentDay + 1;
  const nextRewardCoins = ECONOMY_CONFIG.streakCoinsByDay[nextStreakDay - 1] || 35;

  const [onboardingDismissed, setOnboardingDismissed] = useState<boolean>(
    () => getPreference(ONBOARDING_DISMISSED_KEY) === '1'
  );

  const clutches = Object.values(state.clutches);
  const readyClutches = clutches.filter(c => isClutchReady(c, nowMs));

  const stepCared = geckos.some(
    g => Boolean(g.care.lastFeedAtMs || g.care.lastWaterAtMs || g.care.lastInteractAtMs)
  );
  const stepPaired = state.stats.totalPairs > 0;
  const stepDex = Object.keys(state.dex).length >= 2;
  const allOnboardDone = stepCared && stepPaired && stepDex;
  const showOnboarding = !onboardingDismissed && !allOnboardDone;

  const dismissOnboarding = () => {
    setOnboardingDismissed(true);
    setPreference(ONBOARDING_DISMISSED_KEY, '1');
  };

  return (
    <div className="space-y-5">
      {/* Compact 3-Step Onboarding Checklist (auto-hides once finished or dismissed) */}
      {showOnboarding && (
        <section className="bg-emerald-50/70 border border-emerald-200/80 rounded-2xl p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-emerald-950">Panduan Cepat Peternak Baru</h2>
              <p className="text-xs text-emerald-800/80 mt-0.5">
                Selesaikan 3 langkah awal untuk mulai mengembangkan morph pertamamu.
              </p>
            </div>
            <button
              type="button"
              onClick={dismissOnboarding}
              className="p-1.5 rounded-lg text-emerald-700 hover:bg-emerald-100 transition-colors shrink-0"
              aria-label="Tutup panduan"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
            <div className={`flex items-center gap-2 p-2.5 rounded-xl border ${stepCared ? 'bg-white/90 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 text-slate-700'}`}>
              {stepCared ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 shrink-0" />}
              <span className={stepCared ? 'line-through opacity-75' : 'font-medium'}>1. Rawat gecko (air/pakan/tap)</span>
            </div>
            <Link to="/game/breeding" className={`flex items-center gap-2 p-2.5 rounded-xl border transition-colors ${stepPaired ? 'bg-white/90 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'}`}>
              {stepPaired ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 shrink-0" />}
              <span className={stepPaired ? 'line-through opacity-75' : 'font-medium'}>2. Pairing di Breeding Lab</span>
            </Link>
            <Link to="/game/dex" className={`flex items-center gap-2 p-2.5 rounded-xl border transition-colors ${stepDex ? 'bg-white/90 border-emerald-200 text-emerald-900' : 'bg-white border-slate-200 text-slate-700 hover:border-emerald-300'}`}>
              {stepDex ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <Circle className="w-4 h-4 text-slate-300 shrink-0" />}
              <span className={stepDex ? 'line-through opacity-75' : 'font-medium'}>3. Koleksi morph di Gecko Dex</span>
            </Link>
          </div>
        </section>
      )}

      {/* Main Interactive Pet Stage + Compact Farm Sidebar */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Hero Centerpiece: Single Tamagotchi-Style Gecko Terrarium */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-4">
          {activeGecko ? (
            <>
              <GeckoPetSelector
                geckos={geckos}
                activeGecko={activeGecko}
                theme={theme}
                onSelect={handleSelectGecko}
              />

              <GeckoEnclosure
                gecko={activeGecko}
                theme={theme}
                nowMs={nowMs}
                cricketStock={state.inventory.crickets_pack || 0}
                dubiaStock={state.inventory.dubia_pack || 0}
                onAddWater={() =>
                  dispatch({ type: 'WATER_GECKO', actionId: makeActionId('water'), geckoId: activeGecko.id }, { sound: 'soft' })
                }
                onInteract={() =>
                  dispatch({ type: 'INTERACT_GECKO', actionId: makeActionId('love'), geckoId: activeGecko.id }, { sound: 'pop' })
                }
                onFeed={preferredItem =>
                  dispatch(
                    { type: 'FEED_PET', actionId: makeActionId('feed'), geckoId: activeGecko.id, preferredItem },
                    { sound: 'pop' }
                  )
                }
              />
            </>
          ) : (
            <div className="py-16 text-center space-y-2">
              <p className="text-sm font-semibold text-slate-800">Belum ada gecko virtual di kandang.</p>
              <Link to="/game/shop" className="inline-flex text-sm font-semibold text-emerald-700 hover:underline">
                Adopsi gecko pertama di Toko
              </Link>
            </div>
          )}
        </section>

        {/* Right Side (below enclosure on mobile): Compact Farm Status & Quick Links */}
        <aside className="lg:col-span-4 space-y-4">
          {/* Login Streak */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3">
            <div className="flex items-start gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <Gift className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-slate-900">
                  Login Streak · Hari {canClaimStreak ? nextStreakDay : state.streak.currentDay}/7
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                  {canClaimStreak ? `Bonus siap: +${nextRewardCoins} Coin` : 'Sudah diklaim hari ini'}
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!canClaimStreak}
              onClick={() => dispatch({ type: 'CLAIM_DAILY_STREAK', actionId: makeActionId('streak') }, { sound: 'chime' })}
              className={`w-full min-h-[42px] px-4 rounded-xl text-xs sm:text-sm font-semibold transition-colors ${
                canClaimStreak
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              {canClaimStreak ? `Klaim +${nextRewardCoins} Coin` : 'Kembali Besok (00:00 WIB)'}
            </button>
          </div>

          {/* Compact Farm Overview */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4">
            <div className="grid grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="p-2.5 rounded-xl bg-slate-50">
                <p className="text-slate-500">Koleksi</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{geckos.length}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50">
                <p className="text-slate-500">Gecko Dex</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{Object.keys(state.dex).length}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50">
                <p className="text-slate-500">Telur Aktif</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">{clutches.length}</p>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-50">
                <p className="text-slate-500">Generasi</p>
                <p className="text-lg font-bold text-slate-900 mt-0.5">F{state.stats.maxGeneration}</p>
              </div>
            </div>
          </div>

          {/* Active Incubator */}
          <div className="bg-white border border-slate-200 rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Inkubator Aktif</h3>
              <Link to="/game/incubator" className="text-xs font-semibold text-emerald-700 hover:underline">
                Kelola
              </Link>
            </div>
            {clutches.length === 0 ? (
              <p className="text-xs text-slate-500">Belum ada telur diinkubasi.</p>
            ) : (
              <div className="space-y-2">
                {clutches.slice(0, 3).map(c => {
                  const isReady = isClutchReady(c, nowMs);
                  const remain = Math.max(0, c.hatchAtMs - nowMs);
                  return (
                    <div key={c.id} className="p-2.5 rounded-xl bg-slate-50 text-xs flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-800 truncate">
                        {c.sireName} × {c.damName}
                      </span>
                      {isReady ? (
                        <Link to="/game/incubator" className="inline-flex items-center gap-1 font-semibold text-emerald-700 shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Siap
                        </Link>
                      ) : (
                        <span className="text-slate-600 tabular-nums shrink-0">{formatDuration(remain)}</span>
                      )}
                    </div>
                  );
                })}
                {readyClutches.length > 0 && (
                  <p className="text-[11px] font-medium text-emerald-700 tabular-nums">
                    {readyClutches.length} clutch siap ditetaskan.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-2 gap-2">
            <Link
              to="/game/breeding"
              className="min-h-[44px] px-3 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Breeding Lab
            </Link>
            <Link
              to="/game/collection"
              className="min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold flex items-center justify-center gap-1 transition-colors whitespace-nowrap"
            >
              Koleksi <ArrowRight className="w-3.5 h-3.5 shrink-0" />
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
