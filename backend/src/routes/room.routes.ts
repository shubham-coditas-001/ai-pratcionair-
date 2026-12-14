import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/room.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { availabilitySchema, createRoomSchema, updateRoomSchema } from '../validators/booking.validator';
import { idParam } from '../validators/common';

const r = Router();
r.get('/', h(c.list));
r.get('/availability', authorize('HOST', 'ADMIN'), validate(availabilitySchema), h(c.availability));
r.post('/', authorize('ADMIN'), validate(createRoomSchema), h(c.create));
r.patch('/:id', authorize('ADMIN'), validate(updateRoomSchema), h(c.update));
r.delete('/:id', authorize('ADMIN'), validate(z.object({ params: idParam })), h(c.remove));
export default r;
