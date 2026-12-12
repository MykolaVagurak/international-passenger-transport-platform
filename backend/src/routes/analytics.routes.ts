import { Router } from 'express';
import { resetStore } from '../db/storage';
import { requireRole } from '../middleware/auth.middleware';
import { getCancellationLogs } from '../services/booking.service';
import { clearAllLocks } from '../services/seatLock.service';
import { getAnalyticsOverview } from '../services/trip.service';

export const analyticsRouter = Router();

analyticsRouter.get('/analytics/overview', requireRole('dispatcher'), (_req, res) => {
  res.json(getAnalyticsOverview());
});

analyticsRouter.get('/cancellations', requireRole('dispatcher'), (req, res) => {
  const tripId = typeof req.query.tripId === 'string' ? req.query.tripId : undefined;
  const cancellations = getCancellationLogs(tripId);
  res.json({ cancellations });
});

analyticsRouter.post('/admin/reset', requireRole('dispatcher'), (_req, res) => {
  clearAllLocks();
  const data = resetStore();
  res.json({
    message: 'Демо-дані успішно скинуто до початкового стану',
    counts: {
      users: data.users.length,
      routes: data.routes.length,
      trips: data.trips.length,
      tickets: data.tickets.length,
      cancellations: data.cancellations.length,
      transfers: data.transfers.length,
    },
  });
});
