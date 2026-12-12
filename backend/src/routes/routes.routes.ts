import { Router } from 'express';
import { requireRole } from '../middleware/auth.middleware';
import { createRoute, listRoutes, updateRoute } from '../services/trip.service';

export const routesRouter = Router();

routesRouter.get('/', (_req, res) => {
  res.json({ routes: listRoutes() });
});

routesRouter.post('/', requireRole('dispatcher'), (req, res, next) => {
  try {
    const route = createRoute(req.body);
    res.status(201).json({ route });
  } catch (err) {
    next(err);
  }
});

routesRouter.patch('/:id', requireRole('dispatcher'), (req, res, next) => {
  try {
    const route = updateRoute(req.params.id, req.body);
    res.json({ route });
  } catch (err) {
    next(err);
  }
});
