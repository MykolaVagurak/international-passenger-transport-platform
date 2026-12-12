export type UserRole = 'passenger' | 'dispatcher' | 'driver';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: UserRole;
}

export type Currency = 'EUR' | 'UAH';

export type VehicleType = 'coach' | 'minibus_8plus1' | 'minivan';

export type VehicleAmenity =
  | 'wifi'
  | 'ac'
  | 'usb'
  | 'reclining'
  | 'luggage'
  | 'table';

export type CabinTheme = 'classic' | 'vip_dark' | 'comfort_blue';

export type SeatStyle =
  | 'standard'
  | 'vip_captain'
  | 'futuristic_3d'
  | 'ergo_sport';

export type SeatColorPreset =
  | 'obsidian'
  | 'cognac'
  | 'ivory'
  | 'navy'
  | 'emerald'
  | 'burgundy';

export type SeatColor = SeatColorPreset | string;

export type SeatFeature =
  | 'heating'
  | 'massage'
  | 'ventilation'
  | 'footrest'
  | 'recline'
  | 'usb_c';

export type VehiclePresetKey =
  | 'sprinter_8plus1'
  | 'master_8plus1'
  | 'minivan_6plus1'
  | 'coach_40plus1';

export interface RouteStop {
  index: number;
  city: string;
  country: string;
  station: string;
  offsetMinutes: number;
  priceFromStart: number;
}

export interface Route {
  id: string;
  code: string;
  name: string;
  currency: Currency;
  stops: RouteStop[];
  active: boolean;
  createdAt: string;
}

export type CabinCellType =
  | 'seat'
  | 'aisle'
  | 'table'
  | 'luggage'
  | 'wc'
  | 'door'
  | 'driver'
  | 'empty';

export type SeatPosition = 'window' | 'aisle';

export interface CabinCell {
  row: number;
  col: number;
  type: CabinCellType;
  seatNumber?: number;
  label?: string;
  position?: SeatPosition;
  extraLegroom?: boolean;
  disabled?: boolean;
  disabledReason?: string;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
}

export interface SeatLayout {
  rows: number;
  cols: number;
  cabinTheme?: CabinTheme;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  cells: CabinCell[];
}

export type TripStatus =
  | 'scheduled'
  | 'boarding'
  | 'in_transit'
  | 'completed'
  | 'cancelled';

export interface Trip {
  id: string;
  routeId: string;
  driverId: string;
  vehicleType: VehicleType;
  busModel: string;
  busPlate: string;
  amenities: VehicleAmenity[];
  departureTime: string;
  status: TripStatus;
  currentStopIndex: number;
  seatLayout: SeatLayout;
}

export interface SeatLock {
  id: string;
  tripId: string;
  seatNumber: number;
  userId: string;
  fromIndex: number;
  toIndex: number;
  createdAt: number;
  expiresAt: number;
  remainingSeconds?: number;
}

export type TicketStatus = 'confirmed' | 'boarded' | 'completed' | 'cancelled';

export interface Ticket {
  id: string;
  bookingCode: string;
  tripId: string;
  userId: string;
  passengerName: string;
  passengerDocument: string;
  seatNumber: number;
  fromIndex: number;
  toIndex: number;
  fromCity: string;
  toCity: string;
  price: number;
  currency: Currency;
  status: TicketStatus;
  createdAt: string;
  boardedAt?: string;
  cancelledAt?: string;
  routeName?: string;
  routeCode?: string;
  departureAtFromStop?: string;
  arrivalAtToStop?: string;
  busModel?: string;
  busPlate?: string;
  tripStatus?: TripStatus;
}

export interface CancellationLog {
  id: string;
  ticketId: string;
  bookingCode: string;
  tripId: string;
  userId: string;
  cancelledByUserId: string;
  cancelledByRole: 'passenger' | 'dispatcher';
  seatNumber: number;
  fromIndex: number;
  toIndex: number;
  reason: string;
  refundAmount: number;
  currency: Currency;
  cancelledAt: string;
  routeName?: string;
  fromCity?: string;
  toCity?: string;
  passengerName?: string;
}

export type TransferStatus =
  | 'pending'
  | 'confirmed'
  | 'assigned'
  | 'completed'
  | 'cancelled';

export interface TransferRequest {
  id: string;
  code: string;
  userId: string;
  passengerName: string;
  phone: string;
  vehicleType: VehicleType;
  vehiclePreset: string;
  fromCity: string;
  fromAddress: string;
  toCity: string;
  toAddress: string;
  departureDate: string;
  departureTime: string;
  passengersCount: number;
  luggageCount: number;
  childSeat: boolean;
  seatStyle?: SeatStyle;
  seatColor?: SeatColor;
  seatFeatures?: SeatFeature[];
  comment: string;
  estimatedPrice: number;
  currency: Currency;
  status: TransferStatus;
  assignedDriverId?: string;
  assignedDriverName?: string;
  assignedDriverPhone?: string;
  createdAt: string;
}

