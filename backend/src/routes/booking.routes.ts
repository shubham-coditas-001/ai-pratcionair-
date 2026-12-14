import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/booking.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { createBookingSchema, extendSchema, listBookingsSchema, updateBookingSchema } from '../validators/booking.validator';
import { idParam } from '../validators/common';

const byId = validate(z.object({ params: idParam }));
const r = Router();
r.use(authorize('HOST', 'ADMIN'));
r.get('/', validate(listBookingsSchema), h(c.list));
r.post('/', validate(createBookingSchema), h(c.create));
r.patch('/:id', validate(updateBookingSchema), h(c.update));
r.post('/:id/extend', validate(extendSchema), h(c.extend));
r.post('/:id/cancel', byId, h(c.cancel));
r.post('/:id/release', byId, h(c.release));
export default r;
