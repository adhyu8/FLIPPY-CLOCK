---
name: "Flip Clock Timer System"
description: "Tactile, physical flip-clock design system spanning Classic light desk object, Minimal monochrome, Cozy ceramic cream, Retro 1970s split-flap, and Marathon endurance themes."
---

## Overview

A physical-first timer and clock interface built around the mechanical presence of split-flap and flip-card timepieces. The base theme (**Classic**) sits like a quiet, weighted object on a warm light-grey desk (`#E9E7E1`), with off-white cards (`#FBFAF7`), a crisp horizontal hinge, and a single vermilion accent (`#D9482B`) for the primary action. Four thematic variants (**Minimal**, **Cozy**, **Retro**, **Marathon**) adapt the same core timepiece geometry across distinct materials and typographic voices, while **Custom** and **Screensaver** extend the Classic base.

## Colors

All user-specified hex values are preserved verbatim for each theme mode. The Classic base uses warm stone neutrals and a single vermilion accent; theme-prefixed tokens support Minimal, Cozy, Retro, Marathon, and Screensaver views.

```yaml
colors:
  primary: "#D9482B"
  on-primary: "#0E0E0E"
  surface: "#E9E7E1"
  on-surface: "#1B1A18"
  surface-card: "#FBFAF7"
  hinge-classic: "#CFCBC1"
  muted-classic: "#67645C"
  outline-classic: "#D6D2C8"

  minimal-bg: "#0E0E0E"
  minimal-card: "#171717"
  minimal-digit: "#F2F2F2"
  minimal-muted: "#828282"
  minimal-hinge: "#0A0A0A"

  cozy-bg: "#F1E6D3"
  cozy-card: "#FBF3E4"
  cozy-digit: "#4A3326"
  cozy-accent: "#B5651D"
  cozy-hinge: "#E3D4BE"
  cozy-muted: "#6B5544"

  retro-bg: "#1E1712"
  retro-card: "#2B211A"
  retro-digit: "#F0C060"
  retro-brass: "#9C7A3C"
  retro-hinge: "#0D0906"
  retro-muted: "#A38E78"

  marathon-bg: "#0F1418"
  marathon-card: "#1A2229"
  marathon-digit: "#E8EEF2"
  marathon-accent: "#5FB8A8"
  marathon-hinge: "#0B0F12"
  marathon-muted: "#7B8C99"
  marathon-track: "#26313A"

  screensaver-bg: "#000000"
  screensaver-muted: "#767676"

  drawer-bg: "#FFFFFF"
  drawer-surface: "#F5F4F0"
  drawer-border: "#E0DDD5"
  drawer-muted: "#6B675F"

  classic-dark-bg: "#121211"
  classic-dark-card: "#1C1B19"
  classic-dark-digit: "#E8E5DD"
  classic-dark-hinge: "#0B0B0A"
  classic-dark-muted: "#969288"

  minimal-light-bg: "#F5F5F5"
  minimal-light-card: "#FFFFFF"
  minimal-light-digit: "#121212"
  minimal-light-hinge: "#E0E0E0"
  minimal-light-muted: "#666666"

  cozy-dark-bg: "#211812"
  cozy-dark-card: "#2D2119"
  cozy-dark-digit: "#F3E5D0"
  cozy-dark-hinge: "#17100B"
  cozy-dark-muted: "#B8A28E"

  retro-light-bg: "#EDE4D3"
  retro-light-card: "#DFD2BA"
  retro-light-digit: "#2B211A"
  retro-light-hinge: "#B8A88E"
  retro-light-muted: "#5E503F"

  marathon-light-bg: "#EDF2F5"
  marathon-light-card: "#FFFFFF"
  marathon-light-digit: "#0F1418"
  marathon-light-hinge: "#D5DFE6"
  marathon-light-muted: "#4F5F6B"
  marathon-light-track: "#CBD6DE"
```

## Typography

