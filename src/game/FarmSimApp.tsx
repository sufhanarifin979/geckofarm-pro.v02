import { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AlertTriangle, Loader2, X } from 'lucide-react';
import { UserProfile } from '../types';
import { useGameEngine } from './hooks/useGameEngine';
import GameHud from './components/GameHud';
import GameNav from './components/GameNav';
import GameHubPage from './pages/GameHubPage';
import GameCollectionPage from './pages/GameCollectionPage';
import GameBreedingPage from './pages/GameBreedingPage';
import GameIncubatorPage from './pages/GameIncubatorPage';
import GameDexPage from './pages/GameDexPage';
import GameShopPage from './pages/GameShopPage';
import GameMissionsPage from './pages/GameMissionsPage';
import GameActivityLogPage from './pages/GameActivityLogPage';

interface FarmSimAppProps {
  profile: UserProfile | null;
}

export default function FarmSimApp({ profile }: FarmSimAppProps) {
  const {
    state,
    loading,
    nowMs,
    mode,
    toast,
    dismissToast,
    integrityWarning,
    readyEggsCount,
    unclaimedMissionsCount,
    outOfFood,
    soundMuted,
    toggleSoundMuted,
    dispatch,
    exportSave,
    resetPrototype,
    getPreference,
    setPreference
  } = useGameEngine(profile?.uid, profile?.farmName);

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  if (loading || !state) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-500">
        <Loader2 className="w-7 h-7 text-emerald-600 animate-spin" />
        <p className="text-sm font-medium">Memuat Farm Sim...</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5 pb-12">
      {/* Integrity / Corruption Soft Notice */}
      {integrityWarning && (
        <div className="border border-amber-200 bg-amber-50 rounded-xl p-3.5 flex items-center gap-2.5 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{integrityWarning}</span>
        </div>
      )}

      <GameHud
        state={state}
        nowMs={nowMs}
        mode={mode}
        soundMuted={soundMuted}
        onToggleSound={toggleSoundMuted}
        onExport={exportSave}
        onReset={() => setConfirmResetOpen(true)}
      />

      <GameNav
        readyEggsCount={readyEggsCount}
        unclaimedMissionsCount={unclaimedMissionsCount}
        outOfFood={outOfFood}
      />

      <Routes>
        <Route
          index
          element={
            <GameHubPage
              state={state}
              nowMs={nowMs}
              dispatch={dispatch}
              getPreference={getPreference}
              setPreference={setPreference}
            />
          }
        />
        <Route path="collection" element={<GameCollectionPage state={state} nowMs={nowMs} dispatch={dispatch} />} />
        <Route path="breeding" element={<GameBreedingPage state={state} nowMs={nowMs} dispatch={dispatch} />} />
        <Route path="incubator" element={<GameIncubatorPage state={state} nowMs={nowMs} dispatch={dispatch} />} />
        <Route path="dex" element={<GameDexPage state={state} />} />
        <Route path="shop" element={<GameShopPage state={state} nowMs={nowMs} dispatch={dispatch} />} />
        <Route path="missions" element={<GameMissionsPage state={state} dispatch={dispatch} />} />
        <Route path="activity" element={<GameActivityLogPage state={state} />} />
        <Route path="*" element={<Navigate to="/game" replace />} />
      </Routes>

      {/* Non-blocking Toast */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm">
          <div
            className={`px-4 py-3 rounded-xl shadow-lg border text-xs sm:text-sm font-medium flex items-center gap-3 ${
              toast.tone === 'success'
                ? 'bg-slate-900 text-white border-slate-800'
                : toast.tone === 'error'
                  ? 'bg-rose-600 text-white border-rose-700'
                  : 'bg-white text-slate-900 border-slate-200'
            }`}
          >
            <span className="leading-snug">{toast.text}</span>
            <button type="button" onClick={dismissToast} className="opacity-70 hover:opacity-100 shrink-0" aria-label="Tutup notifikasi">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Custom Reset Confirmation Modal (avoids window.confirm) */}
      {confirmResetOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm"
          onClick={() => setConfirmResetOpen(false)}
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Reset Progres Farm Sim?</h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tindakan ini hanya menghapus data simulasi lokal di browser ini. Data asli Gecko Registry, Breeding, Incubator, dan Finance GFP tidak akan tersentuh.
            </p>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setConfirmResetOpen(false)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await resetPrototype();
                  setConfirmResetOpen(false);
                }}
                className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold"
              >
                Reset Lokal
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
