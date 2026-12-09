import type { ThemeDefinition, ThemeId } from '../types';
import { CozyNoteSlot, CustomNoteSlot } from './slots/CozyNoteSlot';
import { MarathonProgressRail } from './slots/MarathonProgressRail';
import { RetroStatusStrip } from './slots/RetroStatusStrip';

export const THEME_ORDER: ThemeId[] = [
  'classic',
  'minimal',
  'cozy',
  'retro',
  'marathon',
  'custom',
];

export const THEME_REGISTRY: Record<ThemeId, ThemeDefinition> = {
  classic: {
    id: 'classic',
    label: 'Classic',
    digitGrouping: 'pair',
    showUnitLabels: false,
    showColonDividers: false,
    fullViewportHinge: false,
    hasBezel: false,
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal',
    digitGrouping: 'single',
    showUnitLabels: true,
    showColonDividers: false,
    fullViewportHinge: false,
    hasBezel: false,
  },
  cozy: {
    id: 'cozy',
    label: 'Cozy',
    digitGrouping: 'pair',
    showUnitLabels: false,
    showColonDividers: false,
    fullViewportHinge: false,
    hasBezel: false,
    FooterSlot: CozyNoteSlot,
  },
  retro: {
    id: 'retro',
    label: 'Retro',
    digitGrouping: 'pair',
    showUnitLabels: false,
    showColonDividers: false,
    fullViewportHinge: false,
    hasBezel: true,
    FooterSlot: RetroStatusStrip,
  },
  marathon: {
    id: 'marathon',
    label: 'Marathon',
    digitGrouping: 'pair',
    showUnitLabels: false,
    showColonDividers: true,
    fullViewportHinge: false,
    hasBezel: false,
    FooterSlot: MarathonProgressRail,
  },
  custom: {
    id: 'custom',
    label: 'Custom',
    digitGrouping: 'pair',
    showUnitLabels: false,
    showColonDividers: false,
    fullViewportHinge: false,
    hasBezel: false,
    FooterSlot: CustomNoteSlot,
  },
};

export function getNextTheme(current: ThemeId): ThemeId {
  const idx = THEME_ORDER.indexOf(current);
  return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
}
