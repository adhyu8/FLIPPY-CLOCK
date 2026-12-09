import type { FocusConfig, FocusPhase, ThemeSlotContext } from '../types';

export const MS_PER_SECOND = 1000;
export const MS_PER_MINUTE = 60 * MS_PER_SECOND;
export const MS_PER_HOUR = 60 * MS_PER_MINUTE;

/* ==========================================================================
   1. CLOCK ENGINE (always computed from Date.now(), self-correcting)
   ========================================================================== */

export interface ClockSnapshot {
  hours: string;
  minutes: string;
  seconds: string;
  period: 'AM' | 'PM';
  hours24: number;
  minutesNum: number;
  secondsNum: number;
  dateLabel: string;
}

export function getClockSnapshot(
  nowMs: number = Date.now(),
  use24Hour: boolean = false
): ClockSnapshot {
  const date = new Date(nowMs);
  const hours24 = date.getHours();
  const minutesNum = date.getMinutes();
  const secondsNum = date.getSeconds();
  const period: 'AM' | 'PM' = hours24 >= 12 ? 'PM' : 'AM';

  const displayHours = use24Hour
    ? hours24
    : hours24 % 12 === 0
      ? 12
      : hours24 % 12;

  const weekday = date.toLocaleDateString('en-US', { weekday: 'short' });
  const month = date.toLocaleDateString('en-US', { month: 'short' });
  const day = date.getDate();

  return {
    hours: String(displayHours).padStart(2, '0'),
    minutes: String(minutesNum).padStart(2, '0'),
    seconds: String(secondsNum).padStart(2, '0'),
    period,
    hours24,
    minutesNum,
    secondsNum,
    dateLabel: `${weekday}, ${month} ${day}`,
  };
}

/** Milliseconds until the next exact whole-second boundary */
export function msUntilNextSecond(nowMs: number = Date.now()): number {
  const remainder = nowMs % MS_PER_SECOND;
  return remainder === 0 ? MS_PER_SECOND : MS_PER_SECOND - remainder;
}

/* ==========================================================================
   2. TIMER ENGINE (end-timestamp based, uncapped minutes, zero drift)
   ========================================================================== */

export type TimerStatus = 'idle' | 'running' | 'paused' | 'finished';

export interface TimerState {
  status: TimerStatus;
  totalMs: number;
  endTimestamp: number | null;
  pausedRemainingMs: number;
  /** Locked once when timer starts so layout never jumps across the 1-hour mark */
  cardCount: 2 | 3;
}

export interface TimerDisplayParts {
  hours: string;
  minutes: string;
  seconds: string;
  cardCount: 2 | 3;
}

export interface MinutesParseResult {
  valid: boolean;
  minutes: number;
  totalMs: number;
  error?: string;
}

/**
 * Parses minutes-first user input with NO upper cap.
 * Rejects empty, non-numeric, zero, or negative values only.
 */
export function parseMinutesInput(raw: string): MinutesParseResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, minutes: 0, totalMs: 0, error: 'Enter minutes above zero.' };
  }
  if (!/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return { valid: false, minutes: 0, totalMs: 0, error: 'Enter a valid number.' };
  }
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) {
    return { valid: false, minutes: 0, totalMs: 0, error: 'Duration must be greater than zero.' };
  }
  const totalMs = Math.round(value * MS_PER_MINUTE);
  if (totalMs <= 0) {
    return { valid: false, minutes: 0, totalMs: 0, error: 'Duration must be at least 1 second.' };
  }
  return { valid: true, minutes: value, totalMs };
}

/**
 * Parses H:M:S input fields with no upper cap on hours.
 * Rejects non-numeric, negative, or total duration <= 0.
 */
