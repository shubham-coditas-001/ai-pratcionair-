import { Prisma } from '@prisma/client';
import { prisma, Tx } from '../config/db';

export const UserModel = {
  findByEmail: (email: string) => prisma.user.findUnique({ where: { email: email.toLowerCase() } }),
  findById: (id: string, db: Tx = prisma) => db.user.findUnique({ where: { id } }),
  list: (where: Prisma.UserWhereInput = {}) => prisma.user.findMany({ where, orderBy: { name: 'asc' } }),
  create: (data: Prisma.UserCreateInput, db: Tx = prisma) => db.user.create({ data }),
  update: (id: string, data: Prisma.UserUpdateInput, db: Tx = prisma) => db.user.update({ where: { id }, data }),
  activeByRole: (role: 'ADMIN' | 'HOST' | 'GUARD') => prisma.user.findMany({ where: { role, isActive: true } }),
};

export const RefreshTokenModel = {
  create: (userId: string, tokenHash: string, expiresAt: Date, db: Tx = prisma) =>
    db.refreshToken.create({ data: { userId, tokenHash, expiresAt } }),
  findByHash: (tokenHash: string) => prisma.refreshToken.findUnique({ where: { tokenHash }, include: { user: true } }),
  revoke: (id: string, db: Tx = prisma) => db.refreshToken.update({ where: { id }, data: { revokedAt: new Date() } }),
  revokeAllForUser: (userId: string, db: Tx = prisma) =>
    db.refreshToken.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } }),
};
