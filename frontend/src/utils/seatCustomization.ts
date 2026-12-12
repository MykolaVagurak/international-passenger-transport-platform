import {
  CabinCell,
  SeatColor,
  SeatColorPreset,
  SeatFeature,
  SeatStyle,
  VehicleType,
} from '../types';

export interface SeatStyleMeta {
  id: SeatStyle;
  label: string;
  shortLabel: string;
  description: string;
}

export const SEAT_STYLE_META: Record<SeatStyle, SeatStyleMeta> = {
  standard: {
    id: 'standard',
    label: 'Стандарт',
    shortLabel: 'Стандарт',
    description: 'Класичне ергономічне крісло для регулярних рейсів',
  },
  vip_captain: {
    id: 'vip_captain',
    label: 'VIP Капітанські',
    shortLabel: 'VIP Капітан',
    description: 'Широке шкіряне капітанське крісло з прострочкою та підлокітниками',
  },
  futuristic_3d: {
    id: 'futuristic_3d',
    label: '3D Футуристичні',
    shortLabel: '3D Футур.',
    description: 'Обʼємне крісло з 3D-перспективою, бічною підтримкою та LED-контуром',
  },
  ergo_sport: {
    id: 'ergo_sport',
    label: 'Ergo Sport',
    shortLabel: 'Ergo Sport',
    description: 'Спортивний анатомічний ківш із посиленою бічною підтримкою',
  },
};

export const ALL_SEAT_STYLES: SeatStyle[] = [
  'standard',
  'vip_captain',
  'futuristic_3d',
  'ergo_sport',
];

export interface SeatColorPresetMeta {
  id: SeatColorPreset;
  label: string;
  hex: string;
  finish: string;
}

export const SEAT_COLOR_PRESETS: SeatColorPresetMeta[] = [
  { id: 'obsidian', label: 'Обсидіан (Чорна шкіра)', hex: '#1e2430', finish: 'Nappa Leather' },
  { id: 'cognac', label: 'Коньячний', hex: '#9a5226', finish: 'Italian Leather' },
  { id: 'ivory', label: 'Кремовий (Ivory)', hex: '#e6dccb', finish: 'Soft Alcantara' },
  { id: 'navy', label: 'Темно-синій', hex: '#1d3b66', finish: 'Executive Leather' },
  { id: 'emerald', label: 'Смарагдовий', hex: '#145338', finish: 'Velvet Leather' },
  { id: 'burgundy', label: 'Бордовий', hex: '#6f1d32', finish: 'Premium Bordeaux' },
];

export interface SeatFeatureMeta {
  id: SeatFeature;
  label: string;
  shortLabel: string;
}

export const SEAT_FEATURE_META: Record<SeatFeature, SeatFeatureMeta> = {
  heating: { id: 'heating', label: 'Підігрів сидіння', shortLabel: 'Підігрів' },
  massage: { id: 'massage', label: 'Вібромасаж спинки', shortLabel: 'Масаж' },
  ventilation: { id: 'ventilation', label: 'Вентиляція шкіри', shortLabel: 'Вентиляція' },
  footrest: { id: 'footrest', label: 'Висувна підніжка / отаманка', shortLabel: 'Підніжка' },
  recline: { id: 'recline', label: 'Електрорегулювання спинки', shortLabel: 'Електроспинка' },
  usb_c: { id: 'usb_c', label: 'USB-C / Бездротова зарядка', shortLabel: 'USB-C' },
};

export const ALL_SEAT_FEATURES: SeatFeature[] = [
  'heating',
  'massage',
  'ventilation',
  'footrest',
  'recline',
  'usb_c',
];

export function resolveColorHex(color?: SeatColor): string {
  if (!color) return '#1e2430';
  const preset = SEAT_COLOR_PRESETS.find((p) => p.id === color);
  if (preset) return preset.hex;
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(color.trim())) {
    const raw = color.trim();
    if (raw.length === 4) {
      return `#${raw[1]}${raw[1]}${raw[2]}${raw[2]}${raw[3]}${raw[3]}`;
    }
    return raw;
  }
  return '#1e2430';
}

export function getSeatColorLabel(color?: SeatColor): string {
  if (!color) return 'Обсидіан';
  const preset = SEAT_COLOR_PRESETS.find((p) => p.id === color);
  if (preset) return preset.label;
  return `Кастомний (${color.toUpperCase()})`;
}

function clampByte(n: number): number {
  return Math.max(0, Math.min(255, Math.round(n)));
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = resolveColorHex(hex).replace('#', '');
  const num = parseInt(clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clampByte(v).toString(16).padStart(2, '0'))
      .join('')
  );
}

function shiftBrightness(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r + amount, g + amount, b + amount);
}

export interface LeatherPalette {
  hex: string;
  light: string;
  mid: string;
  dark: string;
  deepShadow: string;
  border: string;
  stitch: string;
  textColor: string;
  mutedTextColor: string;
  isLight: boolean;
}

/**
 * Computes multi-stop 3D leather/alcantara shading from any preset or custom HEX color.
 */
export function buildLeatherPalette(color?: SeatColor): LeatherPalette {
  const hex = resolveColorHex(color);
  const [r, g, b] = hexToRgb(hex);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  const isLight = luminance > 0.62;

  return {
    hex,
    light: shiftBrightness(hex, isLight ? 18 : 34),
    mid: hex,
    dark: shiftBrightness(hex, isLight ? -28 : -24),
    deepShadow: shiftBrightness(hex, isLight ? -54 : -42),
    border: shiftBrightness(hex, isLight ? -38 : 42),
    stitch: isLight ? 'rgba(30, 41, 59, 0.22)' : 'rgba(255, 255, 255, 0.2)',
    textColor: isLight ? '#0f172a' : '#f8fafc',
    mutedTextColor: isLight ? 'rgba(15, 23, 42, 0.72)' : 'rgba(248, 250, 252, 0.8)',
    isLight,
  };
}

/**
 * Resolves effective seat style, upholstery color, and comfort features
 * by merging cell-level overrides with cabin defaults.
 */
export function resolveEffectiveSeatDesign(
  cell: Partial<CabinCell>,
  defaults: {
    vehicleType?: VehicleType;
    seatStyle?: SeatStyle;
    seatColor?: SeatColor;
    seatFeatures?: SeatFeature[];
  }
): {
  seatStyle: SeatStyle;
  seatColor: SeatColor;
  seatFeatures: SeatFeature[];
} {
  const fallbackStyle: SeatStyle =
    defaults.seatStyle ??
    (defaults.vehicleType === 'minibus_8plus1' ? 'futuristic_3d' : 'standard');

  const fallbackColor: SeatColor =
    defaults.seatColor ??
    (defaults.vehicleType === 'minibus_8plus1' ? 'cognac' : 'navy');

  const fallbackFeatures: SeatFeature[] = defaults.seatFeatures ?? [];

  return {
    seatStyle: cell.seatStyle ?? fallbackStyle,
    seatColor: cell.seatColor ?? fallbackColor,
    seatFeatures:
      cell.seatFeatures !== undefined ? cell.seatFeatures : fallbackFeatures,
  };
}
