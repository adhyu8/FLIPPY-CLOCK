import { useCallback, useEffect, useRef, useState } from 'react';
import { playFinishTone, playSubtleChime } from '../engine/sound';
import {
  loadPersistedTimer,
  loadSessionFocus,
  loadSessionStopwatch,
  savePersistedTimer,
  saveSessionFocus,
  saveSessionStopwatch,
} from '../engine/storage';
import {
  advanceFocusPhase,
  createFocusState,
  createStopwatchState,
  createTimerState,
  getPhaseDurationMs,
  getStopwatchElapsedMs,
  getTimerRemainingMs,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  pauseFocus,
  pauseStopwatch,
  pauseTimer,
  recordStopwatchLap,
  resetStopwatch,
  resetTimer,
  resumeTimer,
  startFocus,
  startStopwatch,
  startTimer,
  syncFocusState,
  syncTimerState,
  type FocusState,
  type StopwatchState,
  type TimerState,
} from '../engine/timing';
import type { FocusConfig, FocusPhase, MarathonConfig, ModeId } from '../types';

const PHASE_LABELS: Record<FocusPhase, string> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};

interface UseSessionTimersParams {
  activeMode: ModeId;
  soundEnabled: boolean;
  focusConfig: FocusConfig;
  marathonConfig: MarathonConfig;
}

/**
 * Shared session-level timing hook lifted above mode views.
 * Prevents mode switching from resetting active Timer, Stopwatch, or Focus sessions,
 * uses timestamp-based scheduling (zero 60fps RAF churn), and cleans up every interval.
 */
