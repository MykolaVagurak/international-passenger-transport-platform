import crypto from 'crypto';
import {
  buildCoachLayout,
  buildMaster8Plus1Layout,
  buildMinivanLayout,
  buildSprinter8Plus1Layout,
} from '../db/seed';
import { getStore, saveStore } from '../db/storage';
import {
  AnalyticsOverview,
  CabinCell,
  CabinCellType,
  CabinTheme,
  Currency,
  Route,
  RouteStop,
  SeatColor,
  SeatFeature,
  SeatLayout,
  SeatPosition,
  SeatStyle,
  SegmentLoadStat,
  Ticket,
  Trip,
  TripAnalyticsItem,
  TripSearchResult,
  TripStatus,
  VehicleAmenity,
  VehicleType,
} from '../types/models';
import { HttpError } from '../utils/httpError';
import { countAvailableSeatsForTrip } from './seatAvailability.service';
import {
  clearLocksForSeat,
  getAllActiveLocks,
  intervalsOverlap,
} from './seatLock.service';

const VALID_CELL_TYPES: Set<CabinCellType> = new Set([
  'seat',
  'aisle',
  'table',
  'luggage',
  'wc',
  'door',
  'driver',
  'empty',
]);

const VALID_TRIP_STATUSES: Set<TripStatus> = new Set([
  'scheduled',
  'boarding',
  'in_transit',
  'completed',
  'cancelled',
]);

const VALID_VEHICLE_TYPES: Set<VehicleType> = new Set([
  'coach',
  'minibus_8plus1',
  'minivan',
]);

const VALID_CABIN_THEMES: Set<CabinTheme> = new Set([
  'classic',
  'vip_dark',
  'comfort_blue',
]);

const VALID_AMENITIES: Set<VehicleAmenity> = new Set([
  'wifi',
  'ac',
  'usb',
  'reclining',
  'luggage',
  'table',
]);

const VALID_SEAT_STYLES: Set<SeatStyle> = new Set([
  'standard',
  'vip_captain',
  'futuristic_3d',
  'ergo_sport',
]);

const VALID_SEAT_COLOR_PRESETS = new Set([
  'obsidian',
  'cognac',
  'ivory',
  'navy',
  'emerald',
  'burgundy',
]);

const VALID_SEAT_FEATURES: Set<SeatFeature> = new Set([
  'heating',
  'massage',
  'ventilation',
  'footrest',
  'recline',
  'usb_c',
]);

const HEX_COLOR_RE = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;

function normalizeSeatStyle(
  style: unknown,
  fallback?: SeatStyle
): SeatStyle | undefined {
  if (typeof style === 'string' && VALID_SEAT_STYLES.has(style as SeatStyle)) {
    return style as SeatStyle;
  }
  return fallback;
}

function normalizeSeatColor(
  color: unknown,
  fallback?: SeatColor
): SeatColor | undefined {
  if (typeof color === 'string') {
    const trimmed = color.trim();
    if (VALID_SEAT_COLOR_PRESETS.has(trimmed) || HEX_COLOR_RE.test(trimmed)) {
      return trimmed;
    }
  }
  return fallback;
}

function normalizeSeatFeatures(
  features: unknown,
  fallback?: SeatFeature[]
): SeatFeature[] | undefined {
  if (Array.isArray(features)) {
    return Array.from(
      new Set(
        features.filter(
          (f): f is SeatFeature =>
            typeof f === 'string' && VALID_SEAT_FEATURES.has(f as SeatFeature)
        )
      )
    );
  }
  return fallback;
}

export type VehiclePresetKey =
  | 'sprinter_8plus1'
  | 'master_8plus1'
  | 'minivan_6plus1'
  | 'coach_40plus1';

// --- Routes ---

export function listRoutes(): Route[] {
  return getStore().routes;
}

export interface CreateRouteInput {
  code: string;
  name: string;
  currency?: Currency;
  stops: Array<{
    city: string;
    country: string;
    station: string;
    offsetMinutes: number;
    priceFromStart: number;
  }>;
}

