import type { ComponentType } from 'react';

export type ThemeId =
  | 'classic'
  | 'minimal'
  | 'cozy'
  | 'retro'
  | 'marathon'
  | 'custom';

export type Appearance = 'light' | 'dark';

export type ModeId = 'clock' | 'timer' | 'stopwatch' | 'focus' | 'screensaver';

export type FontOption =
  | 'Barlow Condensed'
  | 'IBM Plex Mono'
  | 'Fraunces'
  | 'Antonio'
  | 'Saira Condensed';

export interface CustomPalette {
  bg: string;
  card: string;
  digit: string;
  accent: string;
  hinge: string;
  muted: string;
}

export interface CustomThemeConfig {
  light: CustomPalette;
  dark: CustomPalette;
  font: FontOption;
  radius: number; // px, 0..32
  scale: number; // %, 70..120
  buttonLabel: string;
  note: string;
  showPresets: boolean;
  showButtons: boolean;
  showHinge: boolean;
}

export interface FocusConfig {
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsBeforeLongBreak: number;
  autoStartNext: boolean;
  skipLongBreak: boolean;
}

export interface MarathonConfig {
  hourEndChime: boolean;
  breakReminderMinutes: number; // 0 = off
}

export interface AppSettings {
  theme: ThemeId;
  appearance: Appearance;
  mode: ModeId;
  use24Hour: boolean;
  showSeconds: boolean;
  showDate: boolean;
  flipMs: number; // 200..1200
  slowMotion: boolean; // 0.25x flip speed
  soundEnabled: boolean;
  userPresets: number[]; // minutes
  focusConfig: FocusConfig;
  marathonConfig: MarathonConfig;
  customTheme: CustomThemeConfig;
}

export type FocusPhase = 'focus' | 'shortBreak' | 'longBreak';

/**
 * Pure, theme-agnostic context passed from any mode into optional theme slots.
 * Modes never know which theme is active; themes inspect only the fields they care about.
 */
export interface ThemeSlotContext {
  mode: ModeId;
  /** Clock mode */
  clockHours24?: number;
  clockMinutes?: number;
  clockSeconds?: number;
  use24Hour?: boolean;
  /** Timer mode */
  timerTotalMs?: number;
  timerRemainingMs?: number;
  timerStatus?: 'idle' | 'running' | 'paused' | 'finished';
  /** Stopwatch mode */
  stopwatchElapsedMs?: number;
  stopwatchLapCount?: number;
  stopwatchRunning?: boolean;
  /** Focus mode */
  focusPhase?: FocusPhase;
  focusCompletedSessions?: number;
  focusSessionsTarget?: number;
  focusProgressRatio?: number;
  /** Screensaver flag */
  isScreensaver?: boolean;
  /** Optional custom note override (used by Cozy/Custom if configured) */
  customNote?: string;
}

export interface ThemeDefinition {
  id: ThemeId;
  label: string;
  /** 'pair' renders HH | MM cards; 'single' renders H H | M M cards (Minimal) */
  digitGrouping: 'pair' | 'single';
  /** Show unit micro-labels (HOURS, MINUTES, SECONDS) under groups (Minimal) */
  showUnitLabels: boolean;
  /** Show blocky square colon dividers between groups (Marathon) */
  showColonDividers: boolean;
  /** Render full-viewport-width midline hinge behind cards (Classic) */
  fullViewportHinge: boolean;
  /** Render framed brass housing bezel & hinge pins (Retro) */
  hasBezel: boolean;
  /** Optional footer slot component rendered below the timepiece */
  FooterSlot?: ComponentType<{ context: ThemeSlotContext }>;
}

export interface TimeGroup {
  id: string;
  value: string;
  label: string;
  tag?: string; // e.g., AM / PM inside bottom-left of first card
  /** Use fast flip duration for high-frequency counters (e.g. stopwatch centiseconds) */
  fastFlip?: boolean;
  /** Suppress flip sound callback for high-frequency counters */
  silent?: boolean;
}
