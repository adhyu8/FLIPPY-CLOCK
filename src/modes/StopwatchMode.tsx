import { Flag, RotateCcw } from 'lucide-react';
import { useEffect } from 'react';
import { FlipCard } from '../components/FlipCard';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import {
  formatCompactDuration,
  formatSignedDiff,
  formatStopwatchMain,
  getLapExtremes,
  getStopwatchElapsedMs,
  type StopwatchState,
} from '../engine/timing';
import type { ThemeDefinition, TimeGroup } from '../types';

interface StopwatchModeProps {
  theme: ThemeDefinition;
  stopwatch: StopwatchState;
  nowMs: number;
  breakNotice: string | null;
  onDismissBreakNotice: () => void;
  onToggle: () => void;
  onLap: () => void;
  onReset: () => void;
  flipMs: number;
  showHinge: boolean;
  customNote?: string;
  onCardFlip: () => void;
  registerActions: (actions: {
    toggleStartPause: () => void;
    reset: () => void;
  }) => void;
}

export function StopwatchMode({
  theme,
  stopwatch,
  nowMs,
  breakNotice,
  onDismissBreakNotice,
  onToggle,
  onLap,
  onReset,
  flipMs,
  showHinge,
  customNote,
  onCardFlip,
  registerActions,
}: StopwatchModeProps) {
  useEffect(() => {
    registerActions({
      toggleStartPause: onToggle,
      reset: onReset,
    });
  }, [registerActions, onToggle, onReset]);

  const elapsedMs = getStopwatchElapsedMs(stopwatch, nowMs);
  const main = formatStopwatchMain(elapsedMs);
  const centis = String(Math.floor((elapsedMs % 1000) / 10)).padStart(2, '0');

  const groups: TimeGroup[] = main.showHours
    ? [
        { id: 'hours', value: main.hours, label: 'Hours' },
        { id: 'minutes', value: main.minutes, label: 'Minutes' },
        { id: 'seconds', value: main.seconds, label: 'Seconds' },
        {
          id: 'centis',
          value: centis,
          label: '1/100s',
          fastFlip: true,
          silent: true,
        },
      ]
    : [
        { id: 'minutes', value: main.minutes, label: 'Minutes' },
        { id: 'seconds', value: main.seconds, label: 'Seconds' },
        {
          id: 'centis',
          value: centis,
          label: '1/100s',
          fastFlip: true,
          silent: true,
        },
      ];

  const { fastestLapNumber, slowestLapNumber } = getLapExtremes(stopwatch.laps);

  return (
    <div className="flex w-full max-w-full flex-col items-center justify-center gap-4 px-4 py-6 pb-16">
      <TimepieceDisplay
        groups={groups}
        theme={theme}
        flipMs={flipMs}
        showHinge={showHinge}
        onCardFlip={onCardFlip}
        slotContext={{
          mode: 'stopwatch',
          stopwatchElapsedMs: elapsedMs,
          stopwatchLapCount: stopwatch.laps.length,
          stopwatchRunning: stopwatch.running,
          customNote,
        }}
      />

      {/* Subtle session status line once running or paused */}
      {elapsedMs > 0 && (
        <p
          className="text-center text-xs tabular-nums select-none"
          style={{
            fontFamily: 'var(--mono-font)',
            color: 'var(--muted)',
          }}
        >
          {stopwatch.running ? 'Running' : 'Paused'}
          {stopwatch.laps.length > 0
            ? ` · ${stopwatch.laps.length} ${stopwatch.laps.length === 1 ? 'lap' : 'laps'}`
            : ''}
        </p>
      )}

      {/* Symmetrical primary controls: Lap left, Start dead-center, Reset right */}
      <div className="grid w-full max-w-[320px] grid-cols-[1fr_auto_1fr] items-center gap-3">
        <button
          type="button"
          onClick={onLap}
          disabled={elapsedMs === 0}
          className="inline-flex cursor-pointer items-center gap-1.5 justify-self-end rounded-full px-4 py-2.5 text-sm font-medium transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-35"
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
          onClick={onToggle}
          className="cursor-pointer rounded-full px-7 py-2.5 text-sm font-semibold whitespace-nowrap transition-opacity hover:opacity-90"
          style={{
            backgroundColor: 'var(--accent)',
            color: 'var(--on-accent)',
          }}
        >
          {stopwatch.running ? 'Pause' : elapsedMs > 0 ? 'Resume' : 'Start'}
        </button>

        <button
          type="button"
          onClick={onReset}
          disabled={elapsedMs === 0 && stopwatch.laps.length === 0}
          aria-label="Reset stopwatch"
          title="Reset (R)"
          className="flex h-10 w-10 cursor-pointer items-center justify-center justify-self-start rounded-full transition-opacity hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-35"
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
            onClick={onDismissBreakNotice}
            className="cursor-pointer underline underline-offset-2"
            style={{ color: 'var(--digit)' }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Laps rendered as rows of small flip cells */}
      {stopwatch.laps.length > 0 && (
        <div
          className="mt-1 max-h-[26vh] w-full max-w-[540px] overflow-x-auto overflow-y-auto px-2"
          aria-label="Recorded laps"
        >
          <div
            className="mb-2 grid min-w-[300px] grid-cols-[auto_1fr_1fr_auto] items-center gap-2.5 px-2 pb-1 text-[11px] tracking-wider uppercase sm:gap-3"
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

          <ul className="flex min-w-[300px] flex-col gap-1.5">
            {stopwatch.laps.map((lap) => {
              const lapFmt = formatCompactDuration(lap.lapMs);
              const diffFmt =
                lap.diffMs !== null ? formatSignedDiff(lap.diffMs) : null;
              const isFastest = lap.lapNumber === fastestLapNumber;
              const isSlowest = lap.lapNumber === slowestLapNumber;

              const rowAccent = isFastest
                ? 'var(--lap-fast)'
                : isSlowest
                  ? 'var(--accent)'
                  : undefined;

              return (
                <li
                  key={lap.lapNumber}
                  className="grid grid-cols-[auto_1fr_1fr_auto] items-center gap-2.5 rounded-md px-2 py-1 sm:gap-3"
                  style={{
                    border: rowAccent
                      ? `1px solid ${rowAccent}`
                      : '1px solid transparent',
                  }}
                >
                  <FlipCard
                    value={String(lap.lapNumber).padStart(2, '0')}
                    sizeClassName="card-size-lap"
                    variant="mini"
                    flipMs={220}
                    ariaLabel={`Lap ${lap.lapNumber}`}
                  />

                  <div className="flex items-center gap-0.5 sm:gap-1">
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

                  <div className="flex items-center gap-0.5 sm:gap-1">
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

                  <span
                    className="min-w-[48px] text-right text-[11px] font-medium"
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
