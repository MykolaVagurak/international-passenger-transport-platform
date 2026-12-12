import {
  CabinCell,
  CabinTheme,
  CancellationLog,
  DatabaseSchema,
  Route,
  SeatColor,
  SeatFeature,
  SeatLayout,
  SeatStyle,
  Ticket,
  TransferRequest,
  Trip,
  User,
} from '../types/models';

interface LayoutBuilderOptions {
  rows?: number;
  tableRow?: number;
  wcRow?: number;
  luggageRow?: number;
  cabinTheme?: CabinTheme;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  disabledSeats?: Record<number, string>;
}

/**
 * Generates a realistic 2+2 international coach cabin layout (5 columns: 1-2 left, 3 aisle, 4-5 right)
 * with custom cells: seats, aisle, table, luggage zone, WC, door, and optional disabled seats.
 */
export function buildCoachLayout(options: LayoutBuilderOptions = {}): SeatLayout {
  const rows = options.rows ?? 10;
  const cols = 5;
  const tableRow = options.tableRow ?? 5;
  const wcRow = options.wcRow ?? 6;
  const luggageRow = options.luggageRow ?? rows;
  const disabledSeats = options.disabledSeats ?? {};

  const cells: CabinCell[] = [];
  let nextSeat = 1;

  for (let row = 1; row <= rows; row++) {
    for (let col = 1; col <= cols; col++) {
      if (col === 3) {
        cells.push({ row, col, type: 'aisle', label: 'Прохід' });
        continue;
      }

      if (row === 1 && col === 5) {
        cells.push({ row, col, type: 'door', label: 'Вхід' });
        continue;
      }

      if (row === tableRow && (col === 4 || col === 5)) {
        cells.push({ row, col, type: 'table', label: 'Столик' });
        continue;
      }

      if (row === wcRow && col === 5) {
        cells.push({ row, col, type: 'wc', label: 'WC' });
        continue;
      }

      if (row === luggageRow && (col === 4 || col === 5)) {
        cells.push({ row, col, type: 'luggage', label: 'Багаж' });
        continue;
      }

      const seatNumber = nextSeat++;
      const position = col === 1 || col === 5 ? 'window' : 'aisle';
      const extraLegroom = row === 1 || row === tableRow + 1;
      const disabledReason = disabledSeats[seatNumber];

      cells.push({
        row,
        col,
        type: 'seat',
        seatNumber,
        position,
        extraLegroom,
        disabled: Boolean(disabledReason),
        disabledReason,
      });
    }
  }

  return {
    rows,
    cols,
    cabinTheme: options.cabinTheme ?? 'classic',
    seatStyle: options.seatStyle ?? 'standard',
    seatColor: options.seatColor ?? 'navy',
    seatFeatures: options.seatFeatures ?? ['recline', 'usb_c'],
    cells,
  };
}

/**
 * Generates an authentic Mercedes-Benz Sprinter 8+1 (VIP) layout (6 rows × 3 cols):
 * - Futuristic 3D seats with cognac leather upholstery and VIP comfort options.
 * - Front & captain seats (#1-#5) feature full massage/heating/ventilation/footrest suite;
 *   rear 3-seat row (#6-#8) features heating, recline, and USB-C.
 * Total: 8 passenger seats + 1 driver.
 */
