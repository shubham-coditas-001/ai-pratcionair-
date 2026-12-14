import { Router } from 'express';
import * as c from '../controllers/badge.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { createBadgesSchema, listBadgesSchema, updateBadgeSchema } from '../validators/guard.validator';

const r = Router();
r.get('/', authorize('ADMIN', 'GUARD'), validate(listBadgesSchema), h(c.list));
r.post('/', authorize('ADMIN'), validate(createBadgesSchema), h(c.create));
r.patch('/:id', authorize('ADMIN', 'GUARD'), validate(updateBadgeSchema), h(c.update));
export default r;
