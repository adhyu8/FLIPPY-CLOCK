import { describe, expect, it } from 'vitest';
import {
  advanceFocusPhase,
  computeMarathonRail,
  createFocusState,
  createStopwatchState,
  createTimerState,
  formatMinutesConversion,
  formatTimerDisplay,
  getClockSnapshot,
  getLapExtremes,
  getStopwatchElapsedMs,
  getTimerRemainingMs,
  MS_PER_HOUR,
  MS_PER_MINUTE,
  MS_PER_SECOND,
  parseHmsInput,
  parseMinutesInput,
  pauseStopwatch,
  pauseTimer,
  recordStopwatchLap,
  resetTimer,
  resumeTimer,
  startFocus,
  startStopwatch,
  startTimer,
  syncFocusState,
  syncTimerState,
  type TimerState,
} from './timing';

describe('Clock timing & rollovers', () => {
  it('handles 11:59:59 AM -> 12:00:00 PM rollover in 12h and 24h formats', () => {
    const beforeNoon = new Date(2026, 5, 10, 11, 59, 59).getTime();
    const atNoon = beforeNoon + MS_PER_SECOND;

    const snap12Before = getClockSnapshot(beforeNoon, false);
    expect(snap12Before.hours).toBe('11');
    expect(snap12Before.minutes).toBe('59');
    expect(snap12Before.seconds).toBe('59');
    expect(snap12Before.period).toBe('AM');

    const snap12Noon = getClockSnapshot(atNoon, false);
    expect(snap12Noon.hours).toBe('12');
    expect(snap12Noon.minutes).toBe('00');
    expect(snap12Noon.seconds).toBe('00');
    expect(snap12Noon.period).toBe('PM');

    const snap24Noon = getClockSnapshot(atNoon, true);
    expect(snap24Noon.hours).toBe('12');
    expect(snap24Noon.minutes).toBe('00');
    expect(snap24Noon.seconds).toBe('00');
  });

  it('handles 12:59:59 PM -> 01:00:00 PM (12h) and 13:00:00 (24h) rollover', () => {
    const before1pm = new Date(2026, 5, 10, 12, 59, 59).getTime();
    const at1pm = before1pm + MS_PER_SECOND;

    const snap12Before = getClockSnapshot(before1pm, false);
    expect(snap12Before.hours).toBe('12');
    expect(snap12Before.minutes).toBe('59');
    expect(snap12Before.seconds).toBe('59');
    expect(snap12Before.period).toBe('PM');

    const snap12After = getClockSnapshot(at1pm, false);
    expect(snap12After.hours).toBe('01');
    expect(snap12After.minutes).toBe('00');
    expect(snap12After.seconds).toBe('00');
    expect(snap12After.period).toBe('PM');

    const snap24After = getClockSnapshot(at1pm, true);
    expect(snap24After.hours).toBe('13');
    expect(snap24After.minutes).toBe('00');
    expect(snap24After.seconds).toBe('00');
  });

  it('handles 23:59:59 -> 12:00:00 AM (12h) and 00:00:00 (24h) midnight rollover', () => {
    const beforeMidnight = new Date(2026, 5, 10, 23, 59, 59).getTime();
    const atMidnight = beforeMidnight + MS_PER_SECOND;

    const snap12Before = getClockSnapshot(beforeMidnight, false);
    expect(snap12Before.hours).toBe('11');
    expect(snap12Before.minutes).toBe('59');
    expect(snap12Before.seconds).toBe('59');
    expect(snap12Before.period).toBe('PM');

    const snap12Midnight = getClockSnapshot(atMidnight, false);
    expect(snap12Midnight.hours).toBe('12');
    expect(snap12Midnight.minutes).toBe('00');
    expect(snap12Midnight.seconds).toBe('00');
    expect(snap12Midnight.period).toBe('AM');

    const snap24Midnight = getClockSnapshot(atMidnight, true);
    expect(snap24Midnight.hours).toBe('00');
    expect(snap24Midnight.minutes).toBe('00');
    expect(snap24Midnight.seconds).toBe('00');
  });
});