export function parseHmsInput(
  hoursRaw: string,
  minutesRaw: string,
  secondsRaw: string
): { valid: boolean; totalMs: number; error?: string } {
  const fields = [hoursRaw.trim() || '0', minutesRaw.trim() || '0', secondsRaw.trim() || '0'];
  for (const field of fields) {
    if (!/^\d+$/.test(field)) {
      return { valid: false, totalMs: 0, error: 'Use whole numbers zero or above.' };
    }
  }
  const h = Number(fields[0]);
  const m = Number(fields[1]);
  const s = Number(fields[2]);
  if (!Number.isFinite(h) || !Number.isFinite(m) || !Number.isFinite(s)) {
    return { valid: false, totalMs: 0, error: 'Enter valid numbers.' };
  }
  const totalMs = h * MS_PER_HOUR + m * MS_PER_MINUTE + s * MS_PER_SECOND;
  if (totalMs <= 0) {
    return { valid: false, totalMs: 0, error: 'Duration must be greater than zero.' };
  }
  return { valid: true, totalMs };
}

/** Formats live conversion helper text, e.g., "600 min = 10h 00m" */
export function formatMinutesConversion(minutes: number): string {
  if (!Number.isFinite(minutes) || minutes <= 0) return '';
  const totalSeconds = Math.round(minutes * 60);
  const hours = Math.floor(totalSeconds / 3600);
  const remMinutes = Math.floor((totalSeconds % 3600) / 60);
  const remSeconds = totalSeconds % 60;
  const minLabel = Number.isInteger(minutes) ? String(minutes) : String(minutes);

  if (remSeconds > 0) {
    return `${minLabel} min = ${hours}h ${String(remMinutes).padStart(2, '0')}m ${String(remSeconds).padStart(2, '0')}s`;
  }
  return `${minLabel} min = ${hours}h ${String(remMinutes).padStart(2, '0')}m`;
}

export function determineTimerCardCount(totalMs: number): 2 | 3 {
  return totalMs >= MS_PER_HOUR ? 3 : 2;
}

export function createTimerState(totalMs: number): TimerState {
  const safeTotal = Math.max(MS_PER_SECOND, Math.round(totalMs));
  return {
    status: 'idle',
    totalMs: safeTotal,
    endTimestamp: null,
    pausedRemainingMs: safeTotal,
    cardCount: determineTimerCardCount(safeTotal),
  };
}

export function startTimer(state: TimerState, nowMs: number = Date.now()): TimerState {
  if (state.status === 'running') return state;
  const remaining =
    state.status === 'finished' || state.pausedRemainingMs <= 0
      ? state.totalMs
      : state.pausedRemainingMs;
  const cardCount =
    state.status === 'paused' ? state.cardCount : determineTimerCardCount(state.totalMs);

  return {
    ...state,
    status: 'running',
    endTimestamp: nowMs + remaining,
    pausedRemainingMs: remaining,
    cardCount,
  };
}

export function pauseTimer(state: TimerState, nowMs: number = Date.now()): TimerState {
  if (state.status !== 'running' || state.endTimestamp === null) return state;
  const remaining = Math.max(0, state.endTimestamp - nowMs);
  if (remaining <= 0) {
    return {
      ...state,
      status: 'finished',
      endTimestamp: null,
      pausedRemainingMs: 0,
    };
  }
  return {
    ...state,
    status: 'paused',
    endTimestamp: null,
    pausedRemainingMs: remaining,
  };
}

export function resumeTimer(state: TimerState, nowMs: number = Date.now()): TimerState {
  if (state.status !== 'paused') return state;
  return startTimer(state, nowMs);
}

export function resetTimer(state: TimerState): TimerState {
  return {
    status: 'idle',
    totalMs: state.totalMs,
    endTimestamp: null,
    pausedRemainingMs: state.totalMs,
    cardCount: determineTimerCardCount(state.totalMs),
  };
}

export function getTimerRemainingMs(state: TimerState, nowMs: number = Date.now()): number {
  if (state.status === 'finished') return 0;
  if (state.status === 'running' && state.endTimestamp !== null) {
    return Math.max(0, state.endTimestamp - nowMs);
  }
  return Math.max(0, state.pausedRemainingMs);
}

