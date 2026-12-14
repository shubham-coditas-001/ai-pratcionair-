import { Request, Response } from 'express';
import * as guardService from '../services/guard.service';
import { ctxOf } from './ctx';

export const today = async (req: Request, res: Response) => res.json({ data: await guardService.todayVisits(req.query.q as string | undefined) });
export const byQr = async (req: Request, res: Response) => res.json({ data: await guardService.byQr(req.params.token) });
export const suggestBadge = async (_req: Request, res: Response) => res.json({ data: await guardService.suggestBadge() });
export const checkIn = async (req: Request, res: Response) => res.json({ data: await guardService.checkIn(ctxOf(req), req.params.id, req.body) });
export const checkOut = async (req: Request, res: Response) => res.json({ data: await guardService.checkOut(ctxOf(req), req.params.id, req.body.badgeReturned) });
export const checkOutByBadge = async (req: Request, res: Response) =>
  res.json({ data: await guardService.checkOutByBadge(ctxOf(req), req.body.badgeNumber, req.body.badgeReturned) });
export const walkIn = async (req: Request, res: Response) => res.status(201).json({ data: await guardService.createWalkIn(ctxOf(req), req.body) });
export const overstays = async (_req: Request, res: Response) => res.json({ data: await guardService.overstayList() });
