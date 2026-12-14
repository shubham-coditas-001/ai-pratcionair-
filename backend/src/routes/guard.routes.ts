import { Router } from 'express';
import * as c from '../controllers/guard.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { checkInSchema, checkOutByBadgeSchema, checkOutSchema, qrSchema, todaySchema, walkInSchema } from '../validators/guard.validator';

const r = Router();
r.use(authorize('GUARD', 'ADMIN'));
r.get('/visits/today', validate(todaySchema), h(c.today));
r.get('/visits/by-qr/:token', validate(qrSchema), h(c.byQr));
r.get('/badges/suggest', h(c.suggestBadge));
r.get('/overstays', h(c.overstays));
r.post('/walk-ins', validate(walkInSchema), h(c.walkIn));
r.post('/visits/:id/check-in', validate(checkInSchema), h(c.checkIn));
r.post('/visits/:id/check-out', validate(checkOutSchema), h(c.checkOut));
r.post('/check-out', validate(checkOutByBadgeSchema), h(c.checkOutByBadge));
export default r;
