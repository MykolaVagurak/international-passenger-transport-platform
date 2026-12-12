import { Router } from 'express';
import { requireRole } from '../middleware/auth.middleware';
import {
  createTransferRequest,
  getUserTransfers,
  listAllTransfers,
  updateTransferStatus,
} from '../services/transfer.service';

export const transfersRouter = Router();

transfersRouter.get('/my', (req, res) => {
  const transfers = getUserTransfers(req.currentUser.id);
  res.json({ transfers });
});

transfersRouter.get(
  '/',
  requireRole('dispatcher', 'driver'),
  (req, res) => {
    const status =
      typeof req.query.status === 'string' && req.query.status.trim()
        ? req.query.status.trim()
        : undefined;
    const transfers = listAllTransfers(status);
    res.json({ transfers });
  }
);

transfersRouter.post(
  '/',
  requireRole('passenger', 'dispatcher'),
  (req, res, next) => {
    try {
      const transfer = createTransferRequest({
        ...req.body,
        actor: req.currentUser,
      });
      res.status(201).json({ transfer });
    } catch (err) {
      next(err);
    }
  }
);

transfersRouter.patch(
  '/:id/status',
  requireRole('dispatcher'),
  (req, res, next) => {
    try {
      const transfer = updateTransferStatus(req.params.id, req.body);
      res.json({ transfer });
    } catch (err) {
      next(err);
    }
  }
);
