import { VisitStatus } from '@prisma/client';
import { ApiError } from '../utils/ApiError';

const TRANSITIONS: Record<VisitStatus, VisitStatus[]> = {
  WALK_IN_PENDING: ['EXPECTED', 'CANCELLED'],
  EXPECTED: ['CHECKED_IN', 'CANCELLED', 'NO_SHOW'],
  CHECKED_IN: ['CHECKED_OUT'],
  CHECKED_OUT: [],
  NO_SHOW: [],
  CANCELLED: [],
};

export const canTransition = (from: VisitStatus, to: VisitStatus) => TRANSITIONS[from].includes(to);

export function assertTransition(from: VisitStatus, to: VisitStatus) {
  if (!canTransition(from, to)) throw ApiError.conflict('INVALID_STATUS', `Cannot move visit from ${from} to ${to}`);
}
