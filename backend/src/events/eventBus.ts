import { EventEmitter } from 'events';

export type DomainEvents = {
  'visit.created': { visitId: string };
  'visit.rescheduled': { visitId: string };
  'visit.cancelled': { visitId: string };
  'visitor.arrived': { visitId: string };
  'walkin.approval_required': { visitId: string };
  'walkin.decided': { visitId: string; approved: boolean };
  'visit.overstay': { visitId: string };
  'booking.updated': { bookingId: string; change: 'updated' | 'cancelled' };
  'booking.reminder': { bookingId: string };
};

class TypedBus extends EventEmitter {
  emitEvent<K extends keyof DomainEvents>(name: K, payload: DomainEvents[K]) { return this.emit(name, payload); }
  onEvent<K extends keyof DomainEvents>(name: K, fn: (p: DomainEvents[K]) => void | Promise<void>) {
    return this.on(name, (p) => {
      Promise.resolve(fn(p)).catch((e) => console.error(`[event ${name}]`, e));
    });
  }
}

export const eventBus = new TypedBus();
