import { Router } from 'express';
import * as c from '../controllers/report.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authorize } from '../middlewares/authorize';
import { auditSchema, rangeSchema, visitorLogSchema } from '../validators/report.validator';

const r = Router();
r.get('/dashboard', h(c.dashboard));
r.get('/visitor-log', authorize('ADMIN', 'HOST'), validate(visitorLogSchema), h(c.visitorLog));
r.get('/room-utilization', authorize('ADMIN'), validate(rangeSchema), h(c.utilization));
r.get('/audit-logs', authorize('ADMIN'), validate(auditSchema), h(c.audit));
export default r;
