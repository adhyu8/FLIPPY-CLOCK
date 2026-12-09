import type {
  Appearance,
  AppSettings,
  CustomPalette,
  CustomThemeConfig,
  FontOption,
  ModeId,
  ThemeId,
} from '../types';
import type { FocusState, StopwatchLap, StopwatchState, TimerState } from './timing';

const SETTINGS_KEY = 'flippy_clock_settings_v1';
const TIMER_KEY = 'flippy_clock_timer_v1';
const STOPWATCH_SESSION_KEY = 'flippy_clock_stopwatch_session_v1';
const FOCUS_SESSION_KEY = 'flippy_clock_focus_session_v1';

const VALID_THEMES: ReadonlySet<ThemeId> = new Set([
  'classic',
  'minimal',
  'cozy',
  'retro',
  'marathon',
  'custom',
]);

const VALID_APPEARANCES: ReadonlySet<Appearance> = new Set(['light', 'dark']);

const VALID_MODES: ReadonlySet<ModeId> = new Set([
  'clock',
  'timer',
  'stopwatch',
  'focus',
  'screensaver',
]);

const VALID_FONTS: ReadonlySet<FontOption> = new Set([
  'Barlow Condensed',
  'IBM Plex Mono',
  'Fraunces',
  'Antonio',
  'Saira Condensed',
]);

const HEX_COLOR_RE = /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/;

export const DEFAULT_CUSTOM_THEME: CustomThemeConfig = {
  light: {
    bg: '#E9E7E1',
    card: '#FBFAF7',
    digit: '#1B1A18',
    accent: '#D9482B',
    hinge: '#CFCBC1',
    muted: '#67645C',
  },
  dark: {
    bg: '#121211',
    card: '#1C1B19',
    digit: '#E8E5DD',
    accent: '#D9482B',
    hinge: '#0B0B0A',
    muted: '#969288',
  },
  font: 'Barlow Condensed',
  radius: 14,
  scale: 100,
  buttonLabel: 'Start',
  note: 'Take a breath.',
  showPresets: true,
  showButtons: true,
  showHinge: true,
};

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'classic',
  appearance: 'light',
  mode: 'clock',
  use24Hour: false,
  showSeconds: false,
  showDate: false,
  flipMs: 450,
  slowMotion: false,
  soundEnabled: false,
  userPresets: [],
  focusConfig: {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    sessionsBeforeLongBreak: 4,
    autoStartNext: false,
    skipLongBreak: false,
  },
  marathonConfig: {
    hourEndChime: false,
    breakReminderMinutes: 0,
  },
  customTheme: DEFAULT_CUSTOM_THEME,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeBool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function sanitizeString(value: unknown, fallback: string, maxLen: number): string {
  if (typeof value !== 'string') return fallback;
  return value.slice(0, maxLen);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, value));
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  return Math.round(clampNumber(value, min, max, fallback));
}