describe('Timer engine (1, 600, 1440 min, uncapped, pause/resume, persistence, zero drift)', () => {
  it('parses 1, 600, and 1440 minutes with live conversion and rejects invalid values', () => {
    const one = parseMinutesInput('1');
    expect(one.valid).toBe(true);
    expect(one.totalMs).toBe(60_000);
    expect(formatMinutesConversion(one.minutes)).toBe('1 min = 0h 01m');

    const sixHundred = parseMinutesInput('600');
    expect(sixHundred.valid).toBe(true);
    expect(sixHundred.totalMs).toBe(10 * MS_PER_HOUR);
    expect(formatMinutesConversion(sixHundred.minutes)).toBe('600 min = 10h 00m');

    const fullDay = parseMinutesInput('1440');
    expect(fullDay.valid).toBe(true);
    expect(fullDay.totalMs).toBe(24 * MS_PER_HOUR);
    expect(formatMinutesConversion(fullDay.minutes)).toBe('1440 min = 24h 00m');

    // No upper cap (e.g., 100 hours = 6000 minutes)
    const hundredHours = parseMinutesInput('6000');
    expect(hundredHours.valid).toBe(true);
    expect(formatMinutesConversion(hundredHours.minutes)).toBe('6000 min = 100h 00m');

    // Reject zero, negative, non-numeric
    expect(parseMinutesInput('0').valid).toBe(false);
    expect(parseMinutesInput('-5').valid).toBe(false);
    expect(parseMinutesInput('abc').valid).toBe(false);
    expect(parseMinutesInput('').valid).toBe(false);

    // H:M:S validation
    expect(parseHmsInput('10', '0', '0')).toEqual({
      valid: true,
      totalMs: 10 * MS_PER_HOUR,
    });
    expect(parseHmsInput('0', '0', '0').valid).toBe(false);
    expect(parseHmsInput('-1', '10', '0').valid).toBe(false);
  });

  it('formats 1, 600, and 1440 minute timers and locks cardCount when started', () => {
    const t1 = createTimerState(1 * MS_PER_MINUTE);
    expect(t1.cardCount).toBe(2);
    expect(formatTimerDisplay(t1.pausedRemainingMs, t1.cardCount)).toEqual({
      hours: '00',
      minutes: '01',
      seconds: '00',
      cardCount: 2,
    });

    const t600 = createTimerState(600 * MS_PER_MINUTE);
    expect(t600.cardCount).toBe(3);
    expect(formatTimerDisplay(t600.pausedRemainingMs, t600.cardCount)).toEqual({
      hours: '10',
      minutes: '00',
      seconds: '00',
      cardCount: 3,
    });

    const t1440 = createTimerState(1440 * MS_PER_MINUTE);
    expect(t1440.cardCount).toBe(3);
    expect(formatTimerDisplay(t1440.pausedRemainingMs, t1440.cardCount)).toEqual({
      hours: '24',
      minutes: '00',
      seconds: '00',
      cardCount: 3,
    });

    // Crossing below 1 hour keeps cardCount locked at 3
    const started = startTimer(t600, 1_000_000);
    const belowOneHourNow = 1_000_000 + 9 * MS_PER_HOUR + 5 * MS_PER_MINUTE;
    const rem = getTimerRemainingMs(started, belowOneHourNow);
    expect(started.cardCount).toBe(3);
    expect(formatTimerDisplay(rem, started.cardCount)).toEqual({
      hours: '00',
      minutes: '55',
      seconds: '00',
      cardCount: 3,
    });
  });

  it('pauses, resumes, and resets accurately', () => {
    const t0 = 5_000_000;
    let state = createTimerState(10 * MS_PER_MINUTE);
    state = startTimer(state, t0);
    expect(state.endTimestamp).toBe(t0 + 10 * MS_PER_MINUTE);

    // Pause after 2m 15s
    state = pauseTimer(state, t0 + 2 * MS_PER_MINUTE + 15 * MS_PER_SECOND);
    expect(state.status).toBe('paused');
    expect(state.endTimestamp).toBeNull();
    expect(state.pausedRemainingMs).toBe(7 * MS_PER_MINUTE + 45 * MS_PER_SECOND);

    // Sit paused for 30 minutes, then resume
    const resumeAt = t0 + 32 * MS_PER_MINUTE + 15 * MS_PER_SECOND;
    state = resumeTimer(state, resumeAt);
    expect(state.status).toBe('running');
    expect(getTimerRemainingMs(state, resumeAt)).toBe(
      7 * MS_PER_MINUTE + 45 * MS_PER_SECOND
    );

    // Reset restores full duration
    state = resetTimer(state);
    expect(state.status).toBe('idle');
    expect(state.pausedRemainingMs).toBe(10 * MS_PER_MINUTE);
  });

  it('restores a running timer accurately after a simulated page refresh', () => {
    const startAt = 10_000_000;
    const running = startTimer(createTimerState(600 * MS_PER_MINUTE), startAt);

    // Serialize & deserialize as localStorage would across refresh
    const serialized = JSON.stringify(running);
    const restored = JSON.parse(serialized) as TimerState;

    // User refreshes 2 hours and 30 minutes later
    const afterRefresh = startAt + 2 * MS_PER_HOUR + 30 * MS_PER_MINUTE;
    const syncedMid = syncTimerState(restored, afterRefresh);
    expect(syncedMid.status).toBe('running');
    expect(getTimerRemainingMs(syncedMid, afterRefresh)).toBe(
      7 * MS_PER_HOUR + 30 * MS_PER_MINUTE
    );

    // User refreshes after the full 10 hours elapsed
    const afterExpiry = startAt + 10 * MS_PER_HOUR + 5000;
    const syncedDone = syncTimerState(restored, afterExpiry);
    expect(syncedDone.status).toBe('finished');
    expect(getTimerRemainingMs(syncedDone, afterExpiry)).toBe(0);
  });

  it('maintains zero millisecond drift across 20 start/pause cycles', () => {
    const initialMs = 60 * MS_PER_MINUTE; // 3,600,000 ms
    let state = createTimerState(initialMs);
    let clock = 100_000_000;
    let totalActiveMs = 0;

    for (let i = 1; i <= 20; i++) {
      state = startTimer(state, clock);
      const runSegmentMs = 13_457 + i * 311; // non-round millisecond intervals
      clock += runSegmentMs;
      totalActiveMs += runSegmentMs;
      state = pauseTimer(state, clock);

      // Arbitrary pause length between cycles
      clock += 7_891 * i;
    }

    const expectedRemaining = initialMs - totalActiveMs;
    expect(state.status).toBe('paused');
    expect(getTimerRemainingMs(state, clock)).toBe(expectedRemaining);

    // Final resume and completion check
    state = resumeTimer(state, clock);
    expect(state.endTimestamp).toBe(clock + expectedRemaining);
    const finished = syncTimerState(state, clock + expectedRemaining);
    expect(finished.status).toBe('finished');
    expect(getTimerRemainingMs(finished, clock + expectedRemaining)).toBe(0);
  });
});