Each theme pairs a dedicated display numeral typeface with clean functional UI typography (`Inter` and `IBM Plex Mono`). All clock numerals use `tabular-nums` so digits never shift horizontally as seconds tick.

```yaml
typography:
  classic-lg:
    fontFamily: "Barlow Condensed"
    fontSize: 380px
    fontWeight: 600
    lineHeight: 380px
    letterSpacing: -4px
  classic-lg-mobile:
    fontFamily: "Barlow Condensed"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.5px
  minimal-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 230px
    fontWeight: 300
    lineHeight: 230px
    letterSpacing: -6px
  minimal-lg-mobile:
    fontFamily: "IBM Plex Mono"
    fontSize: 32px
    fontWeight: 300
    lineHeight: 36px
    letterSpacing: -1px
  cozy-lg:
    fontFamily: "Fraunces"
    fontSize: 310px
    fontWeight: 600
    lineHeight: 310px
    letterSpacing: -4px
  cozy-lg-mobile:
    fontFamily: "Fraunces"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.5px
  retro-lg:
    fontFamily: "Antonio"
    fontSize: 380px
    fontWeight: 700
    lineHeight: 380px
    letterSpacing: 0px
  retro-lg-mobile:
    fontFamily: "Antonio"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: 0px
  marathon-lg:
    fontFamily: "Saira Condensed"
    fontSize: 260px
    fontWeight: 600
    lineHeight: 260px
    letterSpacing: -2px
  marathon-lg-mobile:
    fontFamily: "Saira Condensed"
    fontSize: 32px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: 0px
  headline-md:
    fontFamily: "Inter"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: -0.2px
  body-md:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Inter"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-sm:
    fontFamily: "Inter"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-sm:
    fontFamily: "IBM Plex Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0.4px
  cozy-note:
    fontFamily: "Fraunces"
    fontSize: 18px
    fontWeight: 400
    lineHeight: 26px
    letterSpacing: 0px
  retro-flap:
    fontFamily: "Antonio"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: 1.5px
```

## Layout & Spacing

Desktop-first centered stage (`min-h-screen`) with generous negative space surrounding the timepiece. A strict 4px/8px spacing rhythm keeps card gaps, preset rows, and drawer sections aligned.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 32px
  card-w-lg: 540px
  card-h-lg: 620px
  card-w-md: 340px
  card-h-md: 480px
  card-w-sm: 256px
  card-h-sm: 440px
```

## Elevation & Depth

Physical, non-digital depth: Classic and Cozy cards cast soft, grounded desk shadows underneath without gradients or glow. Minimal and Marathon rely on tonal surface separation and crisp hairlines. Retro uses recessed mechanical hinge gaps and a thin brass bezel.

## Shapes

Corner radii express each theme's physical material: sharp precision (`4px`) for Minimal, mechanical (`6px`) for Retro, balanced (`14px`) for Classic, and soft ceramic (`22px`) for Cozy.

```yaml
rounded:
  xs: 4px
  sm: 6px
  DEFAULT: 8px
  md: 12px
  classic: 14px
  lg: 16px
  cozy: 22px
  full: 9999px
```

## Motion & Micro-interaction

Mechanical flip transitions default to 450ms (configurable 200ms–1200ms in Custom settings). Interactive controls respond within 120ms; drawers slide smoothly with deceleration.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  card-flip:
    duration: 450ms
    delay: 0ms
    timingFunction: cubic-bezier(0.22, 1, 0.36, 1)
  drawer-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
```

## Voice & Content Strategy

Quiet, physical, and unhurried. No marketing copy, no decorative badges, no exclamation marks. Labels are concise nouns or single-word verbs (`Start`, `Reset to defaults`, `Flip speed`, `Sound`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Drawer** → `@components/drawer.html` — `drawer-left`
- **Slider** → `@components/slider.html` — `slider-continuous`, `slider-discrete`, `slider-range`
- **Toggle** → `@components/toggle.html` — `toggle-standard`, `toggle-label`, `toggle-description`
