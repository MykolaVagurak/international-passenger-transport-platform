import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { attachCurrentUser } from './middleware/auth.middleware';
import { analyticsRouter } from './routes/analytics.routes';
import { locksRouter } from './routes/locks.routes';
import { routesRouter } from './routes/routes.routes';
import { ticketsRouter } from './routes/tickets.routes';
import { transfersRouter } from './routes/transfers.routes';
import { tripsRouter } from './routes/trips.routes';
import { usersRouter } from './routes/users.routes';
import { getAllActiveLocks, SEAT_LOCK_TTL_MS } from './services/seatLock.service';
import { HttpError } from './utils/httpError';

export function createApp() {
  const app = express();

  app.use(
    cors({
      origin: true,
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'intl-passenger-transport-backend',
      activeLocksCount: getAllActiveLocks().length,
      lockTtlSeconds: SEAT_LOCK_TTL_MS / 1000,
      timestamp: new Date().toISOString(),
    });
  });

  // Attach active user context for all API routes (supports X-User-Id role switcher)
  app.use('/api', attachCurrentUser);

  app.use('/api', usersRouter);
  app.use('/api/routes', routesRouter);
  app.use('/api/trips', tripsRouter);
  app.use('/api/locks', locksRouter);
  app.use('/api/tickets', ticketsRouter);
  app.use('/api/transfers', transfersRouter);
  app.use('/api', analyticsRouter);

  // 404 handler for unknown API routes
  app.use('/api', (req, _res, next) => {
    next(new HttpError(404, `Ендпоінт ${req.method} ${req.originalUrl} не знайдено`));
  });

  // Global error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) {
      res.status(err.statusCode).json({
        error: err.message,
        ...(err.details ? { details: err.details } : {}),
      });
      return;
    }

    if (
      err instanceof SyntaxError &&
      'status' in err &&
      (err as { status?: number }).status === 400
    ) {
      res.status(400).json({ error: 'Некоректний JSON у тілі запиту' });
      return;
    }

    console.error('[API Error]', err);
    res.status(500).json({ error: 'Внутрішня помилка сервера' });
  });

  return app;
}
