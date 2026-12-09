import { X } from 'lucide-react';
import { type RefObject, useEffect, useRef, useState } from 'react';
import {
  getContrastRatio,
  pickAccessibleOnColor,
  suggestAccessibleForeground,
} from '../engine/contrast';
import { THEME_ORDER, THEME_REGISTRY } from '../themes/registry';
import type {
  Appearance,
  AppSettings,
  CustomPalette,
  FontOption,
  ModeId,
  ThemeId,
} from '../types';

interface SettingsDrawerProps {
  open: boolean;
  settings: AppSettings;
  returnFocusRef: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  onSelectMode: (mode: ModeId) => void;
  onUpdateSettings: (updater: (prev: AppSettings) => AppSettings) => void;
  onResetDefaults: () => void;
}

const MODE_LABELS: Array<{ id: ModeId; label: string }> = [
  { id: 'clock', label: 'Clock' },
  { id: 'timer', label: 'Timer' },
  { id: 'stopwatch', label: 'Stopwatch' },
  { id: 'focus', label: 'Focus' },
  { id: 'screensaver', label: 'Screensaver' },
];

const FONT_OPTIONS: FontOption[] = [
  'Barlow Condensed',
  'IBM Plex Mono',
  'Fraunces',
  'Antonio',
  'Saira Condensed',
];

const COLOR_FIELDS: Array<{ key: keyof CustomPalette; label: string }> = [
  { key: 'bg', label: 'Bg' },
  { key: 'card', label: 'Card' },
  { key: 'digit', label: 'Digit' },
  { key: 'accent', label: 'Accent' },
  { key: 'hinge', label: 'Hinge' },
  { key: 'muted', label: 'Muted' },
];

/** Authentic token swatch metadata for live visual theme previews */
const THEME_PREVIEW_SWATCHES: Record<
  Exclude<ThemeId, 'custom'>,
  Record<
    Appearance,
    { bg: string; card: string; digit: string; accent: string; hinge: string; font: string }
  >
> = {
  classic: {
    light: { bg: '#E9E7E1', card: '#FBFAF7', digit: '#1B1A18', accent: '#D9482B', hinge: '#CFCBC1', font: "'Barlow Condensed', sans-serif" },
    dark: { bg: '#121211', card: '#1C1B19', digit: '#E8E5DD', accent: '#D9482B', hinge: '#0B0B0A', font: "'Barlow Condensed', sans-serif" },
  },
  minimal: {
    light: { bg: '#F5F5F5', card: '#FFFFFF', digit: '#121212', accent: '#121212', hinge: '#E0E0E0', font: "'IBM Plex Mono', monospace" },
    dark: { bg: '#0E0E0E', card: '#171717', digit: '#F2F2F2', accent: '#F2F2F2', hinge: '#0A0A0A', font: "'IBM Plex Mono', monospace" },
  },
  cozy: {
    light: { bg: '#F1E6D3', card: '#FBF3E4', digit: '#4A3326', accent: '#A65B17', hinge: '#E3D4BE', font: "'Fraunces', serif" },
    dark: { bg: '#211812', card: '#2D2119', digit: '#F3E5D0', accent: '#D48135', hinge: '#17100B', font: "'Fraunces', serif" },
  },
  retro: {
    light: { bg: '#EDE4D3', card: '#DFD2BA', digit: '#2B211A', accent: '#9C7A3C', hinge: '#B8A88E', font: "'Antonio', sans-serif" },
    dark: { bg: '#1E1712', card: '#2B211A', digit: '#F0C060', accent: '#9C7A3C', hinge: '#0D0906', font: "'Antonio', sans-serif" },
  },
  marathon: {
    light: { bg: '#EDF2F5', card: '#FFFFFF', digit: '#0F1418', accent: '#5FB8A8', hinge: '#D5DFE6', font: "'Saira Condensed', sans-serif" },
    dark: { bg: '#0F1418', card: '#1A2229', digit: '#E8EEF2', accent: '#5FB8A8', hinge: '#0B0F12', font: "'Saira Condensed', sans-serif" },
  },
};

function isValidHex(val: string): boolean {
  return /^#([0-9a-fA-F]{6}|[0-9a-fA-F]{3})$/.test(val.trim());
}

