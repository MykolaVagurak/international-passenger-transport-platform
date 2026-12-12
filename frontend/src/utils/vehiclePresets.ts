import {
  CabinCell,
  CabinTheme,
  SeatColor,
  SeatFeature,
  SeatLayout,
  SeatStyle,
  VehicleAmenity,
  VehiclePresetKey,
  VehicleType,
} from '../types';

export interface VehiclePresetDefinition {
  key: VehiclePresetKey;
  title: string;
  subtitle: string;
  modelName: string;
  vehicleType: VehicleType;
  maxPassengers: number;
  defaultTheme: CabinTheme;
  defaultSeatStyle: SeatStyle;
  defaultSeatColor: SeatColor;
  defaultSeatFeatures: SeatFeature[];
  defaultAmenities: VehicleAmenity[];
  baseTransferPriceEur: number;
  buildLayout: (theme?: CabinTheme) => SeatLayout;
}

export const AMENITY_META: Record<
  VehicleAmenity,
  { label: string; shortLabel: string }
> = {
  wifi: { label: 'Wi-Fi 5G / Starlink', shortLabel: 'Wi-Fi' },
  ac: { label: 'Клімат-контроль', shortLabel: 'Кондиціонер' },
  usb: { label: 'USB-C / 220V розетки', shortLabel: 'USB' },
  reclining: { label: 'Відкидні крісла', shortLabel: 'Відкидні' },
  luggage: { label: 'Збільшений багаж', shortLabel: 'Багаж' },
  table: { label: 'Столик у салоні', shortLabel: 'Столик' },
};

export const ALL_AMENITIES: VehicleAmenity[] = [
  'wifi',
  'usb',
  'ac',
  'table',
  'luggage',
  'reclining',
];

export const CABIN_THEME_META: Record<
  CabinTheme,
  { label: string; description: string; swatchClass: string }
> = {
  classic: {
    label: 'Classic (Світлий)',
    description: 'Світлий мінімалізм із високим контрастом',
    swatchClass: 'bg-white border-slate-300',
  },
  vip_dark: {
    label: 'VIP Dark',
    description: 'Темний преміум-салон із золотими акцентами',
    swatchClass: 'bg-slate-900 border-amber-400',
  },
  comfort_blue: {
    label: 'Comfort Blue',
    description: 'Фірмовий європейський синій транспортний стиль',
    swatchClass: 'bg-sky-700 border-sky-300',
  },
};

export const VEHICLE_TYPE_LABELS: Record<VehicleType, string> = {
  coach: 'Туристичний автобус',
  minibus_8plus1: 'Мікроавтобус 8+1',
  minivan: 'Мінівен 6+1',
};

export function buildSprinter8Plus1Preset(
  cabinTheme: CabinTheme = 'vip_dark'
): SeatLayout {
  const vipFull: SeatFeature[] = [
    'heating',
    'massage',
    'ventilation',
    'footrest',
    'recline',
    'usb_c',
  ];
  const captain: SeatFeature[] = [
    'heating',
    'massage',
    'footrest',
    'recline',
    'usb_c',
  ];
  const rear: SeatFeature[] = ['heating', 'recline', 'usb_c'];

  const cells: CabinCell[] = [
    { row: 1, col: 1, type: 'driver', label: 'Водій' },
    { row: 1, col: 2, type: 'empty' },
    { row: 1, col: 3, type: 'seat', seatNumber: 1, position: 'window', extraLegroom: true, disabled: false, seatFeatures: vipFull },
    { row: 2, col: 1, type: 'seat', seatNumber: 2, position: 'window', extraLegroom: true, disabled: false, seatFeatures: vipFull },
    { row: 2, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 2, col: 3, type: 'door', label: 'Зсувні двері' },
    { row: 3, col: 1, type: 'table', label: 'Столик' },
    { row: 3, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 3, col: 3, type: 'seat', seatNumber: 3, position: 'window', extraLegroom: false, disabled: false, seatFeatures: vipFull },
    { row: 4, col: 1, type: 'seat', seatNumber: 4, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captain },
    { row: 4, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 4, col: 3, type: 'seat', seatNumber: 5, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captain },
    { row: 5, col: 1, type: 'seat', seatNumber: 6, position: 'window', extraLegroom: false, disabled: false, seatFeatures: rear },
    { row: 5, col: 2, type: 'seat', seatNumber: 7, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: rear },
    { row: 5, col: 3, type: 'seat', seatNumber: 8, position: 'window', extraLegroom: false, disabled: false, seatFeatures: rear },
    { row: 6, col: 1, type: 'luggage', label: 'Багаж' },
    { row: 6, col: 2, type: 'luggage', label: 'Багаж' },
    { row: 6, col: 3, type: 'luggage', label: 'Багаж' },
  ];
  return {
    rows: 6,
    cols: 3,
    cabinTheme,
    seatStyle: 'futuristic_3d',
    seatColor: 'cognac',
    seatFeatures: captain,
    cells,
  };
}