function sanitizeHex(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  if (!HEX_COLOR_RE.test(trimmed)) return fallback;
  if (trimmed.length === 4) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

function sanitizePalette(raw: unknown, fallback: CustomPalette): CustomPalette {
  if (!isRecord(raw)) return { ...fallback };
  return {
    bg: sanitizeHex(raw.bg, fallback.bg),
    card: sanitizeHex(raw.card, fallback.card),
    digit: sanitizeHex(raw.digit, fallback.digit),
    accent: sanitizeHex(raw.accent, fallback.accent),
    hinge: sanitizeHex(raw.hinge, fallback.hinge),
    muted: sanitizeHex(raw.muted, fallback.muted),
  };
}

/**
 * Pure validator/sanitizer for raw parsed settings objects.
 * Recovers gracefully from missing, corrupted, or out-of-range fields
 * without overwriting valid user preferences.
 */
export function sanitizeSettings(raw: unknown): AppSettings {
  if (!isRecord(raw)) return DEFAULT_SETTINGS;

  const theme = VALID_THEMES.has(raw.theme as ThemeId)
    ? (raw.theme as ThemeId)
    : DEFAULT_SETTINGS.theme;

  const appearance = VALID_APPEARANCES.has(raw.appearance as Appearance)
    ? (raw.appearance as Appearance)
    : DEFAULT_SETTINGS.appearance;

  // Never restore directly into fullscreen screensaver on cold page load
  const rawMode = raw.mode as ModeId;
  const mode: ModeId =
    VALID_MODES.has(rawMode) && rawMode !== 'screensaver'
      ? rawMode
      : DEFAULT_SETTINGS.mode;

  const rawFocus = isRecord(raw.focusConfig) ? raw.focusConfig : {};
  const rawMarathon = isRecord(raw.marathonConfig) ? raw.marathonConfig : {};
  const rawCustom = isRecord(raw.customTheme) ? raw.customTheme : {};

  const font = VALID_FONTS.has(rawCustom.font as FontOption)
    ? (rawCustom.font as FontOption)
    : DEFAULT_CUSTOM_THEME.font;

  const userPresets = Array.isArray(raw.userPresets)
    ? Array.from(
        new Set(
          raw.userPresets.filter(
            (n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0
          )
        )
      ).sort((a, b) => a - b)
    : [];

  return {
    theme,
    appearance,
    mode,
    use24Hour: sanitizeBool(raw.use24Hour, DEFAULT_SETTINGS.use24Hour),
    showSeconds: sanitizeBool(raw.showSeconds, DEFAULT_SETTINGS.showSeconds),
    showDate: sanitizeBool(raw.showDate, DEFAULT_SETTINGS.showDate),
    flipMs: clampInt(raw.flipMs, 200, 1200, DEFAULT_SETTINGS.flipMs),
    slowMotion: sanitizeBool(raw.slowMotion, DEFAULT_SETTINGS.slowMotion),
    soundEnabled: sanitizeBool(raw.soundEnabled, DEFAULT_SETTINGS.soundEnabled),
    userPresets,
    focusConfig: {
      focusMinutes: clampInt(
        rawFocus.focusMinutes,
        1,
        180,
        DEFAULT_SETTINGS.focusConfig.focusMinutes
      ),
      shortBreakMinutes: clampInt(
        rawFocus.shortBreakMinutes,
        1,
        60,
        DEFAULT_SETTINGS.focusConfig.shortBreakMinutes
      ),
      longBreakMinutes: clampInt(
        rawFocus.longBreakMinutes,
        1,
        90,
        DEFAULT_SETTINGS.focusConfig.longBreakMinutes
      ),
      sessionsBeforeLongBreak: clampInt(
        rawFocus.sessionsBeforeLongBreak,
        1,
        12,
        DEFAULT_SETTINGS.focusConfig.sessionsBeforeLongBreak
      ),
      autoStartNext: sanitizeBool(
        rawFocus.autoStartNext,
        DEFAULT_SETTINGS.focusConfig.autoStartNext
      ),
      skipLongBreak: sanitizeBool(
        rawFocus.skipLongBreak,
        DEFAULT_SETTINGS.focusConfig.skipLongBreak
      ),
    },
    marathonConfig: {
      hourEndChime: sanitizeBool(
        rawMarathon.hourEndChime,
        DEFAULT_SETTINGS.marathonConfig.hourEndChime
      ),
      breakReminderMinutes: clampInt(
        rawMarathon.breakReminderMinutes,
        0,
        240,
        DEFAULT_SETTINGS.marathonConfig.breakReminderMinutes
      ),
    },
    customTheme: {
      light: sanitizePalette(rawCustom.light, DEFAULT_CUSTOM_THEME.light),
      dark: sanitizePalette(rawCustom.dark, DEFAULT_CUSTOM_THEME.dark),
      font,
      radius: clampInt(rawCustom.radius, 0, 32, DEFAULT_CUSTOM_THEME.radius),
      scale: clampInt(rawCustom.scale, 70, 120, DEFAULT_CUSTOM_THEME.scale),
      buttonLabel: sanitizeString(
        rawCustom.buttonLabel,
        DEFAULT_CUSTOM_THEME.buttonLabel,
        18
      ),
      note: sanitizeString(rawCustom.note, DEFAULT_CUSTOM_THEME.note, 40),
      showPresets: sanitizeBool(
        rawCustom.showPresets,
        DEFAULT_CUSTOM_THEME.showPresets
      ),
      showButtons: sanitizeBool(
        rawCustom.showButtons,
        DEFAULT_CUSTOM_THEME.showButtons
      ),
      showHinge: sanitizeBool(
        rawCustom.showHinge,
        DEFAULT_CUSTOM_THEME.showHinge
      ),
    },
  };
}

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return sanitizeSettings(JSON.parse(raw));
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(
      SETTINGS_KEY,
      JSON.stringify({ version: 1, ...settings })
    );
  } catch {
    // Storage unavailable or quota exceeded; fail silently
  }
}

