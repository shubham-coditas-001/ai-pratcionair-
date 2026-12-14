import { Router } from 'express';
import { authenticate } from '../middlewares/authenticate';
import { apiLimiter } from '../middlewares/rateLimiter';
import auth from './auth.routes';
import users from './user.routes';
import visits from './visit.routes';
import guard from './guard.routes';
import badges from './badge.routes';
import rooms from './room.routes';
import bookings from './booking.routes';
import notifications from './notification.routes';
import reports from './report.routes';

const api = Router();
api.get('/health', (_req, res) => res.json({ data: { ok: true } }));
api.use('/auth', auth);
// everything below requires a valid access token (NFR-3)
api.use(authenticate, apiLimiter);
api.use('/users', users);
api.use('/visits', visits);
api.use('/guard', guard);
api.use('/badges', badges);
api.use('/rooms', rooms);
api.use('/bookings', bookings);
api.use('/notifications', notifications);
api.use('/reports', reports);
export default api;
