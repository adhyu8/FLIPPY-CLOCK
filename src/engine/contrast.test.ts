import { describe, expect, it } from 'vitest';
import {
  getContrastRatio,
  meetsWcagAA,
  normalizeHexColor,
  pickAccessibleOnColor,
  suggestAccessibleForeground,
} from './contrast';

/**
 * Mirrors every built-in theme token pair declared in src/index.css so
 * contrast regressions across Light and Dark variants fail unit tests.
 */
const BUILT_IN_THEME_TOKENS = [
  {
    name: 'Classic Light',
    bg: '#E9E7E1',
    card: '#FBFAF7',
    digit: '#1B1A18',
    muted: '#67645C',
    accent: '#D9482B',
    onAccent: '#0E0E0E',
  },
  {
    name: 'Classic Dark',
    bg: '#121211',
    card: '#1C1B19',
    digit: '#E8E5DD',
    muted: '#969288',
    accent: '#D9482B',
    onAccent: '#0E0E0E',
  },
  {
    name: 'Minimal Light',
    bg: '#F5F5F5',
    card: '#FFFFFF',
    digit: '#121212',
    muted: '#666666',
    accent: '#121212',
    onAccent: '#FFFFFF',
  },
  {
    name: 'Minimal Dark',
    bg: '#0E0E0E',
    card: '#171717',
    digit: '#F2F2F2',
    muted: '#828282',
    accent: '#F2F2F2',
    onAccent: '#0E0E0E',
  },
  {
    name: 'Cozy Light',
    bg: '#F1E6D3',
    card: '#FBF3E4',
    digit: '#4A3326',
    muted: '#6B5544',
    accent: '#A65B17',
    onAccent: '#FFFFFF',
  },
  {
    name: 'Cozy Dark',
    bg: '#211812',
    card: '#2D2119',
    digit: '#F3E5D0',
    muted: '#B8A28E',
    accent: '#D48135',
    onAccent: '#1A110A',
  },
  {
    name: 'Retro Light',
    bg: '#EDE4D3',
    card: '#DFD2BA',
    digit: '#2B211A',
    muted: '#5E503F',
    accent: '#9C7A3C',
    onAccent: '#140F0B',
  },
  {
    name: 'Retro Dark',
    bg: '#1E1712',
    card: '#2B211A',
    digit: '#F0C060',
    muted: '#A38E78',
    accent: '#9C7A3C',
    onAccent: '#140F0B',
  },
  {
    name: 'Marathon Light',
    bg: '#EDF2F5',
    card: '#FFFFFF',
    digit: '#0F1418',
    muted: '#4F5F6B',
    accent: '#5FB8A8',
    onAccent: '#0F1418',
  },
  {
    name: 'Marathon Dark',
    bg: '#0F1418',
    card: '#1A2229',
    digit: '#E8EEF2',
    muted: '#7B8C99',
    accent: '#5FB8A8',
    onAccent: '#0F1418',
  },
] as const;

describe('WCAG 2.1 contrast utilities', () => {
  it('normalizes 3-digit and 6-digit hex codes and rejects invalid inputs', () => {
    expect(normalizeHexColor('#abc')).toBe('#AABBCC');
    expect(normalizeHexColor(' #0f1418 ')).toBe('#0F1418');
    expect(normalizeHexColor('#12345')).toBeNull();
    expect(normalizeHexColor('rgb(0,0,0)')).toBeNull();
  });

  it('computes exact black/white contrast ratio of 21:1 and identical color ratio of 1:1', () => {
    expect(getContrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(getContrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21, 5);
    expect(getContrastRatio('#777777', '#777777')).toBeCloseTo(1, 5);
  });

  it('picks accessible --on-accent foreground colors for light and dark accents', () => {
    expect(pickAccessibleOnColor('#5FB8A8')).toBe('#0E0E0E');
    expect(pickAccessibleOnColor('#D48135')).toBe('#0E0E0E');
    expect(pickAccessibleOnColor('#121212')).toBe('#FFFFFF');
    expect(pickAccessibleOnColor('#A65B17')).toBe('#FFFFFF');
    expect(meetsWcagAA(pickAccessibleOnColor('#A65B17'), '#A65B17')).toBe(true);
  });

  it('suggests an accessible foreground color without altering already-passing colors', () => {
    expect(suggestAccessibleForeground('#1B1A18', '#FBFAF7', 4.5)).toBe('#1B1A18');

    const lowOnLight = suggestAccessibleForeground('#CCCCCC', '#FFFFFF', 4.5);
    expect(getContrastRatio(lowOnLight, '#FFFFFF')).toBeGreaterThanOrEqual(4.5);

    const lowOnDark = suggestAccessibleForeground('#2E2E2E', '#121211', 4.5);
    expect(getContrastRatio(lowOnDark, '#121211')).toBeGreaterThanOrEqual(4.5);
  });
});

describe('Built-in theme WCAG AA compliance (all 10 Light & Dark variants)', () => {
  for (const theme of BUILT_IN_THEME_TOKENS) {
    it(`${theme.name} passes WCAG AA (>= 4.5:1) for digit, muted text, and accent buttons`, () => {
      expect(getContrastRatio(theme.digit, theme.card)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(theme.digit, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(theme.muted, theme.bg)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(theme.muted, theme.card)).toBeGreaterThanOrEqual(4.5);
      expect(getContrastRatio(theme.onAccent, theme.accent)).toBeGreaterThanOrEqual(4.5);
    });
  }
});
