import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { User } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../config/db';
import { UserModel, RefreshTokenModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { generateToken, sha256 } from '../utils/codes.hash';

const DUMMY_HASH = bcrypt.hashSync('dummy-password-for-timing', 10);

export const hashPassword = (p: string) => bcrypt.hash(p, 10);

export function signAccess(u: Pick<User, 'id' | 'role' | 'name' | 'email'>) {
  return jwt.sign({ sub: u.id, role: u.role, name: u.name, email: u.email }, env.jwtSecret, { expiresIn: env.accessTtl as jwt.SignOptions['expiresIn'] });
}

async function issueRefresh(userId: string) {
  const token = generateToken();
  const expiresAt = new Date(Date.now() + env.refreshTtlDays * 86400_000);
  await RefreshTokenModel.create(userId, sha256(token), expiresAt);
  return { token, expiresAt };
}

export async function login(email: string, password: string) {
  const user = await UserModel.findByEmail(email);
  // compare against dummy hash when user missing to avoid timing-based enumeration
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !ok) throw ApiError.unauthorized('Invalid email or password', 'INVALID_CREDENTIALS');
  if (!user.isActive) throw ApiError.forbidden('User is deactivated', 'USER_INACTIVE');
  const refresh = await issueRefresh(user.id);
  return { user, accessToken: signAccess(user), refresh };
}

/** Rotates refresh token */
export async function refresh(token: string | undefined) {
  if (!token) throw ApiError.unauthorized('No refresh token');
  const row = await RefreshTokenModel.findByHash(sha256(token));
  if (!row || row.revokedAt || row.expiresAt < new Date()) {
    // reuse of a revoked token -> revoke all sessions of that user
    if (row?.revokedAt) await RefreshTokenModel.revokeAllForUser(row.userId);
    throw ApiError.unauthorized('Invalid refresh token');
  }
  if (!row.user.isActive) throw ApiError.unauthorized('User is deactivated');
  await RefreshTokenModel.revoke(row.id);
  const next = await issueRefresh(row.userId);
  return { user: row.user, accessToken: signAccess(row.user), refresh: next };
}

export async function logout(token: string | undefined) {
  if (!token) return;
  const row = await RefreshTokenModel.findByHash(sha256(token));
  if (row && !row.revokedAt) await RefreshTokenModel.revoke(row.id);
}

export { prisma };