/**
 * Evaluates a timer (including one restored from localStorage after page refresh)
 * at `nowMs` and transitions to `finished` if `endTimestamp` has passed.
 */
export function syncTimerState(state: TimerState, nowMs: number = Date.now()): TimerState {
  if (state.status !== 'running' || state.endTimestamp === null) return state;
  const remaining = state.endTimestamp - nowMs;
  if (remaining <= 0) {
    return {
      ...state,
      status: 'finished',
      endTimestamp: null,
      pausedRemainingMs: 0,
    };
  }
  return state;
}

export function formatTimerDisplay(
  remainingMs: number,
  cardCount: 2 | 3
): TimerDisplayParts {
  const totalSeconds = remainingMs <= 0 ? 0 : Math.ceil(remainingMs / MS_PER_SECOND);
  if (cardCount === 3) {
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    return {
      hours: String(hours).padStart(2, '0'),
      minutes: String(minutes).padStart(2, '0'),
      seconds: String(seconds).padStart(2, '0'),
      cardCount: 3,
    };
  }
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: '00',
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    cardCount: 2,
  };
}

/* ==========================================================================
   3. STOPWATCH ENGINE (startTime + accumulatedMs, lap diffs, fastest/slowest)
   ========================================================================== */

export interface StopwatchLap {
  lapNumber: number;
  splitMs: number;
  lapMs: number;
  diffMs: number | null; // Difference vs previous lap
}

export interface StopwatchState {
  running: boolean;
  startTime: number | null;
  accumulatedMs: number;
  laps: StopwatchLap[];
}

export function createStopwatchState(): StopwatchState {
  return {
    running: false,
    startTime: null,
    accumulatedMs: 0,
    laps: [],
  };
}

export function getStopwatchElapsedMs(
  state: StopwatchState,
  nowMs: number = Date.now()
): number {
  if (state.running && state.startTime !== null) {
    return state.accumulatedMs + Math.max(0, nowMs - state.startTime);
  }
  return state.accumulatedMs;
}

export function startStopwatch(
  state: StopwatchState,
  nowMs: number = Date.now()
): StopwatchState {
  if (state.running) return state;
  return {
    ...state,
    running: true,
    startTime: nowMs,
  };
}

export function pauseStopwatch(
  state: StopwatchState,
  nowMs: number = Date.now()
): StopwatchState {
  if (!state.running || state.startTime === null) return state;
  return {
    ...state,
    running: false,
    accumulatedMs: state.accumulatedMs + Math.max(0, nowMs - state.startTime),
    startTime: null,
  };
}

export function resetStopwatch(): StopwatchState {
  return createStopwatchState();
}

export function recordStopwatchLap(
  state: StopwatchState,
  nowMs: number = Date.now()
): StopwatchState {
  const elapsed = getStopwatchElapsedMs(state, nowMs);
  if (elapsed <= 0) return state;

  const prevLap = state.laps[0]; // stored newest-first
  const prevSplit = prevLap ? prevLap.splitMs : 0;
  const lapMs = Math.max(0, elapsed - prevSplit);
  const diffMs = prevLap ? lapMs - prevLap.lapMs : null;

  const nextLap: StopwatchLap = {
    lapNumber: state.laps.length + 1,
    splitMs: elapsed,
    lapMs,
    diffMs,
  };

  return {
    ...state,
    laps: [nextLap, ...state.laps],
  };
}

export function getLapExtremes(laps: StopwatchLap[]): {
  fastestLapNumber: number | null;
  slowestLapNumber: number | null;
} {
  if (laps.length < 2) {
    return { fastestLapNumber: null, slowestLapNumber: null };
  }
  let fastest = laps[0];
  let slowest = laps[0];
  for (const lap of laps) {
    if (lap.lapMs < fastest.lapMs) fastest = lap;
    if (lap.lapMs > slowest.lapMs) slowest = lap;
  }
  if (fastest.lapMs === slowest.lapMs) {
    return { fastestLapNumber: null, slowestLapNumber: null };
  }
  return {
    fastestLapNumber: fastest.lapNumber,
    slowestLapNumber: slowest.lapNumber,
  };
}