function normalizeHex(val: string): string {
  const trimmed = val.trim();
  if (/^#[0-9a-fA-F]{3}$/.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return trimmed.toUpperCase();
}

export function SettingsDrawer({
  open,
  settings,
  returnFocusRef,
  onClose,
  onSelectMode,
  onUpdateSettings,
  onResetDefaults,
}: SettingsDrawerProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const drawerRef = useRef<HTMLElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const wasOpenRef = useRef(false);

  const activePalette = settings.customTheme[settings.appearance];
  const [hexDrafts, setHexDrafts] = useState<CustomPalette>(activePalette);

  useEffect(() => {
    setHexDrafts(settings.customTheme[settings.appearance]);
  }, [settings.customTheme, settings.appearance]);

  // Manage dialog focus entry, restoration, and Tab focus trap
  useEffect(() => {
    if (open) {
      wasOpenRef.current = true;
      const frame = window.requestAnimationFrame(() => {
        closeBtnRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(frame);
    } else {
      setConfirmReset(false);
      if (wasOpenRef.current) {
        wasOpenRef.current = false;
        returnFocusRef.current?.focus();
      }
    }
  }, [open, returnFocusRef]);

  useEffect(() => {
    if (!open) return;
    const el = drawerRef.current;
    if (!el) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Tab') return;
      const focusables = Array.from(
        el.querySelectorAll<HTMLElement>(
          'button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((node) => node.offsetParent !== null);

      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    el.addEventListener('keydown', onKeyDown);
    return () => el.removeEventListener('keydown', onKeyDown);
  }, [open]);

  const setTheme = (theme: ThemeId) =>
    onUpdateSettings((prev) => ({ ...prev, theme }));

  const setMode = (mode: ModeId) => onSelectMode(mode);

  const setAppearance = (appearance: Appearance) =>
    onUpdateSettings((prev) => ({ ...prev, appearance }));

  const updateCustomColor = (key: keyof CustomPalette, hex: string) => {
    setHexDrafts((prev) => ({ ...prev, [key]: hex }));
    if (isValidHex(hex)) {
      const normalized = normalizeHex(hex);
      onUpdateSettings((prev) => ({
        ...prev,
        theme: 'custom',
        customTheme: {
          ...prev.customTheme,
          [prev.appearance]: {
            ...prev.customTheme[prev.appearance],
            [key]: normalized,
          },
        },
      }));
    }
  };

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/20 transition-opacity"
        />
      )}

      <aside
        id="settings-drawer"
        ref={drawerRef}
        role="dialog"
        aria-modal={open ? 'true' : undefined}
        aria-labelledby="settings-drawer-title"
        aria-hidden={!open}
        className={`fixed top-0 right-0 z-40 flex h-full w-[min(100vw,360px)] flex-col overflow-hidden ${
          open
            ? 'visible translate-x-0 [transition:transform_200ms_ease-out,visibility_0ms]'
            : 'invisible translate-x-full [transition:transform_200ms_ease-out,visibility_0ms_200ms]'
        }`}
        style={{
          backgroundColor: 'var(--drawer-bg)',
          color: 'var(--drawer-text)',
          borderLeft: '1px solid var(--drawer-border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-5"
          style={{ borderBottom: '1px solid var(--drawer-border)' }}
        >
          <h2
            id="settings-drawer-title"
            className="text-[18px] font-semibold tracking-tight"
          >
            Settings
          </h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-md transition-opacity hover:opacity-75"
            style={{ color: 'var(--drawer-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5 text-sm">
          {/* MODE */}
          <section className="space-y-2.5">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Mode
            </h3>
            <div className="grid grid-cols-3 gap-1.5">
              {MODE_LABELS.map((item) => {
                const active = settings.mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    aria-pressed={active}
                    className="cursor-pointer rounded-md px-2 py-1.5 text-center text-[12px] font-medium transition-colors"
                    style={{
                      backgroundColor: active
                        ? 'var(--drawer-bg)'
                        : 'var(--drawer-surface)',
                      color: active
                        ? 'var(--drawer-text)'
                        : 'var(--drawer-muted)',
                      border: active
                        ? '1.5px solid var(--accent)'
                        : '1.5px solid transparent',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* APPEARANCE */}
          <section className="flex items-center justify-between">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Appearance
            </h3>
            <div className="flex items-center gap-4">
              {(['light', 'dark'] as Appearance[]).map((ap) => {
                const active = settings.appearance === ap;
                return (
                  <button
                    key={ap}
                    type="button"
                    onClick={() => setAppearance(ap)}
                    aria-pressed={active}
                    className="cursor-pointer pb-1 text-[13px] font-medium capitalize transition-colors"
                    style={{
                      color: active
                        ? 'var(--drawer-text)'
                        : 'var(--drawer-muted)',
                      borderBottom: active
                        ? '2px solid var(--accent)'
                        : '2px solid transparent',
                    }}
                  >
                    {ap}
                  </button>
                );
              })}
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* THEME VISUAL PREVIEWS */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Themes
            </h3>
            <div className="grid grid-cols-2 gap-2.5">
              {THEME_ORDER.map((id) => {
                const active = settings.theme === id;
                const swatch =
                  id === 'custom'
                    ? {
                        bg: settings.customTheme[settings.appearance].bg,
                        card: settings.customTheme[settings.appearance].card,
                        digit: settings.customTheme[settings.appearance].digit,
                        accent:
                          settings.customTheme[settings.appearance].accent,
                        hinge: settings.customTheme[settings.appearance].hinge,
                        font: settings.customTheme.font,
                      }
                    : THEME_PREVIEW_SWATCHES[id][settings.appearance];

                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    aria-pressed={active}
                    className="flex cursor-pointer flex-col gap-1.5 rounded-lg p-2 text-left transition-colors"
                    style={{
                      backgroundColor: 'var(--drawer-surface)',
                      border: active
                        ? '1.5px solid var(--accent)'
                        : '1.5px solid var(--drawer-border)',
                    }}
                  >
                    {/* Miniature tactile clock preview */}
                    <div
                      className="flex h-10 w-full items-center justify-center gap-1.5 rounded-[5px] px-2"
                      style={{ backgroundColor: swatch.bg }}
                      aria-hidden="true"
                    >
                      <span
                        className="relative flex h-7 w-7 items-center justify-center rounded-[3px] text-[13px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: swatch.card,
                          color: swatch.digit,
                          fontFamily: swatch.font,
                        }}
                      >
                        12
                        <span
                          className="absolute inset-x-0 top-1/2 h-px"
                          style={{ backgroundColor: swatch.hinge }}
                        />
                      </span>
                      <span
                        className="relative flex h-7 w-7 items-center justify-center rounded-[3px] text-[13px] font-semibold tabular-nums"
                        style={{
                          backgroundColor: swatch.card,
                          color: swatch.digit,
                          fontFamily: swatch.font,
                        }}
                      >
                        00
                        <span
                          className="absolute inset-x-0 top-1/2 h-px"
                          style={{ backgroundColor: swatch.hinge }}
                        />
                      </span>
                    </div>

                    <div className="flex w-full items-center justify-between px-0.5">
                      <span
                        className="text-xs font-medium"
                        style={{
                          color: active
                            ? 'var(--drawer-text)'
                            : 'var(--drawer-muted)',
                        }}
                      >
                        {THEME_REGISTRY[id].label}
                      </span>
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: swatch.accent }}
                        aria-hidden="true"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* CLOCK & DISPLAY */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Clock display
            </h3>
            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <InlineFlagButton
                label="24h"
                active={settings.use24Hour}
                onClick={() =>
                  onUpdateSettings((p) => ({ ...p, use24Hour: !p.use24Hour }))
                }
              />
              <InlineFlagButton
                label="Seconds"
                active={settings.showSeconds}
                onClick={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    showSeconds: !p.showSeconds,
                  }))
                }
              />
              <InlineFlagButton
                label="Date"
                active={settings.showDate}
                onClick={() =>
                  onUpdateSettings((p) => ({ ...p, showDate: !p.showDate }))
                }
              />
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* MOTION & SOUND */}
          <section className="space-y-4">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Animation &amp; sound
            </h3>
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[13px]">
                <label htmlFor="flip-speed-slider">Flip speed</label>
                <span
                  className="tabular-nums"
                  style={{
                    fontFamily: 'var(--mono-font)',
                    color: 'var(--drawer-muted)',
                    fontSize: '12px',
                  }}
                >
                  {settings.slowMotion
                    ? `${settings.flipMs * 4} ms (0.25×)`
                    : `${settings.flipMs} ms`}
                </span>
              </div>
              <input
                id="flip-speed-slider"
                type="range"
                min={200}
                max={1200}
                step={25}
                value={settings.flipMs}
                onChange={(e) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    flipMs: Number(e.target.value),
                  }))
                }
                className="fc-slider"
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[13px]">Slow motion (0.25×)</span>
              <SwitchControl
                checked={settings.slowMotion}
                label="Toggle slow motion flip speed"
                onChange={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    slowMotion: !p.slowMotion,
                  }))
                }
              />
            </div>

            <div className="flex items-center justify-between">
              <span className="text-[13px]">Sound</span>
              <SwitchControl
                checked={settings.soundEnabled}
                label="Toggle sound"
                onChange={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    soundEnabled: !p.soundEnabled,
                  }))
                }
              />
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* FOCUS (POMODORO) CONFIG */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Focus intervals
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <NumberField
                id="fc-focus"
                label="Focus (min)"
                value={settings.focusConfig.focusMinutes}
                min={1}
                max={180}
                onChange={(val) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: { ...p.focusConfig, focusMinutes: val },
                  }))
                }
              />
              <NumberField
                id="fc-short"
                label="Short break"
                value={settings.focusConfig.shortBreakMinutes}
                min={1}
                max={60}
                onChange={(val) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: { ...p.focusConfig, shortBreakMinutes: val },
                  }))
                }
              />
              <NumberField
                id="fc-long"
                label="Long break"
                value={settings.focusConfig.longBreakMinutes}
                min={1}
                max={90}
                onChange={(val) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: { ...p.focusConfig, longBreakMinutes: val },
                  }))
                }
              />
              <NumberField
                id="fc-sessions"
                label="Sessions"
                value={settings.focusConfig.sessionsBeforeLongBreak}
                min={1}
                max={12}
                onChange={(val) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: {
                      ...p.focusConfig,
                      sessionsBeforeLongBreak: val,
                    },
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[13px]">Auto-start next phase</span>
              <SwitchControl
                checked={settings.focusConfig.autoStartNext}
                label="Auto-start next focus phase"
                onChange={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: {
                      ...p.focusConfig,
                      autoStartNext: !p.focusConfig.autoStartNext,
                    },
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-[13px]">Skip long break</span>
              <SwitchControl
                checked={settings.focusConfig.skipLongBreak}
                label="Skip automatic long break after focus sessions"
                onChange={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    focusConfig: {
                      ...p.focusConfig,
                      skipLongBreak: !p.focusConfig.skipLongBreak,
                    },
                  }))
                }
              />
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* MARATHON REMINDERS */}
          <section className="space-y-3">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Marathon alerts
            </h3>
            <div className="flex items-center justify-between">
              <span className="text-[13px]">Hour-end chime</span>
              <SwitchControl
                checked={settings.marathonConfig.hourEndChime}
                label="Toggle hour-end chime"
                onChange={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    marathonConfig: {
                      ...p.marathonConfig,
                      hourEndChime: !p.marathonConfig.hourEndChime,
                    },
                  }))
                }
              />
            </div>
            <div className="flex items-center justify-between gap-3">
              <label htmlFor="marathon-break" className="text-[13px]">
                Break reminder (min)
              </label>
              <input
                id="marathon-break"
                type="number"
                min={0}
                max={240}
                value={settings.marathonConfig.breakReminderMinutes}
                onChange={(e) => {
                  const v = Math.max(0, Math.min(240, Number(e.target.value) || 0));
                  onUpdateSettings((p) => ({
                    ...p,
                    marathonConfig: {
                      ...p.marathonConfig,
                      breakReminderMinutes: v,
                    },
                  }));
                }}
                className="w-16 bg-transparent px-1.5 py-0.5 text-right text-xs tabular-nums"
                style={{
                  borderBottom: '1px solid var(--drawer-border)',
                  fontFamily: 'var(--mono-font)',
                }}
              />
            </div>
            <p className="text-[11px]" style={{ color: 'var(--drawer-muted)' }}>
              Set to 0 to disable reminders. Audio chimes require Sound to be enabled.
            </p>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* CUSTOM THEME STYLING (never modifies built-in themes) */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h3
                className="text-[11px] font-medium tracking-[0.08em] uppercase"
                style={{ color: 'var(--drawer-muted)' }}
              >
                Custom theme
              </h3>
              {settings.theme !== 'custom' && (
                <span
                  className="text-[11px]"
                  style={{ color: 'var(--drawer-muted)' }}
                >
                  Edits switch to Custom
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              {COLOR_FIELDS.map(({ key, label }) => {
                const draft = hexDrafts[key];
                const pickerVal = isValidHex(draft)
                  ? normalizeHex(draft)
                  : activePalette[key];

                return (
                  <div
                    key={key}
                    className="flex items-center gap-2 rounded-md p-1.5"
                    style={{ backgroundColor: 'var(--drawer-surface)' }}
                  >
                    <label
                      htmlFor={`color-${key}`}
                      className="relative block h-6 w-6 shrink-0 cursor-pointer overflow-hidden rounded"
                      style={{
                        backgroundColor: pickerVal,
                        border: '1px solid var(--drawer-border)',
                      }}
                      title={`${label} color`}
                    >
                      <input
                        id={`color-${key}`}
                        type="color"
                        value={pickerVal}
                        onChange={(e) => updateCustomColor(key, e.target.value)}
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                      />
                    </label>
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[10px] leading-none"
                        style={{ color: 'var(--drawer-muted)' }}
                      >
                        {label}
                      </div>
                      <input
                        type="text"
                        aria-label={`${label} hex color`}
                        value={draft}
                        onChange={(e) => updateCustomColor(key, e.target.value)}
                        maxLength={7}
                        className="mt-0.5 w-full bg-transparent text-[11px] uppercase tabular-nums"
                        style={{
                          fontFamily: 'var(--mono-font)',
                          color: 'var(--drawer-text)',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            <CustomContrastFeedback
              palette={activePalette}
              onApplySuggestion={(key, hex) => updateCustomColor(key, hex)}
            />

            <div className="flex items-center justify-between gap-3">
              <label
                htmlFor="custom-font"
                className="text-[11px] font-medium tracking-[0.08em] uppercase"
                style={{ color: 'var(--drawer-muted)' }}
              >
                Font
              </label>
              <select
                id="custom-font"
                value={settings.customTheme.font}
                onChange={(e) =>
                  onUpdateSettings((p) => ({
                    ...p,
                    theme: 'custom',
                    customTheme: {
                      ...p.customTheme,
                      font: e.target.value as FontOption,
                    },
                  }))
                }
                className="cursor-pointer rounded px-2 py-1 text-[13px]"
                style={{
                  backgroundColor: 'var(--drawer-surface)',
                  color: 'var(--drawer-text)',
                  border: '1px solid var(--drawer-border)',
                }}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-3">
              <div className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <label htmlFor="custom-radius">Radius</label>
                  <span
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--mono-font)',
                      color: 'var(--drawer-muted)',
                      fontSize: '12px',
                    }}
                  >
                    {settings.customTheme.radius} px
                  </span>
                </div>
                <input
                  id="custom-radius"
                  type="range"
                  min={0}
                  max={32}
                  step={1}
                  value={settings.customTheme.radius}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      theme: 'custom',
                      customTheme: {
                        ...p.customTheme,
                        radius: Number(e.target.value),
                      },
                    }))
                  }
                  className="fc-slider"
                />
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[13px]">
                  <label htmlFor="custom-scale">Scale</label>
                  <span
                    className="tabular-nums"
                    style={{
                      fontFamily: 'var(--mono-font)',
                      color: 'var(--drawer-muted)',
                      fontSize: '12px',
                    }}
                  >
                    {settings.customTheme.scale}%
                  </span>
                </div>
                <input
                  id="custom-scale"
                  type="range"
                  min={70}
                  max={120}
                  step={2}
                  value={settings.customTheme.scale}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      theme: 'custom',
                      customTheme: {
                        ...p.customTheme,
                        scale: Number(e.target.value),
                      },
                    }))
                  }
                  className="fc-slider"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label
                  htmlFor="custom-btn-label"
                  className="block text-[11px]"
                  style={{ color: 'var(--drawer-muted)' }}
                >
                  Button
                </label>
                <input
                  id="custom-btn-label"
                  type="text"
                  maxLength={18}
                  value={settings.customTheme.buttonLabel}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      customTheme: {
                        ...p.customTheme,
                        buttonLabel: e.target.value,
                      },
                    }))
                  }
                  className="mt-1 w-full bg-transparent pb-1 text-[13px]"
                  style={{ borderBottom: '1px solid var(--drawer-border)' }}
                />
              </div>
              <div>
                <label
                  htmlFor="custom-note"
                  className="block text-[11px]"
                  style={{ color: 'var(--drawer-muted)' }}
                >
                  Note
                </label>
                <input
                  id="custom-note"
                  type="text"
                  maxLength={40}
                  value={settings.customTheme.note}
                  onChange={(e) =>
                    onUpdateSettings((p) => ({
                      ...p,
                      customTheme: {
                        ...p.customTheme,
                        note: e.target.value,
                      },
                    }))
                  }
                  className="mt-1 w-full bg-transparent pb-1 text-[13px]"
                  style={{ borderBottom: '1px solid var(--drawer-border)' }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-x-5 gap-y-2">
              <InlineFlagButton
                label="Presets"
                active={settings.customTheme.showPresets}
                onClick={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    customTheme: {
                      ...p.customTheme,
                      showPresets: !p.customTheme.showPresets,
                    },
                  }))
                }
              />
              <InlineFlagButton
                label="Buttons"
                active={settings.customTheme.showButtons}
                onClick={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    customTheme: {
                      ...p.customTheme,
                      showButtons: !p.customTheme.showButtons,
                    },
                  }))
                }
              />
              <InlineFlagButton
                label="Hinge"
                active={settings.customTheme.showHinge}
                onClick={() =>
                  onUpdateSettings((p) => ({
                    ...p,
                    customTheme: {
                      ...p.customTheme,
                      showHinge: !p.customTheme.showHinge,
                    },
                  }))
                }
              />
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* In-page Reset confirmation (never window.confirm) */}
          <section className="space-y-3 pb-2">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="w-full cursor-pointer rounded-md px-3 py-2 text-xs font-medium transition-opacity hover:opacity-80"
                style={{
                  backgroundColor: 'var(--drawer-surface)',
                  color: 'var(--drawer-text)',
                  border: '1px solid var(--drawer-border)',
                }}
              >
                Reset to defaults
              </button>
            ) : (
              <div
                className="space-y-2 rounded-md p-3"
                style={{
                  backgroundColor: 'var(--drawer-surface)',
                  border: '1px solid var(--drawer-border)',
                }}
              >
                <p className="text-xs" style={{ color: 'var(--drawer-text)' }}>
                  Restore all settings and custom colors to defaults?
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onResetDefaults();
                      setConfirmReset(false);
                    }}
                    className="flex-1 cursor-pointer rounded px-2.5 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--accent)',
                      color: 'var(--on-accent)',
                    }}
                  >
                    Confirm reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="flex-1 cursor-pointer rounded px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--drawer-bg)',
                      color: 'var(--drawer-text)',
                      border: '1px solid var(--drawer-border)',
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            <p
              className="text-[11px] leading-relaxed"
              style={{
                fontFamily: 'var(--mono-font)',
                color: 'var(--drawer-muted)',
              }}
            >
              T Theme · L Light/Dark · M Mode · F Fullscreen · Space Start/Pause ·
              R Reset · Esc Exit
            </p>
          </section>

          <div
            className="flex items-center justify-between gap-3 border-t pt-3 text-[11px]"
            style={{ borderColor: 'var(--drawer-border)', color: 'var(--drawer-muted)' }}
          >
            <a
              href="https://github.com/adhyu8/FLIPPY-CLOCK/issues/new/choose"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              Feedback
            </a>
            <a
              href="/privacy.html"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              Privacy
            </a>
            <a
              href="https://github.com/adhyu8/FLIPPY-CLOCK"
              target="_blank"
              rel="noreferrer"
              className="underline underline-offset-4 transition-opacity hover:opacity-75"
            >
              GitHub
            </a>
          </div>
        </div>
      </aside>
    </>
  );
}

