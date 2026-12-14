import { Prisma, Role } from '@prisma/client';
import { prisma } from '../config/db';
import { UserModel, RefreshTokenModel } from '../models/user.model';
import { ApiError } from '../utils/ApiError';
import { hashPassword } from './auth.service';
import { audit, AuditCtx } from './audit.service';
import { userView } from '../views/serializers/user.view';

export async function listUsers(filter: { role?: Role; q?: string }) {
  const where: Prisma.UserWhereInput = {};
  if (filter.role) where.role = filter.role;
  if (filter.q) where.OR = [{ name: { contains: filter.q, mode: 'insensitive' } }, { email: { contains: filter.q, mode: 'insensitive' } }];
  return (await UserModel.list(where)).map(userView);
}

/** Lightweight host directory for pickers (any authenticated user) */
export async function listHosts(q?: string) {
  const users = await UserModel.list({
    isActive: true,
    role: { in: ['HOST', 'ADMIN'] },
    ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}),
  });
  return users.map((u) => ({ id: u.id, name: u.name, email: u.email }));
}

export async function createUser(ctx: AuditCtx, input: { name: string; email: string; phone?: string; role: Role; password: string }) {
  if (await UserModel.findByEmail(input.email)) throw ApiError.conflict('EMAIL_EXISTS', 'Email already registered');
  return prisma.$transaction(async (tx) => {
    const u = await UserModel.create(
      { name: input.name, email: input.email.toLowerCase(), phone: input.phone, role: input.role, passwordHash: await hashPassword(input.password) },
      tx,
    );
    await audit(tx, ctx, 'user.create', 'User', u.id, null, u);
    return userView(u);
  });
}

export async function updateUser(
  ctx: AuditCtx,
  id: string,
  input: { name?: string; phone?: string | null; role?: Role; password?: string; isActive?: boolean },
) {
  const before = await UserModel.findById(id);
  if (!before) throw ApiError.notFound('User not found');
  if (id === ctx.actorId && (input.isActive === false || (input.role && input.role !== 'ADMIN')))
    throw ApiError.badRequest('You cannot deactivate or demote yourself');
  return prisma.$transaction(async (tx) => {
    const { password, ...rest } = input;
    const data: Prisma.UserUpdateInput = { ...rest };
    if (password) data.passwordHash = await hashPassword(password);
    const after = await UserModel.update(id, data, tx);
    if (input.isActive === false || password) await RefreshTokenModel.revokeAllForUser(id, tx);
    await audit(tx, ctx, input.isActive === false ? 'user.deactivate' : 'user.update', 'User', id, before, after);
    return userView(after);
  });
}
