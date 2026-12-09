import { RotateCcw, SkipForward } from 'lucide-react';
import { useEffect, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import {
  determineTimerCardCount,
  formatTimerDisplay,
  getFocusRemainingMs,
  type FocusState,
} from '../engine/timing';
import type { FocusConfig, FocusPhase, ThemeDefinition, TimeGroup } from '../types';

interface FocusModeProps {
  theme: ThemeDefinition;
  focus: FocusState;
  nowMs: number;
  phaseNotice: string | null;
  onToggle: () => void;
  onReset: () => void;
  onSelectPhase: (phase: FocusPhase) => void;
  onSkip: () => void;
  flipMs: number;
  showHinge: boolean;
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
  focus,
  nowMs,
  phaseNotice,
  onToggle,
  onReset,
  onSelectPhase,
  onSkip,
  flipMs,
  showHinge,
  focusConfig,
  customNote,
  onCardFlip,
  registerActions,
}: FocusModeProps) {
  const [pendingPhase, setPendingPhase] = useState<FocusPhase | null>(null);

  useEffect(() => {
    if (focus.status !== 'running') {
      setPendingPhase(null);
    }
  }, [focus.status]);

  useEffect(() => {
    registerActions({
      toggleStartPause: onToggle,
      reset: () => {
        setPendingPhase(null);
        onReset();
      },
    });
  }, [registerActions, onToggle, onReset]);

  const handlePhaseClick = (phase: FocusPhase) => {
    if (phase === focus.phase) return;
    if (focus.status === 'running') {
      setPendingPhase(phase);
      return;
    }
    setPendingPhase(null);
    onSelectPhase(phase);
  };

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
    <div className="flex w-full max-w-full flex-col items-center justify-center gap-5 px-4 py-6 pb-16">
      {/* Symmetrical quiet phase switcher */}
      <div
        className="grid w-full max-w-[300px] grid-cols-3 text-center text-xs font-medium"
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
              onClick={() => handlePhaseClick(phase)}
              className="mx-auto cursor-pointer px-1 pb-1.5 whitespace-nowrap transition-colors"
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

      {pendingPhase !== null && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 rounded-lg px-3.5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--card)',
            border: '1px solid var(--outline)',
            color: 'var(--digit)',
          }}
        >
          <span>Switch to {PHASE_LABELS[pendingPhase].toLowerCase()}?</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onSelectPhase(pendingPhase);
                setPendingPhase(null);
              }}
              className="cursor-pointer rounded px-2.5 py-1 font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              Switch
            </button>
            <button
              type="button"
              onClick={() => setPendingPhase(null)}
              className="cursor-pointer rounded px-2 py-1 transition-opacity hover:opacity-80"
              style={{
                color: 'var(--muted)',
                border: '1px solid var(--outline)',
              }}
            >
              Stay
            </button>
          </div>
        </div>
      )}

      <div className="flex w-full max-w-[360px] flex-col items-center gap-3">
        {/* Thin session progress hairline */}
        <div
          className="h-[3px] w-full overflow-hidden rounded-full"
          style={{ backgroundColor: 'var(--outline)' }}
          aria-hidden="true"
        >
          <div
            className="h-full transition-[width] duration-200 ease-out"
            style={{
              width: `${Math.round(progressRatio * 100)}%`,
              backgroundColor: 'var(--accent)',
            }}
          />
        </div>

        <div className="grid w-full max-w-[300px] grid-cols-[1fr_auto_1fr] items-center gap-3">
          <button
            type="button"
            onClick={() => {
              setPendingPhase(null);
              onReset();
            }}
            aria-label="Reset current phase"
            title="Reset (R)"
            className="flex h-10 w-10 cursor-pointer items-center justify-center justify-self-end rounded-full transition-opacity hover:opacity-80"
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
            onClick={onToggle}
            className="cursor-pointer rounded-full px-7 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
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
            onClick={() => {
              setPendingPhase(null);
              onSkip();
            }}
            aria-label="Skip to next phase"
            title="Next phase"
            className="flex h-10 w-10 cursor-pointer items-center justify-center justify-self-start rounded-full transition-opacity hover:opacity-80"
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
          role="status"
          aria-live="polite"
          className="text-xs tabular-nums select-none"
          style={{
            fontFamily: 'var(--mono-font)',
            color: 'var(--muted)',
          }}
        >
          Session {currentInCycle} of {target} · {PHASE_LABELS[focus.phase]}
          {phaseNotice ? ` · ${phaseNotice}` : ''}
        </p>
      </div>
    </div>
  );
}
