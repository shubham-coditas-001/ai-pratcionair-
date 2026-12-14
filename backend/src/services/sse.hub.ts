import { Response } from 'express';

/** In-memory SSE connections per user (NT-3). Single-instance; swap for Redis pub/sub when scaling out. */
class SseHub {
  private clients = new Map<string, Set<Response>>();

  add(userId: string, res: Response) {
    if (!this.clients.has(userId)) this.clients.set(userId, new Set());
    this.clients.get(userId)!.add(res);
  }

  remove(userId: string, res: Response) {
    const set = this.clients.get(userId);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) this.clients.delete(userId);
  }

  publish(userId: string, event: string, data: unknown) {
    const set = this.clients.get(userId);
    if (!set) return 0;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) res.write(payload);
    return set.size;
  }

  count(userId: string) { return this.clients.get(userId)?.size ?? 0; }
}

export const sseHub = new SseHub();
