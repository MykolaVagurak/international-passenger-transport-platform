import { Router } from 'express';
import { getStore } from '../db/storage';
import { listAllCities } from '../services/trip.service';

export const usersRouter = Router();

usersRouter.get('/users', (_req, res) => {
  res.json({ users: getStore().users });
});

usersRouter.get('/auth/me', (req, res) => {
  res.json({ user: req.currentUser });
});

usersRouter.get('/cities', (_req, res) => {
  res.json({ cities: listAllCities() });
});