describe('Stopwatch & Focus engines', () => {
  it('computes stopwatch accumulated time, lap diffs, and fastest/slowest laps', () => {
    let sw = createStopwatchState();
    let t = 1_000_000;
    sw = startStopwatch(sw, t);

    t += 12_000; // Lap 1: 12s
    sw = recordStopwatchLap(sw, t);

    t += 9_500; // Lap 2: 9.5s (fastest)
    sw = recordStopwatchLap(sw, t);

    t += 15_200; // Lap 3: 15.2s (slowest)
    sw = recordStopwatchLap(sw, t);

    sw = pauseStopwatch(sw, t + 500);
    expect(getStopwatchElapsedMs(sw, t + 50_000)).toBe(37_200);

    // Stored newest-first
    expect(sw.laps.map((l) => l.lapNumber)).toEqual([3, 2, 1]);
    expect(sw.laps[0].diffMs).toBe(15_200 - 9_500);
    expect(sw.laps[1].diffMs).toBe(9_500 - 12_000);
    expect(sw.laps[2].diffMs).toBeNull();

    expect(getLapExtremes(sw.laps)).toEqual({
      fastestLapNumber: 2,
      slowestLapNumber: 3,
    });
  });

  it('advances Focus Pomodoro phases and triggers long break after N sessions', () => {
    const config = {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 2,
      autoStartNext: false,
      skipLongBreak: false,
    };

    let focus = createFocusState(config);
    focus = startFocus(focus, 1_000);
    const res1 = syncFocusState(focus, config, 1_000 + 25 * MS_PER_MINUTE);
    expect(res1.phaseCompleted).toBe(true);
    expect(res1.state.phase).toBe('shortBreak');
    expect(res1.state.status).toBe('idle');
    expect(res1.state.completedSessions).toBe(1);

    // Advance from short break -> focus -> 2nd focus completion -> longBreak
    let next = advanceFocusPhase(res1.state, config, 2_000, true);
    expect(next.phase).toBe('focus');
    expect(next.status).toBe('running');

    const res2 = syncFocusState(next, config, 2_000 + 25 * MS_PER_MINUTE);
    expect(res2.state.phase).toBe('longBreak');
    expect(res2.state.completedSessions).toBe(2);
  });
});