export function createRoute(input: CreateRouteInput): Route {
  const store = getStore();
  if (!input.code?.trim() || !input.name?.trim()) {
    throw new HttpError(400, 'Код та назва маршруту є обовʼязковими');
  }
  if (!Array.isArray(input.stops) || input.stops.length < 2) {
    throw new HttpError(400, 'Маршрут повинен містити щонайменше 2 зупинки');
  }

  const normalizedStops: RouteStop[] = input.stops.map((s, idx) => {
    if (!s.city?.trim() || !s.country?.trim()) {
      throw new HttpError(400, `Зупинка #${idx + 1} повинна містити місто та країну`);
    }
    if (idx > 0 && s.offsetMinutes <= input.stops[idx - 1].offsetMinutes) {
      throw new HttpError(
        400,
        `Час прибуття (offsetMinutes) на зупинці "${s.city}" має бути більшим за попередню зупинку`
      );
    }
    if (idx > 0 && s.priceFromStart < input.stops[idx - 1].priceFromStart) {
      throw new HttpError(
        400,
        `Кумулятивна ціна (priceFromStart) не може зменшуватися на зупинці "${s.city}"`
      );
    }
    return {
      index: idx,
      city: s.city.trim(),
      country: s.country.trim().toUpperCase(),
      station: s.station?.trim() || `Автовокзал ${s.city.trim()}`,
      offsetMinutes: Number(s.offsetMinutes),
      priceFromStart: Number(s.priceFromStart),
    };
  });

  const route: Route = {
    id: `route-${crypto.randomUUID().slice(0, 8)}`,
    code: input.code.trim().toUpperCase(),
    name: input.name.trim(),
    currency: input.currency === 'UAH' ? 'UAH' : 'EUR',
    stops: normalizedStops,
    active: true,
    createdAt: new Date().toISOString(),
  };

  store.routes.push(route);
  saveStore();
  return route;
}

export function updateRoute(
  routeId: string,
  patch: { name?: string; active?: boolean; stops?: RouteStop[] }
): Route {
  const store = getStore();
  const route = store.routes.find((r) => r.id === routeId);
  if (!route) {
    throw new HttpError(404, `Маршрут ${routeId} не знайдено`);
  }

  if (patch.name !== undefined && patch.name.trim()) {
    route.name = patch.name.trim();
  }
  if (patch.active !== undefined) {
    route.active = Boolean(patch.active);
  }
  if (patch.stops !== undefined) {
    if (!Array.isArray(patch.stops) || patch.stops.length < 2) {
      throw new HttpError(400, 'Маршрут повинен містити щонайменше 2 зупинки');
    }
    route.stops = patch.stops.map((s, idx) => ({
      ...s,
      index: idx,
      city: s.city.trim(),
      country: s.country.trim().toUpperCase(),
    }));
  }

  saveStore();
  return route;
}

// --- Trips ---

export function listAllCities(): string[] {
  const store = getStore();
  const cities = new Set<string>();
  for (const route of store.routes) {
    if (!route.active) continue;
    for (const stop of route.stops) {
      cities.add(stop.city);
    }
  }
  return Array.from(cities).sort((a, b) => a.localeCompare(b, 'uk'));
}

export interface SearchTripsQuery {
  fromCity?: string;
  toCity?: string;
  date?: string; // YYYY-MM-DD
  includeAll?: boolean;
}

export function searchTrips(query: SearchTripsQuery): TripSearchResult[] {
  const store = getStore();
  const fromNeedle = query.fromCity?.trim().toLowerCase();
  const toNeedle = query.toCity?.trim().toLowerCase();
  const dateFilter = query.date?.trim();

  const results: TripSearchResult[] = [];

  for (const trip of store.trips) {
    if (!query.includeAll && trip.status === 'cancelled') continue;

    const route = store.routes.find((r) => r.id === trip.routeId);
    if (!route) continue;

    let fromIndex = 0;
    let toIndex = route.stops.length - 1;

    if (fromNeedle) {
      const idx = route.stops.findIndex((s) =>
        s.city.toLowerCase().includes(fromNeedle)
      );
      if (idx === -1) continue;
      fromIndex = idx;
    }

    if (toNeedle) {
      const idx = route.stops.findIndex(
        (s, i) => i > fromIndex && s.city.toLowerCase().includes(toNeedle)
      );
      if (idx === -1) continue;
      toIndex = idx;
    }

    if (fromIndex >= toIndex) continue;

    const fromStop = route.stops[fromIndex];
    const toStop = route.stops[toIndex];

    const baseDepartureMs = new Date(trip.departureTime).getTime();
    const departureAtFromStopDate = new Date(
      baseDepartureMs + fromStop.offsetMinutes * 60_000
    );
    const arrivalAtToStopDate = new Date(
      baseDepartureMs + toStop.offsetMinutes * 60_000
    );

    if (dateFilter) {
      const isoDay = departureAtFromStopDate.toISOString().slice(0, 10);
      if (isoDay !== dateFilter) continue;
    }

    const { availableSeats, totalBookableSeats } = countAvailableSeatsForTrip(
      trip,
      route,
      fromIndex,
      toIndex,
      store.tickets
    );

    const driver = store.users.find((u) => u.id === trip.driverId) ?? null;

    results.push({
      trip,
      route,
      driver,
      fromIndex,
      toIndex,
      fromStop,
      toStop,
      departureAtFromStop: departureAtFromStopDate.toISOString(),
      arrivalAtToStop: arrivalAtToStopDate.toISOString(),
      durationMinutes: toStop.offsetMinutes - fromStop.offsetMinutes,
      segmentPrice: Math.max(0, toStop.priceFromStart - fromStop.priceFromStart),
      currency: route.currency,
      availableSeats,
      totalBookableSeats,
    });
  }

  return results.sort((a, b) =>
    a.departureAtFromStop.localeCompare(b.departureAtFromStop)
  );
}

