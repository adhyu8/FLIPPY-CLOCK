import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CUSTOM_THEME,
  DEFAULT_SETTINGS,
  sanitizeSettings,
  validateFocusState,
  validateStopwatchState,
  validateTimerState,
} from './storage';

describe('sanitizeSettings', () => {
  it('returns defaults for null, primitive, or array inputs', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings('corrupted')).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings(42)).toEqual(DEFAULT_SETTINGS);
    expect(sanitizeSettings([1, 2, 3])).toEqual(DEFAULT_SETTINGS);
  });

  it('preserves valid user settings while recovering only corrupted fields', () => {
    const partial = {
      theme: 'retro',
      appearance: 'dark',
      mode: 'timer',
      use24Hour: true,
      showSeconds: 'yes', // invalid type -> default false
      showDate: true,
      flipMs: 99999, // out of range -> clamped to 1200
      slowMotion: true,
      soundEnabled: true,
      userPresets: [15, -5, 0, 'bad', 5, 15, NaN, 45],
      focusConfig: {
        focusMinutes: 50,
        shortBreakMinutes: 0, // below min -> clamped to 1
        longBreakMinutes: 20,
        sessionsBeforeLongBreak: 99, // above max -> clamped to 12
        autoStartNext: true,
      },
      marathonConfig: {
        hourEndChime: true,
        breakReminderMinutes: -10, // clamped to 0
      },
      customTheme: {
        light: {
          bg: '#abc', // 3-char hex -> expanded & uppercased
          card: 'not-a-hex', // falls back to default
          digit: '#112233',
          accent: '#ff00aa',
          hinge: '#000000',
          muted: '#666666',
        },
        font: 'Unknown Font', // falls back to Barlow Condensed
        radius: 100, // clamped to 32
        scale: 10, // clamped to 70
        buttonLabel: 'A very long button label exceeding eighteen chars',
        note: 'Breathe slowly.',
        showPresets: false,
        showButtons: true,
        showHinge: false,
      },
    };

    const result = sanitizeSettings(partial);

    expect(result.theme).toBe('retro');
    expect(result.appearance).toBe('dark');
    expect(result.mode).toBe('timer');
    expect(result.use24Hour).toBe(true);
    expect(result.showSeconds).toBe(false);
    expect(result.showDate).toBe(true);
    expect(result.flipMs).toBe(1200);
    expect(result.slowMotion).toBe(true);
    expect(result.soundEnabled).toBe(true);
    expect(result.userPresets).toEqual([5, 15, 45]);

    expect(result.focusConfig).toEqual({
      focusMinutes: 50,
      shortBreakMinutes: 1,
      longBreakMinutes: 20,
      sessionsBeforeLongBreak: 12,
      autoStartNext: true,
      skipLongBreak: false,
    });

    expect(result.marathonConfig).toEqual({
      hourEndChime: true,
      breakReminderMinutes: 0,
    });

    expect(result.customTheme.light.bg).toBe('#AABBCC');
    expect(result.customTheme.light.card).toBe(DEFAULT_CUSTOM_THEME.light.card);
    expect(result.customTheme.light.accent).toBe('#FF00AA');
    expect(result.customTheme.dark).toEqual(DEFAULT_CUSTOM_THEME.dark);
    expect(result.customTheme.font).toBe('Barlow Condensed');
    expect(result.customTheme.radius).toBe(32);
    expect(result.customTheme.scale).toBe(70);
    expect(result.customTheme.buttonLabel.length).toBe(18);
    expect(result.customTheme.note).toBe('Breathe slowly.');
    expect(result.customTheme.showPresets).toBe(false);
    expect(result.customTheme.showHinge).toBe(false);
  });

  it('prevents restoring directly into screensaver mode on cold load', () => {
    const result = sanitizeSettings({
      theme: 'minimal',
      appearance: 'dark',
      mode: 'screensaver',
    });
    expect(result.theme).toBe('minimal');
    expect(result.appearance).toBe('dark');
    expect(result.mode).toBe('clock');
  });

  it('falls back to default theme and appearance when invalid enum values are provided', () => {
    const result = sanitizeSettings({
      theme: 'neon-vaporwave',
      appearance: 'sepia',
      mode: 'unknown-mode',
    });
    expect(result.theme).toBe('classic');
    expect(result.appearance).toBe('light');
    expect(result.mode).toBe('clock');
  });
});

describe('Persisted session validators', () => {
  it('validates TimerState and rejects corrupted running or invalid cardCount payloads', () => {
    const valid = {
      status: 'running',
      totalMs: 600_000,
      endTimestamp: 1_700_000_000_000,
      pausedRemainingMs: 600_000,
      cardCount: 2,
    };
    expect(validateTimerState(valid)).toEqual(valid);

    // Running without an endTimestamp is invalid
    expect(
      validateTimerState({
        ...valid,
        endTimestamp: null,
      })
    ).toBeNull();

    // Invalid cardCount
    expect(
      validateTimerState({
        ...valid,
        cardCount: 4,
      })
    ).toBeNull();

    // Non-positive duration
    expect(
      validateTimerState({
        ...valid,
        totalMs: 0,
      })
    ).toBeNull();
  });

  it('validates StopwatchState including lap records and rejects malformed entries', () => {
    const valid = {
      running: false,
      startTime: null,
      accumulatedMs: 42_500,
      laps: [
        { lapNumber: 2, splitMs: 42_500, lapMs: 20_000, diffMs: -2_500 },
        { lapNumber: 1, splitMs: 22_500, lapMs: 22_500, diffMs: null },
      ],
    };
    expect(validateStopwatchState(valid)).toEqual(valid);

    // Running without startTime is invalid
    expect(
      validateStopwatchState({
        ...valid,
        running: true,
        startTime: null,
      })
    ).toBeNull();

    // Corrupted lap entry
    expect(
      validateStopwatchState({
        ...valid,
        laps: [{ lapNumber: '1', splitMs: 1000, lapMs: 1000, diffMs: null }],
      })
    ).toBeNull();
  });

  it('validates FocusState and floors fractional session counts', () => {
    const valid = {
      phase: 'shortBreak',
      status: 'paused',
      completedSessions: 2.9,
      totalMs: 300_000,
      endTimestamp: null,
      pausedRemainingMs: 120_000,
    };
    expect(validateFocusState(valid)).toEqual({
      ...valid,
      completedSessions: 2,
    });

    expect(
      validateFocusState({
        ...valid,
        phase: 'nap',
      })
    ).toBeNull();

    expect(
      validateFocusState({
        ...valid,
        status: 'running',
        endTimestamp: null,
      })
    ).toBeNull();
  });
});
