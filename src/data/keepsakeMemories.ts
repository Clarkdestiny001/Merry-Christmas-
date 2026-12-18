import cozyHolidayKeepsake from '../assets/images/cozy_holiday_keepsake_1797623448339.jpg';
import snowglobeLantern from '../assets/images/holiday_snowglobe_lantern_1797623861205.jpg';
import gingerbreadTreats from '../assets/images/holiday_gingerbread_treats_1797623862504.jpg';
import frostedWindow from '../assets/images/holiday_frosted_window_1797623863385.jpg';
import baubleOrnaments from '../assets/images/holiday_bauble_ornaments_1797623863861.jpg';

export type KeepsakeKind = 'locket' | 'photo';

export interface KeepsakeMemoryConfig {
  id: string;
  kind: KeepsakeKind;
  eyebrow: string;
  title: string;
  plaque: string;
  quote: string;
  alt: string;
  defaultPhoto: string;
}

export const KEEPSAKE_MEMORIES: KeepsakeMemoryConfig[] = [
  {
    id: 'locket-1',
    kind: 'locket',
    eyebrow: 'HOLIDAY KEEPSAKE',
    title: 'Cozy Winter Memories',
    plaque: 'SEASON OF JOY',
    quote:
      'Warm lights, peaceful nights, and the simple magic of the season—moments worth holding onto all year long.',
    alt: 'Cozy Christmas living room with glowing tree, fireplace, and hot cocoa',
    defaultPhoto: cozyHolidayKeepsake,
  },
  {
    id: 'locket-2',
    kind: 'locket',
    eyebrow: 'STARLIT LOCKET',
    title: 'Golden Lantern Glow',
    plaque: 'WISHES & WONDER',
    quote:
      'Like a little lantern against the winter night, may hope and quiet happiness always light your way.',
    alt: 'Glowing vintage brass lantern beside a sparkling Christmas snow globe',
    defaultPhoto: snowglobeLantern,
  },
  {
    id: 'photo-1',
    kind: 'photo',
    eyebrow: 'TREE PHOTO · 01',
    title: 'Sweet Holiday Treats',
    plaque: 'COZY TRADITIONS',
    quote:
      'Spiced cider, warm cookies fresh from the oven, and the laughter that fills the kitchen every December.',
    alt: 'Gingerbread star and tree cookies beside steaming spiced cider and candy canes',
    defaultPhoto: gingerbreadTreats,
  },
  {
    id: 'photo-2',
    kind: 'photo',
    eyebrow: 'TREE PHOTO · 02',
    title: 'Winter Window Glow',
    plaque: 'SILENT NIGHT',
    quote:
      'Soft falling snow outside, flickering candles inside—may your home feel calm, bright, and wonderfully peaceful.',
    alt: 'Candlelit cottage window garland overlooking snow-covered evergreens at dusk',
    defaultPhoto: frostedWindow,
  },
  {
    id: 'photo-3',
    kind: 'photo',
    eyebrow: 'TREE PHOTO · 03',
    title: 'Sparkling Traditions',
    plaque: 'TIMELESS CHEER',
    quote:
      'Every ornament carries a story, a smile, and a reminder of the joyful moments that make the season shine.',
    alt: 'Gold, emerald, and ruby glass Christmas baubles hanging on frosted pine branches',
    defaultPhoto: baubleOrnaments,
  },
];