export function getTripDetails(tripId: string): {
  trip: Trip;
  route: Route;
  driver: ReturnType<typeof getStore>['users'][number] | null;
} {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }
  const route = store.routes.find((r) => r.id === trip.routeId);
  if (!route) {
    throw new HttpError(500, `Маршрут ${trip.routeId} не знайдено`);
  }
  const driver = store.users.find((u) => u.id === trip.driverId) ?? null;
  return { trip, route, driver };
}

export interface CreateTripInput {
  routeId: string;
  driverId: string;
  vehicleType?: VehicleType;
  preset?: VehiclePresetKey;
  cabinTheme?: CabinTheme;
  amenities?: VehicleAmenity[];
  busModel: string;
  busPlate: string;
  departureTime: string;
  rows?: number;
  seatLayout?: SeatLayout;
}

function normalizeAmenities(input?: VehicleAmenity[]): VehicleAmenity[] {
  if (!Array.isArray(input)) {
    return ['wifi', 'ac', 'usb', 'luggage'];
  }
  return Array.from(new Set(input.filter((a) => VALID_AMENITIES.has(a))));
}

export function createTrip(input: CreateTripInput): Trip {
  const store = getStore();
  const route = store.routes.find((r) => r.id === input.routeId);
  if (!route) {
    throw new HttpError(404, `Маршрут ${input.routeId} не знайдено`);
  }

  const driver = store.users.find(
    (u) => u.id === input.driverId && u.role === 'driver'
  );
  if (!driver) {
    throw new HttpError(400, `Водія ${input.driverId} не знайдено`);
  }

  if (!input.busModel?.trim() || !input.busPlate?.trim()) {
    throw new HttpError(400, 'Модель та держномер транспорту є обовʼязковими');
  }
  if (!input.departureTime || Number.isNaN(Date.parse(input.departureTime))) {
    throw new HttpError(400, 'Некоректний формат часу відправлення (ISO-8601)');
  }

  let vehicleType: VehicleType =
    input.vehicleType && VALID_VEHICLE_TYPES.has(input.vehicleType)
      ? input.vehicleType
      : 'coach';

  const requestedTheme: CabinTheme =
    input.cabinTheme && VALID_CABIN_THEMES.has(input.cabinTheme)
      ? input.cabinTheme
      : input.preset === 'sprinter_8plus1'
      ? 'vip_dark'
      : input.preset === 'master_8plus1'
      ? 'comfort_blue'
      : 'classic';

  let seatLayout: SeatLayout;
  if (input.seatLayout) {
    seatLayout = validateAndNormalizeLayout(input.seatLayout, vehicleType);
  } else if (input.preset === 'sprinter_8plus1') {
    vehicleType = 'minibus_8plus1';
    seatLayout = buildSprinter8Plus1Layout(requestedTheme);
  } else if (input.preset === 'master_8plus1') {
    vehicleType = 'minibus_8plus1';
    seatLayout = buildMaster8Plus1Layout(requestedTheme);
  } else if (input.preset === 'minivan_6plus1') {
    vehicleType = 'minivan';
    seatLayout = buildMinivanLayout(requestedTheme);
  } else {
    if (vehicleType === 'minibus_8plus1') {
      seatLayout = buildSprinter8Plus1Layout(requestedTheme);
    } else if (vehicleType === 'minivan') {
      seatLayout = buildMinivanLayout(requestedTheme);
    } else {
      seatLayout = buildCoachLayout({
        rows: Math.max(4, Math.min(15, input.rows ?? 11)),
        cabinTheme: requestedTheme,
      });
    }
  }

  const trip: Trip = {
    id: `trip-${crypto.randomUUID().slice(0, 8)}`,
    routeId: route.id,
    driverId: driver.id,
    vehicleType,
    busModel: input.busModel.trim(),
    busPlate: input.busPlate.trim().toUpperCase(),
    amenities: normalizeAmenities(input.amenities),
    departureTime: new Date(input.departureTime).toISOString(),
    status: 'scheduled',
    currentStopIndex: 0,
    seatLayout,
  };

  store.trips.push(trip);
  saveStore();
  return trip;
}

