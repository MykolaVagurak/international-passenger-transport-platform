import crypto from 'crypto';
import { getStore, saveStore } from '../db/storage';
import { CancellationLog, Ticket, User } from '../types/models';
import { HttpError } from '../utils/httpError';
import {
  deleteLockInternal,
  getActiveLocksForTrip,
  getLockById,
  intervalsOverlap,
} from './seatLock.service';

function generateBookingCode(existingCodes: Set<string>): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const digits = crypto.randomInt(10000, 99999);
    const code = `INT-${digits}`;
    if (!existingCodes.has(code)) {
      return code;
    }
  }
  return `INT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

export interface CreateTicketInput {
  lockId?: string;
  tripId?: string;
  seatNumber?: number;
  fromIndex?: number;
  toIndex?: number;
  passengerName: string;
  passengerDocument: string;
  actor: User;
}

/**
 * Confirms a ticket purchase either from an active SeatLock (lockId)
 * or directly (validating interval availability synchronously).
 */
export function createTicket(input: CreateTicketInput): Ticket {
  const { actor } = input;
  const passengerName = input.passengerName?.trim();
  const passengerDocument = input.passengerDocument?.trim();

  if (!passengerName || passengerName.length < 2) {
    throw new HttpError(400, 'Вкажіть коректне імʼя та прізвище пасажира');
  }
  if (!passengerDocument || passengerDocument.length < 4) {
    throw new HttpError(400, 'Вкажіть коректний номер документа (закордонного паспорта)');
  }

  let tripId = input.tripId;
  let seatNumber = input.seatNumber;
  let fromIndex = input.fromIndex;
  let toIndex = input.toIndex;
  let consumedLockId: string | undefined;

  if (input.lockId) {
    const lock = getLockById(input.lockId);
    if (!lock) {
      throw new HttpError(
        409,
        'Термін тимчасового блокування місця (10 хв) вичерпано або блокування не знайдено. Оберіть місце повторно.'
      );
    }
    if (lock.userId !== actor.id && actor.role !== 'dispatcher') {
      throw new HttpError(403, 'Це блокування належить іншому користувачу');
    }
    tripId = lock.tripId;
    seatNumber = lock.seatNumber;
    fromIndex = lock.fromIndex;
    toIndex = lock.toIndex;
    consumedLockId = lock.id;
  }

  if (
    !tripId ||
    seatNumber === undefined ||
    fromIndex === undefined ||
    toIndex === undefined
  ) {
    throw new HttpError(
      400,
      'Необхідно передати lockId або параметри (tripId, seatNumber, fromIndex, toIndex)'
    );
  }

  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }
  if (trip.status === 'cancelled' || trip.status === 'completed') {
    throw new HttpError(400, 'Неможливо оформити квиток на скасований або завершений рейс');
  }

  const route = store.routes.find((r) => r.id === trip.routeId);
  if (!route) {
    throw new HttpError(500, 'Маршрут для рейсу не знайдено');
  }

  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    toIndex >= route.stops.length ||
    fromIndex >= toIndex
  ) {
    throw new HttpError(400, 'Некоректний відрізок маршруту');
  }

  const seatCell = trip.seatLayout.cells.find(
    (c) => c.type === 'seat' && c.seatNumber === seatNumber
  );
  if (!seatCell) {
    throw new HttpError(404, `Крісло №${seatNumber} не існує на схемі салону`);
  }
  if (seatCell.disabled) {
    throw new HttpError(
      409,
      `Крісло №${seatNumber} виведене з експлуатації${
        seatCell.disabledReason ? `: ${seatCell.disabledReason}` : ''
      }`
    );
  }

  // Final atomic conflict check against confirmed/boarded tickets
  const overlappingTicket = store.tickets.find(
    (t) =>
      t.tripId === tripId &&
      t.seatNumber === seatNumber &&
      (t.status === 'confirmed' || t.status === 'boarded') &&
      intervalsOverlap(t.fromIndex, t.toIndex, fromIndex!, toIndex!)
  );
  if (overlappingTicket) {
    throw new HttpError(
      409,
      `Крісло №${seatNumber} вже зайняте на перетинному відрізку (${overlappingTicket.fromCity} → ${overlappingTicket.toCity})`
    );
  }

  // Check active locks belonging to OTHER users (or another conflicting lock)
  const activeLocks = getActiveLocksForTrip(tripId);
  for (const lock of activeLocks) {
    if (lock.seatNumber !== seatNumber) continue;
    if (lock.id === consumedLockId) continue;
    if (!intervalsOverlap(lock.fromIndex, lock.toIndex, fromIndex, toIndex)) continue;

    if (lock.userId === actor.id) {
      // User booked directly without passing lockId, consume their own overlapping lock
      consumedLockId = lock.id;
    } else {
      throw new HttpError(
        409,
        `Крісло №${seatNumber} зараз заблоковане іншим пасажиром`
      );
    }
  }

  const fromStop = route.stops[fromIndex];
  const toStop = route.stops[toIndex];
  const price = Math.max(0, toStop.priceFromStart - fromStop.priceFromStart);
  const existingCodes = new Set(store.tickets.map((t) => t.bookingCode));

  const ticket: Ticket = {
    id: `ticket-${crypto.randomUUID().slice(0, 8)}`,
    bookingCode: generateBookingCode(existingCodes),
    tripId,
    userId: actor.id,
    passengerName,
    passengerDocument,
    seatNumber,
    fromIndex,
    toIndex,
    fromCity: fromStop.city,
    toCity: toStop.city,
    price,
    currency: route.currency,
    status: 'confirmed',
    createdAt: new Date().toISOString(),
  };

  store.tickets.push(ticket);
  saveStore();

  if (consumedLockId) {
    deleteLockInternal(consumedLockId);
  }

  return ticket;
}

export function getUserTickets(userId: string): Array<
  Ticket & {
    routeName?: string;
    routeCode?: string;
    departureAtFromStop?: string;
    arrivalAtToStop?: string;
    busModel?: string;
    busPlate?: string;
    tripStatus?: string;
  }
> {
  const store = getStore();
  return store.tickets
    .filter((t) => t.userId === userId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((ticket) => {
      const trip = store.trips.find((tr) => tr.id === ticket.tripId);
      const route = trip ? store.routes.find((r) => r.id === trip.routeId) : undefined;
      const fromStop = route?.stops[ticket.fromIndex];
      const toStop = route?.stops[ticket.toIndex];

      let departureAtFromStop: string | undefined;
      let arrivalAtToStop: string | undefined;
      if (trip && fromStop && toStop) {
        const baseMs = new Date(trip.departureTime).getTime();
        departureAtFromStop = new Date(baseMs + fromStop.offsetMinutes * 60_000).toISOString();
        arrivalAtToStop = new Date(baseMs + toStop.offsetMinutes * 60_000).toISOString();
      }

      return {
        ...ticket,
        routeName: route?.name,
        routeCode: route?.code,
        departureAtFromStop,
        arrivalAtToStop,
        busModel: trip?.busModel,
        busPlate: trip?.busPlate,
        tripStatus: trip?.status,
      };
    });
}

export function getTicketByBookingCode(bookingCode: string): {
  ticket: Ticket;
  trip: ReturnType<typeof getStore>['trips'][number] | undefined;
  route: ReturnType<typeof getStore>['routes'][number] | undefined;
} {
  const normalized = bookingCode.trim().toUpperCase();
  const store = getStore();
  const ticket = store.tickets.find(
    (t) => t.bookingCode.toUpperCase() === normalized
  );
  if (!ticket) {
    throw new HttpError(404, `Квиток із кодом "${bookingCode}" не знайдено`);
  }
  const trip = store.trips.find((tr) => tr.id === ticket.tripId);
  const route = trip ? store.routes.find((r) => r.id === trip.routeId) : undefined;
  return { ticket, trip, route };
}

export function checkInTicketById(ticketId: string, actor: User): Ticket {
  if (actor.role !== 'driver' && actor.role !== 'dispatcher') {
    throw new HttpError(403, 'Відмічати посадку може лише водій або диспетчер');
  }

  const store = getStore();
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new HttpError(404, `Квиток ${ticketId} не знайдено`);
  }
  if (ticket.status === 'cancelled') {
    throw new HttpError(400, 'Квиток скасовано — посадка неможлива');
  }
  if (ticket.status === 'completed') {
    throw new HttpError(400, 'Поїздку за цим квитком вже завершено');
  }
  if (ticket.status === 'boarded') {
    return ticket;
  }

  ticket.status = 'boarded';
  ticket.boardedAt = new Date().toISOString();
  saveStore();

  return ticket;
}

export function checkInByBookingCode(
  bookingCode: string,
  tripId: string | undefined,
  actor: User
): { ticket: Ticket; alreadyBoarded: boolean } {
  if (actor.role !== 'driver' && actor.role !== 'dispatcher') {
    throw new HttpError(403, 'Перевіряти посадку за QR-кодом може лише водій або диспетчер');
  }

  const normalized = bookingCode.trim().toUpperCase();
  const store = getStore();
  const ticket = store.tickets.find(
    (t) => t.bookingCode.toUpperCase() === normalized
  );
  if (!ticket) {
    throw new HttpError(404, `Квиток із кодом "${bookingCode}" не знайдено`);
  }
  if (tripId && ticket.tripId !== tripId) {
    throw new HttpError(
      400,
      `Квиток ${ticket.bookingCode} належить іншому рейсу (${ticket.tripId})`
    );
  }
  if (ticket.status === 'cancelled') {
    throw new HttpError(400, `Квиток ${ticket.bookingCode} було скасовано — посадка заборонена`);
  }
  if (ticket.status === 'boarded') {
    return { ticket, alreadyBoarded: true };
  }

  ticket.status = 'boarded';
  ticket.boardedAt = new Date().toISOString();
  saveStore();

  return { ticket, alreadyBoarded: false };
}

export function cancelTicket(
  ticketId: string,
  actor: User,
  reason?: string
): { ticket: Ticket; cancellationLog: CancellationLog } {
  const store = getStore();
  const ticket = store.tickets.find((t) => t.id === ticketId);
  if (!ticket) {
    throw new HttpError(404, `Квиток ${ticketId} не знайдено`);
  }

  if (actor.role === 'driver') {
    throw new HttpError(403, 'Водій не має прав на скасування квитків');
  }
  if (actor.role === 'passenger' && ticket.userId !== actor.id) {
    throw new HttpError(403, 'Ви можете скасувати лише власний квиток');
  }
  if (ticket.status === 'cancelled') {
    throw new HttpError(400, 'Квиток вже скасовано');
  }
  if (ticket.status === 'completed') {
    throw new HttpError(400, 'Неможливо скасувати вже завершену поїздку');
  }

  const cancelledAt = new Date().toISOString();
  const refundAmount = ticket.status === 'confirmed' ? ticket.price : 0;

  ticket.status = 'cancelled';
  ticket.cancelledAt = cancelledAt;

  const logEntry: CancellationLog = {
    id: `cancel-${crypto.randomUUID().slice(0, 8)}`,
    ticketId: ticket.id,
    bookingCode: ticket.bookingCode,
    tripId: ticket.tripId,
    userId: ticket.userId,
    cancelledByUserId: actor.id,
    cancelledByRole: actor.role === 'dispatcher' ? 'dispatcher' : 'passenger',
    seatNumber: ticket.seatNumber,
    fromIndex: ticket.fromIndex,
    toIndex: ticket.toIndex,
    reason: reason?.trim() || 'Скасовано користувачем без зазначення причини',
    refundAmount,
    currency: ticket.currency,
    cancelledAt,
  };

  store.cancellations.unshift(logEntry);
  saveStore();

  return { ticket, cancellationLog: logEntry };
}

export function getCancellationLogs(tripId?: string): Array<
  CancellationLog & {
    routeName?: string;
    fromCity?: string;
    toCity?: string;
    passengerName?: string;
  }
> {
  const store = getStore();
  return store.cancellations
    .filter((c) => (!tripId ? true : c.tripId === tripId))
    .sort((a, b) => b.cancelledAt.localeCompare(a.cancelledAt))
    .map((log) => {
      const trip = store.trips.find((t) => t.id === log.tripId);
      const route = trip ? store.routes.find((r) => r.id === trip.routeId) : undefined;
      const ticket = store.tickets.find((t) => t.id === log.ticketId);
      return {
        ...log,
        routeName: route?.name,
        fromCity: route?.stops[log.fromIndex]?.city ?? ticket?.fromCity,
        toCity: route?.stops[log.toIndex]?.city ?? ticket?.toCity,
        passengerName: ticket?.passengerName,
      };
    });
}
