import { Request, Response } from 'express';
import * as reportService from '../services/report.service';
import { ctxOf } from './ctx';

export async function visitorLog(req: Request, res: Response) {
  const { from, to, hostId, format } = req.query as { from: string; to: string; hostId?: string; format: 'json' | 'xlsx' | 'pdf' };
  const rows = await reportService.visitorLog(ctxOf(req), from, to, hostId);
  const name = `visitor-log_${from}_${to}`;
  if (format === 'xlsx') {
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.xlsx"`);
    return res.send(await reportService.toXlsx(rows));
  }
  if (format === 'pdf') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${name}.pdf"`);
    return res.send(await reportService.toPdf(rows, `Visitor log ${from} to ${to}`));
  }
  res.json({ data: rows });
}

export const utilization = async (req: Request, res: Response) => {
  const { from, to } = req.query as { from: string; to: string };
  res.json({ data: { rooms: await reportService.roomUtilization(from, to), noShows: await reportService.noShowStats(from, to) } });
};
export const dashboard = async (req: Request, res: Response) => res.json({ data: await reportService.dashboard(ctxOf(req)) });
export const audit = async (req: Request, res: Response) => res.json({ data: await reportService.auditLogs(req.query as never) });
