import { useCallback, useEffect, useRef, useState } from 'react';
import { Dock } from './components/Dock';
import { SettingsDrawer } from './components/SettingsDrawer';
import { playFlipTick } from './engine/sound';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from './engine/storage';
import { useSessionTimers } from './hooks/useSessionTimers';
import { ClockMode } from './modes/ClockMode';
import { FocusMode } from './modes/FocusMode';
import { ScreensaverMode } from './modes/ScreensaverMode';
import { StopwatchMode } from './modes/StopwatchMode';
import { TimerMode } from './modes/TimerMode';
import { getNextTheme, THEME_REGISTRY } from './themes/registry';
import type { AppSettings, FontOption, ModeId } from './types';

const MODE_ORDER: ModeId[] = [
  'clock',
  'timer',
  'stopwatch',
  'focus',
  'screensaver',
];

const FONT_CSS_MAP: Record<
  FontOption,
  { family: string; weight: string; scale: string }
> = {
  'Barlow Condensed': {
    family: "'Barlow Condensed', sans-serif",
    weight: '600',
    scale: '1',
  },
  'IBM Plex Mono': {
    family: "'IBM Plex Mono', monospace",
    weight: '300',
    scale: '0.92',
  },
  Fraunces: {
    family: "'Fraunces', Georgia, serif",
    weight: '600',
    scale: '0.80',
  },
  Antonio: {
    family: "'Antonio', sans-serif",
    weight: '700',
    scale: '0.86',
  },
  'Saira Condensed': {
    family: "'Saira Condensed', sans-serif",
    weight: '600',
    scale: '0.92',
  },
};

