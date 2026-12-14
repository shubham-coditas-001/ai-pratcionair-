import { Request, Response } from 'express';
import * as bookingService from '../services/booking.service';
import { ctxOf } from './ctx';

export const list = async (req: Request, res: Response) => res.json({ data: await bookingService.listBookings(req.query as never, ctxOf(req)) });
export const create = async (req: Request, res: Response) => res.status(201).json({ data: await bookingService.createBooking(ctxOf(req), req.body) });
export const update = async (req: Request, res: Response) => res.json({ data: await bookingService.updateBooking(ctxOf(req), req.params.id, req.body) });
export const extend = async (req: Request, res: Response) => res.json({ data: await bookingService.extendBooking(ctxOf(req), req.params.id, req.body.minutes) });
export const cancel = async (req: Request, res: Response) => res.json({ data: await bookingService.cancelBooking(ctxOf(req), req.params.id) });
export const release = async (req: Request, res: Response) => res.json({ data: await bookingService.releaseBooking(ctxOf(req), req.params.id) });