export function updateTripStatus(
  tripId: string,
  patch: { status?: TripStatus; currentStopIndex?: number }
): Trip {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }
  const route = store.routes.find((r) => r.id === trip.routeId);
  if (!route) {
    throw new HttpError(500, 'Маршрут не знайдено');
  }

  if (patch.status !== undefined) {
    if (!VALID_TRIP_STATUSES.has(patch.status)) {
      throw new HttpError(400, `Некоректний статус рейсу: ${patch.status}`);
    }
    trip.status = patch.status;
  }

  if (patch.currentStopIndex !== undefined) {
    const stopIdx = Number(patch.currentStopIndex);
    if (!Number.isInteger(stopIdx) || stopIdx < 0 || stopIdx >= route.stops.length) {
      throw new HttpError(
        400,
        `currentStopIndex має бути в діапазоні 0..${route.stops.length - 1}`
      );
    }
    trip.currentStopIndex = stopIdx;
  }

  saveStore();
  return trip;
}

// --- Cabin Layout Editor & Seat Disabled Toggle (Dispatcher) ---

function validateAndNormalizeLayout(
  layout: SeatLayout,
  vehicleType: VehicleType = 'coach'
): SeatLayout {
  if (
    !layout ||
    !Number.isInteger(layout.rows) ||
    !Number.isInteger(layout.cols) ||
    layout.rows < 1 ||
    layout.rows > 20 ||
    layout.cols < 2 ||
    layout.cols > 8 ||
    !Array.isArray(layout.cells)
  ) {
    throw new HttpError(
      400,
      'Некоректна схема салону: перевірте rows (1..20), cols (2..8) та масив cells'
    );
  }

  const cabinTheme: CabinTheme =
    layout.cabinTheme && VALID_CABIN_THEMES.has(layout.cabinTheme)
      ? layout.cabinTheme
      : 'classic';

  const layoutSeatStyle: SeatStyle =
    normalizeSeatStyle(
      layout.seatStyle,
      vehicleType === 'minibus_8plus1' ? 'futuristic_3d' : 'standard'
    ) ?? 'standard';

  const layoutSeatColor: SeatColor =
    normalizeSeatColor(
      layout.seatColor,
      vehicleType === 'minibus_8plus1' ? 'cognac' : 'navy'
    ) ?? 'navy';

  const layoutSeatFeatures: SeatFeature[] =
    normalizeSeatFeatures(layout.seatFeatures, ['recline', 'usb_c']) ?? [
      'recline',
      'usb_c',
    ];

  const coordSet = new Set<string>();
  const seatNumbers = new Set<number>();

  const normalizedCells: CabinCell[] = layout.cells.map((cell) => {
    if (
      !Number.isInteger(cell.row) ||
      !Number.isInteger(cell.col) ||
      cell.row < 1 ||
      cell.row > layout.rows ||
      cell.col < 1 ||
      cell.col > layout.cols
    ) {
      throw new HttpError(
        400,
        `Клітинка (${cell.row}, ${cell.col}) виходить за межі сітки ${layout.rows}x${layout.cols}`
      );
    }

    const coordKey = `${cell.row}:${cell.col}`;
    if (coordSet.has(coordKey)) {
      throw new HttpError(400, `Дублювання клітинки у координатах (${cell.row}, ${cell.col})`);
    }
    coordSet.add(coordKey);

    if (!VALID_CELL_TYPES.has(cell.type)) {
      throw new HttpError(400, `Непідтримуваний тип клітинки салону: "${cell.type}"`);
    }

    if (cell.type === 'seat') {
      if (!Number.isInteger(cell.seatNumber) || (cell.seatNumber ?? 0) <= 0) {
        throw new HttpError(
          400,
          `Клітинка типу "seat" (${cell.row}, ${cell.col}) повинна мати додатний seatNumber`
        );
      }
      if (seatNumbers.has(cell.seatNumber!)) {
        throw new HttpError(400, `Дублювання номера крісла №${cell.seatNumber}`);
      }
      seatNumbers.add(cell.seatNumber!);

      const inferredPosition: SeatPosition =
        cell.position ?? (cell.col === 1 || cell.col === layout.cols ? 'window' : 'aisle');

      const seatStyleOverride = normalizeSeatStyle(cell.seatStyle);
      const seatColorOverride = normalizeSeatColor(cell.seatColor);
      const seatFeaturesOverride = normalizeSeatFeatures(cell.seatFeatures);

      return {
        row: cell.row,
        col: cell.col,
        type: 'seat',
        seatNumber: cell.seatNumber,
        position: inferredPosition,
        extraLegroom: Boolean(cell.extraLegroom),
        disabled: Boolean(cell.disabled),
        disabledReason: cell.disabled ? cell.disabledReason?.trim() || 'Несправне крісло' : undefined,
        ...(seatStyleOverride ? { seatStyle: seatStyleOverride } : {}),
        ...(seatColorOverride ? { seatColor: seatColorOverride } : {}),
        ...(seatFeaturesOverride !== undefined ? { seatFeatures: seatFeaturesOverride } : {}),
      };
    }

    return {
      row: cell.row,
      col: cell.col,
      type: cell.type,
      label: cell.label?.trim() || defaultLabelForCellType(cell.type),
    };
  });

  if (vehicleType === 'minibus_8plus1' && seatNumbers.size > 8) {
    throw new HttpError(
      400,
      `Для мікроавтобуса формату 8+1 дозволено максимум 8 пасажирських крісел (+ 1 водій). Зараз на схемі: ${seatNumbers.size}.`
    );
  }

  return {
    rows: layout.rows,
    cols: layout.cols,
    cabinTheme,
    seatStyle: layoutSeatStyle,
    seatColor: layoutSeatColor,
    seatFeatures: layoutSeatFeatures,
    cells: normalizedCells.sort((a, b) => a.row - b.row || a.col - b.col),
  };
}

