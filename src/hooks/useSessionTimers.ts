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
 * - Preserves active Timer, Stopwatch, and Focus sessions across mode switches.
 * - Uses timestamp-based calculations (zero 60fps RAF churn, zero drift).
 * - Keeps all React state updaters strictly pure; completion sounds and notices
 *   execute once via transition guards outside state updaters (Strict Mode safe).
 */
export function useSessionTimers({
  activeMode,
  soundEnabled,
  focusConfig,
  marathonConfig,
}: UseSessionTimersParams) {
  const [timer, setTimer] = useState<TimerState>(() => {
    const saved = loadPersistedTimer();
    return saved
      ? syncTimerState(saved, Date.now())
      : createTimerState(25 * MS_PER_MINUTE);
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

  // Refs synced to latest session state so ticks evaluate transitions cleanly
  // outside React state updaters (no side effects inside updaters).
  const timerRef = useRef(timer);
  timerRef.current = timer;

  const stopwatchRef = useRef(stopwatch);
  stopwatchRef.current = stopwatch;

  const focusRef = useRef(focus);
  focusRef.current = focus;

  // Transition & alert deduplication guards
  const timerPrevStatusRef = useRef(timer.status);
  const lastHandledFocusEndRef = useRef<number | null>(null);
  const timerHourRef = useRef(0);
  const timerBreakRef = useRef(0);
  const swHourRef = useRef(0);
  const swBreakRef = useRef(0);

  // Persist session states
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

  // Play finish tone once on Timer completion (works even if user switched modes)
  useEffect(() => {
    if (timerPrevStatusRef.current !== 'finished' && timer.status === 'finished') {
      if (soundEnabled) playFinishTone();
    }
    timerPrevStatusRef.current = timer.status;
  }, [timer.status, soundEnabled]);

  const anyRunning =
    timer.status === 'running' || stopwatch.running || focus.status === 'running';

  // Unified timestamp-driven UI refresh loop (50ms only when Stopwatch is visible & running; 200ms otherwise)
  useEffect(() => {
    if (!anyRunning) return;

    const tickIntervalMs =
      stopwatch.running && activeMode === 'stopwatch' ? 50 : 200;

    const tick = () => {
      const now = Date.now();
      setNowMs(now);

      // 1. Timer sync & Marathon alerts (pure transition evaluated outside updater)
      const currentTimer = timerRef.current;
      if (currentTimer.status === 'running') {
        const synced = syncTimerState(currentTimer, now);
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

        if (synced !== currentTimer) {
          timerRef.current = synced;
          setTimer(synced);
        }
      }

      // 2. Stopwatch Marathon alerts (without recreating interval on lap)
      const currentSw = stopwatchRef.current;
      if (currentSw.running) {
        const elapsed = getStopwatchElapsedMs(currentSw, now);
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

      // 3. Focus completion & phase transition (strictly guarded against duplicate handling)
      const currentFocus = focusRef.current;
      if (currentFocus.status === 'running' && currentFocus.endTimestamp !== null) {
        const completedEndTs = currentFocus.endTimestamp;
        const result = syncFocusState(currentFocus, focusConfig, now);
        if (result.phaseCompleted && lastHandledFocusEndRef.current !== completedEndTs) {
          lastHandledFocusEndRef.current = completedEndTs;
          focusRef.current = result.state;
          setFocus(result.state);
          if (soundEnabled) playFinishTone();
          setFocusPhaseNotice(
            focusConfig.autoStartNext
              ? `Started ${PHASE_LABELS[result.state.phase].toLowerCase()}.`
              : `${PHASE_LABELS[result.state.phase]} ready.`
          );
        }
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

  /* ---- Timer actions (pure updaters) ---- */
  const setTimerDuration = useCallback((totalMs: number) => {
    setTimerBreakNotice(null);
    timerHourRef.current = 0;
    timerBreakRef.current = 0;
    const next = createTimerState(totalMs);
    timerRef.current = next;
    setTimer(next);
  }, []);

  const toggleTimer = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setTimerBreakNotice(null);
    const current = timerRef.current;
    let next: TimerState;
    if (current.status === 'running') {
      next = pauseTimer(current, now);
    } else if (current.status === 'paused') {
      next = resumeTimer(current, now);
    } else {
      timerHourRef.current = 0;
      timerBreakRef.current = 0;
      next = startTimer(current, now);
    }
    timerRef.current = next;
    setTimer(next);
  }, []);

  const resetTimerSession = useCallback(() => {
    setTimerBreakNotice(null);
    timerHourRef.current = 0;
    timerBreakRef.current = 0;
    const next = resetTimer(timerRef.current);
    timerRef.current = next;
    setTimer(next);
  }, []);

  /* ---- Stopwatch actions (pure updaters) ---- */
  const toggleStopwatch = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const current = stopwatchRef.current;
    const next = current.running
      ? pauseStopwatch(current, now)
      : startStopwatch(current, now);
    stopwatchRef.current = next;
    setStopwatch(next);
  }, []);

  const lapStopwatch = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    const next = recordStopwatchLap(stopwatchRef.current, now);
    stopwatchRef.current = next;
    setStopwatch(next);
  }, []);

  const resetStopwatchSession = useCallback(() => {
    swHourRef.current = 0;
    swBreakRef.current = 0;
    setStopwatchBreakNotice(null);
    const next = resetStopwatch();
    stopwatchRef.current = next;
    setStopwatch(next);
  }, []);

  /* ---- Focus actions (pure updaters) ---- */
  const toggleFocus = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setFocusPhaseNotice(null);
    const current = focusRef.current;
    const next =
      current.status === 'running'
        ? pauseFocus(current, now)
        : startFocus(current, now);
    focusRef.current = next;
    setFocus(next);
  }, []);

  const resetFocusPhase = useCallback(() => {
    setFocusPhaseNotice(null);
    lastHandledFocusEndRef.current = null;
    const current = focusRef.current;
    const total = getPhaseDurationMs(current.phase, focusConfig);
    const next: FocusState = {
      ...current,
      status: 'idle',
      totalMs: total,
      endTimestamp: null,
      pausedRemainingMs: total,
    };
    focusRef.current = next;
    setFocus(next);
  }, [focusConfig]);

  const selectFocusPhase = useCallback(
    (phase: FocusPhase) => {
      setFocusPhaseNotice(null);
      lastHandledFocusEndRef.current = null;
      const total = getPhaseDurationMs(phase, focusConfig);
      const next: FocusState = {
        ...focusRef.current,
        phase,
        status: 'idle',
        totalMs: total,
        endTimestamp: null,
        pausedRemainingMs: total,
      };
      focusRef.current = next;
      setFocus(next);
    },
    [focusConfig]
  );

  const skipFocusPhase = useCallback(() => {
    setFocusPhaseNotice(null);
    lastHandledFocusEndRef.current = null;
    const next = advanceFocusPhase(
      focusRef.current,
      focusConfig,
      Date.now(),
      false,
      false
    );
    focusRef.current = next;
    setFocus(next);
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
