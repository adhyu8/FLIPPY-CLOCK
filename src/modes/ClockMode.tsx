import { useEffect, useRef, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import { playSubtleChime } from '../engine/sound';
import { getClockSnapshot, msUntilNextSecond } from '../engine/timing';
import type { MarathonConfig, ThemeDefinition, TimeGroup } from '../types';

interface ClockModeProps {
  theme: ThemeDefinition;
  use24Hour: boolean;
  showSeconds: boolean;
  showDate: boolean;
  flipMs: number;
  showHinge: boolean;
  soundEnabled: boolean;
  marathonConfig: MarathonConfig;
  customNote?: string;
  onCardFlip: () => void;
}

export function ClockMode({
  theme,
  use24Hour,
  showSeconds,
  showDate,
  flipMs,
  showHinge,
  soundEnabled,
  marathonConfig,
  customNote,
  onCardFlip,
}: ClockModeProps) {
  const [snapshot, setSnapshot] = useState(() =>
    getClockSnapshot(Date.now(), use24Hour)
  );
  const lastChimedHourRef = useRef<number | null>(snapshot.hours24);

  useEffect(() => {
    let timeoutId: number | null = null;

    const tick = () => {
      const now = Date.now();
      const next = getClockSnapshot(now, use24Hour);

      // Avoid unnecessary React re-renders every second when seconds are hidden
      setSnapshot((prev) => {
        if (
          !showSeconds &&
          prev.hours === next.hours &&
          prev.minutes === next.minutes &&
          prev.period === next.period &&
          prev.dateLabel === next.dateLabel
        ) {
          return prev;
        }
        if (
          prev.hours === next.hours &&
          prev.minutes === next.minutes &&
          prev.seconds === next.seconds &&
          prev.period === next.period &&
          prev.dateLabel === next.dateLabel
        ) {
          return prev;
        }
        return next;
      });

      if (
        marathonConfig.hourEndChime &&
        soundEnabled &&
        next.minutesNum === 0 &&
        next.secondsNum === 0 &&
        lastChimedHourRef.current !== next.hours24
      ) {
        lastChimedHourRef.current = next.hours24;
        playSubtleChime(440);
      } else if (next.minutesNum !== 0) {
        lastChimedHourRef.current = next.hours24;
      }

      timeoutId = window.setTimeout(tick, msUntilNextSecond(now) + 10);
    };

    tick();

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [use24Hour, showSeconds, marathonConfig.hourEndChime, soundEnabled]);

  const groups: TimeGroup[] = [
    {
      id: 'hours',
      value: snapshot.hours,
      label: 'Hours',
      tag: use24Hour ? undefined : snapshot.period,
    },
    {
      id: 'minutes',
      value: snapshot.minutes,
      label: 'Minutes',
    },
  ];

  if (showSeconds) {
    groups.push({
      id: 'seconds',
      value: snapshot.seconds,
      label: 'Seconds',
    });
  }

  return (
    <div className="flex w-full max-w-full flex-col items-center justify-center gap-5 px-4">
      <TimepieceDisplay
        groups={groups}
        theme={theme}
        flipMs={flipMs}
        showHinge={showHinge}
        onCardFlip={onCardFlip}
        slotContext={{
          mode: 'clock',
          clockHours24: snapshot.hours24,
          clockMinutes: snapshot.minutesNum,
          clockSeconds: snapshot.secondsNum,
          use24Hour,
          customNote,
        }}
      />

      {showDate && (
        <p
          className="text-sm tracking-wide select-none"
          style={{
            fontFamily: 'var(--mono-font)',
            color: 'var(--muted)',
          }}
        >
          {snapshot.dateLabel}
        </p>
      )}
    </div>
  );
}