function defaultLabelForCellType(type: CabinCellType): string | undefined {
  switch (type) {
    case 'aisle':
      return 'Прохід';
    case 'table':
      return 'Столик';
    case 'luggage':
      return 'Багаж';
    case 'wc':
      return 'WC';
    case 'door':
      return 'Вхід';
    case 'driver':
      return 'Водій';
    default:
      return undefined;
  }
}

/**
 * Dispatcher endpoint: replaces/edits full cabin layout for a trip.
 * Protects seats that currently have active (confirmed/boarded) tickets from being deleted or disabled.
 */
export function updateTripLayout(
  tripId: string,
  newLayout: SeatLayout,
  options?: {
    vehicleType?: VehicleType;
    amenities?: VehicleAmenity[];
  }
): Trip {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }

  const nextVehicleType: VehicleType =
    options?.vehicleType && VALID_VEHICLE_TYPES.has(options.vehicleType)
      ? options.vehicleType
      : trip.vehicleType ?? 'coach';

  const normalized = validateAndNormalizeLayout(newLayout, nextVehicleType);

  // Check if any seat with active tickets was removed or disabled
  const activeTickets = store.tickets.filter(
    (t) =>
      t.tripId === tripId &&
      (t.status === 'confirmed' || t.status === 'boarded')
  );

  const newSeatsByNumber = new Map<number, CabinCell>();
  for (const cell of normalized.cells) {
    if (cell.type === 'seat' && cell.seatNumber !== undefined) {
      newSeatsByNumber.set(cell.seatNumber, cell);
    }
  }

  const conflicts: Array<{ seatNumber: number; bookingCode: string; reason: string }> = [];
  for (const ticket of activeTickets) {
    const seatInNew = newSeatsByNumber.get(ticket.seatNumber);
    if (!seatInNew) {
      conflicts.push({
        seatNumber: ticket.seatNumber,
        bookingCode: ticket.bookingCode,
        reason: 'Крісло видалено зі схеми',
      });
    } else if (seatInNew.disabled) {
      conflicts.push({
        seatNumber: ticket.seatNumber,
        bookingCode: ticket.bookingCode,
        reason: 'Крісло позначено як несправне (disabled)',
      });
    }
  }

  if (conflicts.length > 0) {
    throw new HttpError(
      409,
      'Неможливо зберегти схему: на змінених/вимкнених кріслах є активні квитки. Спочатку скасуйте їх.',
      { conflicts }
    );
  }

  // Clear in-memory locks for seats that became disabled or were removed
  for (const oldCell of trip.seatLayout.cells) {
    if (oldCell.type !== 'seat' || oldCell.seatNumber === undefined) continue;
    const newCell = newSeatsByNumber.get(oldCell.seatNumber);
    if (!newCell || newCell.disabled) {
      clearLocksForSeat(tripId, oldCell.seatNumber);
    }
  }

  trip.vehicleType = nextVehicleType;
  if (options?.amenities !== undefined) {
    trip.amenities = normalizeAmenities(options.amenities);
  }
  trip.seatLayout = normalized;
  saveStore();
  return trip;
}

