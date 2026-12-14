import { Request, Response } from 'express';
import * as badgeService from '../services/badge.service';
import { ctxOf } from './ctx';

export const list = async (req: Request, res: Response) => res.json({ data: await badgeService.listBadges(req.query.status as never) });
export const create = async (req: Request, res: Response) => res.status(201).json({ data: await badgeService.createRange(ctxOf(req), req.body) });
export const update = async (req: Request, res: Response) => res.json({ data: await badgeService.setStatus(ctxOf(req), req.params.id, req.body.status) });
