import { NotificationModel } from '../models/notification.model';
import { sseHub } from './sse.hub';
import { ApiError } from '../utils/ApiError';
import { notificationView } from '../views/serializers/notification.view';

export async function notify(userId: string, n: { type: string; title: string; body: string; link?: string }) {
  const created = await NotificationModel.create({ userId, ...n });
  sseHub.publish(userId, 'notification', notificationView(created));
  return created;
}

export async function list(userId: string) {
  const [items, unread] = await Promise.all([NotificationModel.listForUser(userId), NotificationModel.unreadCount(userId)]);
  return { items: items.map(notificationView), unread };
}

export async function markRead(userId: string, id: string) {
  const n = await NotificationModel.findById(id);
  if (!n || n.userId !== userId) throw ApiError.notFound('Notification not found');
  return notificationView(await NotificationModel.markRead(id));
}

export const markAllRead = (userId: string) => NotificationModel.markAllRead(userId);
