import { Router } from 'express';
import * as c from '../controllers/user.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { createUserSchema, listUsersSchema, updateUserSchema } from '../validators/auth.validator';

const r = Router();
r.get('/hosts', h(c.hosts)); // any role: host picker for walk-ins / admin visit creation
r.get('/', authorize('ADMIN'), validate(listUsersSchema), h(c.list));
r.post('/', authorize('ADMIN'), validate(createUserSchema), h(c.create));
r.patch('/:id', authorize('ADMIN'), validate(updateUserSchema), h(c.update));
export default r;