/**
 * Dispatcher endpoint: updates status/properties of a single seat (e.g. toggle disabled / malfunctioning).
 */
export function updateTripSeat(
  tripId: string,
  seatNumber: number,
  patch: {
    disabled?: boolean;
    disabledReason?: string;
    extraLegroom?: boolean;
    position?: SeatPosition;
    seatStyle?: SeatStyle | null;
    seatColor?: SeatColor | null;
    seatFeatures?: SeatFeature[] | null;
  }
): CabinCell {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }

  const cell = trip.seatLayout.cells.find(
    (c) => c.type === 'seat' && c.seatNumber === seatNumber
  );
  if (!cell) {
    throw new HttpError(404, `Крісло №${seatNumber} не знайдено на рейсі ${tripId}`);
  }

  if (patch.disabled === true) {
    const activeSeatTickets = store.tickets.filter(
      (t) =>
        t.tripId === tripId &&
        t.seatNumber === seatNumber &&
        (t.status === 'confirmed' || t.status === 'boarded')
    );
    if (activeSeatTickets.length > 0) {
      throw new HttpError(
        409,
        `Неможливо вимкнути крісло №${seatNumber}: на ньому є ${activeSeatTickets.length} активн. квиток(ів) (${activeSeatTickets
          .map((t) => t.bookingCode)
          .join(', ')}).`,
        { conflictingBookings: activeSeatTickets.map((t) => t.bookingCode) }
      );
    }

    cell.disabled = true;
    cell.disabledReason = patch.disabledReason?.trim() || 'Несправне крісло';
    clearLocksForSeat(tripId, seatNumber);
  } else if (patch.disabled === false) {
    cell.disabled = false;
    cell.disabledReason = undefined;
  } else if (patch.disabledReason !== undefined && cell.disabled) {
    cell.disabledReason = patch.disabledReason.trim();
  }

  if (patch.extraLegroom !== undefined) {
    cell.extraLegroom = Boolean(patch.extraLegroom);
  }

  if (patch.position === 'window' || patch.position === 'aisle') {
    cell.position = patch.position;
  }

  if (patch.seatStyle === null) {
    cell.seatStyle = undefined;
  } else if (patch.seatStyle !== undefined) {
    const valid = normalizeSeatStyle(patch.seatStyle);
    if (!valid) {
      throw new HttpError(400, `Некоректний стиль крісла: ${patch.seatStyle}`);
    }
    cell.seatStyle = valid;
  }

  if (patch.seatColor === null) {
    cell.seatColor = undefined;
  } else if (patch.seatColor !== undefined) {
    const valid = normalizeSeatColor(patch.seatColor);
    if (!valid) {
      throw new HttpError(400, `Некоректний колір оббивки: ${patch.seatColor}`);
    }
    cell.seatColor = valid;
  }

  if (patch.seatFeatures === null) {
    cell.seatFeatures = undefined;
  } else if (patch.seatFeatures !== undefined) {
    cell.seatFeatures = normalizeSeatFeatures(patch.seatFeatures, []) ?? [];
  }

  saveStore();
  return cell;
}

// --- Driver Boarding Manifest ---

