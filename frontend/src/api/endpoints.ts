import {
  AnalyticsOverview,
  BoardingManifestResponse,
  CabinCell,
  CabinTheme,
  CancellationLog,
  Route,
  SeatColor,
  SeatFeature,
  SeatLayout,
  SeatLock,
  SeatPreference,
  SeatStyle,
  Ticket,
  TransferRequest,
  TransferStatus,
  Trip,
  TripSearchResult,
  TripSeatMapResponse,
  TripStatus,
  User,
  VehicleAmenity,
  VehiclePresetKey,
  VehicleType,
} from '../types';
import { apiRequest } from './client';

export const api = {
  // Users & metadata
  getUsers: () => apiRequest<{ users: User[] }>('/users'),
  getCities: () => apiRequest<{ cities: string[] }>('/cities'),

  // Routes
  getRoutes: () => apiRequest<{ routes: Route[] }>('/routes'),

  createRoute: (payload: {
    code: string;
    name: string;
    currency: 'EUR' | 'UAH';
    stops: Array<{
      city: string;
      country: string;
      station: string;
      offsetMinutes: number;
      priceFromStart: number;
    }>;
  }) =>
    apiRequest<{ route: Route }>('/routes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateRoute: (
    routeId: string,
    payload: { name?: string; active?: boolean }
  ) =>
    apiRequest<{ route: Route }>(`/routes/${routeId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  createTrip: (payload: {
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
  }) =>
    apiRequest<{ trip: Trip }>('/trips', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // Trips & Seat Maps
  searchTrips: (params: {
    fromCity?: string;
    toCity?: string;
    date?: string;
    includeAll?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params.fromCity) qs.set('fromCity', params.fromCity);
    if (params.toCity) qs.set('toCity', params.toCity);
    if (params.date) qs.set('date', params.date);
    if (params.includeAll) qs.set('includeAll', 'true');
    const query = qs.toString();
    return apiRequest<{ trips: TripSearchResult[] }>(
      `/trips${query ? `?${query}` : ''}`
    );
  },

  getTripDetails: (tripId: string) =>
    apiRequest<{ trip: Trip; route: Route; driver: User | null }>(
      `/trips/${tripId}`
    ),

  getTripSeats: (
    tripId: string,
    fromIndex: number,
    toIndex: number,
    preference?: SeatPreference
  ) => {
    const qs = new URLSearchParams({
      fromIndex: String(fromIndex),
      toIndex: String(toIndex),
    });
    if (preference) qs.set('preference', preference);
    return apiRequest<TripSeatMapResponse>(
      `/trips/${tripId}/seats?${qs.toString()}`
    );
  },

  updateTripStatus: (
    tripId: string,
    payload: { status?: TripStatus; currentStopIndex?: number }
  ) =>
    apiRequest<{ trip: Trip }>(`/trips/${tripId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateTripSeat: (
    tripId: string,
    seatNumber: number,
    payload: {
      disabled?: boolean;
      disabledReason?: string;
      extraLegroom?: boolean;
      seatStyle?: SeatStyle | null;
      seatColor?: SeatColor | null;
      seatFeatures?: SeatFeature[] | null;
    }
  ) =>
    apiRequest<{ seat: CabinCell }>(`/trips/${tripId}/seats/${seatNumber}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  updateTripLayout: (
    tripId: string,
    seatLayout: SeatLayout,
    extras?: { vehicleType?: VehicleType; amenities?: VehicleAmenity[] }
  ) =>
    apiRequest<{ trip: Trip }>(`/trips/${tripId}/layout`, {
      method: 'PUT',
      body: JSON.stringify({ seatLayout, ...extras }),
    }),

  getBoardingManifest: (tripId: string, stopIndex?: number) => {
    const qs =
      stopIndex !== undefined ? `?stopIndex=${encodeURIComponent(stopIndex)}` : '';
    return apiRequest<BoardingManifestResponse>(
      `/trips/${tripId}/manifest${qs}`
    );
  },

  // Seat Locks (10-min TTL)
  acquireLock: (payload: {
    tripId: string;
    seatNumber: number;
    fromIndex: number;
    toIndex: number;
  }) =>
    apiRequest<{ lock: SeatLock }>('/locks', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyLocks: (tripId?: string) =>
    apiRequest<{ locks: SeatLock[] }>(
      `/locks/my${tripId ? `?tripId=${encodeURIComponent(tripId)}` : ''}`
    ),

  releaseLock: (lockId: string) =>
    apiRequest<{ released: SeatLock }>(`/locks/${lockId}`, {
      method: 'DELETE',
    }),

  // Tickets & Boarding
  createTicket: (payload: {
    lockId?: string;
    tripId?: string;
    seatNumber?: number;
    fromIndex?: number;
    toIndex?: number;
    passengerName: string;
    passengerDocument: string;
  }) =>
    apiRequest<{ ticket: Ticket }>('/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyTickets: () => apiRequest<{ tickets: Ticket[] }>('/tickets/my'),

  cancelTicket: (ticketId: string, reason: string) =>
    apiRequest<{ ticket: Ticket; cancellationLog: CancellationLog }>(
      `/tickets/${ticketId}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    ),

  checkInTicket: (ticketId: string) =>
    apiRequest<{ ticket: Ticket }>(`/tickets/${ticketId}/checkin`, {
      method: 'PATCH',
    }),

  checkInByCode: (bookingCode: string, tripId?: string) =>
    apiRequest<{ ticket: Ticket; alreadyBoarded: boolean }>(
      '/tickets/checkin-by-code',
      {
        method: 'POST',
        body: JSON.stringify({ bookingCode, tripId }),
      }
    ),

  // Transfers (Individual Door-to-Door Charter)
  createTransfer: (payload: {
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
    comment?: string;
  }) =>
    apiRequest<{ transfer: TransferRequest }>('/transfers', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyTransfers: () =>
    apiRequest<{ transfers: TransferRequest[] }>('/transfers/my'),

  getAllTransfers: (status?: TransferStatus) =>
    apiRequest<{ transfers: TransferRequest[] }>(
      `/transfers${status ? `?status=${encodeURIComponent(status)}` : ''}`
    ),

  updateTransferStatus: (
    transferId: string,
    payload: {
      status?: TransferStatus;
      assignedDriverId?: string | null;
      estimatedPrice?: number;
    }
  ) =>
    apiRequest<{ transfer: TransferRequest }>(`/transfers/${transferId}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Analytics & Logs (Dispatcher)
  getAnalyticsOverview: () =>
    apiRequest<AnalyticsOverview>('/analytics/overview'),

  getCancellations: (tripId?: string) =>
    apiRequest<{ cancellations: CancellationLog[] }>(
      `/cancellations${tripId ? `?tripId=${encodeURIComponent(tripId)}` : ''}`
    ),

  resetDemoData: () =>
    apiRequest<{ message: string }>('/admin/reset', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
