import { Prisma } from '@prisma/client';
import { prisma, Tx } from '../config/db';

export const visitInclude = {
  visitor: true,
  host: { select: { id: true, name: true, email: true } },
  badge: true,
  bookings: { where: { status: 'CONFIRMED' }, include: { room: true } },
} satisfies Prisma.VisitInclude;

export type VisitFull = Prisma.VisitGetPayload<{ include: typeof visitInclude }>;

export const VisitModel = {
  findById: (id: string, db: Tx = prisma) => db.visit.findUnique({ where: { id }, include: visitInclude }),
  findByQr: (qrToken: string) => prisma.visit.findUnique({ where: { qrToken }, include: visitInclude }),
  findMany: (where: Prisma.VisitWhereInput, orderBy: Prisma.VisitOrderByWithRelationInput = { scheduledStart: 'asc' }) =>
    prisma.visit.findMany({ where, include: visitInclude, orderBy }),
  create: (data: Prisma.VisitUncheckedCreateInput, db: Tx = prisma) => db.visit.create({ data, include: visitInclude }),
  update: (id: string, data: Prisma.VisitUncheckedUpdateInput, db: Tx = prisma) =>
    db.visit.update({ where: { id }, data, include: visitInclude }),
  codeExists: async (code: string) => (await prisma.visit.count({ where: { code } })) > 0,
};

export const VisitorModel = {
  findByPhoneOrEmail: (phone: string, email?: string | null, db: Tx = prisma) =>
    db.visitor.findFirst({ where: { OR: [{ phone }, ...(email ? [{ email }] : [])] }, orderBy: { createdAt: 'desc' } }),
  create: (data: Prisma.VisitorCreateInput, db: Tx = prisma) => db.visitor.create({ data }),
  update: (id: string, data: Prisma.VisitorUpdateInput, db: Tx = prisma) => db.visitor.update({ where: { id }, data }),
};
