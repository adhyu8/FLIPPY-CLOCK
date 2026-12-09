/**
 * WCAG 2.1 contrast calculation and accessible foreground suggestion utilities.
 * Pure functions used for built-in theme verification, Custom theme --on-accent
 * calculation, and live accessibility feedback in SettingsDrawer.
 */

const FULL_HEX_RE = /^#([0-9a-fA-F]{6})$/;
const SHORT_HEX_RE = /^#([0-9a-fA-F]{3})$/;

export function normalizeHexColor(hex: string): string | null {
  const trimmed = hex.trim();
  if (FULL_HEX_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }
  if (SHORT_HEX_RE.test(trimmed)) {
    const [, r, g, b] = trimmed;
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }
  return null;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const norm = normalizeHexColor(hex);
  if (!norm) return null;
  return [
    parseInt(norm.slice(1, 3), 16),
    parseInt(norm.slice(3, 5), 16),
    parseInt(norm.slice(5, 7), 16),
  ];
}

export function getRelativeLuminance(hex: string): number {
  const rgb = hexToRgb(hex);
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Returns WCAG 2.1 contrast ratio (1..21) between two hex colors. */
export function getContrastRatio(fgHex: string, bgHex: string): number {
  const l1 = getRelativeLuminance(fgHex);
  const l2 = getRelativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function meetsWcagAA(
  fgHex: string,
  bgHex: string,
  level: 'normal' | 'large' = 'normal'
): boolean {
  const threshold = level === 'large' ? 3.0 : 4.5;
  return getContrastRatio(fgHex, bgHex) >= threshold;
}

/**
 * Picks the highest-contrast text color (#0E0E0E vs #FFFFFF) for a given background.
 */
export function pickAccessibleOnColor(bgHex: string): '#0E0E0E' | '#FFFFFF' {
  const darkRatio = getContrastRatio('#0E0E0E', bgHex);
  const lightRatio = getContrastRatio('#FFFFFF', bgHex);
  return darkRatio >= lightRatio ? '#0E0E0E' : '#FFFFFF';
}

/**
 * Suggests a nearby accessible foreground hex for a given background by blending
 * toward dark ink (#141413) or light paper (#F7F6F2) until targetRatio is met.
 * Never mutates user settings automatically — offered as an optional suggestion.
 */
export function suggestAccessibleForeground(
  currentFgHex: string,
  bgHex: string,
  targetRatio: number = 4.5
): string {
  const fg = hexToRgb(currentFgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return pickAccessibleOnColor(bgHex);

  if (getContrastRatio(currentFgHex, bgHex) >= targetRatio) {
    return normalizeHexColor(currentFgHex) ?? currentFgHex;
  }

  const darkAnchor: [number, number, number] = [20, 20, 19];
  const lightAnchor: [number, number, number] = [247, 246, 242];
  const bgLum = getRelativeLuminance(bgHex);
  const primaryAnchor = bgLum > 0.35 ? darkAnchor : lightAnchor;
  const fallbackHex = bgLum > 0.35 ? '#141413' : '#F7F6F2';

  const toHex = (rgb: [number, number, number]) =>
    `#${rgb
      .map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, '0'))
      .join('')}`.toUpperCase();

  for (let step = 1; step <= 20; step++) {
    const t = step / 20;
    const candidate = toHex([
      fg[0] + (primaryAnchor[0] - fg[0]) * t,
      fg[1] + (primaryAnchor[1] - fg[1]) * t,
      fg[2] + (primaryAnchor[2] - fg[2]) * t,
    ]);
    if (getContrastRatio(candidate, bgHex) >= targetRatio) {
      return candidate;
    }
  }

  return fallbackHex;
}
