import {
  Clock,
  Hourglass,
  Monitor,
  Moon,
  SlidersHorizontal,
  Sun,
  Target,
  Timer as StopwatchIcon,
} from 'lucide-react';
import type { Appearance, ModeId } from '../types';

interface DockProps {
  mode: ModeId;
  appearance: Appearance;
  visible: boolean;
  drawerOpen: boolean;
  onSelectMode: (mode: ModeId) => void;
  onToggleAppearance: () => void;
  onToggleDrawer: () => void;
  onInteract: () => void;
}

const MODE_ITEMS: Array<{
  id: ModeId;
  label: string;
  Icon: typeof Clock;
}> = [
  { id: 'clock', label: 'Clock', Icon: Clock },
  { id: 'timer', label: 'Timer', Icon: Hourglass },
  { id: 'stopwatch', label: 'Stopwatch', Icon: StopwatchIcon },
  { id: 'focus', label: 'Focus', Icon: Target },
  { id: 'screensaver', label: 'Screensaver', Icon: Monitor },
];

export function Dock({
  mode,
  appearance,
  visible,
  drawerOpen,
  onSelectMode,
  onToggleAppearance,
  onToggleDrawer,
  onInteract,
}: DockProps) {
  return (
    <nav
      aria-label="Clock modes and menu"
      onMouseEnter={onInteract}
      onFocus={onInteract}
      className="fixed bottom-5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full px-2.5 py-1.5 transition-opacity duration-300"
      style={{
        backgroundColor: 'var(--card)',
        border: '1px solid var(--outline)',
        opacity: visible || drawerOpen ? 0.88 : 0,
        pointerEvents: visible || drawerOpen ? 'auto' : 'none',
      }}
    >
      {MODE_ITEMS.map(({ id, label, Icon }) => {
        const active = mode === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onSelectMode(id)}
            aria-label={label}
            aria-current={active ? 'page' : undefined}
            title={label}
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
            style={{
              color: active ? 'var(--digit)' : 'var(--muted)',
              backgroundColor: active ? 'var(--bg)' : 'transparent',
            }}
          >
            <Icon className="h-4 w-4" strokeWidth={active ? 2 : 1.6} />
          </button>
        );
      })}

      <span
        aria-hidden="true"
        className="mx-1 h-4 w-px"
        style={{ backgroundColor: 'var(--outline)' }}
      />

      <button
        type="button"
        onClick={onToggleAppearance}
        aria-label={
          appearance === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
        }
        title="Light / Dark (L)"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
        style={{ color: 'var(--muted)' }}
      >
        {appearance === 'dark' ? (
          <Sun className="h-4 w-4" strokeWidth={1.6} />
        ) : (
          <Moon className="h-4 w-4" strokeWidth={1.6} />
        )}
      </button>

      <button
        type="button"
        onClick={onToggleDrawer}
        aria-label="Open settings"
        aria-expanded={drawerOpen}
        title="Settings"
        className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full transition-colors"
        style={{
          color: drawerOpen ? 'var(--digit)' : 'var(--muted)',
          backgroundColor: drawerOpen ? 'var(--bg)' : 'transparent',
        }}
      >
        <SlidersHorizontal className="h-4 w-4" strokeWidth={1.7} />
      </button>
    </nav>
  );
}
