import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { playNotificationSound } from '../../lib/soundUtils';
import { GameAction } from '../engine/gameReducer';
import { isClutchReady } from '../engine/timers';
import { GameActionResult, GameSaveState } from '../types';
import { createGameRepository } from '../storage/localGameStore';

export function makeActionId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'error' | 'info';
  text: string;
}

export function useGameEngine(uid: string | undefined, farmName: string | undefined) {
  const safeUid = uid || 'guest';
  const safeFarmName = farmName || 'Virtual Farm';
  const repoRef = useRef(createGameRepository());
  const stateRef = useRef<GameSaveState | null>(null);
  const dispatchQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const [state, setState] = useState<GameSaveState | null>(null);
  const [loading, setLoading] = useState(true);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const [integrityWarning, setIntegrityWarning] = useState<string | null>(null);
  const [soundMuted, setSoundMuted] = useState<boolean>(false);
  const soundMutedRef = useRef<boolean>(false);

  const showToast = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = String(Date.now());
    setToast({ id, tone, text });
    window.setTimeout(() => {
      setToast(prev => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  // Load isolated game state once per user UID
  useEffect(() => {
    let active = true;
    setLoading(true);
    const muted = repoRef.current.getPreference(safeUid, 'soundMuted') === '1';
    soundMutedRef.current = muted;
    setSoundMuted(muted);
    repoRef.current.loadState(safeUid, safeFarmName).then(loaded => {
      if (!active) return;
      stateRef.current = loaded;
      setState(loaded);
      setIntegrityWarning(repoRef.current.getLastWarning());
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [safeUid, safeFarmName]);

  // Lightweight UI countdown clock (pauses automatically when tab is hidden)
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    }, 1000);
    const onVisibility = () => {
      if (!document.hidden) {
        setNowMs(Date.now());
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Serialized dispatch prevents stale-closure race conditions on rapid consecutive actions
  const dispatch = useCallback(
    async (action: GameAction, options?: { silent?: boolean; sound?: 'pop' | 'chime' | 'soft' | 'crystal' }): Promise<GameActionResult | null> => {
      if (!stateRef.current) return null;

      const run = async (): Promise<GameActionResult | null> => {
        const current = stateRef.current;
        if (!current) return null;
        const result = await repoRef.current.executeAction(safeUid, action, current);
        stateRef.current = result.state;
        setState(result.state);
        setNowMs(Date.now());

        if (!options?.silent) {
          if (result.ok) {
            showToast('success', result.message);
            if (options?.sound && !soundMutedRef.current) {
              try {
                playNotificationSound(0.25, options.sound);
              } catch {
                // ignore audio autoplay restriction
              }
            }
          } else {
            showToast('error', result.error || result.message);
          }
        }
        return result;
      };

      const queued = dispatchQueueRef.current.then(run, run);
      dispatchQueueRef.current = queued.then(
        () => undefined,
        () => undefined
      );
      return queued;
    },
    [safeUid, showToast]
  );

  // Trigger passive timer/day sync when crossing ready hatch or midnight WIB
  const readyEggsCount = useMemo(() => {
    if (!state) return 0;
    return Object.values(state.clutches).filter(c => isClutchReady(c, nowMs)).length;
  }, [state, nowMs]);

  const unclaimedMissionsCount = useMemo(() => {
    if (!state) return 0;
    return Object.values(state.missions.daily).filter(m => m.progress >= m.target && !m.claimed).length;
  }, [state]);

  const exportSave = useCallback(() => {
    const current = stateRef.current;
    if (!current) return;
    const json = repoRef.current.exportSaveJson(current);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gecko-farm-sim-${safeUid}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('info', 'Cadangan JSON prototipe berhasil diunduh.');
  }, [safeUid, showToast]);

  const resetPrototype = useCallback(async () => {
    const fresh = await repoRef.current.resetSave(safeUid, safeFarmName);
    stateRef.current = fresh;
    setState(fresh);
    setIntegrityWarning(null);
    showToast('info', 'Progres Farm Sim lokal direset ke awal.');
  }, [safeUid, safeFarmName, showToast]);

  const getPreference = useCallback(
    (key: string) => repoRef.current.getPreference(safeUid, key),
    [safeUid]
  );

  const setPreference = useCallback(
    (key: string, value: string) => repoRef.current.setPreference(safeUid, key, value),
    [safeUid]
  );

  const toggleSoundMuted = useCallback(() => {
    const next = !soundMutedRef.current;
    soundMutedRef.current = next;
    setSoundMuted(next);
    repoRef.current.setPreference(safeUid, 'soundMuted', next ? '1' : '0');
  }, [safeUid]);

  const outOfFood = useMemo(() => {
    if (!state) return false;
    return (state.inventory.crickets_pack || 0) + (state.inventory.dubia_pack || 0) === 0;
  }, [state]);

  return {
    state,
    loading,
    nowMs,
    mode: repoRef.current.mode,
    toast,
    dismissToast: () => setToast(null),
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
  };
}