export function formatStopwatchMain(elapsedMs: number): {
  hours: string;
  minutes: string;
  seconds: string;
  showHours: boolean;
} {
  const totalSeconds = Math.floor(elapsedMs / MS_PER_SECOND);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: String(hours).padStart(2, '0'),
    minutes: String(minutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    showHours: hours >= 1,
  };
}

export function formatCompactDuration(ms: number): {
  minutes: string;
  seconds: string;
  centis: string;
} {
  const safe = Math.max(0, Math.round(ms));
  const totalMinutes = Math.floor(safe / MS_PER_MINUTE);
  const seconds = Math.floor((safe % MS_PER_MINUTE) / MS_PER_SECOND);
  const centis = Math.floor((safe % MS_PER_SECOND) / 10);
  return {
    minutes: String(totalMinutes).padStart(2, '0'),
    seconds: String(seconds).padStart(2, '0'),
    centis: String(centis).padStart(2, '0'),
  };
}

export function formatSignedDiff(diffMs: number): {
  sign: '+' | '-';
  seconds: string;
  centis: string;
} {
  const sign: '+' | '-' = diffMs >= 0 ? '+' : '-';
  const abs = Math.abs(Math.round(diffMs));
  const totalSec = Math.floor(abs / 1000);
  const centis = Math.floor((abs % 1000) / 10);
  return {
    sign,
    seconds: String(totalSec).padStart(2, '0'),
    centis: String(centis).padStart(2, '0'),
  };
}

/* ==========================================================================
   4. FOCUS (POMODORO) ENGINE (end-timestamp based)
   ========================================================================== */

export interface FocusState {
  phase: FocusPhase;
  status: 'idle' | 'running' | 'paused';
  completedSessions: number;
  totalMs: number;
  endTimestamp: number | null;
  pausedRemainingMs: number;
}

export function getPhaseDurationMs(phase: FocusPhase, config: FocusConfig): number {
  if (phase === 'focus') return Math.max(1, config.focusMinutes) * MS_PER_MINUTE;
  if (phase === 'shortBreak') return Math.max(1, config.shortBreakMinutes) * MS_PER_MINUTE;
  return Math.max(1, config.longBreakMinutes) * MS_PER_MINUTE;
}

export function createFocusState(config: FocusConfig, phase: FocusPhase = 'focus'): FocusState {
  const totalMs = getPhaseDurationMs(phase, config);
  return {
    phase,
    status: 'idle',
    completedSessions: 0,
    totalMs,
    endTimestamp: null,
    pausedRemainingMs: totalMs,
  };
}

export function startFocus(state: FocusState, nowMs: number = Date.now()): FocusState {
  if (state.status === 'running') return state;
  const remaining = state.pausedRemainingMs > 0 ? state.pausedRemainingMs : state.totalMs;
  return {
    ...state,
    status: 'running',
    endTimestamp: nowMs + remaining,
    pausedRemainingMs: remaining,
  };
}

export function pauseFocus(state: FocusState, nowMs: number = Date.now()): FocusState {
  if (state.status !== 'running' || state.endTimestamp === null) return state;
  const remaining = Math.max(0, state.endTimestamp - nowMs);
  return {
    ...state,
    status: 'paused',
    endTimestamp: null,
    pausedRemainingMs: remaining,
  };
}

export function getFocusRemainingMs(state: FocusState, nowMs: number = Date.now()): number {
  if (state.status === 'running' && state.endTimestamp !== null) {
    return Math.max(0, state.endTimestamp - nowMs);
  }
  return Math.max(0, state.pausedRemainingMs);
}

