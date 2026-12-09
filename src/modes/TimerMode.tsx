import { Plus, RotateCcw, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import { playFinishTone, playSubtleChime } from '../engine/sound';
import { loadPersistedTimer, savePersistedTimer } from '../engine/storage';
import {
  createTimerState,
  formatMinutesConversion,
  formatTimerDisplay,
  getTimerRemainingMs,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  parseHmsInput,
  parseMinutesInput,
  pauseTimer,
  resetTimer,
  resumeTimer,
  startTimer,
  syncTimerState,
  type TimerState,
} from '../engine/timing';
import type { MarathonConfig, ThemeDefinition, TimeGroup } from '../types';

const BUILTIN_PRESETS = [5, 10, 15, 25, 30, 45, 60, 90];

interface TimerModeProps {
  theme: ThemeDefinition;
  flipMs: number;
  showHinge: boolean;
  soundEnabled: boolean;
  userPresets: number[];
  onAddPreset: (minutes: number) => void;
  onRemovePreset: (minutes: number) => void;
  marathonConfig: MarathonConfig;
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
  flipMs,
  showHinge,
  soundEnabled,
  userPresets,
  onAddPreset,
  onRemovePreset,
  marathonConfig,
  customNote,
  startButtonLabel = 'Start',
  showPresets = true,
  showButtons = true,
  onCardFlip,
  registerActions,
}: TimerModeProps) {
  const [timer, setTimer] = useState<TimerState>(() => {
    const saved = loadPersistedTimer();
    if (saved) {
      return syncTimerState(saved, Date.now());
    }
    return createTimerState(25 * MS_PER_MINUTE);
  });

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [entryMode, setEntryMode] = useState<'minutes' | 'hms'>('minutes');
  const [minutesInput, setMinutesInput] = useState(() =>
    String(Math.round(timer.totalMs / MS_PER_MINUTE))
  );
  const [hmsHours, setHmsHours] = useState('0');
  const [hmsMinutes, setHmsMinutes] = useState('25');
  const [hmsSeconds, setHmsSeconds] = useState('0');
  const [inputError, setInputError] = useState<string | null>(null);
  const [breakNotice, setBreakNotice] = useState<string | null>(null);

  const prevStatusRef = useRef(timer.status);
  const lastElapsedHourRef = useRef(0);
  const lastBreakIntervalRef = useRef(0);

  // Persist timer whenever its state transitions
  useEffect(() => {
    savePersistedTimer(timer);
  }, [timer]);

  // Play finish tone once on transition to finished
  useEffect(() => {
    if (prevStatusRef.current !== 'finished' && timer.status === 'finished') {
      if (soundEnabled) {
        playFinishTone();
      }
    }
    prevStatusRef.current = timer.status;
  }, [timer.status, soundEnabled]);

  // Tick loop while running (always computed from endTimestamp)
  useEffect(() => {
    if (timer.status !== 'running') return;

    const update = () => {
      const now = Date.now();
      setNowMs(now);
      setTimer((current) => {
        const synced = syncTimerState(current, now);
        const rem = getTimerRemainingMs(synced, now);
        const elapsed = Math.max(0, synced.totalMs - rem);

        // Optional Marathon hour-end chime
        const elapsedHours = Math.floor(elapsed / MS_PER_HOUR);
        if (
          marathonConfig.hourEndChime &&
          elapsedHours > lastElapsedHourRef.current
        ) {
          lastElapsedHourRef.current = elapsedHours;
          if (soundEnabled) playSubtleChime(440);
        }

        // Optional Marathon break reminder
        if (marathonConfig.breakReminderMinutes > 0) {
          const intervalMs = marathonConfig.breakReminderMinutes * MS_PER_MINUTE;
          const intervalCount = Math.floor(elapsed / intervalMs);
          if (intervalCount > lastBreakIntervalRef.current) {
            lastBreakIntervalRef.current = intervalCount;
            setBreakNotice(
              `${marathonConfig.breakReminderMinutes * intervalCount}m elapsed. Consider a brief break.`
            );
            if (soundEnabled) playSubtleChime(392);
          }
        }

        return synced;
      });
    };

    update();
    const intervalId = window.setInterval(update, 150);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') update();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    timer.status,
    marathonConfig.hourEndChime,
    marathonConfig.breakReminderMinutes,
    soundEnabled,
  ]);

  const applyDurationMs = useCallback((totalMs: number) => {
    setBreakNotice(null);
    lastElapsedHourRef.current = 0;
    lastBreakIntervalRef.current = 0;
    setTimer(createTimerState(totalMs));
    setInputError(null);
  }, []);

  const handleSelectPreset = useCallback(
    (minutes: number) => {
      setMinutesInput(String(minutes));
      const totalSec = Math.round(minutes * 60);
      setHmsHours(String(Math.floor(totalSec / 3600)));
      setHmsMinutes(String(Math.floor((totalSec % 3600) / 60)));
      setHmsSeconds(String(totalSec % 60));
      applyDurationMs(minutes * MS_PER_MINUTE);
    },
    [applyDurationMs]
  );

  const handleApplyMinutes = useCallback(() => {
    const parsed = parseMinutesInput(minutesInput);
    if (!parsed.valid) {
      setInputError(parsed.error ?? 'Enter a positive duration.');
      return;
    }
    applyDurationMs(parsed.totalMs);
  }, [minutesInput, applyDurationMs]);

  const handleApplyHms = useCallback(() => {
    const parsed = parseHmsInput(hmsHours, hmsMinutes, hmsSeconds);
    if (!parsed.valid) {
      setInputError(parsed.error ?? 'Enter a positive duration.');
      return;
    }
    const mins = parsed.totalMs / MS_PER_MINUTE;
    setMinutesInput(Number.isInteger(mins) ? String(mins) : mins.toFixed(2));
    applyDurationMs(parsed.totalMs);
  }, [hmsHours, hmsMinutes, hmsSeconds, applyDurationMs]);

  const handleToggleStartPause = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setBreakNotice(null);
    setTimer((current) => {
      if (current.status === 'running') {
        return pauseTimer(current, now);
      }
      if (current.status === 'paused') {
        return resumeTimer(current, now);
      }
      lastElapsedHourRef.current = 0;
      lastBreakIntervalRef.current = 0;
      return startTimer(current, now);
    });
  }, []);

  const handleReset = useCallback(() => {
    setBreakNotice(null);
    lastElapsedHourRef.current = 0;
    lastBreakIntervalRef.current = 0;
    setTimer((current) => resetTimer(current));
  }, []);

  useEffect(() => {
    registerActions({
      toggleStartPause: handleToggleStartPause,
      reset: handleReset,
    });
  }, [registerActions, handleToggleStartPause, handleReset]);

  const remainingMs = getTimerRemainingMs(timer, nowMs);
  const display = formatTimerDisplay(remainingMs, timer.cardCount);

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
    <div className="flex w-full flex-col items-center justify-center gap-5 px-4 pb-16">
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

      {/* Quiet finished microcopy */}
      {timer.status === 'finished' && (
        <p
          role="status"
          aria-live="polite"
          className="text-sm font-medium tracking-wide"
          style={{ color: 'var(--accent)' }}
        >
          Time&apos;s up.
        </p>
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
            onClick={() => setBreakNotice(null)}
            className="underline underline-offset-2 transition-opacity hover:opacity-80"
            style={{ color: 'var(--digit)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Primary action row + presets */}
      {(showPresets || showButtons) && (
        <div className="flex flex-col items-center gap-3.5">
          {showButtons && (
            <div className="flex flex-wrap items-center justify-center gap-3">
              {showPresets && (
                <div
                  className="flex flex-wrap items-center justify-center gap-1"
                  aria-label="Timer presets in minutes"
                >
                  {BUILTIN_PRESETS.map((min) => {
                    const isActive = activePresetMinutes === min;
                    return (
                      <button
                        key={min}
                        type="button"
                        onClick={() => handleSelectPreset(min)}
                        className="cursor-pointer px-2 py-1 text-xs font-medium tabular-nums transition-colors"
                        style={{
                          color: isActive ? 'var(--digit)' : 'var(--muted)',
                          borderBottom: isActive
                            ? '2px solid var(--accent)'
                            : '2px solid transparent',
                        }}
                      >
                        {min}
                      </button>
                    );
                  })}

                  {userPresets.map((min) => {
                    const isActive = activePresetMinutes === min;
                    return (
                      <span
                        key={`u-${min}`}
                        className="inline-flex items-center gap-0.5"
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectPreset(min)}
                          className="cursor-pointer py-1 pl-2 pr-0.5 text-xs font-medium tabular-nums transition-colors"
                          style={{
                            color: isActive ? 'var(--digit)' : 'var(--muted)',
                            borderBottom: isActive
                              ? '2px solid var(--accent)'
                              : '2px solid transparent',
                          }}
                        >
                          {min}
                        </button>
                        <button
                          type="button"
                          onClick={() => onRemovePreset(min)}
                          aria-label={`Remove ${min} minute preset`}
                          className="cursor-pointer p-0.5 opacity-55 transition-opacity hover:opacity-100"
                          style={{ color: 'var(--muted)' }}
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleStartPause}
                  className="cursor-pointer rounded-full px-6 py-2 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: 'var(--accent)',
                    color: 'var(--on-accent)',
                  }}
                >
                  {primaryLabel}
                </button>

                <button
                  type="button"
                  onClick={handleReset}
                  aria-label="Reset timer"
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
              </div>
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
                    className="cursor-pointer px-1.5 py-0.5 transition-colors"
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
                    className="cursor-pointer px-1.5 py-0.5 transition-colors"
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
                      className="w-20 bg-transparent px-1.5 py-0.5 text-center tabular-nums"
                      style={{
                        color: 'var(--digit)',
                        borderBottom: '1px solid var(--outline)',
                        fontFamily: 'var(--mono-font)',
                      }}
                    />
                    <span style={{ color: 'var(--muted)' }}>min</span>
                    <button
                      type="submit"
                      className="cursor-pointer px-2 py-0.5 font-medium transition-opacity hover:opacity-80"
                      style={{
                        color: 'var(--digit)',
                        border: '1px solid var(--outline)',
                        borderRadius: '6px',
                      }}
                    >
                      Set
                    </button>
                    {canSavePreset && (
                      <button
                        type="button"
                        onClick={() => onAddPreset(parsedPreview.minutes)}
                        title="Save preset"
                        className="inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 transition-opacity hover:opacity-80"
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
                      className="w-14 bg-transparent px-1 py-0.5 text-center tabular-nums"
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
                      className="w-12 bg-transparent px-1 py-0.5 text-center tabular-nums"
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
                      className="w-12 bg-transparent px-1 py-0.5 text-center tabular-nums"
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
                      className="ml-1 cursor-pointer px-2 py-0.5 font-medium transition-opacity hover:opacity-80"
                      style={{
                        color: 'var(--digit)',
                        border: '1px solid var(--outline)',
                        borderRadius: '6px',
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
