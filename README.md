# Flippy Clock

A desktop-first mechanical split-flap clock, uncapped countdown timer, lap stopwatch, Pomodoro focus timer, and ambient fullscreen screensaver built with React, TypeScript, Vite, and Tailwind CSS.

## Features

- **Real Split-Flap Mechanical Cards**: 3D CSS split-flap animation (`rotateX`) with a continuous physical hinge, configurable flip duration (200–1200 ms), 0.25× slow-motion inspection mode, optional Web Audio synthesized mechanical tick/chime sounds (off by default), and full `prefers-reduced-motion` support.
- **Timestamp-Accurate Timing Engine**: All countdowns, stopwatches, and focus sessions derive elapsed and remaining time from wall-clock timestamps rather than decrementing intervals—preventing browser-tab throttling drift and surviving mode switches and page refreshes.
- **Five Modes**:
  - **Clock**: Real-time 12-hour or 24-hour flip clock with optional seconds (off by default) and optional date readout.
  - **Timer**: Uncapped countdown supporting durations from 1 minute up to 24+ hours (`1440` min and beyond). Locks 2-card (`MM | SS`) vs. 3-card (`HH | MM | SS`) layout on start so crossing the 1-hour mark never shifts the layout. Includes presets, custom duration input (minutes or `H:M:S`), active-session replacement confirmation, and `localStorage` persistence across refreshes.
  - **Stopwatch**: Timestamp-accurate elapsed timer with centisecond readout, lap recording, lap-to-lap delta calculation, fastest/slowest lap highlights, and `sessionStorage` persistence across mode switches and refreshes.
  - **Focus**: Simple Pomodoro cycle (Focus, Short Break, Long Break) with configurable durations, completed session counter, optional auto-start for the next phase (off by default), and phase-switch confirmation while running.
  - **Screensaver**: Minimalist dark/light ambient fullscreen clock with subtle cursor auto-hide, Screen Wake Lock support, safe fullscreen lifecycle management, and `Esc` / click-to-exit restoration of the previous mode.
- **Six Built-in & Custom Themes (Light & Dark)**:
  - **Classic**: Warm paper light / matte charcoal dark with full-viewport hinge line.
  - **Minimal**: Single-digit individual flaps (`IBM Plex Mono`) with crisp `HOURS` / `MINUTES` labels.
  - **Cozy**: Warm linen / espresso dark with `Fraunces` serif numerals and a quiet footer note.
  - **Retro**: Brass/walnut desk-clock bezel with contained hinge and a split-flap status strip in Stopwatch and Focus modes.
  - **Marathon**: High-contrast long-session palette with an accessible (`role="progressbar"` with live `aria-valuenow` / `aria-valuetext`) hour-segmented `ProgressRail` (12h/24h Clock, proportional Timer segments, growing Stopwatch segments with `+Nh` overflow beyond 10 hours) and optional hour-end chime and break reminders.
  - **Custom**: Independent Light and Dark color pickers with live WCAG AA contrast feedback and optional one-click accessible color suggestions, typography selector, card corner radius, clock scale (70–120%), custom button text, footer note, and UI visibility toggles—never mutating built-in themes.

## Keyboard Shortcuts

All shortcuts are automatically disabled while typing inside form inputs or while the Settings drawer dialog is open (except `Esc`, which closes the Settings drawer even when focus is inside an input). `Space` never overrides focused buttons, switches, sliders, or other interactive controls.

| Key | Action |
| --- | --- |
| `T` | Cycle to the next theme |
| `L` | Toggle Light / Dark appearance |
| `M` | Cycle through modes (Clock, Timer, Stopwatch, Focus, Screensaver) |
| `F` | Toggle browser fullscreen |
| `Space` | Start or pause (Timer, Stopwatch, and Focus modes) |
| `R` | Reset current session (Timer, Stopwatch, and Focus modes) |
| `Esc` | Close Settings drawer, exit Screensaver, or exit fullscreen |

## Project Structure

```text
src/
  App.tsx                     # Root layout, theme CSS variables, keyboard shortcuts, dock & drawer wiring
  index.css                   # Design system tokens, theme definitions, 3D flip-card styles, responsive scaling
  types/index.ts              # Shared TypeScript interfaces for settings, modes, and themes
  engine/
    timing.ts                 # Pure timestamp-based clock, timer, stopwatch, focus, and Marathon rail logic
    contrast.ts               # WCAG 2.1 contrast calculation, accessible --on-accent selection, and color suggestions
    storage.ts                # Versioned localStorage/sessionStorage persistence with field-level validation
    sound.ts                  # Synthesized Web Audio mechanical tick and chime feedback
    timing.test.ts            # Unit tests for rollovers, uncapped timers, drift, laps, focus, and Marathon rail ARIA values
    contrast.test.ts          # Unit tests for WCAG AA contrast checks across all built-in themes and Custom suggestions
    storage.test.ts           # Unit tests for settings sanitization, corrupted recovery, and session validators
  hooks/
    useSessionTimers.ts       # Lifted Timer, Stopwatch, and Focus state preserved across mode transitions
  themes/
    registry.ts               # Theme definitions, layout slots, and footer slots (zero theme logic in modes)
  components/
    FlipCard.tsx              # Split-flap card supporting both 2-digit pairs and single digits
    ClockStage.tsx            # Theme-aware stage wrapper (hinge line, Retro bezel, footer slot)
    Dock.tsx                  # Auto-hiding bottom navigation dock with running-session indicators
    SettingsDrawer.tsx        # Accessible right-side modal drawer with visual theme previews & Custom editor
    ProgressRail.tsx          # Marathon segmented hour progress bar
    RetroStatusStrip.tsx      # Retro split-flap status strip for Stopwatch and Focus modes
    Icons.tsx                 # Stroke iconography
  modes/
    ClockMode.tsx             # Real-time clock mode
    TimerMode.tsx             # Uncapped countdown timer mode
    StopwatchMode.tsx         # Lap stopwatch mode
    FocusMode.tsx             # Pomodoro focus mode
    ScreensaverMode.tsx       # Ambient fullscreen screensaver mode
```