export function advanceFocusPhase(
  state: FocusState,
  config: FocusConfig,
  nowMs: number = Date.now(),
  autoStart: boolean = config.autoStartNext,
  countCompletion: boolean = true
): FocusState {
  let completedSessions = state.completedSessions;
  let nextPhase: FocusPhase;

  if (state.phase === 'focus') {
    if (countCompletion) {
      completedSessions += 1;
      const cycleLen = Math.max(1, config.sessionsBeforeLongBreak);
      nextPhase =
        !config.skipLongBreak && completedSessions % cycleLen === 0
          ? 'longBreak'
          : 'shortBreak';
    } else {
      nextPhase = 'shortBreak';
    }
  } else {
    nextPhase = 'focus';
  }

  const nextTotalMs = getPhaseDurationMs(nextPhase, config);
  if (autoStart) {
    return {
      phase: nextPhase,
      status: 'running',
      completedSessions,
      totalMs: nextTotalMs,
      endTimestamp: nowMs + nextTotalMs,
      pausedRemainingMs: nextTotalMs,
    };
  }
  return {
    phase: nextPhase,
    status: 'idle',
    completedSessions,
    totalMs: nextTotalMs,
    endTimestamp: null,
    pausedRemainingMs: nextTotalMs,
  };
}

export function syncFocusState(
  state: FocusState,
  config: FocusConfig,
  nowMs: number = Date.now()
): { state: FocusState; phaseCompleted: boolean } {
  if (state.status !== 'running' || state.endTimestamp === null) {
    return { state, phaseCompleted: false };
  }
  if (state.endTimestamp - nowMs <= 0) {
    return {
      state: advanceFocusPhase(state, config, nowMs, config.autoStartNext),
      phaseCompleted: true,
    };
  }
  return { state, phaseCompleted: false };
}

/* ==========================================================================
   5. MARATHON PROGRESS RAIL CALCULATOR
   ========================================================================== */

export interface RailSegment {
  id: string;
  label: string;
  /** 0..1 filled portion of this segment */
  fill: number;
  /** Relative width weight (1 for a full hour, <1 for a partial final hour) */
  weight: number;
  isCurrent: boolean;
  isOverflow?: boolean;
}

export interface MarathonRailModel {
  segments: RailSegment[];
  compressed: boolean;
  faint: boolean;
  ariaLabel: string;
  valueMin: number;
  valueMax: number;
  valueNow: number;
  valueText: string;
}

const MAX_RAIL_HOURS = 10;

