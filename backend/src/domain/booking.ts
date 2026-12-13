import type { EventCategory } from './event.js';

export type BookingStatus = 'confirmed' | 'cancelled';

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: Date;
  cancelledAt: Date | null;
}

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPricePaise: number;
  seatsAvailable: number;
  deletedAt: Date | null;
}

export interface BookingWithEvent {
  booking: Booking;
  event: BookingEventSummary;
}

export interface BookingEventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
  deletedAt: string | null;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  cancellable: boolean;
  cancellableReason: string | null;
  event: BookingEventDto;
}

export function deriveCancellationState(
  booking: Pick<Booking, 'status'>,
  event: Pick<BookingEventSummary, 'startsAt' | 'deletedAt'>,
  now: Date,
): { cancellable: boolean; cancellableReason: string | null } {
  if (booking.status === 'cancelled') {
    return { cancellable: false, cancellableReason: 'ALREADY_CANCELLED' };
  }
  if (event.deletedAt !== null) {
    return { cancellable: false, cancellableReason: 'EVENT_REMOVED' };
  }
  if (event.startsAt.getTime() <= now.getTime()) {
    return { cancellable: false, cancellableReason: 'EVENT_ALREADY_STARTED' };
  }
  return { cancellable: true, cancellableReason: null };
}

export function toBookingDto(record: BookingWithEvent, now: Date): BookingDto {
  const { booking, event } = record;
  const cancellation = deriveCancellationState(booking, event, now);

  return {
    id: booking.id,
    userId: booking.userId,
    eventId: booking.eventId,
    tickets: booking.tickets,
    unitPricePaise: booking.unitPricePaise,
    totalPricePaise: booking.totalPricePaise,
    status: booking.status,
    bookedAt: booking.bookedAt.toISOString(),
    cancelledAt: booking.cancelledAt ? booking.cancelledAt.toISOString() : null,
    cancellable: cancellation.cancellable,
    cancellableReason: cancellation.cancellableReason,
    event: {
      id: event.id,
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAt: event.startsAt.toISOString(),
      ticketPricePaise: event.ticketPricePaise,
      seatsAvailable: event.seatsAvailable,
      deletedAt: event.deletedAt ? event.deletedAt.toISOString() : null,
    },
  };
}
