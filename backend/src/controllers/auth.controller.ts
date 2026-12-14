import { Request, Response, CookieOptions } from 'express';
import * as authService from '../services/auth.service';
import { UserModel } from '../models/user.model';
import { userView } from '../views/serializers/user.view';
import { ApiError } from '../utils/ApiError';
import { env } from '../config/env';

const COOKIE = 'gk_refresh';
const cookieOpts = (expires: Date): CookieOptions => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: env.nodeEnv === 'production',
  path: '/api/auth',
  expires,
});

export async function login(req: Request, res: Response) {
  const { user, accessToken, refresh } = await authService.login(req.body.email, req.body.password);
  res.cookie(COOKIE, refresh.token, cookieOpts(refresh.expiresAt));
  res.json({ data: { accessToken, user: userView(user) } });
}

export async function refresh(req: Request, res: Response) {
  const { user, accessToken, refresh } = await authService.refresh(req.cookies?.[COOKIE]);
  res.cookie(COOKIE, refresh.token, cookieOpts(refresh.expiresAt));
  res.json({ data: { accessToken, user: userView(user) } });
}

export async function logout(req: Request, res: Response) {
  await authService.logout(req.cookies?.[COOKIE]);
  res.clearCookie(COOKIE, { path: '/api/auth' });
  res.status(204).end();
}

export async function me(req: Request, res: Response) {
  const u = await UserModel.findById(req.user!.id);
  if (!u) throw ApiError.notFound();
  res.json({ data: userView(u) });
}
