import { BadgeStatus } from '@prisma/client';
import { prisma, Tx } from '../config/db';

export const BadgeModel = {
  list: (status?: BadgeStatus) =>
    prisma.badge.findMany({
      where: status ? { status } : {},
      orderBy: { number: 'asc' },
      include: { visits: { where: { status: { in: ['CHECKED_IN', 'CHECKED_OUT'] } }, orderBy: { checkInAt: 'desc' }, take: 1, include: { visitor: true } } },
    }),
  findById: (id: string, db: Tx = prisma) => db.badge.findUnique({ where: { id } }),
  findByNumber: (number: string, db: Tx = prisma) => db.badge.findUnique({ where: { number } }),
  firstAvailable: (db: Tx = prisma) => db.badge.findFirst({ where: { status: 'AVAILABLE' }, orderBy: { number: 'asc' } }),
  /** Atomic claim: only succeeds if still AVAILABLE (race-safe, GRD-I-05) */
  claim: async (id: string, db: Tx = prisma) => (await db.badge.updateMany({ where: { id, status: 'AVAILABLE' }, data: { status: 'ISSUED' } })).count === 1,
  setStatus: (id: string, status: BadgeStatus, db: Tx = prisma) => db.badge.update({ where: { id }, data: { status } }),
};
