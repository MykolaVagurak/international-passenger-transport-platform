import { Router } from 'express';
import {
  acquireSeatLock,
  getUserActiveLocks,
  releaseSeatLock,
} from '../services/seatLock.service';
import { HttpError } from '../utils/httpError';

export const locksRouter = Router();

locksRouter.post('/', (req, res, next) => {
  try {
    const tripId = typeof req.body.tripId === 'string' ? req.body.tripId.trim() : '';
    const seatNumber = Number(req.body.seatNumber);
    const fromIndex = Number(req.body.fromIndex);
    const toIndex = Number(req.body.toIndex);

    if (!tripId || !Number.isInteger(seatNumber)) {
      throw new HttpError(400, 'Обовʼязкові поля: tripId, seatNumber, fromIndex, toIndex');
    }

    const lock = acquireSeatLock({
      tripId,
      seatNumber,
      userId: req.currentUser.id,
      fromIndex,
      toIndex,
    });

    res.status(201).json({ lock });
  } catch (err) {
    next(err);
  }
});

locksRouter.get('/my', (req, res) => {
  const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : undefined;
  const locks = getUserActiveLocks(req.currentUser.id, tripId);
  res.json({ locks });
});

locksRouter.delete('/:id', (req, res, next) => {
  try {
    const released = releaseSeatLock(
      req.params.id,
      req.currentUser.id,
      req.currentUser.role
    );
    res.json({ released });
  } catch (err) {
    next(err);
  }
});
