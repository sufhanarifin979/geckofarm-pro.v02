import { Coins, Zap, Layers, Box, RotateCcw, Download, Volume2, VolumeX } from 'lucide-react';
import { ACTIVE_TIMER_MODE, TIMER_PROFILES, xpRequiredForLevel } from '../constants/economyConfig';
import { formatDuration, getNextJakartaResetMs, getUsedIncubatorEggSlots } from '../engine/timers';
import { GameSaveState } from '../types';

interface GameHudProps {
  state: GameSaveState;
  nowMs: number;
  mode: 'local_prototype' | 'server_authoritative';
  soundMuted: boolean;
  onToggleSound: () => void;
  onExport: () => void;
  onReset: () => void;
}

export default function GameHud({ state, nowMs, mode, soundMuted, onToggleSound, onExport, onReset }: GameHudProps) {
  const neededXp = xpRequiredForLevel(state.farm.level);
  const xpPct = Math.min(100, Math.round((state.farm.xp / neededXp) * 100));
  const resetInMs = getNextJakartaResetMs(nowMs) - nowMs;
  const geckoCount = Object.keys(state.geckos).length;
  const usedEggSlots = getUsedIncubatorEggSlots(state.clutches);
  const timerLabel = TIMER_PROFILES[ACTIVE_TIMER_MODE].modeLabel;

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{mode === 'local_prototype' ? 'Prototipe Lokal (Terisolasi)' : 'Sinkronisasi Server'}</span>
            <span aria-hidden="true">·</span>
            <span>{timerLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Reset harian {formatDuration(resetInMs)}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5 truncate">
            Farm Sim — {state.farm.name}
          </h1>
          <div className="mt-2 flex items-center gap-3 max-w-xs">
            <span className="text-xs font-semibold text-slate-700 whitespace-nowrap tabular-nums">
              Level {state.farm.level}
            </span>
            <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full bg-emerald-600 transition-all duration-300"
                style={{ width: `${xpPct}%` }}
              />
            </div>
            <span className="text-xs text-slate-500 tabular-nums whitespace-nowrap">
              {state.farm.xp}/{neededXp} XP
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <div className="flex items-center gap-2">
            <Coins className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-500 leading-none">Gecko Coin</p>
              <p className="text-base font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                {state.economy.coins.toLocaleString('id-ID')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-emerald-600 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-500 leading-none">Energy</p>
              <p className="text-base font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                {state.economy.energy}/{state.economy.maxEnergy}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-slate-500 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-500 leading-none">Rack</p>
              <p className="text-base font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                {geckoCount}/{state.farm.rackSlots}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Box className="w-4 h-4 text-slate-500 shrink-0" />
            <div>
              <p className="text-[11px] text-slate-500 leading-none">Inkubator</p>
              <p className="text-base font-bold text-slate-900 tabular-nums leading-tight mt-0.5">
                {usedEggSlots}/{state.farm.incubatorSlots}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-l border-slate-200 pl-4">
            <button
              type="button"
              onClick={onToggleSound}
              className="h-9 w-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 transition-colors flex items-center justify-center"
              title={soundMuted ? 'Aktifkan suara efek' : 'Bisukan suara efek'}
              aria-label={soundMuted ? 'Aktifkan suara' : 'Bisukan suara'}
            >
              {soundMuted ? <VolumeX className="w-4 h-4 text-slate-400" /> : <Volume2 className="w-4 h-4 text-emerald-600" />}
            </button>
            <button
              type="button"
              onClick={onExport}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition-colors flex items-center gap-1.5"
              title="Unduh cadangan JSON lokal"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Backup</span>
            </button>
            <button
              type="button"
              onClick={onReset}
              className="h-9 px-3 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors flex items-center gap-1.5"
              title="Reset save lokal prototipe"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
