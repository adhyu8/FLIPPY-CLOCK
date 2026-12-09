import { FlipCard } from '../../components/FlipCard';
import type { ThemeSlotContext } from '../../types';

/**
 * Retro split-flap status strip.
 * Shown ONLY in Stopwatch and Focus modes; hidden in Clock, Timer, and Screensaver.
 */
export function RetroStatusStrip({ context }: { context: ThemeSlotContext }) {
  let groups: string[][] = [];

  if (context.mode === 'stopwatch') {
    const lapCount = context.stopwatchLapCount ?? 0;
    const lapDigits = String(lapCount).padStart(2, '0').split('');
    const stateWord = context.stopwatchRunning ? 'RUN' : lapCount > 0 ? 'HOLD' : 'IDLE';
    groups = [['L', 'A', 'P'], lapDigits, stateWord.split('')];
  } else if (context.mode === 'focus') {
    const sessionNum = String((context.focusCompletedSessions ?? 0) + 1)
      .padStart(2, '0')
      .split('');
    const phaseWord =
      context.focusPhase === 'shortBreak'
        ? 'SHORT'
        : context.focusPhase === 'longBreak'
          ? 'LONG'
          : 'FOCUS';
    groups = [['S', 'E', 'S'], sessionNum, phaseWord.split('')];
  } else {
    return null;
  }

  return (
    <div
      className="mt-4 flex flex-wrap items-center justify-center gap-3 select-none"
      aria-label="Mechanical status strip"
    >
      {groups.map((chars, groupIdx) => (
        <div key={groupIdx} className="flex items-center gap-1">
          {chars.map((ch, charIdx) => (
            <FlipCard
              key={`${groupIdx}-${charIdx}`}
              value={ch}
              sizeClassName="card-size-mini"
              variant="mini"
              flipMs={260}
            />
          ))}
        </div>
      ))}
    </div>
  );
}