export interface DriverSeatCell extends CabinCell {
  boardingState?: 'empty' | 'boarding_here' | 'boarded' | 'alighting_here' | 'upcoming' | 'disabled';
  activeTicket?: Ticket;
  alightingTicket?: Ticket;
}

export function getBoardingManifest(tripId: string, requestedStopIndex?: number) {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }
  const route = store.routes.find((r) => r.id === trip.routeId);
  if (!route) {
    throw new HttpError(500, 'Маршрут не знайдено');
  }

  const stopIndex =
    requestedStopIndex !== undefined ? requestedStopIndex : trip.currentStopIndex;

  if (!Number.isInteger(stopIndex) || stopIndex < 0 || stopIndex >= route.stops.length) {
    throw new HttpError(
      400,
      `Некоректний індекс зупинки: ${stopIndex}. Допустимо 0..${route.stops.length - 1}`
    );
  }

  const activeTickets = store.tickets.filter(
    (t) =>
      t.tripId === tripId &&
      (t.status === 'confirmed' || t.status === 'boarded')
  );

  const boardingNow = activeTickets
    .filter((t) => t.fromIndex === stopIndex)
    .sort((a, b) => a.seatNumber - b.seatNumber);

  const alightingNow = activeTickets
    .filter((t) => t.toIndex === stopIndex)
    .sort((a, b) => a.seatNumber - b.seatNumber);

  const onboardTransit = activeTickets
    .filter((t) => t.fromIndex < stopIndex && t.toIndex > stopIndex)
    .sort((a, b) => a.seatNumber - b.seatNumber);

  const upcoming = activeTickets
    .filter((t) => t.fromIndex > stopIndex)
    .sort((a, b) => a.fromIndex - b.fromIndex || a.seatNumber - b.seatNumber);

  const seatCells: DriverSeatCell[] = trip.seatLayout.cells.map((cell) => {
    if (cell.type !== 'seat' || cell.seatNumber === undefined) {
      return { ...cell };
    }
    if (cell.disabled) {
      return { ...cell, boardingState: 'disabled' };
    }

    const boardingTicket = boardingNow.find((t) => t.seatNumber === cell.seatNumber);
    const transitTicket = onboardTransit.find((t) => t.seatNumber === cell.seatNumber);
    const alightingTicket = alightingNow.find((t) => t.seatNumber === cell.seatNumber);
    const futureTicket = upcoming.find((t) => t.seatNumber === cell.seatNumber);

    if (boardingTicket) {
      return {
        ...cell,
        boardingState: boardingTicket.status === 'boarded' ? 'boarded' : 'boarding_here',
        activeTicket: boardingTicket,
        alightingTicket,
      };
    }

    if (transitTicket) {
      return {
        ...cell,
        boardingState: 'boarded',
        activeTicket: transitTicket,
      };
    }

    if (alightingTicket) {
      return {
        ...cell,
        boardingState: 'alighting_here',
        alightingTicket,
      };
    }

    if (futureTicket) {
      return {
        ...cell,
        boardingState: 'upcoming',
        activeTicket: futureTicket,
      };
    }

    return {
      ...cell,
      boardingState: 'empty',
    };
  });

  return {
    trip,
    route,
    stopIndex,
    currentStop: route.stops[stopIndex],
    counts: {
      boardingNowTotal: boardingNow.length,
      boardingNowCheckedIn: boardingNow.filter((t) => t.status === 'boarded').length,
      alightingNow: alightingNow.length,
      onboardTransit: onboardTransit.length,
      upcoming: upcoming.length,
    },
    boardingNow,
    alightingNow,
    onboardTransit,
    upcoming,
    cabin: {
      rows: trip.seatLayout.rows,
      cols: trip.seatLayout.cols,
      cabinTheme: trip.seatLayout.cabinTheme ?? 'classic',
      seatStyle:
        trip.seatLayout.seatStyle ??
        (trip.vehicleType === 'minibus_8plus1' ? 'futuristic_3d' : 'standard'),
      seatColor:
        trip.seatLayout.seatColor ??
        (trip.vehicleType === 'minibus_8plus1' ? 'cognac' : 'navy'),
      seatFeatures: trip.seatLayout.seatFeatures ?? ['recline', 'usb_c'],
      cells: seatCells,
    },
  };
}

// --- Dispatcher Analytics ---

