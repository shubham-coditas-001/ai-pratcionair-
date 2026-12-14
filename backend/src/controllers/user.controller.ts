import { Request, Response } from 'express';
import * as userService from '../services/user.service';
import { ctxOf } from './ctx';

export async function list(req: Request, res: Response) {
  res.json({ data: await userService.listUsers(req.query as never) });
}
export async function hosts(req: Request, res: Response) {
  res.json({ data: await userService.listHosts(req.query.q as string | undefined) });
}
export async function create(req: Request, res: Response) {
  res.status(201).json({ data: await userService.createUser(ctxOf(req), req.body) });
}
export async function update(req: Request, res: Response) {
  res.json({ data: await userService.updateUser(ctxOf(req), req.params.id, req.body) });
}
