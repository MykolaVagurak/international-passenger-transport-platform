import { NextFunction, Request, Response } from 'express';
import { getStore } from '../db/storage';
import { User, UserRole } from '../types/models';
import { HttpError } from '../utils/httpError';

declare global {
  namespace Express {
    interface Request {
      currentUser: User;
    }
  }
}

/**
 * Resolves the active user from `X-User-Id` header (or `?userId=` query fallback).
 * Defaults to the first passenger demo user so role-switching in the UI is frictionless.
 */
export function attachCurrentUser(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  const store = getStore();
  const headerUserId = req.header('x-user-id')?.trim();
  const queryUserId =
    typeof req.query.userId === 'string' ? req.query.userId.trim() : undefined;
  const requestedId = headerUserId || queryUserId;

  if (requestedId) {
    const user = store.users.find((u) => u.id === requestedId);
    if (!user) {
      next(new HttpError(401, `Користувача з ID "${requestedId}" не знайдено`));
      return;
    }
    req.currentUser = user;
    next();
    return;
  }

  const defaultUser = store.users[0];
  if (!defaultUser) {
    next(new HttpError(500, 'У сховищі відсутні користувачі'));
    return;
  }
  req.currentUser = defaultUser;
  next();
}

/**
 * Role-based access control middleware.
 */
export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.currentUser || !allowedRoles.includes(req.currentUser.role)) {
      next(
        new HttpError(
          403,
          `Доступ заборонено для ролі "${req.currentUser?.role ?? 'unknown'}". Необхідна роль: ${allowedRoles.join(' або ')}.`
        )
      );
      return;
    }
    next();
  };
}
