import { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';
import { sseHub } from '../services/sse.hub';

export const list = async (req: Request, res: Response) => res.json({ data: await notificationService.list(req.user!.id) });
export const markRead = async (req: Request, res: Response) => res.json({ data: await notificationService.markRead(req.user!.id, req.params.id) });
export const markAllRead = async (req: Request, res: Response) => {
  await notificationService.markAllRead(req.user!.id);
  res.status(204).end();
};

/** NT-3: Server-Sent Events stream */
export function stream(req: Request, res: Response) {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
  res.flushHeaders();
  res.write(`event: ready\ndata: {}\n\n`);
  const userId = req.user!.id;
  sseHub.add(userId, res);
  const ping = setInterval(() => res.write(`: ping\n\n`), 25_000);
  req.on('close', () => {
    clearInterval(ping);
    sseHub.remove(userId, res);
  });
}
