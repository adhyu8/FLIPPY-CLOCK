import { RotateCcw, SkipForward } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import { playFinishTone } from '../engine/sound';
import {
  advanceFocusPhase,
  createFocusState,
  determineTimerCardCount,
  formatTimerDisplay,
  getFocusRemainingMs,
  getPhaseDurationMs,
  pauseFocus,
  startFocus,
  syncFocusState,
  type FocusState,
} from '../engine/timing';
import type { FocusConfig, FocusPhase, ThemeDefinition, TimeGroup } from '../types';

interface FocusModeProps {
  theme: ThemeDefinition;
  flipMs: number;
  showHinge: boolean;
  soundEnabled: boolean;
  focusConfig: FocusConfig;
  customNote?: string;
  onCardFlip: () => void;
  registerActions: (actions: {
    toggleStartPause: () => void;
    reset: () => void;
  }) => void;
}

const PHASE_LABELS: Record<FocusPhase, string> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};

export function FocusMode({
  theme,
  flipMs,
  showHinge,
  soundEnabled,
  focusConfig,
  customNote,
  onCardFlip,
  registerActions,
}: FocusModeProps) {
  const [focus, setFocus] = useState<FocusState>(() =>
    createFocusState(focusConfig)
  );
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [phaseNotice, setPhaseNotice] = useState<string | null>(null);

  // Sync idle duration when user adjusts Focus settings in drawer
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

  useEffect(() => {
    if (focus.status !== 'running') return;

    const tick = () => {
      const now = Date.now();
      setNowMs(now);
      setFocus((current) => {
        const result = syncFocusState(current, focusConfig, now);
        if (result.phaseCompleted) {
          if (soundEnabled) playFinishTone();
          setPhaseNotice(
            focusConfig.autoStartNext
              ? `Started ${PHASE_LABELS[result.state.phase].toLowerCase()}.`
              : `${PHASE_LABELS[result.state.phase]} ready.`
          );
        }
        return result.state;
      });
    };

    tick();
    const id = window.setInterval(tick, 200);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') tick();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [focus.status, focusConfig, soundEnabled]);

  const handleToggle = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setPhaseNotice(null);
    setFocus((current) =>
      current.status === 'running'
        ? pauseFocus(current, now)
        : startFocus(current, now)
    );
  }, []);

  const handleReset = useCallback(() => {
    setPhaseNotice(null);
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

  const handleSelectPhase = useCallback(
    (phase: FocusPhase) => {
      setPhaseNotice(null);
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

  const handleSkip = useCallback(() => {
    setPhaseNotice(null);
    setFocus((current) =>
      advanceFocusPhase(current, focusConfig, Date.now(), false)
    );
  }, [focusConfig]);

  useEffect(() => {
    registerActions({
      toggleStartPause: handleToggle,
      reset: handleReset,
    });
  }, [registerActions, handleToggle, handleReset]);

  const remainingMs = getFocusRemainingMs(focus, nowMs);
  const cardCount = determineTimerCardCount(focus.totalMs);
  const display = formatTimerDisplay(remainingMs, cardCount);

  const groups: TimeGroup[] =
    cardCount === 3
      ? [
          { id: 'hours', value: display.hours, label: 'Hours' },
          { id: 'minutes', value: display.minutes, label: 'Minutes' },
          { id: 'seconds', value: display.seconds, label: 'Seconds' },
        ]
      : [
          { id: 'minutes', value: display.minutes, label: 'Minutes' },
          { id: 'seconds', value: display.seconds, label: 'Seconds' },
        ];

  const progressRatio =
    focus.totalMs > 0
      ? Math.max(0, Math.min(1, (focus.totalMs - remainingMs) / focus.totalMs))
      : 0;

  const target = Math.max(1, focusConfig.sessionsBeforeLongBreak);
  const currentInCycle = (focus.completedSessions % target) + 1;

  return (
    <div className="flex w-full flex-col items-center justify-center gap-5 px-4 pb-16">
      {/* Quiet phase switcher */}
      <div
        className="flex items-center gap-5 text-xs font-medium"
        role="tablist"
        aria-label="Focus phase"
      >
        {(['focus', 'shortBreak', 'longBreak'] as FocusPhase[]).map((phase) => {
          const active = focus.phase === phase;
          return (
            <button
              key={phase}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSelectPhase(phase)}
              className="cursor-pointer pb-1 transition-colors"
              style={{
                color: active ? 'var(--digit)' : 'var(--muted)',
                borderBottom: active
                  ? '2px solid var(--accent)'
                  : '2px solid transparent',
              }}
            >
              {PHASE_LABELS[phase]}
            </button>
          );
        })}
      </div>

      <TimepieceDisplay
        groups={groups}
        theme={theme}
        flipMs={flipMs}
        showHinge={showHinge}
        onCardFlip={onCardFlip}
        slotContext={{
          mode: 'focus',
          focusPhase: focus.phase,
          focusCompletedSessions: focus.completedSessions,
          focusSessionsTarget: target,
          focusProgressRatio: progressRatio,
          customNote,
        }}
      />

      <div className="flex flex-col items-center gap-2.5">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleToggle}
            className="cursor-pointer rounded-full px-6 py-2 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-90"
            style={{
              backgroundColor: 'var(--accent)',
              color: 'var(--on-accent)',
            }}
          >
            {focus.status === 'running'
              ? 'Pause'
              : focus.status === 'paused'
                ? 'Resume'
                : 'Start'}
          </button>

          <button
            type="button"
            onClick={handleReset}
            aria-label="Reset current phase"
            title="Reset (R)"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--card)',
              color: 'var(--digit)',
              border: '1px solid var(--outline)',
            }}
          >
            <RotateCcw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={handleSkip}
            aria-label="Skip to next phase"
            title="Next phase"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full transition-opacity hover:opacity-80"
            style={{
              backgroundColor: 'var(--card)',
              color: 'var(--digit)',
              border: '1px solid var(--outline)',
            }}
          >
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        <p
          className="text-xs tabular-nums select-none"
          style={{
            fontFamily: 'var(--mono-font)',
            color: 'var(--muted)',
          }}
        >
          Session {currentInCycle} of {target}
          {phaseNotice ? ` · ${phaseNotice}` : ''}
        </p>
      </div>
    </div>
  );
}
