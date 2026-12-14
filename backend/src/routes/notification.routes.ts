import { Router } from 'express';
import { z } from 'zod';
import * as c from '../controllers/notification.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { idParam } from '../validators/common';

const r = Router();
r.get('/', h(c.list));
r.get('/stream', c.stream);
r.post('/read-all', h(c.markAllRead));
r.patch('/:id/read', validate(z.object({ params: idParam })), h(c.markRead));
export default r;