function InlineFlagButton({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className="cursor-pointer pb-1 text-[13px] font-medium transition-colors"
      style={{
        color: active ? 'var(--drawer-text)' : 'var(--drawer-muted)',
        borderBottom: active
          ? '2px solid var(--accent)'
          : '2px solid transparent',
      }}
    >
      {label}
    </button>
  );
}

function SwitchControl({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: () => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className="relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors"
      style={{
        backgroundColor: checked ? 'var(--accent)' : 'var(--drawer-border)',
      }}
    >
      <span
        className="inline-block h-3.5 w-3.5 rounded-full bg-white transition-transform"
        style={{
          transform: checked ? 'translateX(19px)' : 'translateX(3px)',
        }}
      />
    </button>
  );
}

function NumberField({
  id,
  label,
  value,
  min,
  max,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="block text-[11px]"
        style={{ color: 'var(--drawer-muted)' }}
      >
        {label}
      </label>
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (Number.isFinite(parsed)) {
            onChange(Math.min(max, Math.max(min, Math.round(parsed))));
          }
        }}
        className="mt-1 w-full bg-transparent pb-1 text-[13px] tabular-nums"
        style={{
          borderBottom: '1px solid var(--drawer-border)',
          fontFamily: 'var(--mono-font)',
        }}
      />
    </div>
  );
}

