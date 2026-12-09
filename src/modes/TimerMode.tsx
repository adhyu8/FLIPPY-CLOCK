import { Plus, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import {
  formatMinutesConversion,
  formatTimerDisplay,
  getTimerRemainingMs,
  MS_PER_MINUTE,
  parseHmsInput,
  parseMinutesInput,
  type TimerState,
} from '../engine/timing';
import type { ThemeDefinition, TimeGroup } from '../types';

const BUILTIN_PRESETS = [5, 10, 15, 25, 30, 45, 60, 90];

interface TimerModeProps {
  theme: ThemeDefinition;
  timer: TimerState;
  nowMs: number;
  breakNotice: string | null;
  onDismissBreakNotice: () => void;
  onSetDuration: (totalMs: number) => void;
  onToggleStartPause: () => void;
  onReset: () => void;
  flipMs: number;
  showHinge: boolean;
  userPresets: number[];
  onAddPreset: (minutes: number) => void;
  onRemovePreset: (minutes: number) => void;
  customNote?: string;
  startButtonLabel?: string;
  showPresets?: boolean;
  showButtons?: boolean;
  onCardFlip: () => void;
  registerActions: (actions: {
    toggleStartPause: () => void;
    reset: () => void;
  }) => void;
}

export function TimerMode({
  theme,
  timer,
  nowMs,
  breakNotice,
  onDismissBreakNotice,
  onSetDuration,
  onToggleStartPause,
  onReset,
  flipMs,
  showHinge,
  userPresets,
  onAddPreset,
  onRemovePreset,
  customNote,
  startButtonLabel = 'Start',
  showPresets = true,
  showButtons = true,
  onCardFlip,
  registerActions,
}: TimerModeProps) {
  const [entryMode, setEntryMode] = useState<'minutes' | 'hms'>('minutes');
  const [minutesInput, setMinutesInput] = useState(() =>
    String(Math.round(timer.totalMs / MS_PER_MINUTE))
  );
  const [hmsHours, setHmsHours] = useState(() =>
    String(Math.floor(timer.totalMs / 3_600_000))
  );
  const [hmsMinutes, setHmsMinutes] = useState(() =>
    String(Math.floor((timer.totalMs % 3_600_000) / MS_PER_MINUTE))
  );
  const [hmsSeconds, setHmsSeconds] = useState(() =>
    String(Math.floor((timer.totalMs % MS_PER_MINUTE) / 1000))
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [pendingPreset, setPendingPreset] = useState<number | null>(null);

  const isActiveSession = timer.status === 'running' || timer.status === 'paused';

  useEffect(() => {
    if (!isActiveSession) {
      setPendingPreset(null);
    }
  }, [isActiveSession]);

  const applyPresetImmediately = useCallback(
    (minutes: number) => {
      setPendingPreset(null);
      setInputError(null);
      setMinutesInput(String(minutes));
      const totalSec = Math.round(minutes * 60);
      setHmsHours(String(Math.floor(totalSec / 3600)));
      setHmsMinutes(String(Math.floor((totalSec % 3600) / 60)));
      setHmsSeconds(String(totalSec % 60));
      onSetDuration(minutes * MS_PER_MINUTE);
    },
    [onSetDuration]
  );

  const handleSelectPreset = useCallback(
    (minutes: number) => {
      // Never silently wipe a running or paused countdown
      if (timer.status === 'running' || timer.status === 'paused') {
        setPendingPreset(minutes);
        return;
      }
      applyPresetImmediately(minutes);
    },
    [timer.status, applyPresetImmediately]
  );

  const handleApplyMinutes = useCallback(() => {
    const parsed = parseMinutesInput(minutesInput);
    if (!parsed.valid) {
      setInputError(parsed.error ?? 'Enter a positive duration.');
      return;
    }
    setPendingPreset(null);
    setInputError(null);
    onSetDuration(parsed.totalMs);
  }, [minutesInput, onSetDuration]);

  const handleApplyHms = useCallback(() => {
    const parsed = parseHmsInput(hmsHours, hmsMinutes, hmsSeconds);
    if (!parsed.valid) {
      setInputError(parsed.error ?? 'Enter a positive duration.');
      return;
    }
    const mins = parsed.totalMs / MS_PER_MINUTE;
    setMinutesInput(Number.isInteger(mins) ? String(mins) : mins.toFixed(2));
    setPendingPreset(null);
    setInputError(null);
    onSetDuration(parsed.totalMs);
  }, [hmsHours, hmsMinutes, hmsSeconds, onSetDuration]);

  useEffect(() => {
    registerActions({
      toggleStartPause: onToggleStartPause,
      reset: () => {
        setPendingPreset(null);
        onReset();
      },
    });
  }, [registerActions, onToggleStartPause, onReset]);

  const remainingMs = getTimerRemainingMs(timer, nowMs);
  const display = formatTimerDisplay(remainingMs, timer.cardCount);
  const progressRatio =
    timer.totalMs > 0
      ? Math.max(0, Math.min(1, (timer.totalMs - remainingMs) / timer.totalMs))
      : 0;

  const groups: TimeGroup[] =
    display.cardCount === 3
      ? [
          { id: 'hours', value: display.hours, label: 'Hours' },
          { id: 'minutes', value: display.minutes, label: 'Minutes' },
          { id: 'seconds', value: display.seconds, label: 'Seconds' },
        ]
      : [
          { id: 'minutes', value: display.minutes, label: 'Minutes' },
          { id: 'seconds', value: display.seconds, label: 'Seconds' },
        ];

  const parsedPreview = parseMinutesInput(minutesInput);
  const liveConversion = parsedPreview.valid
    ? formatMinutesConversion(parsedPreview.minutes)
    : '';

  const activePresetMinutes =
    timer.status === 'idle' ? timer.totalMs / MS_PER_MINUTE : null;

  const primaryLabel =
    timer.status === 'running'
      ? 'Pause'
      : timer.status === 'paused'
        ? 'Resume'
        : startButtonLabel.trim() || 'Start';

  const canSavePreset =
    parsedPreview.valid &&
    !BUILTIN_PRESETS.includes(parsedPreview.minutes) &&
    !userPresets.includes(parsedPreview.minutes);

  return (
    <div className="flex w-full max-w-full flex-col items-center justify-center gap-5 px-4 py-6 pb-16">
      <TimepieceDisplay
        groups={groups}
        theme={theme}
        flipMs={flipMs}
        showHinge={showHinge}
        onCardFlip={onCardFlip}
        slotContext={{
          mode: 'timer',
          timerTotalMs: timer.totalMs,
          timerRemainingMs: remainingMs,
          timerStatus: timer.status,
          customNote,
        }}
      />

      {/* Quiet status line & thin progress hairline when active or finished */}
      {(isActiveSession || timer.status === 'finished') && (
        <div className="flex w-full max-w-[360px] flex-col items-center gap-2">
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
          <p
            role="status"
            aria-live="polite"
            className="text-xs font-medium tracking-wide"
            style={{
              fontFamily: 'var(--mono-font)',
              color:
                timer.status === 'finished' ? 'var(--accent)' : 'var(--muted)',
            }}
          >
            {timer.status === 'finished'
              ? "Time's up."
              : timer.status === 'running'
                ? 'Running'
                : 'Paused'}
          </p>
        </div>
      )}

      {/* In-page confirmation when clicking a preset during an active/paused countdown */}
      {pendingPreset !== null && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-center gap-3 rounded-lg px-3.5 py-2 text-xs"
          style={{
            backgroundColor: 'var(--card)',
            border: '1px solid var(--outline)',
            color: 'var(--digit)',
          }}
        >
          <span>
            Replace {timer.status} timer with {pendingPreset} min?
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyPresetImmediately(pendingPreset)}
              className="cursor-pointer rounded px-2.5 py-1 font-semibold transition-opacity hover:opacity-90"
              style={{
                backgroundColor: 'var(--accent)',
                color: 'var(--on-accent)',
              }}
            >
              Replace
            </button>
            <button
              type="button"
              onClick={() => setPendingPreset(null)}
              className="cursor-pointer rounded px-2 py-1 transition-opacity hover:opacity-80"
              style={{
                color: 'var(--muted)',
                border: '1px solid var(--outline)',
              }}
            >
              Keep current
            </button>
          </div>
        </div>
      )}

      {/* Optional Marathon break reminder */}
      {breakNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 text-xs"
          style={{ color: 'var(--muted)' }}
        >
          <span>{breakNotice}</span>
          <button
            type="button"
            onClick={onDismissBreakNotice}
            className="cursor-pointer underline underline-offset-2 transition-opacity hover:opacity-80"
            style={{ color: 'var(--digit)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Primary action row + presets */}
      {(showPresets || showButtons) && (
        <div className="flex w-full max-w-[600px] flex-col items-center gap-4">
          {showButtons && (
            <div className="grid w-full max-w-[300px] grid-cols-[1fr_auto_1fr] items-center gap-3">
              <div aria-hidden="true" />
              <button
                type="button"
                onClick={onToggleStartPause}
                className="cursor-pointer rounded-full px-7 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--accent)',
                  color: 'var(--on-accent)',
                }}
              >
                {primaryLabel}
              </button>

              <button
                type="button"
                onClick={() => {
                  setPendingPreset(null);
                  onReset();
                }}
                aria-label="Reset timer"
                title="Reset (R)"
                className="flex h-10 w-10 cursor-pointer items-center justify-center justify-self-start rounded-full transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: 'var(--card)',
                  color: 'var(--digit)',
                  border: '1px solid var(--outline)',
                }}
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          )}

          {showPresets && (
            <div
              className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1"
              aria-label="Timer presets in minutes"
            >
              {BUILTIN_PRESETS.map((min) => {
                const isActive = activePresetMinutes === min;
                const isPending = pendingPreset === min;
                return (
                  <button
                    key={min}
                    type="button"
                    onClick={() => handleSelectPreset(min)}
                    aria-pressed={isActive}
                    className="cursor-pointer px-2.5 py-1.5 text-xs font-medium tabular-nums transition-colors"
                    style={{
                      color:
                        isActive || isPending ? 'var(--digit)' : 'var(--muted)',
                      borderBottom:
                        isActive || isPending
                          ? '2px solid var(--accent)'
                          : '2px solid transparent',
                      opacity: isActiveSession && !isPending ? 0.65 : 1,
                    }}
                  >
                    {min}m
                  </button>
                );
              })}

              {userPresets.map((min) => {
                const isActive = activePresetMinutes === min;
                const isPending = pendingPreset === min;
                return (
                  <span
                    key={`u-${min}`}
                    className="inline-flex items-center gap-0.5"
                  >
                    <button
                      type="button"
                      onClick={() => handleSelectPreset(min)}
                      aria-pressed={isActive}
                      className="cursor-pointer py-1.5 pl-2.5 pr-0.5 text-xs font-medium tabular-nums transition-colors"
                      style={{
                        color:
                          isActive || isPending
                            ? 'var(--digit)'
                            : 'var(--muted)',
                        borderBottom:
                          isActive || isPending
                            ? '2px solid var(--accent)'
                            : '2px solid transparent',
                        opacity: isActiveSession && !isPending ? 0.65 : 1,
                      }}
                    >
                      {min}m
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemovePreset(min)}
                      aria-label={`Remove ${min} minute preset`}
                      className="cursor-pointer p-1 opacity-60 transition-opacity hover:opacity-100"
                      style={{ color: 'var(--muted)' }}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                );
              })}
            </div>
          )}

          {/* Uncapped Minutes-first / H:M:S custom duration entry */}
          {timer.status !== 'running' && (
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex flex-wrap items-center justify-center gap-2 text-xs">
                <div
                  className="flex items-center gap-1 pr-1"
                  role="tablist"
                  aria-label="Duration input format"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={entryMode === 'minutes'}
                    onClick={() => {
                      setEntryMode('minutes');
                      setInputError(null);
                    }}
                    className="cursor-pointer px-1.5 py-1 transition-colors"
                    style={{
                      color:
                        entryMode === 'minutes'
                          ? 'var(--digit)'
                          : 'var(--muted)',
                      borderBottom:
                        entryMode === 'minutes'
                          ? '1.5px solid var(--accent)'
                          : '1.5px solid transparent',
                    }}
                  >
                    Minutes
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={entryMode === 'hms'}
                    onClick={() => {
                      setEntryMode('hms');
                      setInputError(null);
                    }}
                    className="cursor-pointer px-1.5 py-1 transition-colors"
                    style={{
                      color:
                        entryMode === 'hms' ? 'var(--digit)' : 'var(--muted)',
                      borderBottom:
                        entryMode === 'hms'
                          ? '1.5px solid var(--accent)'
                          : '1.5px solid transparent',
                    }}
                  >
                    H:M:S
                  </button>
                </div>

                {entryMode === 'minutes' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyMinutes();
                    }}
                    className="flex items-center gap-2"
                  >
                    <label htmlFor="timer-min-input" className="sr-only">
                      Minutes
                    </label>
                    <input
                      id="timer-min-input"
                      type="text"
                      inputMode="decimal"
                      value={minutesInput}
                      onChange={(e) => {
                        setMinutesInput(e.target.value);
                        setInputError(null);
                      }}
                      placeholder="600"
                      className="w-20 bg-transparent px-1.5 py-1 text-center tabular-nums"
                      style={{
                        color: 'var(--digit)',
                        borderBottom: '1px solid var(--outline)',
                        fontFamily: 'var(--mono-font)',
                      }}
                    />
                    <span style={{ color: 'var(--muted)' }}>min</span>
                    <button
                      type="submit"
                      className="cursor-pointer rounded-md px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
                      style={{
                        color: 'var(--digit)',
                        border: '1px solid var(--outline)',
                      }}
                    >
                      Set
                    </button>
                    {canSavePreset && (
                      <button
                        type="button"
                        onClick={() => onAddPreset(parsedPreview.minutes)}
                        title="Save preset"
                        className="inline-flex cursor-pointer items-center gap-1 px-2 py-1 transition-opacity hover:opacity-80"
                        style={{ color: 'var(--muted)' }}
                      >
                        <Plus className="h-3 w-3" />
                        Save
                      </button>
                    )}
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyHms();
                    }}
                    className="flex items-center gap-1.5"
                  >
                    <label htmlFor="hms-h" className="sr-only">
                      Hours
                    </label>
                    <input
                      id="hms-h"
                      type="text"
                      inputMode="numeric"
                      value={hmsHours}
                      onChange={(e) => {
                        setHmsHours(e.target.value);
                        setInputError(null);
                      }}
                      className="w-14 bg-transparent px-1 py-1 text-center tabular-nums"
                      style={{
                        color: 'var(--digit)',
                        borderBottom: '1px solid var(--outline)',
                        fontFamily: 'var(--mono-font)',
                      }}
                      aria-label="Hours"
                    />
                    <span style={{ color: 'var(--muted)' }}>h</span>
                    <input
                      id="hms-m"
                      type="text"
                      inputMode="numeric"
                      value={hmsMinutes}
                      onChange={(e) => {
                        setHmsMinutes(e.target.value);
                        setInputError(null);
                      }}
                      className="w-12 bg-transparent px-1 py-1 text-center tabular-nums"
                      style={{
                        color: 'var(--digit)',
                        borderBottom: '1px solid var(--outline)',
                        fontFamily: 'var(--mono-font)',
                      }}
                      aria-label="Minutes"
                    />
                    <span style={{ color: 'var(--muted)' }}>m</span>
                    <input
                      id="hms-s"
                      type="text"
                      inputMode="numeric"
                      value={hmsSeconds}
                      onChange={(e) => {
                        setHmsSeconds(e.target.value);
                        setInputError(null);
                      }}
                      className="w-12 bg-transparent px-1 py-1 text-center tabular-nums"
                      style={{
                        color: 'var(--digit)',
                        borderBottom: '1px solid var(--outline)',
                        fontFamily: 'var(--mono-font)',
                      }}
                      aria-label="Seconds"
                    />
                    <span style={{ color: 'var(--muted)' }}>s</span>
                    <button
                      type="submit"
                      className="ml-1 cursor-pointer rounded-md px-2.5 py-1 font-medium transition-opacity hover:opacity-80"
                      style={{
                        color: 'var(--digit)',
                        border: '1px solid var(--outline)',
                      }}
                    >
                      Set
                    </button>
                  </form>
                )}
              </div>

              {inputError ? (
                <p
                  role="alert"
                  className="text-xs"
                  style={{ color: 'var(--accent)' }}
                >
                  {inputError}
                </p>
              ) : (
                entryMode === 'minutes' &&
                liveConversion && (
                  <p
                    className="text-xs tabular-nums"
                    style={{
                      fontFamily: 'var(--mono-font)',
                      color: 'var(--muted)',
                    }}
                  >
                    {liveConversion}
                  </p>
                )
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
