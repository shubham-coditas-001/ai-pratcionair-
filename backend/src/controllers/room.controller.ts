import { Request, Response } from 'express';
import * as roomService from '../services/room.service';
import { ctxOf } from './ctx';

export const list = async (req: Request, res: Response) =>
  res.json({ data: await roomService.listRooms(req.user!.role === 'ADMIN' && req.query.all === 'true') });
export const create = async (req: Request, res: Response) => res.status(201).json({ data: await roomService.createRoom(ctxOf(req), req.body) });
export const update = async (req: Request, res: Response) => res.json({ data: await roomService.updateRoom(ctxOf(req), req.params.id, req.body) });
export const remove = async (req: Request, res: Response) => res.json({ data: await roomService.deactivateRoom(ctxOf(req), req.params.id) });
export const availability = async (req: Request, res: Response) => {
  const q = req.query as unknown as { start: Date; end: Date; capacity?: number };
  res.json({ data: await roomService.availableRooms(q.start, q.end, q.capacity) });
};
