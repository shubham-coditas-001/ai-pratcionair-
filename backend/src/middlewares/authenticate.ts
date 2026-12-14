import { NextFunction, Request, Response } from 'express';
import jwt, { TokenExpiredError } from 'jsonwebtoken';
import { env } from '../config/env';
import { ApiError } from '../utils/ApiError';

export interface AccessPayload { sub: string; role: 'ADMIN' | 'HOST' | 'GUARD'; name: string; email: string }

export function authenticate(req: Request, _res: Response, next: NextFunction) {
  const header = req.headers.authorization;
  // SSE (EventSource) can't set headers -> allow ?token= for the stream endpoint only
  const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.query.access_token as string | undefined);
  if (!token) return next(ApiError.unauthorized());
  try {
    const p = jwt.verify(token, env.jwtSecret) as AccessPayload;
    req.user = { id: p.sub, role: p.role, name: p.name, email: p.email };
    next();
  } catch (e) {
    next(e instanceof TokenExpiredError ? ApiError.unauthorized('Token expired', 'TOKEN_EXPIRED') : ApiError.unauthorized('Invalid token'));
  }
}