function clampPercent(ratio: number): number {
  if (!Number.isFinite(ratio)) return 0;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

export function computeMarathonRail(context: ThemeSlotContext): MarathonRailModel {
  const faint = Boolean(context.isScreensaver || context.mode === 'screensaver');

  if (context.mode === 'clock' || context.mode === 'screensaver') {
    const use24 = Boolean(context.use24Hour);
    const h24 = context.clockHours24 ?? 0;
    const m = context.clockMinutes ?? 0;
    const s = context.clockSeconds ?? 0;
    const fractionalHour = (m + s / 60) / 60;

    if (use24) {
      const segments: RailSegment[] = [];
      for (let i = 0; i < 24; i++) {
        const fill = i < h24 ? 1 : i === h24 ? fractionalHour : 0;
        segments.push({
          id: `h24-${i}`,
          label: i % 3 === 0 ? `${i}h` : '',
          fill,
          weight: 1,
          isCurrent: i === h24,
        });
      }
      const pct = clampPercent((h24 + fractionalHour) / 24);
      return {
        segments,
        compressed: true,
        faint,
        ariaLabel: 'Day progress',
        valueMin: 0,
        valueMax: 100,
        valueNow: pct,
        valueText: `${pct}% — ${h24}h ${String(m).padStart(2, '0')}m of 24 hours`,
      };
    }

    // 12-hour cycle (12 segments)
    const h12 = h24 % 12;
    const segments: RailSegment[] = [];
    for (let i = 0; i < 12; i++) {
      const fill = i < h12 ? 1 : i === h12 ? fractionalHour : 0;
      segments.push({
        id: `h12-${i}`,
        label: `${i + 1}h`,
        fill,
        weight: 1,
        isCurrent: i === h12,
      });
    }
    const pct = clampPercent((h12 + fractionalHour) / 12);
    return {
      segments,
      compressed: false,
      faint,
      ariaLabel: '12-hour clock progress',
      valueMin: 0,
      valueMax: 100,
      valueNow: pct,
      valueText: `${pct}% — ${h12}h ${String(m).padStart(2, '0')}m of 12 hours`,
    };
  }

  if (context.mode === 'timer') {
    const totalMs = Math.max(MS_PER_SECOND, context.timerTotalMs ?? 25 * MS_PER_MINUTE);
    const remainingMs = Math.max(0, context.timerRemainingMs ?? totalMs);
    const totalHours = totalMs / MS_PER_HOUR;
    const remainingHours = remainingMs / MS_PER_HOUR;
    const elapsedHours = Math.max(0, totalHours - remainingHours);
    const pct =
      context.timerStatus === 'idle'
        ? 0
        : context.timerStatus === 'finished'
          ? 100
          : clampPercent(elapsedHours / totalHours);

    // For idle timer, visualize the configured hours cleanly; once running/paused/finished, show elapsed fill.
    const visualHours =
      context.timerStatus === 'idle' ? totalHours : elapsedHours;

    if (totalHours > MAX_RAIL_HOURS) {
      const overflowTotal = totalHours - MAX_RAIL_HOURS;
      const segments: RailSegment[] = [];
      for (let i = 0; i < MAX_RAIL_HOURS; i++) {
        const fill = Math.max(0, Math.min(1, visualHours - i));
        segments.push({
          id: `t-${i}`,
          label: `${i + 1}h`,
          fill,
          weight: 1,
          isCurrent: visualHours >= i && visualHours < i + 1,
        });
      }
      const overflowFill = Math.max(
        0,
        Math.min(1, (visualHours - MAX_RAIL_HOURS) / overflowTotal)
      );
      segments.push({
        id: 't-overflow',
        label: `+${Math.ceil(overflowTotal)}h`,
        fill: overflowFill,
        weight: 1.25,
        isCurrent: visualHours >= MAX_RAIL_HOURS,
        isOverflow: true,
      });
      return {
        segments,
        compressed: true,
        faint,
        ariaLabel: 'Timer progress',
        valueMin: 0,
        valueMax: 100,
        valueNow: pct,
        valueText: `${pct}% of ${totalHours.toFixed(1)} hours`,
      };
    }

    const fullCount = Math.floor(totalHours);
    const partialFraction = totalHours - fullCount;
    const segments: RailSegment[] = [];

    for (let i = 0; i < fullCount; i++) {
      const fill = Math.max(0, Math.min(1, visualHours - i));
      segments.push({
        id: `t-${i}`,
        label: `${i + 1}h`,
        fill,
        weight: 1,
        isCurrent:
          context.timerStatus !== 'idle' && visualHours >= i && visualHours < i + 1,
      });
    }

    if (partialFraction > 0.001 || segments.length === 0) {
      const cap = Math.max(0.08, partialFraction || totalHours);
      const rawInSeg = Math.max(0, visualHours - fullCount);
      const fill = Math.max(0, Math.min(1, rawInSeg / (partialFraction || totalHours)));
      const partialMins = Math.round((partialFraction || totalHours) * 60);
      segments.push({
        id: `t-partial`,
        label: fullCount === 0 ? `${partialMins}m` : `${fullCount + 1}h`,
        fill,
        weight: Math.max(0.25, cap),
        isCurrent:
          context.timerStatus !== 'idle' && visualHours >= fullCount && visualHours < totalHours,
      });
    }

    return {
      segments,
      compressed: false,
      faint,
      ariaLabel: 'Timer progress',
      valueMin: 0,
      valueMax: 100,
      valueNow: pct,
      valueText:
        context.timerStatus === 'idle'
          ? `0% — ${Math.round(totalMs / MS_PER_MINUTE)} minutes configured`
          : `${pct}% of ${totalHours >= 1 ? `${totalHours.toFixed(1)} hours` : `${Math.round(totalMs / MS_PER_MINUTE)} minutes`}`,
    };
  }

  if (context.mode === 'stopwatch') {
    const elapsedMs = Math.max(0, context.stopwatchElapsedMs ?? 0);
    const elapsedHours = elapsedMs / MS_PER_HOUR;

    if (elapsedHours > MAX_RAIL_HOURS) {
      const overflowHours = Math.ceil(elapsedHours - MAX_RAIL_HOURS);
      const segments: RailSegment[] = [];
      for (let i = 0; i < MAX_RAIL_HOURS; i++) {
        segments.push({
          id: `sw-${i}`,
          label: `${i + 1}h`,
          fill: 1,
          weight: 1,
          isCurrent: false,
        });
      }
      const fractionalOverflow = (elapsedHours - MAX_RAIL_HOURS) % 1;
      const currentHourPct = clampPercent(
        fractionalOverflow === 0 ? 1 : fractionalOverflow
      );
      segments.push({
        id: 'sw-overflow',
        label: `+${overflowHours}h`,
        fill: fractionalOverflow === 0 ? 1 : fractionalOverflow,
        weight: 1.25,
        isCurrent: true,
        isOverflow: true,
      });
      return {
        segments,
        compressed: true,
        faint,
        ariaLabel: 'Stopwatch hour progress',
        valueMin: 0,
        valueMax: 100,
        valueNow: currentHourPct,
        valueText: `${elapsedHours.toFixed(1)} hours elapsed (${currentHourPct}% of current hour)`,
      };
    }

    // Grow hour by hour, minimum 1 segment
    const visibleHours = Math.max(1, Math.min(MAX_RAIL_HOURS, Math.floor(elapsedHours) + 1));
    const segments: RailSegment[] = [];
    for (let i = 0; i < visibleHours; i++) {
      const fill = Math.max(0, Math.min(1, elapsedHours - i));
      segments.push({
        id: `sw-${i}`,
        label: `${i + 1}h`,
        fill,
        weight: 1,
        isCurrent: i === visibleHours - 1,
      });
    }
    const pct = clampPercent(elapsedHours / visibleHours);
    return {
      segments,
      compressed: visibleHours > 8,
      faint,
      ariaLabel: 'Stopwatch hour progress',
      valueMin: 0,
      valueMax: 100,
      valueNow: pct,
      valueText: `${elapsedHours.toFixed(2)} of ${visibleHours} ${visibleHours === 1 ? 'hour' : 'hours'} (${pct}%)`,
    };
  }

  // Focus mode: completed Pomodoro sessions
  const target = Math.max(1, context.focusSessionsTarget ?? 4);
  const completedInCycle = (context.focusCompletedSessions ?? 0) % target;
  const activeProgress =
    context.focusPhase === 'focus' ? (context.focusProgressRatio ?? 0) : 0;

  const segments: RailSegment[] = [];
  for (let i = 0; i < target; i++) {
    const fill =
      i < completedInCycle
        ? 1
        : i === completedInCycle
          ? activeProgress
          : 0;
    segments.push({
      id: `fc-${i}`,
      label: `${i + 1}`,
      fill,
      weight: 1,
      isCurrent: i === completedInCycle,
    });
  }

  const pct = clampPercent((completedInCycle + activeProgress) / target);
  return {
    segments,
    compressed: false,
    faint,
    ariaLabel: 'Focus cycle progress',
    valueMin: 0,
    valueMax: 100,
    valueNow: pct,
    valueText: `${completedInCycle} of ${target} focus sessions completed (${pct}%)`,
  };
}