export function buildSprinter8Plus1Layout(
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
  const rearComfort: SeatFeature[] = ['heating', 'recline', 'usb_c'];

  const cells: CabinCell[] = [
    // Row 1 — Front cab
    { row: 1, col: 1, type: 'driver', label: 'Водій' },
    { row: 1, col: 2, type: 'empty' },
    { row: 1, col: 3, type: 'seat', seatNumber: 1, position: 'window', extraLegroom: true, disabled: false, seatFeatures: vipFull },
    // Row 2 — Sliding door entry
    { row: 2, col: 1, type: 'seat', seatNumber: 2, position: 'window', extraLegroom: true, disabled: false, seatFeatures: vipFull },
    { row: 2, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 2, col: 3, type: 'door', label: 'Зсувні двері' },
    // Row 3 — VIP table + single seat
    { row: 3, col: 1, type: 'table', label: 'Столик' },
    { row: 3, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 3, col: 3, type: 'seat', seatNumber: 3, position: 'window', extraLegroom: false, disabled: false, seatFeatures: vipFull },
    // Row 4 — Captain seats
    { row: 4, col: 1, type: 'seat', seatNumber: 4, position: 'window', extraLegroom: false, disabled: false, seatFeatures: ['heating', 'massage', 'footrest', 'recline', 'usb_c'] },
    { row: 4, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 4, col: 3, type: 'seat', seatNumber: 5, position: 'window', extraLegroom: false, disabled: false, seatFeatures: ['heating', 'massage', 'footrest', 'recline', 'usb_c'] },
    // Row 5 — Rear 3-seat row
    { row: 5, col: 1, type: 'seat', seatNumber: 6, position: 'window', extraLegroom: false, disabled: false, seatFeatures: rearComfort },
    { row: 5, col: 2, type: 'seat', seatNumber: 7, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: rearComfort },
    { row: 5, col: 3, type: 'seat', seatNumber: 8, position: 'window', extraLegroom: false, disabled: false, seatFeatures: rearComfort },
    // Row 6 — Rear luggage trunk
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
    seatFeatures: ['heating', 'massage', 'footrest', 'recline', 'usb_c'],
    cells,
  };
}

/**
 * Generates an authentic Renault Master 8+1 (Comfort) layout (5 rows × 3 cols):
 * - VIP Captain seats in obsidian black leather with heating, massage, footrest, USB-C.
 * Total: 8 passenger seats + 1 driver.
 */