describe('Marathon ProgressRail calculations', () => {
  it('scales 3h 20m timer to 3 full segments plus 1 partial segment', () => {
    const rail = computeMarathonRail({
      mode: 'timer',
      timerTotalMs: 3 * MS_PER_HOUR + 20 * MS_PER_MINUTE,
      timerRemainingMs: 3 * MS_PER_HOUR + 20 * MS_PER_MINUTE,
      timerStatus: 'idle',
    });
    expect(rail.segments).toHaveLength(4);
    expect(rail.segments[0].weight).toBe(1);
    expect(rail.segments[3].weight).toBeCloseTo(1 / 3, 2);
  });

  it('adds +Nh overflow segment for timers and stopwatches beyond 10 hours', () => {
    const timerRail = computeMarathonRail({
      mode: 'timer',
      timerTotalMs: 14 * MS_PER_HOUR,
      timerRemainingMs: 2 * MS_PER_HOUR,
      timerStatus: 'running',
    });
    expect(timerRail.segments).toHaveLength(11);
    expect(timerRail.segments[10].label).toBe('+4h');
    expect(timerRail.segments[10].isOverflow).toBe(true);

    const swRail = computeMarathonRail({
      mode: 'stopwatch',
      stopwatchElapsedMs: 12.5 * MS_PER_HOUR,
    });
    expect(swRail.segments).toHaveLength(11);
    expect(swRail.segments[10].label).toBe('+3h');
  });

  it('uses 12 segments for 12h Clock and 24 compressed segments for 24h Clock', () => {
    const rail12 = computeMarathonRail({
      mode: 'clock',
      clockHours24: 15,
      clockMinutes: 30,
      clockSeconds: 0,
      use24Hour: false,
    });
    expect(rail12.segments).toHaveLength(12);
    expect(rail12.compressed).toBe(false);

    const rail24 = computeMarathonRail({
      mode: 'clock',
      clockHours24: 15,
      clockMinutes: 30,
      clockSeconds: 0,
      use24Hour: true,
    });
    expect(rail24.segments).toHaveLength(24);
    expect(rail24.compressed).toBe(true);
    expect(rail24.valueMin).toBe(0);
    expect(rail24.valueMax).toBe(100);
    expect(rail24.valueNow).toBe(Math.round(((15 * 60 + 30) / (24 * 60)) * 100));
    expect(rail24.valueText).toContain('24 hours');
  });

  it('produces valid ARIA progressbar valueMin/valueMax/valueNow/valueText across all modes', () => {
    const timerRunning = computeMarathonRail({
      mode: 'timer',
      timerTotalMs: 2 * MS_PER_HOUR,
      timerRemainingMs: 1 * MS_PER_HOUR,
      timerStatus: 'running',
    });
    expect(timerRunning.valueMin).toBe(0);
    expect(timerRunning.valueMax).toBe(100);
    expect(timerRunning.valueNow).toBe(50);
    expect(timerRunning.valueText).toContain('50%');

    const timerIdle = computeMarathonRail({
      mode: 'timer',
      timerTotalMs: 2 * MS_PER_HOUR,
      timerRemainingMs: 2 * MS_PER_HOUR,
      timerStatus: 'idle',
    });
    expect(timerIdle.valueNow).toBe(0);

    const sw = computeMarathonRail({
      mode: 'stopwatch',
      stopwatchElapsedMs: 45 * MS_PER_MINUTE,
    });
    expect(sw.valueMin).toBe(0);
    expect(sw.valueMax).toBe(100);
    expect(sw.valueNow).toBe(75);
    expect(sw.valueText).toContain('75%');

    const focus = computeMarathonRail({
      mode: 'focus',
      focusPhase: 'focus',
      focusCompletedSessions: 1,
      focusSessionsTarget: 4,
      focusProgressRatio: 0.6,
    });
    expect(focus.valueMin).toBe(0);
    expect(focus.valueMax).toBe(100);
    expect(focus.valueNow).toBe(40);
    expect(focus.valueText).toContain('1 of 4 focus sessions');
  });

  it('auto-starts the next Focus phase cleanly when autoStartNext is enabled', () => {
    const config = {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 4,
      autoStartNext: true,
      skipLongBreak: false,
    };
    const startAt = 50_000;
    const running = startFocus(createFocusState(config), startAt);
    const completionAt = startAt + 25 * MS_PER_MINUTE;
    const synced = syncFocusState(running, config, completionAt);

    expect(synced.phaseCompleted).toBe(true);
    expect(synced.state.phase).toBe('shortBreak');
    expect(synced.state.status).toBe('running');
    expect(synced.state.endTimestamp).toBe(completionAt + 5 * MS_PER_MINUTE);
    expect(synced.state.completedSessions).toBe(1);
  });

  it('skips automatic long breaks when skipLongBreak is enabled', () => {
    const config = {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 2,
      autoStartNext: false,
      skipLongBreak: true,
    };

    let focus = startFocus(createFocusState(config), 1_000);
    const res1 = syncFocusState(focus, config, 1_000 + 25 * MS_PER_MINUTE);
    expect(res1.state.phase).toBe('shortBreak');
    expect(res1.state.completedSessions).toBe(1);

    const focus2 = advanceFocusPhase(res1.state, config, 2_000, true);
    const res2 = syncFocusState(focus2, config, 2_000 + 25 * MS_PER_MINUTE);
    expect(res2.state.phase).toBe('shortBreak');
    expect(res2.state.completedSessions).toBe(2);
  });

  it('does not increment completedSessions when manually skipping phases', () => {
    const config = {
      focusMinutes: 25,
      shortBreakMinutes: 5,
      longBreakMinutes: 15,
      sessionsBeforeLongBreak: 4,
      autoStartNext: false,
      skipLongBreak: false,
    };

    let state = createFocusState(config);
    for (let i = 0; i < 6; i++) {
      state = advanceFocusPhase(state, config, 1_000 + i * 100, false, false);
    }
    expect(state.completedSessions).toBe(0);
    expect(state.phase).toBe('focus');
  });
});
