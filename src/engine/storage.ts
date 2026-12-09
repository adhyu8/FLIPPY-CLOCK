import type { AppSettings, CustomThemeConfig } from '../types';
import type { TimerState } from './timing';

const SETTINGS_KEY = 'flippy_clock_settings_v1';
const TIMER_KEY = 'flippy_clock_timer_v1';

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
  },
  marathonConfig: {
    hourEndChime: false,
    breakReminderMinutes: 0,
  },
  customTheme: DEFAULT_CUSTOM_THEME,
};

export function loadSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      flipMs: clampNumber(parsed.flipMs ?? DEFAULT_SETTINGS.flipMs, 200, 1200),
      userPresets: Array.isArray(parsed.userPresets)
        ? parsed.userPresets.filter((n) => typeof n === 'number' && n > 0)
        : [],
      focusConfig: {
        ...DEFAULT_SETTINGS.focusConfig,
        ...(parsed.focusConfig ?? {}),
      },
      marathonConfig: {
        ...DEFAULT_SETTINGS.marathonConfig,
        ...(parsed.marathonConfig ?? {}),
      },
      customTheme: {
        ...DEFAULT_CUSTOM_THEME,
        ...(parsed.customTheme ?? {}),
        light: {
          ...DEFAULT_CUSTOM_THEME.light,
          ...(parsed.customTheme?.light ?? {}),
        },
        dark: {
          ...DEFAULT_CUSTOM_THEME.dark,
          ...(parsed.customTheme?.dark ?? {}),
        },
        radius: clampNumber(
          parsed.customTheme?.radius ?? DEFAULT_CUSTOM_THEME.radius,
          0,
          32
        ),
        scale: clampNumber(
          parsed.customTheme?.scale ?? DEFAULT_CUSTOM_THEME.scale,
          70,
          120
        ),
      },
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage unavailable or quota exceeded; fail silently
  }
}

export function loadPersistedTimer(): TimerState | null {
  try {
    const raw = window.localStorage.getItem(TIMER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<TimerState>;
    if (
      typeof parsed.totalMs !== 'number' ||
      parsed.totalMs <= 0 ||
      typeof parsed.pausedRemainingMs !== 'number' ||
      (parsed.cardCount !== 2 && parsed.cardCount !== 3)
    ) {
      return null;
    }
    const validStatus =
      parsed.status === 'idle' ||
      parsed.status === 'running' ||
      parsed.status === 'paused' ||
      parsed.status === 'finished';
    if (!validStatus) return null;

    return {
      status: parsed.status!,
      totalMs: parsed.totalMs,
      endTimestamp:
        typeof parsed.endTimestamp === 'number' ? parsed.endTimestamp : null,
      pausedRemainingMs: parsed.pausedRemainingMs,
      cardCount: parsed.cardCount,
    };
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

function clampNumber(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}