## Setup & Commands

### Prerequisites

- Node.js 20+ and npm

### Install dependencies

```bash
npm install
```

### Run development server

```bash
npm run dev
```

Starts Vite on `http://localhost:3000`.

### Run tests

```bash
npm test
```

Runs the Vitest suite once (`vitest run`). For watch mode:

```bash
npm run test:watch
```

### Type check & production build

```bash
npm run typecheck
npm run build
npm run preview
```

Note: `npm run lint` is kept as an alias for `tsc --noEmit` (TypeScript type checking); ESLint is not configured in this project.

## Configuration & Storage

- No external API keys or backend services are required to run Flippy Clock. `.env.example` contains only standard workspace placeholders.
- User preferences are stored under `flippy_clock_settings_v1` in `localStorage` with schema validation and automatic recovery for corrupted or out-of-range fields.
- Active Timer state is stored under `flippy_clock_timer_v1` in `localStorage` so countdowns continue accurately across refreshes.
- Active Stopwatch and Focus sessions are stored in `sessionStorage` (`flippy_clock_stopwatch_session_v1`, `flippy_clock_focus_session_v1`) so they survive mode switches and accidental refreshes within the tab without polluting long-term storage.
- All storage calls are wrapped in `try/catch` for restricted or private browsing environments.

## Browser Compatibility Notes

- **Fullscreen API**: Entering fullscreen requires a user gesture in modern browsers and may be blocked inside restricted `<iframe>` sandboxes. Screensaver mode degrades gracefully to an in-viewport fullscreen stage when `requestFullscreen()` is unavailable or rejected, and only exits fullscreen if Screensaver itself initiated it.
- **Screen Wake Lock API**: Supported in Chromium-based browsers, Safari 16.4+, and Firefox 126+ on secure contexts (`https://` or `localhost`). When unsupported or blocked by document policy, Screensaver continues operating without error.
- **Web Audio API**: Sound effects are off by default. When enabled, browser autoplay policies require at least one user interaction before audio playback starts.
- **Reduced Motion**: When `prefers-reduced-motion: reduce` is enabled at the OS level, 3D flap animations are disabled and cards update cleanly without motion while preserving full clock and timer accuracy.

## Privacy

See [PRIVACY.md](PRIVACY.md) for the current storage and third-party request disclosures. This policy must be updated before enabling analytics, advertising, donation widgets, accounts, or other external services.

## Release preparation

- [DEPLOYMENT.md](DEPLOYMENT.md) — Cloudflare Pages setup for a free public subdomain.
- [RELEASE_CHECKLIST.md](RELEASE_CHECKLIST.md) — public beta readiness checklist.

## Feedback & user development

Flippy Clock is being developed iteratively, and real-world feedback is welcome. If you try it, please share what worked, what felt confusing, what broke, or what you would like to see next.

- **Report a bug:** [Open a bug report](https://github.com/adhyu8/FLIPPY-CLOCK/issues/new?template=bug_report.yml)
- **Suggest a feature:** [Submit a feature idea](https://github.com/adhyu8/FLIPPY-CLOCK/issues/new?template=feature_request.yml)
- **Other feedback:** [Start a feedback discussion](https://github.com/adhyu8/FLIPPY-CLOCK/issues/new)

Please do not post passwords, private information, access tokens, or other sensitive data in public issues. GitHub issues are public. Include your browser and device only when relevant to reproducing a problem. Feedback may be used to prioritise improvements; submitting feedback does not guarantee that a feature will be implemented.

## How this project was made

**Flippy Clock is openly vibe-coded / AI-assisted.** AI coding tools were used substantially to generate, modify, and iterate on the code. The maintainer shaped the product idea and direction, chose and refined features, reviewed changes, tested behaviour, reported problems, and made product and release decisions. This is not presented as a project where every line of code was independently written by hand.

The code is published for transparency. AI assistance does not replace the need for human review, testing, accessibility checks, security checks, or responsible maintenance. If you find a problem, please report it through the feedback links above.

## Release status

The repository is the development source of truth. A public hosted release is not announced here until deployment, production checks, and the feedback channel have been verified. Features and browser support may change as testing continues.
