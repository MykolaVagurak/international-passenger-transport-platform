import { Router } from 'express';
import { requireRole } from '../middleware/auth.middleware';
import {
  cancelTicket,
  checkInByBookingCode,
  checkInTicketById,
  createTicket,
  getTicketByBookingCode,
  getUserTickets,
} from '../services/booking.service';
import { HttpError } from '../utils/httpError';

export const ticketsRouter = Router();

ticketsRouter.get('/my', (req, res) => {
  const tickets = getUserTickets(req.currentUser.id);
  res.json({ tickets });
});

ticketsRouter.get(
  '/by-code/:bookingCode',
  requireRole('driver', 'dispatcher'),
  (req, res, next) => {
    try {
      const result = getTicketByBookingCode(req.params.bookingCode);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

ticketsRouter.post(
  '/checkin-by-code',
  requireRole('driver', 'dispatcher'),
  (req, res, next) => {
    try {
      const bookingCode =
        typeof req.body.bookingCode === 'string' ? req.body.bookingCode : '';
      const tripId =
        typeof req.body.tripId === 'string' ? req.body.tripId : undefined;

      if (!bookingCode.trim()) {
        throw new HttpError(400, 'Вкажіть bookingCode для перевірки посадки');
      }

      const result = checkInByBookingCode(bookingCode, tripId, req.currentUser);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);

ticketsRouter.post(
  '/',
  requireRole('passenger', 'dispatcher'),
  (req, res, next) => {
    try {
      const ticket = createTicket({
        lockId: typeof req.body.lockId === 'string' ? req.body.lockId : undefined,
        tripId: typeof req.body.tripId === 'string' ? req.body.tripId : undefined,
        seatNumber:
          req.body.seatNumber !== undefined
            ? Number(req.body.seatNumber)
            : undefined,
        fromIndex:
          req.body.fromIndex !== undefined
            ? Number(req.body.fromIndex)
            : undefined,
        toIndex:
          req.body.toIndex !== undefined ? Number(req.body.toIndex) : undefined,
        passengerName: req.body.passengerName,
        passengerDocument: req.body.passengerDocument,
        actor: req.currentUser,
      });

      res.status(201).json({ ticket });
    } catch (err) {
      next(err);
    }
  }
);

ticketsRouter.patch(
  '/:id/checkin',
  requireRole('driver', 'dispatcher'),
  (req, res, next) => {
    try {
      const ticket = checkInTicketById(req.params.id, req.currentUser);
      res.json({ ticket });
    } catch (err) {
      next(err);
    }
  }
);

ticketsRouter.post(
  '/:id/cancel',
  requireRole('passenger', 'dispatcher'),
  (req, res, next) => {
    try {
      const reason =
        typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      const result = cancelTicket(req.params.id, req.currentUser, reason);
      res.json(result);
    } catch (err) {
      next(err);
    }
  }
);