const CUSTOM_CSS_KEYS = [
  '--bg',
  '--card',
  '--card-top',
  '--card-bottom',
  '--digit',
  '--accent',
  '--hinge',
  '--muted',
  '--card-radius',
  '--clock-scale',
  '--digit-font',
  '--digit-weight',
  '--digit-scale',
];

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [dockVisible, setDockVisible] = useState(true);
  const settingsTriggerRef = useRef<HTMLButtonElement | null>(null);
  const prevNonSaverModeRef = useRef<ModeId>(
    settings.mode === 'screensaver' ? 'clock' : settings.mode
  );

  const sessions = useSessionTimers({
    activeMode: settings.mode,
    soundEnabled: settings.soundEnabled,
    focusConfig: settings.focusConfig,
    marathonConfig: settings.marathonConfig,
  });

  const modeActionsRef = useRef<{
    toggleStartPause: () => void;
    reset: () => void;
  } | null>(null);

  const registerModeActions = useCallback(
    (actions: { toggleStartPause: () => void; reset: () => void }) => {
      modeActionsRef.current = actions;
    },
    []
  );

  // Track last non-screensaver mode and automatically close Settings drawer on Screensaver entry
  useEffect(() => {
    if (settings.mode === 'screensaver') {
      setDrawerOpen(false);
    } else {
      prevNonSaverModeRef.current = settings.mode;
    }
  }, [settings.mode]);

  // Persist user preferences
  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  // Apply theme, appearance, flip speed (including 0.25x slow motion), and Custom-only CSS properties
  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', settings.theme);
    root.setAttribute('data-appearance', settings.appearance);
    root.setAttribute(
      'data-screensaver',
      settings.mode === 'screensaver' ? 'true' : 'false'
    );
    const effectiveFlipMs = settings.slowMotion
      ? settings.flipMs * 4
      : settings.flipMs;
    root.style.setProperty('--flip-ms', `${effectiveFlipMs}ms`);

    if (settings.theme === 'custom') {
      const pal = settings.customTheme[settings.appearance];
      const fontMeta = FONT_CSS_MAP[settings.customTheme.font];
      root.style.setProperty('--bg', pal.bg);
      root.style.setProperty('--card', pal.card);
      root.style.setProperty('--card-top', pal.card);
      root.style.setProperty('--card-bottom', pal.card);
      root.style.setProperty('--digit', pal.digit);
      root.style.setProperty('--accent', pal.accent);
      root.style.setProperty('--hinge', pal.hinge);
      root.style.setProperty('--muted', pal.muted);
      root.style.setProperty('--card-radius', `${settings.customTheme.radius}px`);
      root.style.setProperty(
        '--clock-scale',
        String(settings.customTheme.scale / 100)
      );
      root.style.setProperty('--digit-font', fontMeta.family);
      root.style.setProperty('--digit-weight', fontMeta.weight);
      root.style.setProperty('--digit-scale', fontMeta.scale);
    } else {
      for (const prop of CUSTOM_CSS_KEYS) {
        root.style.removeProperty(prop);
      }
      root.style.setProperty('--clock-scale', '1');
    }
  }, [settings]);

  // Auto-hide bottom icon dock after ~3s without mouse activity (paused during Screensaver to avoid duplicate idle loops)
  const dockIdleRef = useRef<number | null>(null);
  const bumpDockVisibility = useCallback(() => {
    setDockVisible(true);
    if (dockIdleRef.current !== null) {
      window.clearTimeout(dockIdleRef.current);
    }
    dockIdleRef.current = window.setTimeout(() => {
      setDockVisible(false);
    }, 3000);
  }, []);

  useEffect(() => {
    if (settings.mode === 'screensaver') {
      if (dockIdleRef.current !== null) {
        window.clearTimeout(dockIdleRef.current);
        dockIdleRef.current = null;
      }
      return;
    }

    bumpDockVisibility();
    const onMove = () => bumpDockVisibility();
    window.addEventListener('mousemove', onMove, { passive: true });
    window.addEventListener('touchstart', onMove, { passive: true });
    return () => {
      if (dockIdleRef.current !== null) {
        window.clearTimeout(dockIdleRef.current);
        dockIdleRef.current = null;
      }
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('touchstart', onMove);
    };
  }, [settings.mode, bumpDockVisibility]);

  const toggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.();
      } else {
        void document.exitFullscreen?.();
      }
    } catch {
      // Ignore fullscreen API denials
    }
  }, []);

  const exitScreensaver = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      mode: prevNonSaverModeRef.current,
    }));
  }, []);

  // Global keyboard shortcuts (disabled while typing in inputs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableElement(e.target)) return;

      const key = e.key.toLowerCase();

      if (key === 'escape') {
        if (drawerOpen) {
          e.preventDefault();
          setDrawerOpen(false);
          return;
        }
        if (settings.mode === 'screensaver') {
          e.preventDefault();
          exitScreensaver();
          return;
        }
        if (document.fullscreenElement) {
          void document.exitFullscreen?.().catch(() => {});
        }
        return;
      }

      // While modal settings drawer is open, keep keyboard interactions inside the dialog
      if (drawerOpen) return;

      if (key === 't') {
        e.preventDefault();
        setSettings((prev) => ({ ...prev, theme: getNextTheme(prev.theme) }));
        bumpDockVisibility();
        return;
      }

      if (key === 'l') {
        e.preventDefault();
        setSettings((prev) => ({
          ...prev,
          appearance: prev.appearance === 'light' ? 'dark' : 'light',
        }));
        bumpDockVisibility();
        return;
      }

      if (key === 'm') {
        e.preventDefault();
        setSettings((prev) => {
          const idx = MODE_ORDER.indexOf(prev.mode);
          return { ...prev, mode: MODE_ORDER[(idx + 1) % MODE_ORDER.length] };
        });
        bumpDockVisibility();
        return;
      }

      if (key === 'f') {
        e.preventDefault();
        toggleFullscreen();
        return;
      }

      if (e.code === 'Space') {
        if (
          settings.mode === 'timer' ||
          settings.mode === 'stopwatch' ||
          settings.mode === 'focus'
        ) {
          e.preventDefault();
          modeActionsRef.current?.toggleStartPause();
        }
        return;
      }

      if (key === 'r') {
        if (
          settings.mode === 'timer' ||
          settings.mode === 'stopwatch' ||
          settings.mode === 'focus'
        ) {
          e.preventDefault();
          modeActionsRef.current?.reset();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    drawerOpen,
    settings.mode,
    exitScreensaver,
    toggleFullscreen,
    bumpDockVisibility,
  ]);

  useEffect(() => {
    if (settings.mode === 'clock' || settings.mode === 'screensaver') {
      modeActionsRef.current = null;
    }
  }, [settings.mode]);

  const handleCardFlip = useCallback(() => {
    if (settings.soundEnabled) {
      playFlipTick();
    }
  }, [settings.soundEnabled]);

  const handleAddPreset = useCallback((minutes: number) => {
    setSettings((prev) => {
      if (prev.userPresets.includes(minutes)) return prev;
      return {
        ...prev,
        userPresets: [...prev.userPresets, minutes].sort((a, b) => a - b),
      };
    });
  }, []);

  const handleRemovePreset = useCallback((minutes: number) => {
    setSettings((prev) => ({
      ...prev,
      userPresets: prev.userPresets.filter((m) => m !== minutes),
    }));
  }, []);

  const activeTheme = THEME_REGISTRY[settings.theme];
  const effectiveFlipMs = settings.slowMotion
    ? settings.flipMs * 4
    : settings.flipMs;
  const showHinge =
    settings.theme === 'custom' ? settings.customTheme.showHinge : true;
  const customNote =
    settings.theme === 'custom' ? settings.customTheme.note : undefined;

  return (
    <main
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-x-hidden"
      style={{ backgroundColor: 'var(--bg)' }}
    >
      {settings.mode === 'clock' && (
        <ClockMode
          theme={activeTheme}
          use24Hour={settings.use24Hour}
          showSeconds={settings.showSeconds}
          showDate={settings.showDate}
          flipMs={effectiveFlipMs}
          showHinge={showHinge}
          soundEnabled={settings.soundEnabled}
          marathonConfig={settings.marathonConfig}
          customNote={customNote}
          onCardFlip={handleCardFlip}
        />
      )}

      {settings.mode === 'timer' && (
        <TimerMode
          theme={activeTheme}
          timer={sessions.timer}
          nowMs={sessions.nowMs}
          breakNotice={sessions.timerBreakNotice}
          onDismissBreakNotice={sessions.dismissTimerBreakNotice}
          onSetDuration={sessions.setTimerDuration}
          onToggleStartPause={sessions.toggleTimer}
          onReset={sessions.resetTimerSession}
          flipMs={effectiveFlipMs}
          showHinge={showHinge}
          userPresets={settings.userPresets}
          onAddPreset={handleAddPreset}
          onRemovePreset={handleRemovePreset}
          customNote={customNote}
          startButtonLabel={
            settings.theme === 'custom'
              ? settings.customTheme.buttonLabel
              : 'Start'
          }
          showPresets={
            settings.theme === 'custom'
              ? settings.customTheme.showPresets
              : true
          }
          showButtons={
            settings.theme === 'custom'
              ? settings.customTheme.showButtons
              : true
          }
          onCardFlip={handleCardFlip}
          registerActions={registerModeActions}
        />
      )}

      {settings.mode === 'stopwatch' && (
        <StopwatchMode
          theme={activeTheme}
          stopwatch={sessions.stopwatch}
          nowMs={sessions.nowMs}
          breakNotice={sessions.stopwatchBreakNotice}
          onDismissBreakNotice={sessions.dismissStopwatchBreakNotice}
          onToggle={sessions.toggleStopwatch}
          onLap={sessions.lapStopwatch}
          onReset={sessions.resetStopwatchSession}
          flipMs={effectiveFlipMs}
          showHinge={showHinge}
          customNote={customNote}
          onCardFlip={handleCardFlip}
          registerActions={registerModeActions}
        />
      )}

      {settings.mode === 'focus' && (
        <FocusMode
          theme={activeTheme}
          focus={sessions.focus}
          nowMs={sessions.nowMs}
          phaseNotice={sessions.focusPhaseNotice}
          onToggle={sessions.toggleFocus}
          onReset={sessions.resetFocusPhase}
          onSelectPhase={sessions.selectFocusPhase}
          onSkip={sessions.skipFocusPhase}
          flipMs={effectiveFlipMs}
          showHinge={showHinge}
          focusConfig={settings.focusConfig}
          customNote={customNote}
          onCardFlip={handleCardFlip}
          registerActions={registerModeActions}
        />
      )}

      {settings.mode === 'screensaver' && (
        <ScreensaverMode
          theme={activeTheme}
          appearance={settings.appearance}
          use24Hour={settings.use24Hour}
          showSeconds={settings.showSeconds}
          showDate={settings.showDate}
          flipMs={effectiveFlipMs}
          showHinge={showHinge}
          customNote={customNote}
          onToggleAppearance={() =>
            setSettings((p) => ({
              ...p,
              appearance: p.appearance === 'light' ? 'dark' : 'light',
            }))
          }
          onExit={exitScreensaver}
          onCardFlip={handleCardFlip}
        />
      )}

      {settings.mode !== 'screensaver' && (
        <Dock
          mode={settings.mode}
          appearance={settings.appearance}
          visible={dockVisible}
          drawerOpen={drawerOpen}
          runningModes={{
            timer: sessions.timer.status === 'running',
            stopwatch: sessions.stopwatch.running,
            focus: sessions.focus.status === 'running',
          }}
          settingsTriggerRef={settingsTriggerRef}
          onSelectMode={(mode) => setSettings((p) => ({ ...p, mode }))}
          onToggleAppearance={() =>
            setSettings((p) => ({
              ...p,
              appearance: p.appearance === 'light' ? 'dark' : 'light',
            }))
          }
          onToggleDrawer={() => setDrawerOpen((open) => !open)}
          onInteract={bumpDockVisibility}
        />
      )}

      <SettingsDrawer
        open={drawerOpen}
        settings={settings}
        returnFocusRef={settingsTriggerRef}
        onClose={() => setDrawerOpen(false)}
        onUpdateSettings={setSettings}
        onResetDefaults={() => setSettings(DEFAULT_SETTINGS)}
      />
    </main>
  );
}
