import type { BookingDto, BookingWithEvent } from '../domain/booking.js';

export interface BookAtomicInput {
  userId: string;
  eventId: string;
  tickets: number;
  now: Date;
}

export type BookAtomicResult =
  | { outcome: 'booked'; record: BookingWithEvent }
  | { outcome: 'not_found' }
  | { outcome: 'already_started' }
  | { outcome: 'insufficient_seats'; available: number };

export interface ListUserBookingsOptions {
  userId: string;
  page: number;
  limit: number;
}

export interface PaginatedBookings {
  items: BookingWithEvent[];
  total: number;
}

export interface BookingListResult {
  items: BookingDto[];
  total: number;
  page: number;
  limit: number;
}

export interface CancelAtomicInput {
  userId: string;
  bookingId: string;
  now: Date;
}

export type CancelAtomicResult =
  | { outcome: 'cancelled'; record: BookingWithEvent }
  | { outcome: 'not_found' }
  | { outcome: 'forbidden' }
  | { outcome: 'already_cancelled' }
  | { outcome: 'already_started' };

export interface BookingRepository {
  bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult>;
  listByUser(options: ListUserBookingsOptions): Promise<PaginatedBookings>;
  cancelAtomic(input: CancelAtomicInput): Promise<CancelAtomicResult>;
}
