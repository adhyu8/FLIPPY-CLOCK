import { Flag, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { FlipCard } from '../components/FlipCard';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import { playSubtleChime } from '../engine/sound';
import {
  createStopwatchState,
  formatCompactDuration,
  formatSignedDiff,
  formatStopwatchMain,
  getLapExtremes,
  getStopwatchElapsedMs,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  pauseStopwatch,
  recordStopwatchLap,
  resetStopwatch,
  startStopwatch,
  type StopwatchState,
} from '../engine/timing';
import type { MarathonConfig, ThemeDefinition, TimeGroup } from '../types';

interface StopwatchModeProps {
  theme: ThemeDefinition;
  flipMs: number;
  showHinge: boolean;
  soundEnabled: boolean;
  marathonConfig: MarathonConfig;
  customNote?: string;
  onCardFlip: () => void;
  registerActions: (actions: {
    toggleStartPause: () => void;
    reset: () => void;
  }) => void;
}

export function StopwatchMode({
  theme,
  flipMs,
  showHinge,
  soundEnabled,
  marathonConfig,
  customNote,
  onCardFlip,
  registerActions,
}: StopwatchModeProps) {
  const [sw, setSw] = useState<StopwatchState>(() => createStopwatchState());
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [breakNotice, setBreakNotice] = useState<string | null>(null);

  const lastHourRef = useRef(0);
  const lastBreakRef = useRef(0);

  useEffect(() => {
    if (!sw.running) return;

    let rafId = 0;
    const loop = () => {
      const now = Date.now();
      setNowMs(now);

      const elapsed = getStopwatchElapsedMs(sw, now);
      const elapsedHours = Math.floor(elapsed / MS_PER_HOUR);
      if (marathonConfig.hourEndChime && elapsedHours > lastHourRef.current) {
        lastHourRef.current = elapsedHours;
        if (soundEnabled) playSubtleChime(440);
      }

      if (marathonConfig.breakReminderMinutes > 0) {
        const intervalMs = marathonConfig.breakReminderMinutes * MS_PER_MINUTE;
        const count = Math.floor(elapsed / intervalMs);
        if (count > lastBreakRef.current) {
          lastBreakRef.current = count;
          setBreakNotice(
            `${marathonConfig.breakReminderMinutes * count}m elapsed. Consider a brief break.`
          );
          if (soundEnabled) playSubtleChime(392);
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => window.cancelAnimationFrame(rafId);
  }, [
    sw,
    marathonConfig.hourEndChime,
    marathonConfig.breakReminderMinutes,
    soundEnabled,
  ]);

  const handleToggle = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSw((current) =>
      current.running ? pauseStopwatch(current, now) : startStopwatch(current, now)
    );
  }, []);

  const handleLap = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSw((current) => recordStopwatchLap(current, now));
  }, []);

  const handleReset = useCallback(() => {
    lastHourRef.current = 0;
    lastBreakRef.current = 0;
    setBreakNotice(null);
    setSw(resetStopwatch());
  }, []);

  useEffect(() => {
    registerActions({
      toggleStartPause: handleToggle,
      reset: handleReset,
    });
  }, [registerActions, handleToggle, handleReset]);

  const elapsedMs = getStopwatchElapsedMs(sw, nowMs);
  const main = formatStopwatchMain(elapsedMs);
  const centis = String(Math.floor((elapsedMs % 1000) / 10)).padStart(2, '0');

  const groups: TimeGroup[] = main.showHours
    ? [
        { id: 'hours', value: main.hours, label: 'Hours' },
        { id: 'minutes', value: main.minutes, label: 'Minutes' },
        { id: 'seconds', value: main.seconds, label: 'Seconds' },
      ]
    : [
        { id: 'minutes', value: main.minutes, label: 'Minutes' },
        { id: 'seconds', value: main.seconds, label: 'Seconds' },
      ];

  const { fastestLapNumber, slowestLapNumber } = getLapExtremes(sw.laps);

  return (
    <div className="flex w-full flex-col items-center justify-center gap-4 px-4 pb-16">
      <TimepieceDisplay
        groups={groups}
        theme={theme}
        flipMs={flipMs}
        showHinge={showHinge}
        onCardFlip={onCardFlip}
        slotContext={{
          mode: 'stopwatch',
          stopwatchElapsedMs: elapsedMs,
          stopwatchLapCount: sw.laps.length,
          stopwatchRunning: sw.running,
          customNote,
        }}
      />

      {/* Quiet centiseconds readout + controls */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <span
          className="min-w-[3.5ch] text-center text-sm tabular-nums select-none"
          style={{
            fontFamily: 'var(--mono-font)',
            color: 'var(--muted)',
          }}
          aria-label={`Centiseconds: ${centis}`}
        >
          .{centis}
        </span>

        <button
          type="button"
          onClick={handleToggle}
          className="cursor-pointer rounded-full px-6 py-2 text-sm font-medium whitespace-nowrap transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
        >
          {sw.running ? 'Pause' : elapsedMs > 0 ? 'Resume' : 'Start'}
        </button>

        <button
          type="button"
          onClick={handleLap}
          disabled={elapsedMs === 0}
          className="inline-flex cursor-pointer items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-35"
          style={{
            backgroundColor: 'var(--card)',
            color: 'var(--digit)',
            border: '1px solid var(--outline)',
          }}
        >
          <Flag className="h-3.5 w-3.5" />
          Lap
        </button>

        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset stopwatch"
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
            className="underline underline-offset-2"
            style={{ color: 'var(--digit)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Laps rendered as rows of small flip cells */}
      {sw.laps.length > 0 && (
        <div
          className="mt-1 max-h-[26vh] w-full max-w-[540px] overflow-y-auto px-2"
          aria-label="Recorded laps"
        >
          <div
            className="mb-2 grid grid-cols-[auto_1fr_1fr_auto] items-center gap-3 px-2 pb-1 text-[11px] tracking-wider uppercase"
            style={{
              fontFamily: 'var(--mono-font)',
              color: 'var(--muted)',
              borderBottom: '1px solid var(--outline)',
            }}
          >
            <span>Lap</span>
            <span>Lap time</span>
            <span>Diff</span>
            <span className="text-right">Rank</span>
          </div>

          <ul className="flex flex-col gap-1.5">
            {sw.laps.map((lap) => {
              const lapFmt = formatCompactDuration(lap.lapMs);
              const diffFmt =
                lap.diffMs !== null ? formatSignedDiff(lap.diffMs) : null;
              const isFastest = lap.lapNumber === fastestLapNumber;
              const isSlowest = lap.lapNumber === slowestLapNumber;

              const rowAccent = isFastest
                ? '#2E8B6E'
                : isSlowest
                  ? 'var(--accent)'
                  : undefined;

              return (
                <li
                  key={lap.lapNumber}
                  className="grid grid-cols-[auto_1fr_1fr_auto] items-center gap-3 rounded-md px-2 py-1"
                  style={{
                    border: rowAccent
                      ? `1px solid ${rowAccent}`
                      : '1px solid transparent',
                  }}
                >
                  {/* Lap number cell */}
                  <FlipCard
                    value={String(lap.lapNumber).padStart(2, '0')}
                    sizeClassName="card-size-lap"
                    variant="mini"
                    flipMs={220}
                    ariaLabel={`Lap ${lap.lapNumber}`}
                  />

                  {/* Lap time cells: MM : SS . cc */}
                  <div className="flex items-center gap-1">
                    <FlipCard
                      value={lapFmt.minutes}
                      sizeClassName="card-size-lap"
                      variant="mini"
                      flipMs={220}
                    />
                    <span
                      className="text-xs font-medium"
                      style={{ color: 'var(--muted)' }}
                    >
                      :
                    </span>
                    <FlipCard
                      value={lapFmt.seconds}
                      sizeClassName="card-size-lap"
                      variant="mini"
                      flipMs={220}
                    />
                    <span
                      className="text-xs font-medium"
                      style={{ color: 'var(--muted)' }}
                    >
                      .
                    </span>
                    <FlipCard
                      value={lapFmt.centis}
                      sizeClassName="card-size-lap"
                      variant="mini"
                      flipMs={220}
                    />
                  </div>

                  {/* Difference cells */}
                  <div className="flex items-center gap-1">
                    {diffFmt ? (
                      <>
                        <FlipCard
                          value={`${diffFmt.sign}${diffFmt.seconds}`}
                          sizeClassName="card-size-lap"
                          variant="mini"
                          flipMs={220}
                        />
                        <span
                          className="text-xs font-medium"
                          style={{ color: 'var(--muted)' }}
                        >
                          .
                        </span>
                        <FlipCard
                          value={diffFmt.centis}
                          sizeClassName="card-size-lap"
                          variant="mini"
                          flipMs={220}
                        />
                      </>
                    ) : (
                      <span
                        className="text-xs tabular-nums"
                        style={{
                          fontFamily: 'var(--mono-font)',
                          color: 'var(--muted)',
                        }}
                      >
                        —
                      </span>
                    )}
                  </div>

                  {/* Explicit non-color label for fastest / slowest */}
                  <span
                    className="min-w-[52px] text-right text-[11px] font-medium"
                    style={{
                      fontFamily: 'var(--mono-font)',
                      color: rowAccent ?? 'var(--muted)',
                    }}
                  >
                    {isFastest ? 'Fastest' : isSlowest ? 'Slowest' : ''}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
