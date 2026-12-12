import crypto from 'crypto';
import { getStore } from '../db/storage';
import { SeatLock, UserRole } from '../types/models';
import { HttpError } from '../utils/httpError';

/** Temporary seat lock TTL: 10 minutes */
export const SEAT_LOCK_TTL_MS = 10 * 60 * 1000;

/**
 * Half-open segment interval overlap check:
 * [aFrom, aTo) overlaps [bFrom, bTo) iff aFrom < bTo && bFrom < aTo.
 */
export function intervalsOverlap(
  aFrom: number,
  aTo: number,
  bFrom: number,
  bTo: number
): boolean {
  return aFrom < bTo && bFrom < aTo;
}

/** In-memory storage for active temporary seat locks */
const locksMap = new Map<string, SeatLock>();

/**
 * Lazy & periodic TTL cleanup: removes all expired locks from memory.
 */
export function purgeExpiredLocks(now: number = Date.now()): number {
  let removed = 0;
  for (const [id, lock] of locksMap.entries()) {
    if (lock.expiresAt <= now) {
      locksMap.delete(id);
      removed++;
    }
  }
  return removed;
}

export function getAllActiveLocks(now: number = Date.now()): SeatLock[] {
  purgeExpiredLocks(now);
  return Array.from(locksMap.values());
}

export function getActiveLocksForTrip(
  tripId: string,
  now: number = Date.now()
): SeatLock[] {
  purgeExpiredLocks(now);
  const result: SeatLock[] = [];
  for (const lock of locksMap.values()) {
    if (lock.tripId === tripId) {
      result.push(lock);
    }
  }
  return result;
}

export function getLockById(
  lockId: string,
  now: number = Date.now()
): SeatLock | undefined {
  purgeExpiredLocks(now);
  return locksMap.get(lockId);
}

export function getUserActiveLocks(
  userId: string,
  tripId?: string,
  now: number = Date.now()
): Array<SeatLock & { remainingSeconds: number }> {
  purgeExpiredLocks(now);
  const result: Array<SeatLock & { remainingSeconds: number }> = [];
  for (const lock of locksMap.values()) {
    if (lock.userId !== userId) continue;
    if (tripId && lock.tripId !== tripId) continue;
    result.push({
      ...lock,
      remainingSeconds: Math.max(0, Math.ceil((lock.expiresAt - now) / 1000)),
    });
  }
  return result.sort((a, b) => a.expiresAt - b.expiresAt);
}

export function deleteLockInternal(lockId: string): boolean {
  return locksMap.delete(lockId);
}

export function clearLocksForSeat(tripId: string, seatNumber: number): number {
  let removed = 0;
  for (const [id, lock] of locksMap.entries()) {
    if (lock.tripId === tripId && lock.seatNumber === seatNumber) {
      locksMap.delete(id);
      removed++;
    }
  }
  return removed;
}

export function clearAllLocks(): void {
  locksMap.clear();
}

export interface AcquireLockInput {
  tripId: string;
  seatNumber: number;
  userId: string;
  fromIndex: number;
  toIndex: number;
}

/**
 * Synchronously validates seat availability across [fromIndex, toIndex)
 * and acquires a 10-minute in-memory SeatLock.
 * Synchronous execution in Node.js Event Loop prevents double-locking races.
 */
export function acquireSeatLock(
  input: AcquireLockInput
): SeatLock & { remainingSeconds: number } {
  const { tripId, seatNumber, userId, fromIndex, toIndex } = input;
  const now = Date.now();
  purgeExpiredLocks(now);

  const store = getStore();
  const trip = store.trips.find((t) => t.id === tripId);
  if (!trip) {
    throw new HttpError(404, `Рейс ${tripId} не знайдено`);
  }
  if (trip.status === 'cancelled' || trip.status === 'completed') {
    throw new HttpError(400, 'Бронювання на цей рейс недоступне (рейс завершено або скасовано)');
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
      `Некоректний сегмент маршруту [${fromIndex}, ${toIndex}). Допустимий діапазон зупинок: 0..${route.stops.length - 1}`
    );
  }

  const seatCell = trip.seatLayout.cells.find(
    (c) => c.type === 'seat' && c.seatNumber === seatNumber
  );
  if (!seatCell) {
    throw new HttpError(404, `Крісло №${seatNumber} відсутнє на схемі салону цього рейсу`);
  }
  if (seatCell.disabled) {
    throw new HttpError(
      409,
      `Крісло №${seatNumber} тимчасово недоступне для бронювання${
        seatCell.disabledReason ? `: ${seatCell.disabledReason}` : ''
      }`
    );
  }

  // 1. Check active tickets (confirmed or boarded) for overlapping intervals
  const overlappingTicket = store.tickets.find(
    (t) =>
      t.tripId === tripId &&
      t.seatNumber === seatNumber &&
      (t.status === 'confirmed' || t.status === 'boarded') &&
      intervalsOverlap(t.fromIndex, t.toIndex, fromIndex, toIndex)
  );
  if (overlappingTicket) {
    throw new HttpError(
      409,
      `Крісло №${seatNumber} вже зайняте на перетинному відрізку (${overlappingTicket.fromCity} → ${overlappingTicket.toCity})`
    );
  }

  // 2. Check active in-memory locks for overlapping intervals
  for (const existingLock of locksMap.values()) {
    if (existingLock.tripId !== tripId || existingLock.seatNumber !== seatNumber) {
      continue;
    }
    if (!intervalsOverlap(existingLock.fromIndex, existingLock.toIndex, fromIndex, toIndex)) {
      continue;
    }

    // Same user & exact same interval -> refresh TTL idempotently
    if (
      existingLock.userId === userId &&
      existingLock.fromIndex === fromIndex &&
      existingLock.toIndex === toIndex
    ) {
      existingLock.expiresAt = now + SEAT_LOCK_TTL_MS;
      return {
        ...existingLock,
        remainingSeconds: Math.ceil((existingLock.expiresAt - now) / 1000),
      };
    }

    if (existingLock.userId === userId) {
      throw new HttpError(
        409,
        `Ви вже заблокували крісло №${seatNumber} на перетинному відрізку. Спочатку зніміть попереднє блокування.`
      );
    }

    throw new HttpError(
      409,
      `Крісло №${seatNumber} тимчасово заблоковане іншим пасажиром на обраному відрізку`
    );
  }

  const lock: SeatLock = {
    id: `lock-${crypto.randomUUID().slice(0, 8)}`,
    tripId,
    seatNumber,
    userId,
    fromIndex,
    toIndex,
    createdAt: now,
    expiresAt: now + SEAT_LOCK_TTL_MS,
  };

  locksMap.set(lock.id, lock);

  return {
    ...lock,
    remainingSeconds: Math.ceil((lock.expiresAt - now) / 1000),
  };
}

export function releaseSeatLock(
  lockId: string,
  actorUserId: string,
  actorRole: UserRole
): SeatLock {
  purgeExpiredLocks();
  const lock = locksMap.get(lockId);
  if (!lock) {
    throw new HttpError(404, 'Блокування не знайдено або його термін дії вже минув');
  }
  if (lock.userId !== actorUserId && actorRole !== 'dispatcher') {
    throw new HttpError(403, 'Недостатньо прав для зняття чужого блокування');
  }
  locksMap.delete(lockId);
  return lock;
}

/**
 * Starts background cleanup timer so expired locks do not accumulate in memory.
 */
export function startLockCleanupTimer(intervalMs = 30_000): NodeJS.Timeout {
  const timer = setInterval(() => {
    purgeExpiredLocks();
  }, intervalMs);
  timer.unref();
  return timer;
}
