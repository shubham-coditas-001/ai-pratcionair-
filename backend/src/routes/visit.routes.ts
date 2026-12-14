import { Router } from 'express';
import multer from 'multer';
import * as c from '../controllers/visit.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { createVisitSchema, idParam, listVisitsSchema, updateVisitSchema } from '../validators/visit.validator';
import { z } from 'zod';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 2 * 1024 * 1024 } });
const byId = validate(z.object({ params: idParam }));

const r = Router();
r.use(authorize('HOST', 'ADMIN'));
r.get('/', validate(listVisitsSchema), h(c.list));
r.post('/', validate(createVisitSchema), h(c.create));
r.post('/bulk', upload.single('file'), h(c.bulk));
r.get('/:id', byId, h(c.get));
r.patch('/:id', validate(updateVisitSchema), h(c.update));
r.post('/:id/cancel', byId, h(c.cancel));
r.post('/:id/complete', byId, h(c.complete));
r.post('/:id/approve', byId, h(c.approve));
r.post('/:id/reject', byId, h(c.reject));
export default r;
