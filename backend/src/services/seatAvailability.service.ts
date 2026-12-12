import { getStore } from '../db/storage';
import {
  CabinCell,
  EnrichedCabinCell,
  RecommendedSeat,
  Route,
  SeatAvailabilityStatus,
  SeatLock,
  SeatPreference,
  SeatSegmentInterval,
  Ticket,
  Trip,
  TripSeatMapResponse,
} from '../types/models';
import { HttpError } from '../utils/httpError';
import { getActiveLocksForTrip, intervalsOverlap } from './seatLock.service';

interface SimpleInterval {
  fromIndex: number;
  toIndex: number;
}

function getActiveTicketsForTrip(tripId: string, tickets: Ticket[]): Ticket[] {
  return tickets.filter(
    (t) =>
      t.tripId === tripId &&
      (t.status === 'confirmed' || t.status === 'boarded')
  );
}

/**
 * Evaluates a single seat cell's availability on [reqFrom, reqTo).
 */
export function evaluateSeatCell(
  cell: CabinCell,
  reqFrom: number,
  reqTo: number,
  userId: string | undefined,
  route: Route,
  seatTickets: Ticket[],
  seatLocks: SeatLock[]
): {
  availability: SeatAvailabilityStatus;
  lockId?: string;
  lockExpiresAt?: number;
  occupiedIntervals: SeatSegmentInterval[];
  isPartiallyBookedElsewhere: boolean;
} {
  const occupiedIntervals: SeatSegmentInterval[] = [
    ...seatTickets.map<SeatSegmentInterval>((t) => ({
      fromIndex: t.fromIndex,
      toIndex: t.toIndex,
      fromCity: t.fromCity,
      toCity: t.toCity,
      type: 'ticket',
      bookingCode: t.bookingCode,
      passengerName: t.passengerName,
      status: t.status,
      userId: t.userId,
    })),
    ...seatLocks.map<SeatSegmentInterval>((l) => ({
      fromIndex: l.fromIndex,
      toIndex: l.toIndex,
      fromCity: route.stops[l.fromIndex]?.city ?? `#${l.fromIndex}`,
      toCity: route.stops[l.toIndex]?.city ?? `#${l.toIndex}`,
      type: 'lock',
      userId: l.userId,
      expiresAt: l.expiresAt,
    })),
  ].sort((a, b) => a.fromIndex - b.fromIndex);

  if (cell.disabled) {
    return {
      availability: 'disabled',
      occupiedIntervals,
      isPartiallyBookedElsewhere: occupiedIntervals.length > 0,
    };
  }

  // 1. Overlapping confirmed/boarded ticket?
  const conflictingTicket = seatTickets.find((t) =>
    intervalsOverlap(t.fromIndex, t.toIndex, reqFrom, reqTo)
  );
  if (conflictingTicket) {
    return {
      availability: 'occupied',
      occupiedIntervals,
      isPartiallyBookedElsewhere: occupiedIntervals.length > 1,
    };
  }

  // 2. Overlapping active in-memory lock?
  const conflictingLock = seatLocks.find((l) =>
    intervalsOverlap(l.fromIndex, l.toIndex, reqFrom, reqTo)
  );
  if (conflictingLock) {
    const isMine = Boolean(userId && conflictingLock.userId === userId);
    return {
      availability: isMine ? 'locked_by_me' : 'locked_by_other',
      lockId: conflictingLock.id,
      lockExpiresAt: conflictingLock.expiresAt,
      occupiedIntervals,
      isPartiallyBookedElsewhere: seatTickets.length > 0,
    };
  }

  // 3. Seat is available on [reqFrom, reqTo)
  return {
    availability: 'available',
    occupiedIntervals,
    isPartiallyBookedElsewhere: occupiedIntervals.length > 0,
  };
}

/**
 * Best-Fit / Anti-Fragmentation Seat Optimization Algorithm.
 *
 * Scores an available seat for interval [reqFrom, reqTo) on a route with `totalSegments` elementary legs:
 * 1. Exact adjacency (+40 per side): stitches booking cleanly right after/before existing reservation.
 * 2. Double-sided exact gap fill (+25 bonus): plugs an exact hole between two reservations.
 * 3. Partial-seat reuse (+18): for non-full-route bookings, prefers already partially occupied seats
 *    so completely clean seats remain intact for high-value end-to-end passengers.
 * 4. Edge alignment (+8): prefers anchoring to start (0) or end (totalSegments) over floating in the middle.
 * 5. Fragmentation penalty (-15 per side): penalizes creating isolated 1-segment leftover gaps.
 * 6. Passenger preference (+12): matches optional window / aisle / extraLegroom preference.
 */
