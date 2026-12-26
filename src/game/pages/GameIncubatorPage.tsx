import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Egg, Flame, AlertTriangle } from 'lucide-react';
import {
  formatDuration,
  getEggDurationMs,
  getEggHatchAtMs,
  getFreeIncubatorEggSlots,
  getUsedIncubatorEggSlots,
  isClutchReady,
  isEggReady
} from '../engine/timers';
import { BOOSTER_ITEM_IDS, BoosterItemId, SHOP_ITEM_MAP } from '../constants/shopItems';
import { GameAction } from '../engine/gameReducer';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState } from '../types';
import EggHatchModal from '../components/EggHatchModal';

interface GameIncubatorPageProps {
  state: GameSaveState;
  nowMs: number;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
}

export default function GameIncubatorPage({ state, nowMs, dispatch }: GameIncubatorPageProps) {
  const [revealClutchId, setRevealClutchId] = useState<string | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [boostingKey, setBoostingKey] = useState<string | null>(null);

  const clutches = Object.values(state.clutches).sort((a, b) => a.hatchAtMs - b.hatchAtMs);
  const usedEggSlots = getUsedIncubatorEggSlots(state.clutches);
  const freeEggSlots = getFreeIncubatorEggSlots(state);
  const freeRackSlots = state.farm.rackSlots - Object.keys(state.geckos).length;
  const activeRevealClutch = revealClutchId ? state.clutches[revealClutchId] || null : null;

  const handleOpenReveal = async (clutchId: string) => {
    const target = state.clutches[clutchId];
    if (!target || !isClutchReady(target, nowMs)) return;
    if (!target.revealedAtMs) {
      await dispatch(
        { type: 'REVEAL_CLUTCH', actionId: makeActionId('reveal'), clutchId },
        { silent: true }
      );
    }
    setRevealClutchId(clutchId);
  };

  const handleConfirmHatch = async (clutchId: string, selectedEggId: string) => {
    if (isConfirming) return;
    setIsConfirming(true);
    const res = await dispatch(
      { type: 'HATCH_CLUTCH', actionId: makeActionId('hatch'), clutchId, selectedEggId },
      { sound: 'crystal' }
    );
    setIsConfirming(false);
    if (res?.ok) {
      setRevealClutchId(null);
    }
  };

  const handleUseBooster = async (clutchId: string, boosterId: BoosterItemId) => {
    const key = `${clutchId}:${boosterId}`;
    if (boostingKey) return;
    setBoostingKey(key);
    try {
      await dispatch(
        { type: 'SPEEDUP_CLUTCH', actionId: makeActionId('boost'), clutchId, boosterId },
        { sound: 'pop' }
      );
    } finally {
      setBoostingKey(null);
    }
  };

  const totalBoosters = BOOSTER_ITEM_IDS.reduce((sum, id) => sum + (state.inventory[id] || 0), 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Inkubator Virtual</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
            Slot telur {usedEggSlots}/{state.farm.incubatorSlots} ({freeEggSlots} kosong) · Slot koleksi kosong: {freeRackSlots} · Booster: {totalBoosters}
          </p>
        </div>
        <Link
          to="/game/breeding"
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap"
        >
          Tambah Pairing Baru
        </Link>
      </div>

      {clutches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-3">
          <Egg className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-slate-700">Inkubator masih kosong</p>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            Setiap pairing menghasilkan 2 telur dengan durasi inkubasi sesuai rarity masing-masing. Setelah keduanya siap, Anda memilih 1 hatchling terbaik untuk disimpan.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {clutches.map(c => {
            const readyAll = isClutchReady(c, nowMs);
            const maxRemainMs = Math.max(0, ...c.eggs.map(e => getEggHatchAtMs(e, c) - nowMs));

            return (
              <div key={c.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-slate-500">
                      {c.eggs.length} Telur · {c.incubationTemp}
                      {c.revealedAtMs ? ' · Menunggu pilihan' : ''}
                    </p>
                    <h3 className="text-base font-bold text-slate-900 mt-0.5">
                      {c.sireName} × {c.damName}
                    </h3>
                  </div>
                  <span className={`text-xs font-bold tabular-nums shrink-0 ${readyAll ? 'text-emerald-700' : 'text-slate-600'}`}>
                    {readyAll ? 'Siap Dibuka' : formatDuration(maxRemainMs)}
                  </span>
                </div>

                {/* Individual Egg Progress (NO morph/rarity spoilers before reveal!) */}
                <div className="space-y-3">
                  {c.eggs.map((egg, idx) => {
                    const eggHatchAt = getEggHatchAtMs(egg, c);
                    const eggDuration = getEggDurationMs(egg, c);
                    const eggRemain = Math.max(0, eggHatchAt - nowMs);
                    const eggReady = isEggReady(egg, c, nowMs);
                    const eggPct = Math.min(100, Math.max(0, Math.round(((eggDuration - eggRemain) / eggDuration) * 100)));

                    return (
                      <div key={egg.eggId} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 space-y-2">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-7 h-8 rounded-full border flex items-center justify-center text-[11px] font-bold tabular-nums ${
                                eggReady
                                  ? 'bg-emerald-50 border-emerald-400 text-emerald-700'
                                  : 'bg-amber-50 border-amber-200 text-amber-700'
                              }`}
                            >
                              #{idx + 1}
                            </span>
                            <span className="font-semibold text-slate-800">Telur #{idx + 1}</span>
                          </div>
                          <span className={`font-semibold tabular-nums ${eggReady ? 'text-emerald-700' : 'text-slate-600'}`}>
                            {eggReady ? 'Siap menetas' : formatDuration(eggRemain)}
                          </span>
                        </div>
                        <div className="h-1.5 bg-slate-200/70 rounded-full overflow-hidden">
                          <div
                            className={`h-full transition-all duration-500 ${eggReady ? 'bg-emerald-600' : 'bg-amber-500'}`}
                            style={{ width: `${eggPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                {c.hasMixedAlbinoConflict && (
                  <p className="text-xs text-amber-800 flex items-center gap-1.5">
                    <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                    <span>Mixed Albino Strain terdeteksi pada pairing ini.</span>
                  </p>
                )}

                <div className="pt-1">
                  {readyAll ? (
                    <button
                      type="button"
                      onClick={() => handleOpenReveal(c.id)}
                      className="w-full py-2.5 px-4 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors whitespace-nowrap"
                    >
                      {c.revealedAtMs ? 'Lanjutkan Pilih 1 Hatchling' : 'Buka Hasil Penetasan (2 Telur)'}
                    </button>
                  ) : (
                    <div className="space-y-2">
                      {BOOSTER_ITEM_IDS.some(id => (state.inventory[id] || 0) > 0) ? (
                        <div className="grid grid-cols-2 gap-2">
                          {BOOSTER_ITEM_IDS.filter(id => (state.inventory[id] || 0) > 0).map(boosterId => {
                            const def = SHOP_ITEM_MAP[boosterId];
                            const qty = state.inventory[boosterId] || 0;
                            const isBusy = boostingKey === `${c.id}:${boosterId}`;
                            return (
                              <button
                                key={boosterId}
                                type="button"
                                disabled={Boolean(boostingKey)}
                                onClick={() => handleUseBooster(c.id, boosterId)}
                                className="py-2 px-3 min-h-[40px] rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-400 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
                              >
                                <Flame className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">
                                  {isBusy ? 'Proses...' : `${def?.name || boosterId} (${qty})`}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <Link
                          to="/game/shop"
                          className="w-full py-2.5 px-4 min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-600 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
                        >
                          <Flame className="w-3.5 h-3.5 shrink-0" />
                          Beli Incubation Booster di Virtual Shop
                        </Link>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <EggHatchModal
        clutch={activeRevealClutch}
        freeRackSlots={freeRackSlots}
        decorId={state.farm.activeDecorId}
        isConfirming={isConfirming}
        onConfirm={handleConfirmHatch}
        onClose={() => setRevealClutchId(null)}
      />
    </div>
  );
}
