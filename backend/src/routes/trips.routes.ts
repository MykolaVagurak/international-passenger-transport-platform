import { Router } from 'express';
import { requireRole } from '../middleware/auth.middleware';
import { getTripSeatMap } from '../services/seatAvailability.service';
import {
  createTrip,
  getBoardingManifest,
  getTripDetails,
  searchTrips,
  updateTripLayout,
  updateTripSeat,
  updateTripStatus,
} from '../services/trip.service';
import { SeatPreference } from '../types/models';
import { HttpError } from '../utils/httpError';

export const tripsRouter = Router();

const VALID_PREFERENCES = new Set<SeatPreference>(['window', 'aisle', 'extraLegroom']);

tripsRouter.get('/', (req, res, next) => {
  try {
    const fromCity =
      typeof req.query.fromCity === 'string' ? req.query.fromCity : undefined;
    const toCity =
      typeof req.query.toCity === 'string' ? req.query.toCity : undefined;
    const date = typeof req.query.date === 'string' ? req.query.date : undefined;
    const includeAll = req.query.includeAll === 'true';

    const trips = searchTrips({ fromCity, toCity, date, includeAll });
    res.json({ trips });
  } catch (err) {
    next(err);
  }
});

tripsRouter.post('/', requireRole('dispatcher'), (req, res, next) => {
  try {
    const trip = createTrip(req.body);
    res.status(201).json({ trip });
  } catch (err) {
    next(err);
  }
});

tripsRouter.get('/:id', (req, res, next) => {
  try {
    const details = getTripDetails(req.params.id);
    res.json(details);
  } catch (err) {
    next(err);
  }
});

tripsRouter.patch(
  '/:id/status',
  requireRole('dispatcher', 'driver'),
  (req, res, next) => {
    try {
      const trip = updateTripStatus(req.params.id, req.body);
      res.json({ trip });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Interactive cabin map + multi-segment availability + Best-Fit seat recommendations.
 * Query: ?fromIndex=0&toIndex=2&preference=window|aisle|extraLegroom
 */
tripsRouter.get('/:id/seats', (req, res, next) => {
  try {
    const details = getTripDetails(req.params.id);
    const defaultToIndex = details.route.stops.length - 1;

    const fromIndex =
      req.query.fromIndex !== undefined ? Number(req.query.fromIndex) : 0;
    const toIndex =
      req.query.toIndex !== undefined
        ? Number(req.query.toIndex)
        : defaultToIndex;

    let preference: SeatPreference | undefined;
    if (typeof req.query.preference === 'string' && req.query.preference.trim()) {
      const p = req.query.preference.trim() as SeatPreference;
      if (!VALID_PREFERENCES.has(p)) {
        throw new HttpError(
          400,
          'Некоректний параметр preference. Допустимо: window, aisle, extraLegroom'
        );
      }
      preference = p;
    }

    const seatMap = getTripSeatMap(
      req.params.id,
      fromIndex,
      toIndex,
      req.currentUser.id,
      preference
    );
    res.json(seatMap);
  } catch (err) {
    next(err);
  }
});

/**
 * Dispatcher: save/edit full cabin layout (custom cells: seat, aisle, table, luggage, wc, door, disabled seats).
 */
tripsRouter.put('/:id/layout', requireRole('dispatcher'), (req, res, next) => {
  try {
    const layout = req.body.seatLayout ?? req.body;
    const trip = updateTripLayout(req.params.id, layout, {
      vehicleType: req.body.vehicleType,
      amenities: req.body.amenities,
    });
    res.json({ trip });
  } catch (err) {
    next(err);
  }
});

/**
 * Dispatcher: update single seat status (e.g., toggle disabled / malfunctioning seat).
 */
tripsRouter.patch(
  '/:id/seats/:seatNumber',
  requireRole('dispatcher'),
  (req, res, next) => {
    try {
      const seatNumber = Number(req.params.seatNumber);
      if (!Number.isInteger(seatNumber) || seatNumber <= 0) {
        throw new HttpError(400, 'Некоректний номер крісла');
      }
      const seat = updateTripSeat(req.params.id, seatNumber, req.body);
      res.json({ seat });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * Driver & Dispatcher: boarding manifest for a specific stop (defaults to trip.currentStopIndex).
 */
tripsRouter.get(
  '/:id/manifest',
  requireRole('driver', 'dispatcher'),
  (req, res, next) => {
    try {
      const stopIndex =
        req.query.stopIndex !== undefined ? Number(req.query.stopIndex) : undefined;
      const manifest = getBoardingManifest(req.params.id, stopIndex);
      res.json(manifest);
    } catch (err) {
      next(err);
    }
  }
);