export function buildMaster8Plus1Preset(
  cabinTheme: CabinTheme = 'comfort_blue'
): SeatLayout {
  const captain: SeatFeature[] = [
    'heating',
    'massage',
    'footrest',
    'recline',
    'usb_c',
  ];
  const base: SeatFeature[] = ['heating', 'recline', 'usb_c'];

  const cells: CabinCell[] = [
    { row: 1, col: 1, type: 'driver', label: 'Водій' },
    { row: 1, col: 2, type: 'seat', seatNumber: 1, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: base },
    { row: 1, col: 3, type: 'seat', seatNumber: 2, position: 'window', extraLegroom: true, disabled: false, seatFeatures: captain },
    { row: 2, col: 1, type: 'seat', seatNumber: 3, position: 'window', extraLegroom: true, disabled: false, seatFeatures: captain },
    { row: 2, col: 2, type: 'table', label: 'Столик' },
    { row: 2, col: 3, type: 'door', label: 'Зсувні двері' },
    { row: 3, col: 1, type: 'seat', seatNumber: 4, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captain },
    { row: 3, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 3, col: 3, type: 'seat', seatNumber: 5, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captain },
    { row: 4, col: 1, type: 'seat', seatNumber: 6, position: 'window', extraLegroom: false, disabled: false, seatFeatures: base },
    { row: 4, col: 2, type: 'seat', seatNumber: 7, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: base },
    { row: 4, col: 3, type: 'seat', seatNumber: 8, position: 'window', extraLegroom: false, disabled: false, seatFeatures: base },
    { row: 5, col: 1, type: 'luggage', label: 'Багаж' },
    { row: 5, col: 2, type: 'luggage', label: 'Багаж' },
    { row: 5, col: 3, type: 'luggage', label: 'Багаж' },
  ];
  return {
    rows: 5,
    cols: 3,
    cabinTheme,
    seatStyle: 'vip_captain',
    seatColor: 'obsidian',
    seatFeatures: ['heating', 'footrest', 'recline', 'usb_c'],
    cells,
  };
}

export function buildMinivanPreset(
  cabinTheme: CabinTheme = 'classic'
): SeatLayout {
  const cells: CabinCell[] = [
    { row: 1, col: 1, type: 'driver', label: 'Водій' },
    { row: 1, col: 2, type: 'empty' },
    { row: 1, col: 3, type: 'seat', seatNumber: 1, position: 'window', extraLegroom: true, disabled: false },
    { row: 2, col: 1, type: 'seat', seatNumber: 2, position: 'window', extraLegroom: true, disabled: false },
    { row: 2, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 2, col: 3, type: 'door', label: 'Двері' },
    { row: 3, col: 1, type: 'seat', seatNumber: 3, position: 'window', extraLegroom: false, disabled: false },
    { row: 3, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 3, col: 3, type: 'seat', seatNumber: 4, position: 'window', extraLegroom: false, disabled: false },
    { row: 4, col: 1, type: 'seat', seatNumber: 5, position: 'window', extraLegroom: false, disabled: false },
    { row: 4, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 4, col: 3, type: 'seat', seatNumber: 6, position: 'window', extraLegroom: false, disabled: false },
    { row: 5, col: 1, type: 'luggage', label: 'Багаж' },
    { row: 5, col: 2, type: 'luggage', label: 'Багаж' },
    { row: 5, col: 3, type: 'luggage', label: 'Багаж' },
  ];
  return {
    rows: 5,
    cols: 3,
    cabinTheme,
    seatStyle: 'ergo_sport',
    seatColor: 'ivory',
    seatFeatures: ['heating', 'recline', 'usb_c'],
    cells,
  };
}

export function buildCoach40Preset(
  cabinTheme: CabinTheme = 'classic'
): SeatLayout {
  const rows = 11;
  const cols = 5;
  const cells: CabinCell[] = [];
  let nextSeat = 1;

  for (let r = 1; r <= rows; r++) {
    for (let c = 1; c <= cols; c++) {
      if (c === 3) {
        cells.push({ row: r, col: c, type: 'aisle', label: 'Прохід' });
        continue;
      }
      if (r === 1 && c === 5) {
        cells.push({ row: r, col: c, type: 'door', label: 'Вхід' });
        continue;
      }
      if (r === 5 && (c === 4 || c === 5)) {
        cells.push({ row: r, col: c, type: 'table', label: 'Столик' });
        continue;
      }
      if (r === 6 && c === 5) {
        cells.push({ row: r, col: c, type: 'wc', label: 'WC' });
        continue;
      }
      if (r === rows && (c === 4 || c === 5)) {
        cells.push({ row: r, col: c, type: 'luggage', label: 'Багаж' });
        continue;
      }
      cells.push({
        row: r,
        col: c,
        type: 'seat',
        seatNumber: nextSeat++,
        position: c === 1 || c === 5 ? 'window' : 'aisle',
        extraLegroom: r === 1 || r === 6,
        disabled: false,
      });
    }
  }
  return {
    rows,
    cols,
    cabinTheme,
    seatStyle: 'standard',
    seatColor: 'navy',
    seatFeatures: ['recline', 'usb_c'],
    cells,
  };
}