export function scoreSeatForOptimization(
  cell: CabinCell,
  reqFrom: number,
  reqTo: number,
  totalSegments: number,
  existingIntervals: SimpleInterval[],
  route: Route,
  preference?: SeatPreference
): { score: number; reasons: string[] } {
  let score = 10; // Base score
  const reasons: string[] = [];

  const isFullRoute = reqFrom === 0 && reqTo === totalSegments;

  const sorted = [...existingIntervals].sort((a, b) => a.fromIndex - b.fromIndex);

  let leftNeighbor: SimpleInterval | undefined;
  let rightNeighbor: SimpleInterval | undefined;

  for (const iv of sorted) {
    if (iv.toIndex <= reqFrom) {
      leftNeighbor = iv;
    } else if (iv.fromIndex >= reqTo && !rightNeighbor) {
      rightNeighbor = iv;
    }
  }

  const exactLeftTouch = Boolean(leftNeighbor && leftNeighbor.toIndex === reqFrom);
  const exactRightTouch = Boolean(rightNeighbor && rightNeighbor.fromIndex === reqTo);

  if (exactLeftTouch) {
    score += 40;
    const junctionCity = route.stops[reqFrom]?.city ?? `зупинці #${reqFrom}`;
    reasons.push(`Оптимальна стиковка без простою у м. ${junctionCity}`);
  }

  if (exactRightTouch) {
    score += 40;
    const junctionCity = route.stops[reqTo]?.city ?? `зупинці #${reqTo}`;
    reasons.push(`Щільна стиковка перед посадкою у м. ${junctionCity}`);
  }

  if (exactLeftTouch && exactRightTouch) {
    score += 25;
    reasons.push('Ідеально заповнює проміжок між двома бронюваннями');
  }

  if (!isFullRoute) {
    if (sorted.length > 0) {
      score += 18;
      reasons.push('Зберігає повністю вільні наскрізні місця');
    } else {
      // Anchor partial trip to route boundaries if only empty seats exist
      if (reqFrom === 0 || reqTo === totalSegments) {
        score += 6;
      }
    }

    const leftBoundary = leftNeighbor ? leftNeighbor.toIndex : 0;
    const rightBoundary = rightNeighbor ? rightNeighbor.fromIndex : totalSegments;
    const leftGap = reqFrom - leftBoundary;
    const rightGap = rightBoundary - reqTo;

    if (leftGap === 1) {
      score -= 15;
    }
    if (rightGap === 1) {
      score -= 15;
    }
  } else {
    reasons.push('Повністю вільне наскрізне місце на весь маршрут');
  }

  if (preference) {
    const matchesPreference =
      (preference === 'window' && cell.position === 'window') ||
      (preference === 'aisle' && cell.position === 'aisle') ||
      (preference === 'extraLegroom' && Boolean(cell.extraLegroom));

    if (matchesPreference) {
      score += 12;
      const prefLabel =
        preference === 'window'
          ? 'біля вікна'
          : preference === 'aisle'
          ? 'біля проходу'
          : 'з додатковим простором для ніг';
      reasons.push(`Відповідає побажанню (${prefLabel})`);
    }
  } else if (cell.extraLegroom) {
    score += 3;
    reasons.push('Додатковий простір для ніг');
  }

  // Deterministic tie-breaker: slightly prefer rows closer to the front
  score = Math.round((score - cell.row * 0.25) * 10) / 10;

  if (reasons.length === 0) {
    reasons.push('Вільне місце з мінімальною фрагментацією салону');
  }

  return { score, reasons };
}

/**
 * Counts available bookable seats for a trip on segment [fromIndex, toIndex).
 */
export function countAvailableSeatsForTrip(
  trip: Trip,
  route: Route,
  fromIndex: number,
  toIndex: number,
  allTickets: Ticket[]
): { availableSeats: number; totalBookableSeats: number } {
  const tripTickets = getActiveTicketsForTrip(trip.id, allTickets);
  const tripLocks = getActiveLocksForTrip(trip.id);

  let availableSeats = 0;
  let totalBookableSeats = 0;

  for (const cell of trip.seatLayout.cells) {
    if (cell.type !== 'seat' || cell.seatNumber === undefined) continue;
    if (cell.disabled) continue;

    totalBookableSeats++;

    const hasTicketConflict = tripTickets.some(
      (t) =>
        t.seatNumber === cell.seatNumber &&
        intervalsOverlap(t.fromIndex, t.toIndex, fromIndex, toIndex)
    );
    if (hasTicketConflict) continue;

    const hasLockConflict = tripLocks.some(
      (l) =>
        l.seatNumber === cell.seatNumber &&
        intervalsOverlap(l.fromIndex, l.toIndex, fromIndex, toIndex)
    );
    if (hasLockConflict) continue;

    availableSeats++;
  }

  return { availableSeats, totalBookableSeats };
}

/**
 * Builds the full enriched cabin map + optimization recommendations for [fromIndex, toIndex).
 */