export function buildMaster8Plus1Layout(
  cabinTheme: CabinTheme = 'comfort_blue'
): SeatLayout {
  const captainFeatures: SeatFeature[] = [
    'heating',
    'massage',
    'footrest',
    'recline',
    'usb_c',
  ];
  const baseFeatures: SeatFeature[] = ['heating', 'recline', 'usb_c'];

  const cells: CabinCell[] = [
    // Row 1 — Front 1+2 cab
    { row: 1, col: 1, type: 'driver', label: 'Водій' },
    { row: 1, col: 2, type: 'seat', seatNumber: 1, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: baseFeatures },
    { row: 1, col: 3, type: 'seat', seatNumber: 2, position: 'window', extraLegroom: true, disabled: false, seatFeatures: captainFeatures },
    // Row 2 — Table + sliding door
    { row: 2, col: 1, type: 'seat', seatNumber: 3, position: 'window', extraLegroom: true, disabled: false, seatFeatures: captainFeatures },
    { row: 2, col: 2, type: 'table', label: 'Столик' },
    { row: 2, col: 3, type: 'door', label: 'Зсувні двері' },
    // Row 3 — Mid cabin
    { row: 3, col: 1, type: 'seat', seatNumber: 4, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captainFeatures },
    { row: 3, col: 2, type: 'aisle', label: 'Прохід' },
    { row: 3, col: 3, type: 'seat', seatNumber: 5, position: 'window', extraLegroom: false, disabled: false, seatFeatures: captainFeatures },
    // Row 4 — Rear 3-seat row
    { row: 4, col: 1, type: 'seat', seatNumber: 6, position: 'window', extraLegroom: false, disabled: false, seatFeatures: baseFeatures },
    { row: 4, col: 2, type: 'seat', seatNumber: 7, position: 'aisle', extraLegroom: false, disabled: false, seatFeatures: baseFeatures },
    { row: 4, col: 3, type: 'seat', seatNumber: 8, position: 'window', extraLegroom: false, disabled: false, seatFeatures: baseFeatures },
    // Row 5 — Rear luggage compartment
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

/**
 * Generates a 6+1 Minivan layout (5 rows × 3 cols).
 */
export function buildMinivanLayout(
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

function addHoursIso(baseDate: Date, hours: number): string {
  return new Date(baseDate.getTime() + hours * 60 * 60 * 1000).toISOString();
}

function futureDateStr(daysAhead: number): string {
  const d = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  return d.toISOString().slice(0, 10);
}

export function createSeedData(): DatabaseSchema {
  const now = new Date();
  const baseMorning = new Date(now);
  baseMorning.setMinutes(0, 0, 0);

  const users: User[] = [
    {
      id: 'user-passenger-1',
      name: 'Олена Коваленко',
      email: 'olena.kovalenko@example.com',
      phone: '+380671234567',
      role: 'passenger',
    },
    {
      id: 'user-passenger-2',
      name: 'Андрій Мельник',
      email: 'andrii.melnyk@example.com',
      phone: '+380509876543',
      role: 'passenger',
    },
    {
      id: 'user-dispatcher-1',
      name: 'Ірина Савченко',
      email: 'dispatcher@euroline-transit.ua',
      phone: '+380442223344',
      role: 'dispatcher',
    },
    {
      id: 'user-driver-1',
      name: 'Віктор Бондар',
      email: 'v.bondar@euroline-transit.ua',
      phone: '+380631112233',
      role: 'driver',
    },
    {
      id: 'user-driver-2',
      name: 'Сергій Ткаченко',
      email: 's.tkachenko@euroline-transit.ua',
      phone: '+380634445566',
      role: 'driver',
    },
  ];

  const routes: Route[] = [
    {
      id: 'route-kyiv-berlin',
      code: 'INT-UA-DE-01',
      name: 'Київ — Львів — Варшава — Познань — Берлін',
      currency: 'EUR',
      active: true,
      createdAt: addHoursIso(baseMorning, -72),
      stops: [
        {
          index: 0,
          city: 'Київ',
          country: 'UA',
          station: 'АС Київ (Центральний ж/д вокзал)',
          offsetMinutes: 0,
          priceFromStart: 0,
        },
        {
          index: 1,
          city: 'Львів',
          country: 'UA',
          station: 'Автовокзал «Стрийський»',
          offsetMinutes: 420,
          priceFromStart: 20,
        },
        {
          index: 2,
          city: 'Варшава',
          country: 'PL',
          station: 'Dworzec Autobusowy Warszawa Zachodnia',
          offsetMinutes: 840,
          priceFromStart: 50,
        },
        {
          index: 3,
          city: 'Познань',
          country: 'PL',
          station: 'Dworzec Główny Poznań',
          offsetMinutes: 1080,
          priceFromStart: 70,
        },
        {
          index: 4,
          city: 'Берлін',
          country: 'DE',
          station: 'ZOB Berlin (Masurenallee)',
          offsetMinutes: 1320,
          priceFromStart: 95,
        },
      ],
    },
    {
      id: 'route-lviv-vienna',
      code: 'INT-UA-AT-02',
      name: 'Львів — Краків — Острава — Брно — Відень',
      currency: 'EUR',
      active: true,
      createdAt: addHoursIso(baseMorning, -60),
      stops: [
        {
          index: 0,
          city: 'Львів',
          country: 'UA',
          station: 'Автовокзал «Стрийський»',
          offsetMinutes: 0,
          priceFromStart: 0,
        },
        {
          index: 1,
          city: 'Краків',
          country: 'PL',
          station: 'MDA Kraków (Bosacka 18)',
          offsetMinutes: 360,
          priceFromStart: 25,
        },
        {
          index: 2,
          city: 'Острава',
          country: 'CZ',
          station: 'ÚAN Ostrava',
          offsetMinutes: 510,
          priceFromStart: 40,
        },
        {
          index: 3,
          city: 'Брно',
          country: 'CZ',
          station: 'Autobusové nádraží Zvonařka',
          offsetMinutes: 660,
          priceFromStart: 55,
        },
        {
          index: 4,
          city: 'Відень',
          country: 'AT',
          station: 'Vienna International Busterminal (VIB Erdberg)',
          offsetMinutes: 780,
          priceFromStart: 75,
        },
      ],
    },
    {
      id: 'route-odesa-sofia',
      code: 'INT-UA-BG-03',
      name: 'Одеса — Кишинів — Бухарест — Софія',
      currency: 'EUR',
      active: true,
      createdAt: addHoursIso(baseMorning, -48),
      stops: [
        {
          index: 0,
          city: 'Одеса',
          country: 'UA',
          station: 'Центральний автовокзал Одеса',
          offsetMinutes: 0,
          priceFromStart: 0,
        },
        {
          index: 1,
          city: 'Кишинів',
          country: 'MD',
          station: 'Gara Auto Nord Chișinău',
          offsetMinutes: 270,
          priceFromStart: 22,
        },
        {
          index: 2,
          city: 'Бухарест',
          country: 'RO',
          station: 'Autogara Filaret București',
          offsetMinutes: 720,
          priceFromStart: 55,
        },
        {
          index: 3,
          city: 'Софія',
          country: 'BG',
          station: 'Central Bus Station Sofia',
          offsetMinutes: 1080,
          priceFromStart: 85,
        },
      ],
    },
    {
      id: 'route-lviv-krakow-minibus',
      code: 'INT-MB-PL-04',
      name: 'Львів — Перемишль — Жешув — Краків (8+1 Express)',
      currency: 'EUR',
      active: true,
      createdAt: addHoursIso(baseMorning, -36),
      stops: [
        {
          index: 0,
          city: 'Львів',
          country: 'UA',
          station: 'Головний залізничний вокзал (пл. Двірцева)',
          offsetMinutes: 0,
          priceFromStart: 0,
        },
        {
          index: 1,
          city: 'Перемишль',
          country: 'PL',
          station: 'Dworzec PKP Przemyśl Główny',
          offsetMinutes: 150,
          priceFromStart: 18,
        },
        {
          index: 2,
          city: 'Жешув',
          country: 'PL',
          station: 'Rzeszów Główny / Аеропорт Ясьонка',
          offsetMinutes: 240,
          priceFromStart: 28,
        },
        {
          index: 3,
          city: 'Краків',
          country: 'PL',
          station: 'MDA Kraków / Аеропорт Баліце',
          offsetMinutes: 360,
          priceFromStart: 42,
        },
      ],
    },
    {
      id: 'route-lviv-warsaw-minibus',
      code: 'INT-MB-PL-05',
      name: 'Львів — Люблін — Варшава (8+1 Comfort)',
      currency: 'EUR',
      active: true,
      createdAt: addHoursIso(baseMorning, -30),
      stops: [
        {
          index: 0,
          city: 'Львів',
          country: 'UA',
          station: 'Автовокзал «Стрийський»',
          offsetMinutes: 0,
          priceFromStart: 0,
        },
        {
          index: 1,
          city: 'Люблін',
          country: 'PL',
          station: 'Dworzec Metropolitalny Lublin',
          offsetMinutes: 270,
          priceFromStart: 26,
        },
        {
          index: 2,
          city: 'Варшава',
          country: 'PL',
          station: 'Warszawa Zachodnia / Аеропорт Шопена',
          offsetMinutes: 420,
          priceFromStart: 45,
        },
      ],
    },
  ];

  const trips: Trip[] = [
    {
      id: 'trip-kyiv-berlin-1',
      routeId: 'route-kyiv-berlin',
      driverId: 'user-driver-1',
      vehicleType: 'coach',
      busModel: 'Setra S 516 HD',
      busPlate: 'AA 7742 KX',
      amenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage', 'table'],
      departureTime: addHoursIso(baseMorning, 3),
      status: 'boarding',
      currentStopIndex: 0,
      seatLayout: buildCoachLayout({
        rows: 10,
        tableRow: 5,
        wcRow: 6,
        luggageRow: 10,
        cabinTheme: 'classic',
        disabledSeats: {
          14: 'Несправний механізм відкидання спинки',
        },
      }),
    },
    {
      id: 'trip-sprinter-lviv-krakow-1',
      routeId: 'route-lviv-krakow-minibus',
      driverId: 'user-driver-2',
      vehicleType: 'minibus_8plus1',
      busModel: 'Mercedes-Benz Sprinter 319 VIP (8+1)',
      busPlate: 'BC 8801 VIP',
      amenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage', 'table'],
      departureTime: addHoursIso(baseMorning, 5),
      status: 'scheduled',
      currentStopIndex: 0,
      seatLayout: buildSprinter8Plus1Layout('vip_dark'),
    },
    {
      id: 'trip-master-lviv-warsaw-1',
      routeId: 'route-lviv-warsaw-minibus',
      driverId: 'user-driver-1',
      vehicleType: 'minibus_8plus1',
      busModel: 'Renault Master L3H2 Comfort (8+1)',
      busPlate: 'BC 5412 EX',
      amenities: ['wifi', 'ac', 'usb', 'luggage', 'table'],
      departureTime: addHoursIso(baseMorning, 7),
      status: 'scheduled',
      currentStopIndex: 0,
      seatLayout: buildMaster8Plus1Layout('comfort_blue'),
    },
    {
      id: 'trip-lviv-vienna-1',
      routeId: 'route-lviv-vienna',
      driverId: 'user-driver-2',
      vehicleType: 'coach',
      busModel: 'Mercedes-Benz Tourismo RHD',
      busPlate: 'BC 4519 MT',
      amenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage'],
      departureTime: addHoursIso(baseMorning, 8),
      status: 'scheduled',
      currentStopIndex: 0,
      seatLayout: buildCoachLayout({
        rows: 9,
        tableRow: 4,
        wcRow: 5,
        luggageRow: 9,
        cabinTheme: 'comfort_blue',
        disabledSeats: {
          9: 'Пошкоджений ремінь безпеки — на ремонті',
        },
      }),
    },
    {
      id: 'trip-odesa-sofia-1',
      routeId: 'route-odesa-sofia',
      driverId: 'user-driver-1',
      vehicleType: 'coach',
      busModel: 'Neoplan Skyliner',
      busPlate: 'BH 9021 OP',
      amenities: ['wifi', 'ac', 'reclining', 'luggage', 'table'],
      departureTime: addHoursIso(baseMorning, 26),
      status: 'scheduled',
      currentStopIndex: 0,
      seatLayout: buildCoachLayout({
        rows: 8,
        tableRow: 4,
        wcRow: 5,
        luggageRow: 8,
        cabinTheme: 'classic',
      }),
    },
    {
      id: 'trip-kyiv-berlin-2',
      routeId: 'route-kyiv-berlin',
      driverId: 'user-driver-2',
      vehicleType: 'coach',
      busModel: 'MAN Lion’s Coach L',
      busPlate: 'AA 3108 EH',
      amenities: ['wifi', 'ac', 'usb', 'reclining', 'luggage'],
      departureTime: addHoursIso(baseMorning, 30),
      status: 'scheduled',
      currentStopIndex: 0,
      seatLayout: buildCoachLayout({
        rows: 10,
        tableRow: 5,
        wcRow: 6,
        luggageRow: 10,
        cabinTheme: 'classic',
      }),
    },
  ];

  const tickets: Ticket[] = [
    {
      id: 'ticket-101',
      bookingCode: 'INT-10482',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-1',
      passengerName: 'Олена Коваленко',
      passengerDocument: 'FE452910',
      seatNumber: 1,
      fromIndex: 0,
      toIndex: 2,
      fromCity: 'Київ',
      toCity: 'Варшава',
      price: 50,
      currency: 'EUR',
      status: 'boarded',
      createdAt: addHoursIso(baseMorning, -24),
      boardedAt: addHoursIso(baseMorning, -1),
    },
    {
      id: 'ticket-102',
      bookingCode: 'INT-20914',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-2',
      passengerName: 'Андрій Мельник',
      passengerDocument: 'FP881034',
      seatNumber: 1,
      fromIndex: 2,
      toIndex: 4,
      fromCity: 'Варшава',
      toCity: 'Берлін',
      price: 45,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -20),
    },
    {
      id: 'ticket-103',
      bookingCode: 'INT-31507',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-2',
      passengerName: 'Марія Сидоренко',
      passengerDocument: 'FN774120',
      seatNumber: 2,
      fromIndex: 0,
      toIndex: 2,
      fromCity: 'Київ',
      toCity: 'Варшава',
      price: 50,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -18),
    },
    {
      id: 'ticket-104',
      bookingCode: 'INT-41982',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-1',
      passengerName: 'Дмитро Поліщук',
      passengerDocument: 'FA339012',
      seatNumber: 3,
      fromIndex: 2,
      toIndex: 4,
      fromCity: 'Варшава',
      toCity: 'Берлін',
      price: 45,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -16),
    },
    {
      id: 'ticket-105',
      bookingCode: 'INT-52841',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-2',
      passengerName: 'Наталія Шевчук',
      passengerDocument: 'FK612398',
      seatNumber: 5,
      fromIndex: 0,
      toIndex: 4,
      fromCity: 'Київ',
      toCity: 'Берлін',
      price: 95,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -15),
    },
    {
      id: 'ticket-106',
      bookingCode: 'INT-63490',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-1',
      passengerName: 'Тарас Гнатюк',
      passengerDocument: 'FB902341',
      seatNumber: 6,
      fromIndex: 1,
      toIndex: 3,
      fromCity: 'Львів',
      toCity: 'Познань',
      price: 50,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -12),
    },
    {
      id: 'ticket-107',
      bookingCode: 'INT-74115',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-1',
      passengerName: 'Олена Коваленко',
      passengerDocument: 'FE452910',
      seatNumber: 7,
      fromIndex: 0,
      toIndex: 1,
      fromCity: 'Київ',
      toCity: 'Львів',
      price: 20,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -10),
    },
    {
      id: 'ticket-108',
      bookingCode: 'INT-80231',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-2',
      passengerName: 'Максим Лисенко',
      passengerDocument: 'FC118294',
      seatNumber: 10,
      fromIndex: 0,
      toIndex: 3,
      fromCity: 'Київ',
      toCity: 'Познань',
      price: 70,
      currency: 'EUR',
      status: 'cancelled',
      createdAt: addHoursIso(baseMorning, -22),
      cancelledAt: addHoursIso(baseMorning, -6),
    },
    // Tickets on Sprinter 8+1 (Львів — Перемишль — Жешув — Краків)
    {
      id: 'ticket-401',
      bookingCode: 'INT-44108',
      tripId: 'trip-sprinter-lviv-krakow-1',
      userId: 'user-passenger-1',
      passengerName: 'Олена Коваленко',
      passengerDocument: 'FE452910',
      seatNumber: 2,
      fromIndex: 0,
      toIndex: 2,
      fromCity: 'Львів',
      toCity: 'Жешув',
      price: 28,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -8),
    },
    {
      id: 'ticket-402',
      bookingCode: 'INT-44912',
      tripId: 'trip-sprinter-lviv-krakow-1',
      userId: 'user-passenger-2',
      passengerName: 'Андрій Мельник',
      passengerDocument: 'FP881034',
      seatNumber: 1,
      fromIndex: 0,
      toIndex: 3,
      fromCity: 'Львів',
      toCity: 'Краків',
      price: 42,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -7),
    },
    // Ticket on Renault Master 8+1 (Львів — Люблін — Варшава)
    {
      id: 'ticket-501',
      bookingCode: 'INT-55201',
      tripId: 'trip-master-lviv-warsaw-1',
      userId: 'user-passenger-2',
      passengerName: 'Іван Дорошенко',
      passengerDocument: 'FG710294',
      seatNumber: 3,
      fromIndex: 0,
      toIndex: 1,
      fromCity: 'Львів',
      toCity: 'Люблін',
      price: 26,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -6),
    },
    // Tickets on Львів — Відень
    {
      id: 'ticket-201',
      bookingCode: 'INT-91340',
      tripId: 'trip-lviv-vienna-1',
      userId: 'user-passenger-1',
      passengerName: 'Олена Коваленко',
      passengerDocument: 'FE452910',
      seatNumber: 1,
      fromIndex: 0,
      toIndex: 2,
      fromCity: 'Львів',
      toCity: 'Острава',
      price: 40,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -14),
    },
    {
      id: 'ticket-202',
      bookingCode: 'INT-92784',
      tripId: 'trip-lviv-vienna-1',
      userId: 'user-passenger-2',
      passengerName: 'Андрій Мельник',
      passengerDocument: 'FP881034',
      seatNumber: 1,
      fromIndex: 2,
      toIndex: 4,
      fromCity: 'Острава',
      toCity: 'Відень',
      price: 35,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -11),
    },
    {
      id: 'ticket-203',
      bookingCode: 'INT-94102',
      tripId: 'trip-lviv-vienna-1',
      userId: 'user-passenger-2',
      passengerName: 'Софія Кравець',
      passengerDocument: 'FD550129',
      seatNumber: 4,
      fromIndex: 1,
      toIndex: 4,
      fromCity: 'Краків',
      toCity: 'Відень',
      price: 50,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -9),
    },
    // Ticket on Одеса — Софія
    {
      id: 'ticket-301',
      bookingCode: 'INT-96518',
      tripId: 'trip-odesa-sofia-1',
      userId: 'user-passenger-1',
      passengerName: 'Ігор Романенко',
      passengerDocument: 'FH239081',
      seatNumber: 2,
      fromIndex: 0,
      toIndex: 2,
      fromCity: 'Одеса',
      toCity: 'Бухарест',
      price: 55,
      currency: 'EUR',
      status: 'confirmed',
      createdAt: addHoursIso(baseMorning, -5),
    },
  ];

  const cancellations: CancellationLog[] = [
    {
      id: 'cancel-1',
      ticketId: 'ticket-108',
      bookingCode: 'INT-80231',
      tripId: 'trip-kyiv-berlin-1',
      userId: 'user-passenger-2',
      cancelledByUserId: 'user-passenger-2',
      cancelledByRole: 'passenger',
      seatNumber: 10,
      fromIndex: 0,
      toIndex: 3,
      reason: 'Зміна планів поїздки — перенесення на наступний тиждень',
      refundAmount: 70,
      currency: 'EUR',
      cancelledAt: addHoursIso(baseMorning, -6),
    },
  ];

  const transfers: TransferRequest[] = [
    {
      id: 'transfer-101',
      code: 'TRF-48210',
      userId: 'user-passenger-1',
      passengerName: 'Олена Коваленко',
      phone: '+380671234567',
      vehicleType: 'minibus_8plus1',
      vehiclePreset: 'Mercedes-Benz Sprinter 8+1 (VIP)',
      fromCity: 'Львів',
      fromAddress: 'вул. Городоцька, 128 (підʼїзд 2)',
      toCity: 'Варшава',
      toAddress: 'Аеропорт Шопена, Термінал A (виліт)',
      departureDate: futureDateStr(2),
      departureTime: '06:30',
      passengersCount: 6,
      luggageCount: 6,
      childSeat: true,
      seatStyle: 'futuristic_3d',
      seatColor: 'cognac',
      seatFeatures: ['heating', 'massage', 'footrest', 'usb_c'],
      comment: 'Рейс вилітає о 16:40, просимо подати авто за 15 хв.',
      estimatedPrice: 345,
      currency: 'EUR',
      status: 'pending',
      createdAt: addHoursIso(baseMorning, -4),
    },
    {
      id: 'transfer-102',
      code: 'TRF-51904',
      userId: 'user-passenger-2',
      passengerName: 'Андрій Мельник',
      phone: '+380509876543',
      vehicleType: 'minibus_8plus1',
      vehiclePreset: 'Renault Master 8+1',
      fromCity: 'Львів',
      fromAddress: 'пл. Ринок, 14 (готель)',
      toCity: 'Краків',
      toAddress: 'ul. Pawia 5 (Galeria Krakowska)',
      departureDate: futureDateStr(1),
      departureTime: '08:00',
      passengersCount: 5,
      luggageCount: 4,
      childSeat: false,
      seatStyle: 'vip_captain',
      seatColor: 'obsidian',
      seatFeatures: ['heating', 'recline', 'usb_c'],
      comment: 'Бізнес-делегація, потрібен Wi-Fi та столик для ноутбуків.',
      estimatedPrice: 280,
      currency: 'EUR',
      status: 'assigned',
      assignedDriverId: 'user-driver-2',
      createdAt: addHoursIso(baseMorning, -10),
    },
  ];

  return {
    users,
    routes,
    trips,
    tickets,
    cancellations,
    transfers,
  };
}
