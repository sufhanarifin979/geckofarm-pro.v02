import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Full 12-state Leopard Gecko behavior model (strictly visual — never alters gameplay state).
 * Only ONE primary behavior runs at a time; 'blink' operates as a non-interrupting overlay.
 */
export type GeckoPrimaryState =
  | 'idle'
  | 'walking'
  | 'eating'
  | 'drinking'
  | 'interacting'
  | 'entering_hide'
  | 'hiding'
  | 'exiting_hide'
  | 'resting'
  | 'sleeping'
  | 'exploring';

export type GeckoAnimationState = GeckoPrimaryState | 'blink';

export interface GeckoBehaviorSnapshot {
  state: GeckoPrimaryState;
  isBlinking: boolean;
  posX: number; // % across terrarium floor (14% inside hide .. 66% near water dish)
  moveDurationSec: number;
  facing: 'left' | 'right';
  isPouringWater: boolean;
  foodDrop: 'none' | 'cricket' | 'dubia';
  isPlayerActionActive: boolean;
}

const POS_HIDE_INSIDE = 17;
const POS_HIDE_ENTRANCE = 36;
const POS_DEFAULT = 49;
const POS_FEED = 57;
const POS_WATER = 67;

function calcWalkDurationSec(fromX: number, toX: number, speedPctPerSec = 14): number {
  const dist = Math.abs(toX - fromX);
  return Math.max(0.55, Math.min(2.6, Math.round((dist / speedPctPerSec) * 100) / 100));
}

/**
 * Dedicated behavior state machine for the active terrarium gecko.
 * - Priority: player actions (eating/drinking/interacting) immediately override ambient exploration/rest/hide.
 * - Strict isolation: switching geckoId cancels all timers & resets character to safe idle state.
 * - Zero React frame loops; schedules low-frequency phase transitions only & pauses when tab hidden.
 */
