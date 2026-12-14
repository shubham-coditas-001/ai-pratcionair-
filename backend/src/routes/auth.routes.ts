import { Router } from 'express';
import * as c from '../controllers/auth.controller';
import { asyncHandler as h } from '../utils/asyncHandler';
import { validate } from '../middlewares/validate';
import { authenticate } from '../middlewares/authenticate';
import { loginLimiter } from '../middlewares/rateLimiter';
import { loginSchema } from '../validators/auth.validator';

const r = Router();
r.post('/login', loginLimiter, validate(loginSchema), h(c.login));
r.post('/refresh', h(c.refresh));
r.post('/logout', h(c.logout));
r.get('/me', authenticate, h(c.me));
export default r;