export function getAnalyticsOverview(): AnalyticsOverview {
  const store = getStore();
  const activeLocks = getAllActiveLocks();

  let activeTicketsCount = 0;
  let boardedTicketsCount = 0;
  let cancelledTicketsCount = 0;
  let totalRevenueEur = 0;
  let totalDistinctOccupiedSeats = 0;
  let totalPreservedFullRouteSeats = 0;
  let loadFactorSum = 0;

  const tripStats: TripAnalyticsItem[] = [];

  for (const trip of store.trips) {
    const route = store.routes.find((r) => r.id === trip.routeId);
    if (!route) continue;

    const tripTickets = store.tickets.filter((t) => t.tripId === trip.id);
    const activeTripTickets = tripTickets.filter(
      (t) => t.status === 'confirmed' || t.status === 'boarded'
    );
    const boardedCount = activeTripTickets.filter((t) => t.status === 'boarded').length;
    const cancelledCount = tripTickets.filter((t) => t.status === 'cancelled').length;

    activeTicketsCount += activeTripTickets.length;
    boardedTicketsCount += boardedCount;
    cancelledTicketsCount += cancelledCount;

    const tripRevenue = activeTripTickets.reduce((sum, t) => sum + t.price, 0);
    totalRevenueEur += tripRevenue;

    const seatCells = trip.seatLayout.cells.filter((c) => c.type === 'seat');
    const disabledSeats = seatCells.filter((c) => c.disabled).length;
    const bookableSeats = seatCells.length - disabledSeats;

    const distinctOccupiedSeatSet = new Set(activeTripTickets.map((t) => t.seatNumber));
    const distinctOccupiedSeats = distinctOccupiedSeatSet.size;
    totalDistinctOccupiedSeats += distinctOccupiedSeats;

    const preservedFullRouteSeats = Math.max(0, bookableSeats - distinctOccupiedSeats);
    totalPreservedFullRouteSeats += preservedFullRouteSeats;

    const seatReuseRatio =
      distinctOccupiedSeats > 0
        ? Math.round((activeTripTickets.length / distinctOccupiedSeats) * 100) / 100
        : 0;

    // Elementary segment occupancy [k, k+1)
    const segments: SegmentLoadStat[] = [];
    let tripLoadSum = 0;
    for (let k = 0; k < route.stops.length - 1; k++) {
      const occupiedOnLeg = activeTripTickets.filter((t) =>
        intervalsOverlap(t.fromIndex, t.toIndex, k, k + 1)
      ).length;
      const lf =
        bookableSeats > 0
          ? Math.round((occupiedOnLeg / bookableSeats) * 1000) / 10
          : 0;
      tripLoadSum += lf;
      segments.push({
        fromIndex: k,
        toIndex: k + 1,
        fromCity: route.stops[k].city,
        toCity: route.stops[k + 1].city,
        occupiedSeats: occupiedOnLeg,
        bookableSeats,
        loadFactor: lf,
      });
    }

    const averageLoadFactor =
      segments.length > 0
        ? Math.round((tripLoadSum / segments.length) * 10) / 10
        : 0;
    loadFactorSum += averageLoadFactor;

    tripStats.push({
      tripId: trip.id,
      routeName: route.name,
      routeCode: route.code,
      vehicleType: trip.vehicleType ?? 'coach',
      departureTime: trip.departureTime,
      status: trip.status,
      activeTickets: activeTripTickets.length,
      distinctOccupiedSeats,
      bookableSeats,
      disabledSeats,
      seatReuseRatio,
      averageLoadFactor,
      preservedFullRouteSeats,
      revenue: tripRevenue,
      currency: route.currency,
      segments,
    });
  }

  return {
    totalTrips: store.trips.length,
    activeTicketsCount,
    boardedTicketsCount,
    cancelledTicketsCount,
    activeLocksCount: activeLocks.length,
    totalTransfersCount: store.transfers.length,
    pendingTransfersCount: store.transfers.filter((t) => t.status === 'pending').length,
    totalRevenueEur,
    averageLoadFactor:
      tripStats.length > 0
        ? Math.round((loadFactorSum / tripStats.length) * 10) / 10
        : 0,
    overallSeatReuseRatio:
      totalDistinctOccupiedSeats > 0
        ? Math.round((activeTicketsCount / totalDistinctOccupiedSeats) * 100) / 100
        : 0,
    totalPreservedFullRouteSeats,
    trips: tripStats,
  };
}