function CustomContrastFeedback({
  palette,
  onApplySuggestion,
}: {
  palette: CustomPalette;
  onApplySuggestion: (key: keyof CustomPalette, hex: string) => void;
}) {
  const onAccent = pickAccessibleOnColor(palette.accent);
  const checks: Array<{
    id: string;
    label: string;
    ratio: number;
    passes: boolean;
    suggestKey?: keyof CustomPalette;
    suggestion?: string;
  }> = [
    (() => {
      const ratio = getContrastRatio(palette.digit, palette.card);
      const passes = ratio >= 4.5;
      return {
        id: 'digit-card',
        label: 'Digit on Card',
        ratio,
        passes,
        suggestKey: 'digit' as const,
        suggestion: passes
          ? undefined
          : suggestAccessibleForeground(palette.digit, palette.card, 4.5),
      };
    })(),
    (() => {
      const ratio = getContrastRatio(palette.muted, palette.bg);
      const passes = ratio >= 4.5;
      return {
        id: 'muted-bg',
        label: 'Muted on Bg',
        ratio,
        passes,
        suggestKey: 'muted' as const,
        suggestion: passes
          ? undefined
          : suggestAccessibleForeground(palette.muted, palette.bg, 4.5),
      };
    })(),
    (() => {
      const ratio = getContrastRatio(onAccent, palette.accent);
      const passes = ratio >= 4.5;
      return {
        id: 'button-accent',
        label: 'Button on Accent',
        ratio,
        passes,
        suggestKey: 'accent' as const,
        suggestion: passes
          ? undefined
          : suggestAccessibleForeground(palette.accent, onAccent, 4.5),
      };
    })(),
  ];

  const hasWarning = checks.some((c) => !c.passes);

  return (
    <div
      className="space-y-2 rounded-md p-2.5"
      style={{
        backgroundColor: 'var(--drawer-surface)',
        border: '1px solid var(--drawer-border)',
      }}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className="text-[10px] font-medium tracking-[0.06em] uppercase"
          style={{ color: 'var(--drawer-muted)' }}
        >
          Contrast check (WCAG AA)
        </span>
        <span
          className="text-[10px] font-medium"
          style={{
            color: hasWarning ? 'var(--accent)' : 'var(--drawer-muted)',
          }}
        >
          {hasWarning ? 'Low contrast detected' : 'All pass'}
        </span>
      </div>

      <div className="space-y-1.5">
        {checks.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 text-[11px]"
          >
            <span style={{ color: 'var(--drawer-text)' }}>{item.label}</span>
            <div className="flex items-center gap-2">
              <span
                className="tabular-nums"
                style={{
                  fontFamily: 'var(--mono-font)',
                  color: item.passes ? 'var(--drawer-muted)' : 'var(--accent)',
                }}
              >
                {item.ratio.toFixed(1)}:1 · {item.passes ? 'AA' : 'Low'}
              </span>
              {!item.passes && item.suggestKey && item.suggestion && (
                <button
                  type="button"
                  onClick={() =>
                    onApplySuggestion(item.suggestKey!, item.suggestion!)
                  }
                  className="cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-80"
                  style={{
                    backgroundColor: 'var(--drawer-bg)',
                    color: 'var(--drawer-text)',
                    border: '1px solid var(--drawer-border)',
                    fontFamily: 'var(--mono-font)',
                  }}
                >
                  Use {item.suggestion}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
