import { RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import {
  formatTimerDisplay,
  getTimerRemainingMs,
  MS_PER_MINUTE,
  parseHmsInput,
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
  onRemovePreset,
  customNote,
  startButtonLabel = 'Start',
  showPresets = true,
  showButtons = true,
  onCardFlip,
  registerActions,
}: TimerModeProps) {
  const initialTotalSec = Math.round(timer.totalMs / 1000);
  const initialHours = Math.floor(initialTotalSec / 3600);
  const initialMinutes = Math.floor((initialTotalSec % 3600) / 60);
  const initialSeconds = initialTotalSec % 60;

  const [hmsHours, setHmsHours] = useState(() =>
    initialHours > 0 ? String(initialHours) : ''
  );
  const [hmsMinutes, setHmsMinutes] = useState(() =>
    initialMinutes > 0 ? String(initialMinutes) : ''
  );
  const [hmsSeconds, setHmsSeconds] = useState(() =>
    initialSeconds > 0 ? String(initialSeconds) : ''
  );
  const [inputError, setInputError] = useState<string | null>(null);
  const [pendingPreset, setPendingPreset] = useState<number | null>(null);

  const isActiveSession = timer.status === 'running' || timer.status === 'paused';

  useEffect(() => {
    if (!isActiveSession) {
      setPendingPreset(null);
    }
  }, [isActiveSession]);

  const syncFieldsFromMs = useCallback((totalMs: number) => {
    const totalSec = Math.max(0, Math.round(totalMs / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    setHmsHours(h > 0 ? String(h) : '');
    setHmsMinutes(m > 0 ? String(m) : '');
    setHmsSeconds(s > 0 ? String(s) : '');
  }, []);

  const applyPresetImmediately = useCallback(
    (minutes: number) => {
      const totalMs = minutes * MS_PER_MINUTE;
      setPendingPreset(null);
      setInputError(null);
      syncFieldsFromMs(totalMs);
      onSetDuration(totalMs);
    },
    [onSetDuration, syncFieldsFromMs]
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

  const handleApplyHms = useCallback(() => {
    const parsed = parseHmsInput(hmsHours, hmsMinutes, hmsSeconds);
    if (!parsed.valid) {
      setInputError(parsed.error ?? 'Enter a positive duration.');
      return;
    }
    setPendingPreset(null);
    setInputError(null);
    syncFieldsFromMs(parsed.totalMs);
    onSetDuration(parsed.totalMs);
  }, [hmsHours, hmsMinutes, hmsSeconds, onSetDuration, syncFieldsFromMs]);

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

  const activePresetMinutes =
    timer.status === 'idle' ? timer.totalMs / MS_PER_MINUTE : null;

  const primaryLabel =
    timer.status === 'running'
      ? 'Pause'
      : timer.status === 'paused'
        ? 'Resume'
        : startButtonLabel.trim() || 'Start';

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

          {(showPresets || timer.status !== 'running') && (
            <section
              aria-labelledby="timer-duration-heading"
              className="mt-1 flex w-full max-w-[460px] flex-col items-center gap-3.5"
            >
              <h2
                id="timer-duration-heading"
                className="text-xs font-medium tracking-[0.02em] select-none"
                style={{ color: 'var(--muted)' }}
              >
                Choose duration
              </h2>

              {showPresets && (
                <div className="flex w-full flex-col items-center gap-2">
                  <div
                    role="group"
                    aria-label="Timer presets in minutes"
                    className="grid grid-cols-4 justify-items-center gap-1 sm:flex sm:flex-wrap sm:items-center sm:justify-center sm:gap-1.5"
                  >
                    {BUILTIN_PRESETS.map((min) => {
                      const isActive = activePresetMinutes === min;
                      const isPending = pendingPreset === min;
                      const highlighted = isActive || isPending;
                      return (
                        <button
                          key={min}
                          type="button"
                          onClick={() => handleSelectPreset(min)}
                          aria-pressed={isActive}
                          className="min-h-[34px] min-w-[44px] cursor-pointer rounded-full px-3 py-1.5 text-center text-xs whitespace-nowrap tabular-nums transition-all duration-150 hover:opacity-100"
                          style={{
                            backgroundColor: highlighted
                              ? 'color-mix(in srgb, var(--accent) 15%, var(--card))'
                              : 'transparent',
                            color: highlighted
                              ? 'var(--digit)'
                              : 'var(--muted)',
                            fontWeight: highlighted ? 600 : 500,
                            opacity:
                              isActiveSession && !isPending
                                ? 0.65
                                : highlighted
                                  ? 1
                                  : 0.86,
                          }}
                        >
                          {min}m
                        </button>
                      );
                    })}
                  </div>

                  {userPresets.length > 0 && (
                    <div
                      className="flex flex-wrap items-center justify-center gap-1.5"
                      aria-label="Saved presets"
                    >
                      {userPresets.map((min) => {
                        const isActive = activePresetMinutes === min;
                        const isPending = pendingPreset === min;
                        const highlighted = isActive || isPending;
                        return (
                          <span
                            key={`u-${min}`}
                            className="inline-flex items-center rounded-full pl-1"
                            style={{
                              backgroundColor: highlighted
                                ? 'color-mix(in srgb, var(--accent) 15%, var(--card))'
                                : 'transparent',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleSelectPreset(min)}
                              aria-pressed={isActive}
                              className="min-h-[30px] cursor-pointer px-2 py-1 text-xs tabular-nums transition-colors"
                              style={{
                                color: highlighted
                                  ? 'var(--digit)'
                                  : 'var(--muted)',
                                fontWeight: highlighted ? 600 : 500,
                              }}
                            >
                              {min}m
                            </button>
                            <button
                              type="button"
                              onClick={() => onRemovePreset(min)}
                              aria-label={`Remove ${min} minute preset`}
                              className="cursor-pointer p-1.5 opacity-60 transition-opacity hover:opacity-100"
                              style={{ color: 'var(--muted)' }}
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {timer.status !== 'running' && (
                <div className="flex flex-col items-center gap-2 pt-0.5">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleApplyHms();
                    }}
                    aria-label="Custom duration"
                    className="flex items-start justify-center gap-3.5 sm:gap-4"
                  >
                    <div className="flex items-start gap-1.5 sm:gap-2">
                      <div className="flex flex-col items-center gap-1">
                        <input
                          id="hms-h"
                          type="text"
                          inputMode="numeric"
                          value={hmsHours}
                          onChange={(e) => {
                            setHmsHours(e.target.value);
                            setInputError(null);
                          }}
                          placeholder="00"
                          aria-label="Hours"
                          className="h-8 w-11 rounded-[4px] bg-transparent text-center text-[15px] font-medium tabular-nums transition-colors sm:w-12"
                          style={{
                            color: 'var(--digit)',
                            borderBottom: '1.5px solid var(--outline)',
                            fontFamily: 'var(--mono-font)',
                          }}
                        />
                        <label
                          htmlFor="hms-h"
                          className="cursor-pointer text-[10px] font-medium tracking-[0.04em] select-none"
                          style={{ color: 'var(--muted)' }}
                        >
                          hr
                        </label>
                      </div>

                      <span
                        aria-hidden="true"
                        className="pt-1 text-sm font-medium select-none"
                        style={{ color: 'var(--muted)', opacity: 0.45 }}
                      >
                        :
                      </span>

                      <div className="flex flex-col items-center gap-1">
                        <input
                          id="hms-m"
                          type="text"
                          inputMode="numeric"
                          value={hmsMinutes}
                          onChange={(e) => {
                            setHmsMinutes(e.target.value);
                            setInputError(null);
                          }}
                          placeholder="00"
                          aria-label="Minutes"
                          className="h-8 w-11 rounded-[4px] bg-transparent text-center text-[15px] font-medium tabular-nums transition-colors sm:w-12"
                          style={{
                            color: 'var(--digit)',
                            borderBottom: '1.5px solid var(--outline)',
                            fontFamily: 'var(--mono-font)',
                          }}
                        />
                        <label
                          htmlFor="hms-m"
                          className="cursor-pointer text-[10px] font-medium tracking-[0.04em] select-none"
                          style={{ color: 'var(--muted)' }}
                        >
                          min
                        </label>
                      </div>

                      <span
                        aria-hidden="true"
                        className="pt-1 text-sm font-medium select-none"
                        style={{ color: 'var(--muted)', opacity: 0.45 }}
                      >
                        :
                      </span>

                      <div className="flex flex-col items-center gap-1">
                        <input
                          id="hms-s"
                          type="text"
                          inputMode="numeric"
                          value={hmsSeconds}
                          onChange={(e) => {
                            setHmsSeconds(e.target.value);
                            setInputError(null);
                          }}
                          placeholder="00"
                          aria-label="Seconds"
                          className="h-8 w-11 rounded-[4px] bg-transparent text-center text-[15px] font-medium tabular-nums transition-colors sm:w-12"
                          style={{
                            color: 'var(--digit)',
                            borderBottom: '1.5px solid var(--outline)',
                            fontFamily: 'var(--mono-font)',
                          }}
                        />
                        <label
                          htmlFor="hms-s"
                          className="cursor-pointer text-[10px] font-medium tracking-[0.04em] select-none"
                          style={{ color: 'var(--muted)' }}
                        >
                          sec
                        </label>
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="mt-0.5 min-h-[32px] shrink-0 cursor-pointer rounded-full px-4 py-1 text-xs font-medium whitespace-nowrap transition-opacity duration-150 hover:opacity-80"
                      style={{
                        backgroundColor: 'var(--card)',
                        color: 'var(--digit)',
                        border: '1px solid var(--outline)',
                      }}
                    >
                      Apply
                    </button>
                  </form>

                  {inputError && (
                    <p
                      role="alert"
                      className="text-xs"
                      style={{ color: 'var(--accent)' }}
                    >
                      {inputError}
                    </p>
                  )}
                </div>
              )}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
