import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, Zap } from 'lucide-react';
import { ECONOMY_CONFIG } from '../constants/economyConfig';
import { formatDuration, getFreeIncubatorEggSlots } from '../engine/timers';
import { calculatePairingForecast } from '../genetics/probabilityEngine';
import { GameAction } from '../engine/gameReducer';
import { makeActionId } from '../hooks/useGameEngine';
import { GameActionResult, GameSaveState, IncubationTemp } from '../types';
import GeckoAvatar from '../components/GeckoAvatar';
import PunnettPreview from '../components/PunnettPreview';

interface GameBreedingPageProps {
  state: GameSaveState;
  nowMs: number;
  dispatch: (action: GameAction, opts?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }) => Promise<GameActionResult | null>;
}

export default function GameBreedingPage({ state, nowMs, dispatch }: GameBreedingPageProps) {
  const navigate = useNavigate();
  const males = useMemo(() => Object.values(state.geckos).filter(g => g.sex === 'male'), [state.geckos]);
  const females = useMemo(() => Object.values(state.geckos).filter(g => g.sex === 'female'), [state.geckos]);

  const [sireId, setSireId] = useState<string>(() => males.find(m => m.stage === 'adult')?.id || males[0]?.id || '');
  const [damId, setDamId] = useState<string>(() => females.find(f => f.stage === 'adult')?.id || females[0]?.id || '');
  const [temp, setTemp] = useState<IncubationTemp>('MIX');
  const [isPairing, setIsPairing] = useState(false);

  const sire = state.geckos[sireId] || null;
  const dam = state.geckos[damId] || null;

  const forecast = useMemo(() => {
    if (!sire || !dam) return null;
    return calculatePairingForecast(sire, dam);
  }, [sire, dam]);

  const freeEggSlots = getFreeIncubatorEggSlots(state);
  const incubatorFull = freeEggSlots < 2;
  const parentLocked = Boolean(sire?.locked || dam?.locked);
  const sireCooldown = sire ? Math.max(0, sire.breedCooldownUntilMs - nowMs) : 0;
  const damCooldown = dam ? Math.max(0, dam.breedCooldownUntilMs - nowMs) : 0;
  const sirePairingWait = sire ? Math.max(0, (sire.pairingReadyAtMs ?? sire.adultAtMs) - nowMs) : 0;
  const damPairingWait = dam ? Math.max(0, (dam.pairingReadyAtMs ?? dam.adultAtMs) - nowMs) : 0;
  const canPair =
    Boolean(sire && dam) &&
    !isPairing &&
    !parentLocked &&
    sire?.stage === 'adult' &&
    dam?.stage === 'adult' &&
    sirePairingWait === 0 &&
    damPairingWait === 0 &&
    sireCooldown === 0 &&
    damCooldown === 0 &&
    !incubatorFull &&
    state.economy.energy >= ECONOMY_CONFIG.pairingEnergyCost;

  const theme = state.farm.activeDecorId === 'decor_desert' || state.farm.activeDecorId === 'decor_bioactive'
    ? state.farm.activeDecorId
    : 'default';

  const lineageNote = useMemo(() => {
    if (!sire || !dam) return null;
    if (sire.sireId === dam.id || sire.damId === dam.id || dam.sireId === sire.id || dam.damId === sire.id) {
      return 'Hubungan dekat (Indukan–Anak): pertimbangkan outcross untuk menjaga keragaman genetik.';
    }
    const shareSire = Boolean(sire.sireId && dam.sireId && sire.sireId === dam.sireId);
    const shareDam = Boolean(sire.damId && dam.damId && sire.damId === dam.damId);
    if (shareSire && shareDam) {
      return 'Hubungan dekat (Saudara kandung dari indukan yang sama).';
    }
    if (shareSire || shareDam) {
      return 'Hubungan cukup dekat (Saudara tiri / berbagi 1 indukan).';
    }
    return null;
  }, [sire, dam]);

  const handlePair = async () => {
    if (!sire || !dam || !canPair) return;
    setIsPairing(true);
    const res = await dispatch(
      { type: 'START_PAIRING', actionId: makeActionId('pair'), sireId: sire.id, damId: dam.id, incubationTemp: temp },
      { sound: 'chime' }
    );
    setIsPairing(false);
    if (res?.ok) {
      navigate('/game/incubator');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Breeding Lab</h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5 tabular-nums">
            Setiap pairing menghasilkan 2 telur independen (butuh 2 slot telur kosong, saat ini tersedia {freeEggSlots}). Setelah menetas, pilih 1 hatchling untuk disimpan.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Sire Selector */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <label className="text-xs font-semibold text-slate-700 block">Indukan Jantan (Sire)</label>
            <select
              value={sireId}
              onChange={e => setSireId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            >
              <option value="">-- Pilih Jantan --</option>
              {males.map(m => (
                <option key={m.id} value={m.id}>
                  {m.name} — {m.displayMorph} ({m.stage})
                </option>
              ))}
            </select>
            {sire && (
              <div className="flex items-center gap-3 pt-1">
                <GeckoAvatar gecko={sire} size="md" theme={theme} />
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="font-bold text-slate-900 truncate">{sire.displayMorph}</p>
                  <p className="text-slate-500">Status: {sire.stage} · F{sire.generation}</p>
                  {sire.stage === 'adult' && sirePairingWait > 0 && (
                    <p className="text-amber-700 tabular-nums">Siap pairing: {formatDuration(sirePairingWait)}</p>
                  )}
                  {sireCooldown > 0 && (
                    <p className="text-amber-700 tabular-nums">Cooldown: {formatDuration(sireCooldown)}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Dam Selector */}
          <div className="border border-slate-200 rounded-xl p-4 space-y-3 bg-slate-50/40">
            <label className="text-xs font-semibold text-slate-700 block">Indukan Betina (Dam)</label>
            <select
              value={damId}
              onChange={e => setDamId(e.target.value)}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 bg-white text-sm text-slate-900"
            >
              <option value="">-- Pilih Betina --</option>
              {females.map(f => (
                <option key={f.id} value={f.id}>
                  {f.name} — {f.displayMorph} ({f.stage})
                </option>
              ))}
            </select>
            {dam && (
              <div className="flex items-center gap-3 pt-1">
                <GeckoAvatar gecko={dam} size="md" theme={theme} />
                <div className="text-xs space-y-0.5 min-w-0">
                  <p className="font-bold text-slate-900 truncate">{dam.displayMorph}</p>
                  <p className="text-slate-500">Status: {dam.stage} · F{dam.generation}</p>
                  {dam.stage === 'adult' && damPairingWait > 0 && (
                    <p className="text-amber-700 tabular-nums">Siap pairing: {formatDuration(damPairingWait)}</p>
                  )}
                  {damCooldown > 0 && (
                    <p className="text-amber-700 tabular-nums">Cooldown: {formatDuration(damCooldown)}</p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Incubation Temp + CTA */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-xs font-semibold text-slate-700">Target Suhu Inkubasi:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['TSF', 'MIX', 'TSM'] as IncubationTemp[]).map(mode => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTemp(mode)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors ${
                    temp === mode ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {mode === 'TSF' ? 'TSF (Betina)' : mode === 'TSM' ? 'TSM (Jantan)' : 'MIX (50/50)'}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={!canPair}
            onClick={handlePair}
            className={`px-6 py-2.5 rounded-xl text-sm font-semibold transition-colors flex items-center justify-center gap-2 ${
              canPair
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
            }`}
          >
            <Zap className="w-4 h-4" />
            <span>Mulai Pairing ({ECONOMY_CONFIG.pairingEnergyCost} Energy)</span>
          </button>
        </div>

        {lineageNote && (
          <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-xl px-3.5 py-2.5 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600" />
            <span>{lineageNote}</span>
          </p>
        )}

        {!canPair && sire && dam && (
          <p className="text-xs text-amber-800">
            {incubatorFull
              ? 'Slot inkubator kurang dari 2 slot telur kosong. Tetaskan telur atau upgrade slot di Toko.'
              : parentLocked
                ? 'Salah satu indukan sedang dikunci. Buka kunci terlebih dahulu di halaman Koleksi.'
                : sire.stage !== 'adult' || dam.stage !== 'adult'
                  ? 'Kedua indukan harus berstatus Adult.'
                  : sireCooldown > 0 || damCooldown > 0
                    ? 'Tunggu hingga masa cooldown kedua indukan selesai.'
                    : state.economy.energy < ECONOMY_CONFIG.pairingEnergyCost
                      ? 'Energy harian tidak mencukupi.'
                      : ''}
          </p>
        )}
      </div>

      {/* Forecast Table */}
      {forecast && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5">
          <PunnettPreview forecast={forecast} />
        </div>
      )}
    </div>
  );
}