export function getTripSeatMap(
  tripId: string,
  fromIndex: number,
  toIndex: number,
  userId?: string,
  preference?: SeatPreference
): TripSeatMapResponse {
  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }

  const route = store.routes.find((r) => r.id === trip.routeId);
  if (!route) {
    throw new HttpError(500, `Маршрут ${trip.routeId} для рейсу не знайдено`);
  }

  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex >= route.stops.length ||
    fromIndex >= toIndex
  ) {
    throw new HttpError(
      400,
      `Некоректний відрізок маршруту [${fromIndex}, ${toIndex}). Має виконуватися 0 <= fromIndex < toIndex <= ${route.stops.length - 1}`
    );
  }

  const tripTickets = getActiveTicketsForTrip(trip.id, store.tickets);
  const tripLocks = getActiveLocksForTrip(trip.id);
  const totalSegments = route.stops.length - 1;

  // Group tickets & locks by seatNumber for O(S + K) processing
  const ticketsBySeat = new Map<number, Ticket[]>();
  for (const ticket of tripTickets) {
    const arr = ticketsBySeat.get(ticket.seatNumber) ?? [];
    arr.push(ticket);
    ticketsBySeat.set(ticket.seatNumber, arr);
  }

  const locksBySeat = new Map<number, SeatLock[]>();
  for (const lock of tripLocks) {
    const arr = locksBySeat.get(lock.seatNumber) ?? [];
    arr.push(lock);
    locksBySeat.set(lock.seatNumber, arr);
  }

  let totalSeats = 0;
  let bookableSeats = 0;
  let availableCount = 0;
  let occupiedCount = 0;
  let lockedCount = 0;
  let disabledCount = 0;
  let preservedFullRouteSeats = 0;

  const scoredCandidates: RecommendedSeat[] = [];

  const enrichedCells: EnrichedCabinCell[] = trip.seatLayout.cells.map((cell) => {
    if (cell.type !== 'seat' || cell.seatNumber === undefined) {
      return { ...cell };
    }

    totalSeats++;
    const seatTickets = ticketsBySeat.get(cell.seatNumber) ?? [];
    const seatLocks = locksBySeat.get(cell.seatNumber) ?? [];

    const evaluation = evaluateSeatCell(
      cell,
      fromIndex,
      toIndex,
      userId,
      route,
      seatTickets,
      seatLocks
    );

    if (evaluation.availability === 'disabled') {
      disabledCount++;
    } else {
      bookableSeats++;
      if (seatTickets.length === 0 && seatLocks.length === 0) {
        preservedFullRouteSeats++;
      }
    }

    let optimizationScore: number | undefined;
    let optimizationReasons: string[] | undefined;

    if (evaluation.availability === 'available') {
      availableCount++;
      const existingIntervals: SimpleInterval[] = [
        ...seatTickets.map((t) => ({ fromIndex: t.fromIndex, toIndex: t.toIndex })),
        ...seatLocks.map((l) => ({ fromIndex: l.fromIndex, toIndex: l.toIndex })),
      ];
      const opt = scoreSeatForOptimization(
        cell,
        fromIndex,
        toIndex,
        totalSegments,
        existingIntervals,
        route,
        preference
      );
      optimizationScore = opt.score;
      optimizationReasons = opt.reasons;

      scoredCandidates.push({
        seatNumber: cell.seatNumber,
        score: opt.score,
        position: cell.position,
        extraLegroom: cell.extraLegroom,
        reasons: opt.reasons,
      });
    } else if (evaluation.availability === 'occupied') {
      occupiedCount++;
    } else if (
      evaluation.availability === 'locked_by_me' ||
      evaluation.availability === 'locked_by_other'
    ) {
      lockedCount++;
    }

    return {
      ...cell,
      availability: evaluation.availability,
      lockId: evaluation.lockId,
      lockExpiresAt: evaluation.lockExpiresAt,
      occupiedIntervals: evaluation.occupiedIntervals,
      isPartiallyBookedElsewhere: evaluation.isPartiallyBookedElsewhere,
      optimizationScore,
      optimizationReasons,
      isRecommended: false,
    };
  });

  scoredCandidates.sort((a, b) => b.score - a.score || a.seatNumber - b.seatNumber);
  const recommendedSeats = scoredCandidates.slice(0, 3);
  const recommendedSet = new Set(recommendedSeats.map((r) => r.seatNumber));

  for (const cell of enrichedCells) {
    if (cell.type === 'seat' && cell.seatNumber !== undefined && recommendedSet.has(cell.seatNumber)) {
      cell.isRecommended = true;
    }
  }

  const fromStop = route.stops[fromIndex];
  const toStop = route.stops[toIndex];
  const segmentPrice = Math.max(0, toStop.priceFromStart - fromStop.priceFromStart);

  return {
    tripId: trip.id,
    routeId: route.id,
    vehicleType: trip.vehicleType ?? 'coach',
    amenities: trip.amenities ?? [],
    fromIndex,
    toIndex,
    fromStop,
    toStop,
    segmentPrice,
    currency: route.currency,
    layout: {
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
      cells: enrichedCells,
    },
    summary: {
      totalSeats,
      bookableSeats,
      availableCount,
      occupiedCount,
      lockedCount,
      disabledCount,
      preservedFullRouteSeats,
    },
    recommendedSeats,
  };
}
