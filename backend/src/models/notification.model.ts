import { prisma } from '../config/db';

export const NotificationModel = {
  create: (data: { userId: string; type: string; title: string; body: string; link?: string }) => prisma.notification.create({ data }),
  listForUser: (userId: string, limit = 50) =>
    prisma.notification.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: limit }),
  unreadCount: (userId: string) => prisma.notification.count({ where: { userId, readAt: null } }),
  findById: (id: string) => prisma.notification.findUnique({ where: { id } }),
  markRead: (id: string) => prisma.notification.update({ where: { id }, data: { readAt: new Date() } }),
  markAllRead: (userId: string) => prisma.notification.updateMany({ where: { userId, readAt: null }, data: { readAt: new Date() } }),
};
