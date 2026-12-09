import { Moon, Sun, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TimepieceDisplay } from '../components/TimepieceDisplay';
import { getClockSnapshot, msUntilNextSecond } from '../engine/timing';
import type { Appearance, ThemeDefinition, TimeGroup } from '../types';

interface ScreensaverModeProps {
  theme: ThemeDefinition;
  appearance: Appearance;
  use24Hour: boolean;
  showSeconds: boolean;
  showDate: boolean;
  flipMs: number;
  showHinge: boolean;
  customNote?: string;
  onToggleAppearance: () => void;
  onExit: () => void;
  onCardFlip: () => void;
}

const DRIFT_OFFSETS: Array<{ x: number; y: number }> = [
  { x: 0, y: 0 },
  { x: 14, y: -8 },
  { x: -12, y: 10 },
  { x: 10, y: 12 },
  { x: -16, y: -10 },
  { x: 6, y: -14 },
];

type WakeLockSentinelLike = {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
  removeEventListener?: (type: 'release', listener: () => void) => void;
};

export function ScreensaverMode({
  theme,
  appearance,
  use24Hour,
  showSeconds,
  showDate,
  flipMs,
  showHinge,
  customNote,
  onToggleAppearance,
  onExit,
  onCardFlip,
}: ScreensaverModeProps) {
  const [snapshot, setSnapshot] = useState(() =>
    getClockSnapshot(Date.now(), use24Hour)
  );
  const [idle, setIdle] = useState(false);
  const [driftIdx, setDriftIdx] = useState(0);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  // Track whether Screensaver itself initiated fullscreen so we never exit
  // fullscreen that the user activated externally beforehand.
  const enteredFullscreenRef = useRef(false);

  // Clock tick (skips redundant re-renders when seconds are hidden)
  useEffect(() => {
    let timeoutId: number | null = null;
    const tick = () => {
      const now = Date.now();
      const next = getClockSnapshot(now, use24Hour);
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
        return next;
      });
      timeoutId = window.setTimeout(tick, msUntilNextSecond(now) + 10);
    };
    tick();

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        if (timeoutId !== null) window.clearTimeout(timeoutId);
        tick();
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => {
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [use24Hour, showSeconds]);

  // Enter browser fullscreen ONLY if not already fullscreen; only exit what we entered
  useEffect(() => {
    let active = true;
    const enterFs = async () => {
      try {
        if (
          !document.fullscreenElement &&
          document.documentElement.requestFullscreen
        ) {
          await document.documentElement.requestFullscreen();
          if (active) {
            enteredFullscreenRef.current = true;
          }
        }
      } catch {
        enteredFullscreenRef.current = false;
      }
    };
    void enterFs();

    return () => {
      active = false;
      if (enteredFullscreenRef.current && document.fullscreenElement) {
        try {
          void document.exitFullscreen?.().catch(() => {});
        } catch {
          // Ignore exit errors
        }
      }
      enteredFullscreenRef.current = false;
    };
  }, []);

  // Screen Wake Lock with duplicate-request guard, release listener, and safe cleanup
  useEffect(() => {
    let sentinel: WakeLockSentinelLike | null = null;
    let inFlight = false;
    let cancelled = false;

    const handleRelease = () => {
      sentinel = null;
      if (!cancelled) setWakeLockActive(false);
    };

    const releaseCurrent = async () => {
      if (!sentinel) return;
      const toRelease = sentinel;
      sentinel = null;
      toRelease.removeEventListener?.('release', handleRelease);
      try {
        await toRelease.release();
      } catch {
        // Ignore already-released errors
      }
    };

    const acquire = async () => {
      if (cancelled || inFlight || sentinel) return;
      const nav = navigator as Navigator & {
        wakeLock?: {
          request: (type: 'screen') => Promise<WakeLockSentinelLike>;
        };
      };
      if (!nav.wakeLock?.request) return;

      inFlight = true;
      try {
        const lock = await nav.wakeLock.request('screen');
        if (cancelled) {
          await lock.release().catch(() => {});
          return;
        }
        sentinel = lock;
        lock.addEventListener?.('release', handleRelease);
        setWakeLockActive(true);
      } catch {
        if (!cancelled) setWakeLockActive(false);
      } finally {
        inFlight = false;
      }
    };

    void acquire();

    const onVis = () => {
      if (document.visibilityState === 'visible') {
        void acquire();
      }
    };
    document.addEventListener('visibilitychange', onVis);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVis);
      void releaseCurrent();
    };
  }, []);

  // Slow anti-burn-in drift every 3 minutes (skipped when prefers-reduced-motion)
  useEffect(() => {
    const reduced = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    if (reduced) return;

    const intervalId = window.setInterval(() => {
      setDriftIdx((idx) => (idx + 1) % DRIFT_OFFSETS.length);
    }, 3 * 60 * 1000);

    return () => window.clearInterval(intervalId);
  }, []);

  // Hide cursor and subtle hint after 3 seconds of inactivity
  useEffect(() => {
    let timerId: number | null = null;
    const resetIdle = () => {
      setIdle(false);
      if (timerId !== null) window.clearTimeout(timerId);
      timerId = window.setTimeout(() => setIdle(true), 3000);
    };

    resetIdle();
    window.addEventListener('mousemove', resetIdle, { passive: true });
    window.addEventListener('keydown', resetIdle);
    window.addEventListener('touchstart', resetIdle, { passive: true });

    return () => {
      if (timerId !== null) window.clearTimeout(timerId);
      window.removeEventListener('mousemove', resetIdle);
      window.removeEventListener('keydown', resetIdle);
      window.removeEventListener('touchstart', resetIdle);
    };
  }, []);

  const drift = DRIFT_OFFSETS[driftIdx];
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
    <div
      className={`fixed inset-0 z-30 flex flex-col items-center justify-center gap-5 px-4 transition-colors duration-200 ${
        idle ? 'cursor-none' : 'cursor-default'
      }`}
      style={{ backgroundColor: 'var(--bg)' }}
      onDoubleClick={onExit}
    >
      <div
        className="flex flex-col items-center gap-4 transition-transform duration-[2400ms] ease-out"
        style={{
          transform: `translate3d(${drift.x}px, ${drift.y}px, 0)`,
        }}
      >
        <TimepieceDisplay
          groups={groups}
          theme={theme}
          flipMs={flipMs}
          showHinge={showHinge}
          onCardFlip={onCardFlip}
          slotContext={{
            mode: 'screensaver',
            clockHours24: snapshot.hours24,
            clockMinutes: snapshot.minutesNum,
            clockSeconds: snapshot.secondsNum,
            use24Hour,
            isScreensaver: true,
            customNote,
          }}
        />

        {showDate && (
          <p
            className="text-sm tracking-wide select-none"
            style={{
              fontFamily: 'var(--mono-font)',
              color: 'var(--muted)',
              opacity: 0.72,
            }}
          >
            {snapshot.dateLabel}
          </p>
        )}
      </div>

      {/* Subtle exit hint & honest browser-fullscreen note (fades when idle) */}
      <div
        className="fixed bottom-6 left-1/2 flex w-[min(92vw,480px)] -translate-x-1/2 flex-col items-center gap-1.5 text-center transition-opacity duration-500"
        style={{
          opacity: idle ? 0 : 1,
          pointerEvents: idle ? 'none' : 'auto',
        }}
      >
        <div
          className="flex items-center gap-3 text-xs"
          style={{ color: 'var(--muted)' }}
        >
          <span>Press Esc or double-click to exit</span>
          <button
            type="button"
            onClick={onToggleAppearance}
            aria-label="Toggle light or dark appearance"
            className="cursor-pointer rounded p-1.5 transition-opacity hover:opacity-80"
            style={{ color: 'var(--muted)' }}
          >
            {appearance === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
          <button
            type="button"
            onClick={onExit}
            aria-label="Exit screensaver"
            className="inline-flex cursor-pointer items-center gap-1 rounded px-2 py-1 transition-opacity hover:opacity-80"
            style={{ color: 'var(--digit)' }}
          >
            <X className="h-3.5 w-3.5" />
            Exit
          </button>
        </div>
        <p
          className="text-[11px]"
          style={{ color: 'var(--muted)', opacity: 0.78 }}
        >
          Browser fullscreen display, not a native OS screensaver.
          {wakeLockActive ? ' Screen wake lock active.' : ''}
        </p>
      </div>
    </div>
  );
}
