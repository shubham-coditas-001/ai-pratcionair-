import { Request, Response } from 'express';
import * as visitService from '../services/visit.service';
import { ApiError } from '../utils/ApiError';
import { ctxOf } from './ctx';

export const create = async (req: Request, res: Response) => res.status(201).json({ data: await visitService.createVisit(ctxOf(req), req.body) });
export const list = async (req: Request, res: Response) => res.json({ data: await visitService.listVisits(ctxOf(req), req.query as never) });
export const get = async (req: Request, res: Response) => res.json({ data: await visitService.getVisit(ctxOf(req), req.params.id) });
export const update = async (req: Request, res: Response) => res.json({ data: await visitService.rescheduleVisit(ctxOf(req), req.params.id, req.body) });
export const cancel = async (req: Request, res: Response) => res.json({ data: await visitService.cancelVisit(ctxOf(req), req.params.id) });
export const complete = async (req: Request, res: Response) => res.json({ data: await visitService.markInterviewCompleted(ctxOf(req), req.params.id) });
export const approve = async (req: Request, res: Response) => res.json({ data: await visitService.decideWalkIn(ctxOf(req), req.params.id, true) });
export const reject = async (req: Request, res: Response) => res.json({ data: await visitService.decideWalkIn(ctxOf(req), req.params.id, false) });

export async function bulk(req: Request, res: Response) {
  if (!req.file) throw ApiError.badRequest('Attach a CSV file in field "file"');
  res.json({ data: await visitService.bulkCreate(ctxOf(req), req.file.buffer.toString('utf8')) });
}