export type SeatAvailabilityStatus =
  | 'available'
  | 'locked_by_me'
  | 'locked_by_other'
  | 'occupied'
  | 'disabled';

export type SeatPreference = 'window' | 'aisle' | 'extraLegroom';

export interface SeatSegmentInterval {
  fromIndex: number;
  toIndex: number;
  fromCity: string;
  toCity: string;
  type: 'ticket' | 'lock';
  bookingCode?: string;
  passengerName?: string;
  status?: TicketStatus;
  userId?: string;
  expiresAt?: number;
}

export interface EnrichedCabinCell extends CabinCell {
  availability?: SeatAvailabilityStatus;
  lockId?: string;
  lockExpiresAt?: number;
  occupiedIntervals?: SeatSegmentInterval[];
  isPartiallyBookedElsewhere?: boolean;
  optimizationScore?: number;
  optimizationReasons?: string[];
  isRecommended?: boolean;
}

export interface RecommendedSeat {
  seatNumber: number;
  score: number;
  position?: SeatPosition;
  extraLegroom?: boolean;
  reasons: string[];
}

export interface TripSeatMapResponse {
  tripId: string;
  routeId: string;
  vehicleType: VehicleType;
  amenities: VehicleAmenity[];
  fromIndex: number;
  toIndex: number;
  fromStop: RouteStop;
  toStop: RouteStop;
  segmentPrice: number;
  currency: Currency;
  layout: {
    rows: number;
    cols: number;
    cabinTheme: CabinTheme;
    seatStyle?: SeatStyle;
    seatColor?: SeatColor;
    seatFeatures?: SeatFeature[];
    cells: EnrichedCabinCell[];
  };
  summary: {
    totalSeats: number;
    bookableSeats: number;
    availableCount: number;
    occupiedCount: number;
    lockedCount: number;
    disabledCount: number;
    preservedFullRouteSeats: number;
  };
  recommendedSeats: RecommendedSeat[];
}

export interface TripSearchResult {
  trip: Trip;
  route: Route;
  driver: User | null;
  fromIndex: number;
  toIndex: number;
  fromStop: RouteStop;
  toStop: RouteStop;
  departureAtFromStop: string;
  arrivalAtToStop: string;
  durationMinutes: number;
  segmentPrice: number;
  currency: Currency;
  availableSeats: number;
  totalBookableSeats: number;
}

export interface DriverSeatCell extends CabinCell {
  boardingState?:
    | 'empty'
    | 'boarding_here'
    | 'boarded'
    | 'alighting_here'
    | 'upcoming'
    | 'disabled';
  activeTicket?: Ticket;
  alightingTicket?: Ticket;
}

export interface BoardingManifestResponse {
  trip: Trip;
  route: Route;
  stopIndex: number;
  currentStop: RouteStop;
  counts: {
    boardingNowTotal: number;
    boardingNowCheckedIn: number;
    alightingNow: number;
    onboardTransit: number;
    upcoming: number;
  };
  boardingNow: Ticket[];
  alightingNow: Ticket[];
  onboardTransit: Ticket[];
  upcoming: Ticket[];
  cabin: {
    rows: number;
    cols: number;
    cabinTheme?: CabinTheme;
    seatStyle?: SeatStyle;
    seatColor?: SeatColor;
    seatFeatures?: SeatFeature[];
    cells: DriverSeatCell[];
  };
}

export interface SegmentLoadStat {
  fromIndex: number;
  toIndex: number;
  fromCity: string;
  toCity: string;
  occupiedSeats: number;
  bookableSeats: number;
  loadFactor: number;
}

export interface TripAnalyticsItem {
  tripId: string;
  routeName: string;
  routeCode: string;
  vehicleType: VehicleType;
  departureTime: string;
  status: TripStatus;
  activeTickets: number;
  distinctOccupiedSeats: number;
  bookableSeats: number;
  disabledSeats: number;
  seatReuseRatio: number;
  averageLoadFactor: number;
  preservedFullRouteSeats: number;
  revenue: number;
  currency: Currency;
  segments: SegmentLoadStat[];
}

export interface AnalyticsOverview {
  totalTrips: number;
  activeTicketsCount: number;
  boardedTicketsCount: number;
  cancelledTicketsCount: number;
  activeLocksCount: number;
  totalTransfersCount: number;
  pendingTransfersCount: number;
  totalRevenueEur: number;
  averageLoadFactor: number;
  overallSeatReuseRatio: number;
  totalPreservedFullRouteSeats: number;
  trips: TripAnalyticsItem[];
}
