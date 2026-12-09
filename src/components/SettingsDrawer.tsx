import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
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
  onClose: () => void;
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
  onClose,
  onUpdateSettings,
  onResetDefaults,
}: SettingsDrawerProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  // Local hex text buffers so user can type partial hex strings smoothly
  const activePalette = settings.customTheme[settings.appearance];
  const [hexDrafts, setHexDrafts] = useState<CustomPalette>(activePalette);

  useEffect(() => {
    setHexDrafts(settings.customTheme[settings.appearance]);
  }, [settings.customTheme, settings.appearance]);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  const setTheme = (theme: ThemeId) =>
    onUpdateSettings((prev) => ({ ...prev, theme }));

  const setMode = (mode: ModeId) =>
    onUpdateSettings((prev) => ({ ...prev, mode }));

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
      {/* Subtle scrim on smaller viewports to close drawer on outside click */}
      {open && (
        <div
          aria-hidden="true"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-black/15 transition-opacity"
        />
      )}

      <aside
        role="dialog"
        aria-label="Settings"
        aria-hidden={!open}
        className="fixed top-0 right-0 z-40 flex h-full w-[min(100vw,340px)] flex-col overflow-hidden transition-transform duration-200 ease-out"
        style={{
          backgroundColor: 'var(--drawer-bg)',
          color: 'var(--drawer-text)',
          borderLeft: '1px solid var(--drawer-border)',
          transform: open ? 'translateX(0)' : 'translateX(100%)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-5"
          style={{ borderBottom: '1px solid var(--drawer-border)' }}
        >
          <h2 className="text-[18px] font-semibold tracking-tight">Settings</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-md transition-opacity hover:opacity-75"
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
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {MODE_LABELS.map((item) => {
                const active = settings.mode === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className="cursor-pointer pb-0.5 text-[13px] font-medium transition-colors"
                    style={{
                      color: active
                        ? 'var(--drawer-text)'
                        : 'var(--drawer-muted)',
                      borderBottom: active
                        ? '2px solid var(--accent)'
                        : '2px solid transparent',
                    }}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </section>

          <hr style={{ borderColor: 'var(--drawer-border)' }} />

          {/* THEME */}
          <section className="space-y-2.5">
            <h3
              className="text-[11px] font-medium tracking-[0.08em] uppercase"
              style={{ color: 'var(--drawer-muted)' }}
            >
              Theme
            </h3>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {THEME_ORDER.map((id) => {
                const active = settings.theme === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTheme(id)}
                    className="cursor-pointer pb-0.5 text-[13px] font-medium transition-colors"
                    style={{
                      color: active
                        ? 'var(--drawer-text)'
                        : 'var(--drawer-muted)',
                      borderBottom: active
                        ? '2px solid var(--accent)'
                        : '2px solid transparent',
                    }}
                  >
                    {THEME_REGISTRY[id].label}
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
                    className="cursor-pointer pb-0.5 text-[13px] font-medium capitalize transition-colors"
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
                  const v = Math.max(0, Number(e.target.value) || 0);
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
              Set to 0 to turn off break reminders. Chimes play only when Sound is on.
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
                  Editing switches to Custom
                </span>
              )}
            </div>

            {/* 6 Color pickers with synced hex inputs */}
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

            {/* Font dropdown */}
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

            {/* Radius & Scale sliders */}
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

            {/* Custom Text & Display flags */}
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
                    className="flex-1 cursor-pointer rounded px-2.5 py-1.5 text-xs font-medium transition-opacity hover:opacity-90"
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
      className="cursor-pointer pb-0.5 text-[13px] font-medium transition-colors"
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