export const VEHICLE_PRESETS: VehiclePresetDefinition[] = [
  {
    key: 'sprinter_8plus1',
    title: 'Sprinter 8+1 (VIP)',
    subtitle: '8 VIP-місць + водій, столик, великий багажник',
    modelName: 'Mercedes-Benz Sprinter 319 VIP (8+1)',
    vehicleType: 'minibus_8plus1',
    maxPassengers: 8,
    defaultTheme: 'vip_dark',
    defaultSeatStyle: 'futuristic_3d',
    defaultSeatColor: 'cognac',
    defaultSeatFeatures: ['heating', 'massage', 'footrest', 'recline', 'usb_c'],
    defaultAmenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage', 'table'],
    baseTransferPriceEur: 285,
    buildLayout: buildSprinter8Plus1Preset,
  },
  {
    key: 'master_8plus1',
    title: 'Renault Master 8+1',
    subtitle: '8 місць + водій, 1+2 попереду, столик',
    modelName: 'Renault Master L3H2 Comfort (8+1)',
    vehicleType: 'minibus_8plus1',
    maxPassengers: 8,
    defaultTheme: 'comfort_blue',
    defaultSeatStyle: 'vip_captain',
    defaultSeatColor: 'obsidian',
    defaultSeatFeatures: ['heating', 'footrest', 'recline', 'usb_c'],
    defaultAmenities: ['wifi', 'ac', 'usb', 'luggage', 'table'],
    baseTransferPriceEur: 250,
    buildLayout: buildMaster8Plus1Preset,
  },
  {
    key: 'minivan_6plus1',
    title: 'Мінівен 6+1',
    subtitle: 'Компактний бізнес-мінівен до 6 пасажирів',
    modelName: 'Mercedes-Benz V-Class (6+1)',
    vehicleType: 'minivan',
    maxPassengers: 6,
    defaultTheme: 'classic',
    defaultSeatStyle: 'ergo_sport',
    defaultSeatColor: 'ivory',
    defaultSeatFeatures: ['heating', 'recline', 'usb_c'],
    defaultAmenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage'],
    baseTransferPriceEur: 190,
    buildLayout: buildMinivanPreset,
  },
  {
    key: 'coach_40plus1',
    title: 'Туристичний автобус (40+1)',
    subtitle: 'Повнорозмірний 2+2 лайнер із WC та столиком',
    modelName: 'Setra S 517 HD (40+1)',
    vehicleType: 'coach',
    maxPassengers: 40,
    defaultTheme: 'classic',
    defaultSeatStyle: 'standard',
    defaultSeatColor: 'navy',
    defaultSeatFeatures: ['recline', 'usb_c'],
    defaultAmenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage', 'table'],
    baseTransferPriceEur: 540,
    buildLayout: buildCoach40Preset,
  },
];

const LONG_HAUL = new Set([
  'берлін',
  'berlin',
  'відень',
  'vienna',
  'прага',
  'prague',
  'бухарест',
  'софія',
  'мюнхен',
  'франкфурт',
]);

const MID_HAUL = new Set([
  'варшава',
  'warsaw',
  'познань',
  'брно',
  'острава',
  'київ',
  'одеса',
]);

export function estimateTransferPriceClient(params: {
  vehicleType: VehicleType;
  vehiclePreset: string;
  fromCity: string;
  toCity: string;
  luggageCount: number;
  childSeat: boolean;
}): {
  base: number;
  distanceAddon: number;
  vipAddon: number;
  extraLuggage: number;
  childSeatFee: number;
  total: number;
} {
  const base =
    params.vehicleType === 'minivan'
      ? 190
      : params.vehicleType === 'minibus_8plus1'
      ? 250
      : 540;
  const f = params.fromCity.trim().toLowerCase();
  const t = params.toCity.trim().toLowerCase();

  let distanceAddon = 55;
  if (LONG_HAUL.has(f) || LONG_HAUL.has(t)) {
    distanceAddon = 145;
  } else if (MID_HAUL.has(f) || MID_HAUL.has(t)) {
    distanceAddon = 80;
  }

  const vipAddon = params.vehiclePreset.toLowerCase().includes('vip') ? 35 : 0;
  const extraLuggage = Math.max(0, params.luggageCount - 6) * 10;
  const childSeatFee = params.childSeat ? 15 : 0;

  return {
    base,
    distanceAddon,
    vipAddon,
    extraLuggage,
    childSeatFee,
    total: base + distanceAddon + vipAddon + extraLuggage + childSeatFee,
  };
}