export function validateTimerState(raw: unknown): TimerState | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.totalMs !== 'number' ||
    !Number.isFinite(raw.totalMs) ||
    raw.totalMs <= 0 ||
    typeof raw.pausedRemainingMs !== 'number' ||
    !Number.isFinite(raw.pausedRemainingMs) ||
    raw.pausedRemainingMs < 0 ||
    (raw.cardCount !== 2 && raw.cardCount !== 3)
  ) {
    return null;
  }
  const status = raw.status;
  if (
    status !== 'idle' &&
    status !== 'running' &&
    status !== 'paused' &&
    status !== 'finished'
  ) {
    return null;
  }
  const endTimestamp =
    typeof raw.endTimestamp === 'number' && Number.isFinite(raw.endTimestamp)
      ? raw.endTimestamp
      : null;

  if (status === 'running' && endTimestamp === null) {
    return null;
  }

  return {
    status,
    totalMs: raw.totalMs,
    endTimestamp,
    pausedRemainingMs: raw.pausedRemainingMs,
    cardCount: raw.cardCount,
  };
}

export function loadPersistedTimer(): TimerState | null {
  try {
    const raw = window.localStorage.getItem(TIMER_KEY);
    if (!raw) return null;
    return validateTimerState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function savePersistedTimer(state: TimerState): void {
  try {
    window.localStorage.setItem(TIMER_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function validateStopwatchState(raw: unknown): StopwatchState | null {
  if (!isRecord(raw)) return null;
  if (
    typeof raw.running !== 'boolean' ||
    typeof raw.accumulatedMs !== 'number' ||
    !Number.isFinite(raw.accumulatedMs) ||
    raw.accumulatedMs < 0 ||
    !Array.isArray(raw.laps)
  ) {
    return null;
  }

  const startTime =
    typeof raw.startTime === 'number' && Number.isFinite(raw.startTime)
      ? raw.startTime
      : null;
  if (raw.running && startTime === null) return null;

  const laps: StopwatchLap[] = [];
  for (const item of raw.laps) {
    if (
      !isRecord(item) ||
      typeof item.lapNumber !== 'number' ||
      typeof item.splitMs !== 'number' ||
      typeof item.lapMs !== 'number' ||
      (item.diffMs !== null && typeof item.diffMs !== 'number')
    ) {
      return null;
    }
    laps.push({
      lapNumber: item.lapNumber,
      splitMs: item.splitMs,
      lapMs: item.lapMs,
      diffMs: item.diffMs,
    });
  }

  return {
    running: raw.running,
    startTime,
    accumulatedMs: raw.accumulatedMs,
    laps,
  };
}

export function loadSessionStopwatch(): StopwatchState | null {
  try {
    const raw = window.sessionStorage.getItem(STOPWATCH_SESSION_KEY);
    if (!raw) return null;
    return validateStopwatchState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveSessionStopwatch(state: StopwatchState): void {
  try {
    window.sessionStorage.setItem(STOPWATCH_SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}

export function validateFocusState(raw: unknown): FocusState | null {
  if (!isRecord(raw)) return null;
  const phase = raw.phase;
  const status = raw.status;
  if (
    (phase !== 'focus' && phase !== 'shortBreak' && phase !== 'longBreak') ||
    (status !== 'idle' && status !== 'running' && status !== 'paused') ||
    typeof raw.completedSessions !== 'number' ||
    !Number.isFinite(raw.completedSessions) ||
    raw.completedSessions < 0 ||
    typeof raw.totalMs !== 'number' ||
    !Number.isFinite(raw.totalMs) ||
    raw.totalMs <= 0 ||
    typeof raw.pausedRemainingMs !== 'number' ||
    !Number.isFinite(raw.pausedRemainingMs) ||
    raw.pausedRemainingMs < 0
  ) {
    return null;
  }
  const endTimestamp =
    typeof raw.endTimestamp === 'number' && Number.isFinite(raw.endTimestamp)
      ? raw.endTimestamp
      : null;
  if (status === 'running' && endTimestamp === null) return null;

  return {
    phase,
    status,
    completedSessions: Math.floor(raw.completedSessions),
    totalMs: raw.totalMs,
    endTimestamp,
    pausedRemainingMs: raw.pausedRemainingMs,
  };
}

export function loadSessionFocus(): FocusState | null {
  try {
    const raw = window.sessionStorage.getItem(FOCUS_SESSION_KEY);
    if (!raw) return null;
    return validateFocusState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveSessionFocus(state: FocusState): void {
  try {
    window.sessionStorage.setItem(FOCUS_SESSION_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors
  }
}
