import type { Palette, PaletteId } from './types';

export const PALETTES: Record<PaletteId, Palette> = {
  putih: {
    id: 'putih',
    name: 'Putih',
    bg: '#F2F1ED',
    ink: '#23262B',
    sub: '#6A6F76',
    accent: '#B39A70',
    swatch: ['#F2F1ED', '#23262B', '#B39A70'],
  },
  sage: {
    id: 'sage',
    name: 'Sage',
    bg: '#DCE4DB',
    ink: '#222C26',
    sub: '#526257',
    accent: '#7C9480',
    swatch: ['#DCE4DB', '#222C26', '#7C9480'],
  },
  rose: {
    id: 'rose',
    name: 'Rose',
    bg: '#EADAD8',
    ink: '#2C2224',
    sub: '#725D60',
    accent: '#B48780',
    swatch: ['#EADAD8', '#2C2224', '#B48780'],
  },
  champagne: {
    id: 'champagne',
    name: 'Champagne',
    bg: '#E6DAC5',
    ink: '#2B261F',
    sub: '#6B6051',
    accent: '#8B7451',
    swatch: ['#E6DAC5', '#2B261F', '#8B7451'],
  },
  graphite: {
    id: 'graphite',
    name: 'Graphite',
    bg: '#282B30',
    ink: '#F3F0E9',
    sub: '#B9B7B0',
    accent: '#D4BE93',
    swatch: ['#282B30', '#F3F0E9', '#D4BE93'],
  },
};

export const PALETTE_LIST = Object.values(PALETTES);