export function useSessionTimers({
  activeMode,
  soundEnabled,
  focusConfig,
  marathonConfig,
}: UseSessionTimersParams) {
  const [timer, setTimer] = useState<TimerState>(() => {
    const saved = loadPersistedTimer();
    return saved ? syncTimerState(saved, Date.now()) : createTimerState(25 * MS_PER_MINUTE);
  });

  const [stopwatch, setStopwatch] = useState<StopwatchState>(() => {
    return loadSessionStopwatch() ?? createStopwatchState();
  });

  const [focus, setFocus] = useState<FocusState>(() => {
    const saved = loadSessionFocus();
    if (saved) {
      return syncFocusState(saved, focusConfig, Date.now()).state;
    }
    return createFocusState(focusConfig);
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [timerBreakNotice, setTimerBreakNotice] = useState<string | null>(null);
  const [stopwatchBreakNotice, setStopwatchBreakNotice] = useState<string | null>(null);
  const [focusPhaseNotice, setFocusPhaseNotice] = useState<string | null>(null);

  const timerPrevStatusRef = useRef(timer.status);
  const timerHourRef = useRef(0);
  const timerBreakRef = useRef(0);
  const swHourRef = useRef(0);
  const swBreakRef = useRef(0);
  const stopwatchRef = useRef(stopwatch);
  stopwatchRef.current = stopwatch;

  // Persist states cleanly
  useEffect(() => {
    savePersistedTimer(timer);
  }, [timer]);

  useEffect(() => {
    saveSessionStopwatch(stopwatch);
  }, [stopwatch]);

  useEffect(() => {
    saveSessionFocus(focus);
  }, [focus]);

  // Sync idle Focus phase duration when user edits Focus intervals in Settings
  useEffect(() => {
    setFocus((current) => {
      if (current.status !== 'idle') return current;
      const nextTotal = getPhaseDurationMs(current.phase, focusConfig);
      if (nextTotal === current.totalMs) return current;
      return {
        ...current,
        totalMs: nextTotal,
        pausedRemainingMs: nextTotal,
      };
    });
  }, [
    focusConfig.focusMinutes,
    focusConfig.shortBreakMinutes,
    focusConfig.longBreakMinutes,
    focusConfig,
  ]);

  // Play finish tone once on Timer completion (even if user switched modes)
  useEffect(() => {
    if (timerPrevStatusRef.current !== 'finished' && timer.status === 'finished') {
      if (soundEnabled) playFinishTone();
    }
    timerPrevStatusRef.current = timer.status;
  }, [timer.status, soundEnabled]);

  const anyRunning =
    timer.status === 'running' || stopwatch.running || focus.status === 'running';

  // Single unified display-refresh ticker (50ms only when Stopwatch is actively displayed & running; 200ms otherwise)
  useEffect(() => {
    if (!anyRunning) return;

    const tickIntervalMs =
      stopwatch.running && activeMode === 'stopwatch' ? 50 : 200;

    const tick = () => {
      const now = Date.now();
      setNowMs(now);

      // Sync Timer
      if (timer.status === 'running') {
        setTimer((current) => {
          const synced = syncTimerState(current, now);
          const rem = getTimerRemainingMs(synced, now);
          const elapsed = Math.max(0, synced.totalMs - rem);

          const elapsedHours = Math.floor(elapsed / MS_PER_HOUR);
          if (marathonConfig.hourEndChime && elapsedHours > timerHourRef.current) {
            timerHourRef.current = elapsedHours;
            if (soundEnabled) playSubtleChime(440);
          }

          if (marathonConfig.breakReminderMinutes > 0) {
            const intervalMs = marathonConfig.breakReminderMinutes * MS_PER_MINUTE;
            const count = Math.floor(elapsed / intervalMs);
            if (count > timerBreakRef.current) {
              timerBreakRef.current = count;
              setTimerBreakNotice(
                `${marathonConfig.breakReminderMinutes * count}m elapsed. Consider a brief break.`
              );
              if (soundEnabled) playSubtleChime(392);
            }
          }
          return synced;
        });
      }

      // Check Stopwatch Marathon alerts without recreating interval on lap
      if (stopwatchRef.current.running) {
        const elapsed = getStopwatchElapsedMs(stopwatchRef.current, now);
        const elapsedHours = Math.floor(elapsed / MS_PER_HOUR);
        if (marathonConfig.hourEndChime && elapsedHours > swHourRef.current) {
          swHourRef.current = elapsedHours;
          if (soundEnabled) playSubtleChime(440);
        }
        if (marathonConfig.breakReminderMinutes > 0) {
          const intervalMs = marathonConfig.breakReminderMinutes * MS_PER_MINUTE;
          const count = Math.floor(elapsed / intervalMs);
          if (count > swBreakRef.current) {
            swBreakRef.current = count;
            setStopwatchBreakNotice(
              `${marathonConfig.breakReminderMinutes * count}m elapsed. Consider a brief break.`
            );
            if (soundEnabled) playSubtleChime(392);
          }
        }
      }

      // Sync Focus
      if (focus.status === 'running') {
        setFocus((current) => {
          const result = syncFocusState(current, focusConfig, now);
          if (result.phaseCompleted) {
            if (soundEnabled) playFinishTone();
            setFocusPhaseNotice(
              focusConfig.autoStartNext
                ? `Started ${PHASE_LABELS[result.state.phase].toLowerCase()}.`
                : `${PHASE_LABELS[result.state.phase]} ready.`
            );
          }
          return result.state;
        });
      }
    };

    tick();
    const id = window.setInterval(tick, tickIntervalMs);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    anyRunning,
    activeMode,
    timer.status,
    stopwatch.running,
    focus.status,
    focusConfig,
    marathonConfig.hourEndChime,
    marathonConfig.breakReminderMinutes,
    soundEnabled,
  ]);

  /* ---- Timer actions ---- */
  const setTimerDuration = useCallback((totalMs: number) => {
    setTimerBreakNotice(null);
    timerHourRef.current = 0;
    timerBreakRef.current = 0;
    setTimer(createTimerState(totalMs));
  }, []);

  const toggleTimer = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setTimerBreakNotice(null);
    setTimer((current) => {
      if (current.status === 'running') return pauseTimer(current, now);
      if (current.status === 'paused') return resumeTimer(current, now);
      timerHourRef.current = 0;
      timerBreakRef.current = 0;
      return startTimer(current, now);
    });
  }, []);

  const resetTimerSession = useCallback(() => {
    setTimerBreakNotice(null);
    timerHourRef.current = 0;
    timerBreakRef.current = 0;
    setTimer((current) => resetTimer(current));
  }, []);

  /* ---- Stopwatch actions ---- */
  const toggleStopwatch = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setStopwatch((current) =>
      current.running ? pauseStopwatch(current, now) : startStopwatch(current, now)
    );
  }, []);

  const lapStopwatch = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setStopwatch((current) => recordStopwatchLap(current, now));
  }, []);

  const resetStopwatchSession = useCallback(() => {
    swHourRef.current = 0;
    swBreakRef.current = 0;
    setStopwatchBreakNotice(null);
    setStopwatch(resetStopwatch());
  }, []);

  /* ---- Focus actions ---- */
  const toggleFocus = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setFocusPhaseNotice(null);
    setFocus((current) =>
      current.status === 'running'
        ? pauseFocus(current, now)
        : startFocus(current, now)
    );
  }, []);

  const resetFocusPhase = useCallback(() => {
    setFocusPhaseNotice(null);
    setFocus((current) => {
      const total = getPhaseDurationMs(current.phase, focusConfig);
      return {
        ...current,
        status: 'idle',
        totalMs: total,
        endTimestamp: null,
        pausedRemainingMs: total,
      };
    });
  }, [focusConfig]);

  const selectFocusPhase = useCallback(
    (phase: FocusPhase) => {
      setFocusPhaseNotice(null);
      const total = getPhaseDurationMs(phase, focusConfig);
      setFocus((current) => ({
        ...current,
        phase,
        status: 'idle',
        totalMs: total,
        endTimestamp: null,
        pausedRemainingMs: total,
      }));
    },
    [focusConfig]
  );

  const skipFocusPhase = useCallback(() => {
    setFocusPhaseNotice(null);
    setFocus((current) =>
      advanceFocusPhase(current, focusConfig, Date.now(), false)
    );
  }, [focusConfig]);

  return {
    nowMs,
    timer,
    timerBreakNotice,
    dismissTimerBreakNotice: () => setTimerBreakNotice(null),
    setTimerDuration,
    toggleTimer,
    resetTimerSession,
    stopwatch,
    stopwatchBreakNotice,
    dismissStopwatchBreakNotice: () => setStopwatchBreakNotice(null),
    toggleStopwatch,
    lapStopwatch,
    resetStopwatchSession,
    focus,
    focusPhaseNotice,
    toggleFocus,
    resetFocusPhase,
    selectFocusPhase,
    skipFocusPhase,
  };
}