export function useGeckoBehavior(geckoId: string, reduceMotion: boolean | null) {
  const [state, setState] = useState<GeckoPrimaryState>('idle');
  const [isBlinking, setIsBlinking] = useState(false);
  const [posX, setPosX] = useState<number>(POS_DEFAULT);
  const [moveDurationSec, setMoveDurationSec] = useState<number>(1.0);
  const [facing, setFacing] = useState<'left' | 'right'>('right');
  const [isPouringWater, setIsPouringWater] = useState(false);
  const [foodDrop, setFoodDrop] = useState<'none' | 'cricket' | 'dubia'>('none');
  const [isPlayerActionActive, setIsPlayerActionActive] = useState(false);

  const timersRef = useRef<number[]>([]);
  const posXRef = useRef<number>(POS_DEFAULT);
  const stateRef = useRef<GeckoPrimaryState>('idle');
  const playerLockRef = useRef<boolean>(false);
  const activeIdRef = useRef<string>(geckoId);

  posXRef.current = posX;
  stateRef.current = state;

  const clearAllTimers = useCallback(() => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      timersRef.current = timersRef.current.filter(t => t !== id);
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  const moveTo = useCallback((targetX: number, speedPctPerSec = 14): number => {
    const fromX = posXRef.current;
    const durSec = reduceMotion ? 0 : calcWalkDurationSec(fromX, targetX, speedPctPerSec);
    if (Math.abs(targetX - fromX) > 0.5) {
      setFacing(targetX >= fromX ? 'right' : 'left');
    }
    setMoveDurationSec(durSec);
    setPosX(targetX);
    posXRef.current = targetX;
    return Math.round(durSec * 1000);
  }, [reduceMotion]);

  // Hard reset whenever player selects a different gecko (zero animation bleed!)
  useEffect(() => {
    if (activeIdRef.current !== geckoId) {
      activeIdRef.current = geckoId;
      clearAllTimers();
      playerLockRef.current = false;
      setIsPlayerActionActive(false);
      setIsPouringWater(false);
      setFoodDrop('none');
      setIsBlinking(false);
      setMoveDurationSec(0);
      setPosX(POS_DEFAULT);
      posXRef.current = POS_DEFAULT;
      setFacing('right');
      setState('idle');
      stateRef.current = 'idle';
    }
  }, [geckoId, clearAllTimers]);

  // Cleanup on unmount
  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // Natural non-mechanical blinking overlay (pauses when eyes closed or tab hidden)
  useEffect(() => {
    if (reduceMotion || state === 'sleeping' || state === 'hiding') {
      setIsBlinking(false);
      return;
    }

    let waitId: number | undefined;
    let closeId: number | undefined;
    let doubleId: number | undefined;
    let cancelled = false;

    const scheduleBlink = () => {
      if (cancelled) return;
      const intervalMs = 2400 + Math.floor(Math.random() * 3200);
      waitId = window.setTimeout(() => {
        if (cancelled || document.hidden) {
          scheduleBlink();
          return;
        }
        setIsBlinking(true);
        closeId = window.setTimeout(() => {
          if (cancelled) return;
          setIsBlinking(false);
          // Occasional natural double-blink (18% chance)
          if (Math.random() < 0.18) {
            doubleId = window.setTimeout(() => {
              if (cancelled) return;
              setIsBlinking(true);
              closeId = window.setTimeout(() => {
                if (!cancelled) {
                  setIsBlinking(false);
                  scheduleBlink();
                }
              }, 130);
            }, 140);
          } else {
            scheduleBlink();
          }
        }, 150);
      }, intervalMs);
    };

    scheduleBlink();
    return () => {
      cancelled = true;
      if (waitId) window.clearTimeout(waitId);
      if (closeId) window.clearTimeout(closeId);
      if (doubleId) window.clearTimeout(doubleId);
    };
  }, [state, reduceMotion, geckoId]);

  // Low-frequency ambient life cycle (exploring, resting, hiding, sleeping)
  useEffect(() => {
    if (reduceMotion) return;

    const runAmbientStep = () => {
      if (document.hidden || playerLockRef.current) return;
      const cur = stateRef.current;

      // If tucked inside hide cave, smoothly exit back out after resting
      if (cur === 'hiding') {
        setState('exiting_hide');
        const outMs = moveTo(POS_HIDE_ENTRANCE + 4, 11);
        schedule(() => {
          if (!playerLockRef.current) setState('idle');
        }, outMs + 220);
        return;
      }

      if (cur !== 'idle' && cur !== 'resting') return;

      const roll = Math.random();
      if (roll < 0.34) {
        // Curious exploration with varied distance & pace (keeps outside enlarged hide wall)
        const target = 38 + Math.floor(Math.random() * 24);
        const speed = 10 + Math.random() * 6;
        setState('exploring');
        const ms = moveTo(target, speed);
        schedule(() => {
          if (!playerLockRef.current) setState('idle');
        }, ms + 1200);
      } else if (roll < 0.56) {
        // Enter the hide cave head-first, turn to peek at doorway, then exit later
        setState('entering_hide');
        const toEntranceMs = moveTo(POS_HIDE_ENTRANCE, 12);
        schedule(() => {
          if (playerLockRef.current) return;
          const intoCaveMs = moveTo(POS_HIDE_INSIDE, 9);
          schedule(() => {
            if (playerLockRef.current) return;
            setFacing('right');
            setState('hiding');
            schedule(() => {
              if (playerLockRef.current || stateRef.current !== 'hiding') return;
              setState('exiting_hide');
              const outMs = moveTo(POS_HIDE_ENTRANCE + 6, 11);
              schedule(() => {
                if (!playerLockRef.current) setState('idle');
              }, outMs + 250);
            }, 4600);
          }, intoCaveMs + 100);
        }, toEntranceMs + 120);
      } else if (roll < 0.74) {
        // Relaxed resting posture near basking slate
        setState('resting');
        schedule(() => {
          if (!playerLockRef.current && stateRef.current === 'resting') {
            setState('idle');
          }
        }, 4800);
      } else if (roll < 0.88) {
        // Walk onto warm basking slate and nap
        setState('walking');
        const ms = moveTo(45, 11);
        schedule(() => {
          if (playerLockRef.current) return;
          setFacing('right');
          setState('sleeping');
          schedule(() => {
            if (!playerLockRef.current && stateRef.current === 'sleeping') {
              setState('idle');
            }
          }, 6000);
        }, ms + 150);
      }
    };

    const interval = window.setInterval(runAmbientStep, 7600);
    return () => window.clearInterval(interval);
  }, [reduceMotion, geckoId, moveTo, schedule]);

  // --- Priority Player Action Sequences (always override ambient states) ---

  const triggerWaterSequence = useCallback(() => {
    clearAllTimers();
    playerLockRef.current = true;
    setIsPlayerActionActive(true);
    setFoodDrop('none');
    setIsPouringWater(true);

    const startFromHide = posXRef.current < POS_HIDE_ENTRANCE - 2;
    const walkDelay = startFromHide ? 260 : 0;

    if (startFromHide) {
      setState('exiting_hide');
    } else {
      setState('walking');
    }

    const walkMs = moveTo(POS_WATER, 18) + walkDelay;
    schedule(() => {
      setFacing('right');
      setState('drinking');
    }, Math.max(400, walkMs));

    schedule(() => setIsPouringWater(false), Math.max(1500, walkMs + 1100));
    schedule(() => {
      setState('idle');
      playerLockRef.current = false;
      setIsPlayerActionActive(false);
    }, Math.max(3300, walkMs + 2700));
  }, [clearAllTimers, moveTo, schedule]);

  const triggerEatSequence = useCallback((foodType: 'cricket' | 'dubia') => {
    clearAllTimers();
    playerLockRef.current = true;
    setIsPlayerActionActive(true);
    setIsPouringWater(false);
    setFoodDrop(foodType);

    const startFromHide = posXRef.current < POS_HIDE_ENTRANCE - 2;
    setState(startFromHide ? 'exiting_hide' : 'walking');

    const walkMs = moveTo(POS_FEED, 17);
    schedule(() => {
      setFacing('right');
      setState('eating');
    }, Math.max(420, walkMs));

    // Food disappears naturally after eating animation completes
    schedule(() => setFoodDrop('none'), Math.max(2100, walkMs + 1700));
    schedule(() => {
      setState('idle');
      playerLockRef.current = false;
      setIsPlayerActionActive(false);
    }, Math.max(2800, walkMs + 2350));
  }, [clearAllTimers, moveTo, schedule]);

  const triggerInteractSequence = useCallback(() => {
    clearAllTimers();
    playerLockRef.current = true;
    setIsPlayerActionActive(true);

    if (posXRef.current < POS_HIDE_ENTRANCE - 2) {
      setState('exiting_hide');
      const outMs = moveTo(POS_HIDE_ENTRANCE + 6, 15);
      schedule(() => {
        setState('interacting');
        schedule(() => {
          setState('idle');
          playerLockRef.current = false;
          setIsPlayerActionActive(false);
        }, 2100);
      }, outMs + 80);
      return;
    }

    setState('interacting');
    schedule(() => {
      setState('idle');
      playerLockRef.current = false;
      setIsPlayerActionActive(false);
    }, 2200);
  }, [clearAllTimers, moveTo, schedule]);

  const triggerToggleHide = useCallback(() => {
    if (playerLockRef.current) return;
    clearAllTimers();

    if (stateRef.current === 'hiding' || stateRef.current === 'entering_hide') {
      setState('exiting_hide');
      const outMs = moveTo(POS_HIDE_ENTRANCE + 8, 12);
      schedule(() => {
        if (!playerLockRef.current) setState('idle');
      }, outMs + 150);
    } else {
      setState('entering_hide');
      const toDoorMs = moveTo(POS_HIDE_ENTRANCE, 13);
      schedule(() => {
        if (playerLockRef.current) return;
        const inMs = moveTo(POS_HIDE_INSIDE, 9);
        schedule(() => {
          if (!playerLockRef.current) {
            setFacing('right');
            setState('hiding');
          }
        }, inMs + 100);
      }, toDoorMs + 80);
    }
  }, [clearAllTimers, moveTo, schedule]);

  const triggerRestToggle = useCallback(() => {
    if (playerLockRef.current) return;
    clearAllTimers();
    if (stateRef.current === 'sleeping' || stateRef.current === 'resting') {
      setState('idle');
    } else {
      setState('resting');
      schedule(() => {
        if (!playerLockRef.current && stateRef.current === 'resting') {
          setState('sleeping');
        }
      }, 2400);
    }
  }, [clearAllTimers, schedule]);

  const snapshot: GeckoBehaviorSnapshot = {
    state,
    isBlinking,
    posX,
    moveDurationSec,
    facing,
    isPouringWater,
    foodDrop,
    isPlayerActionActive
  };

  return {
    ...snapshot,
    triggerWaterSequence,
    triggerEatSequence,
    triggerInteractSequence,
    triggerToggleHide,
    triggerRestToggle
  };
}
