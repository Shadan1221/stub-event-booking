import type { BookingWithEvent } from '../domain/booking.js';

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

export interface BookingRepository {
  bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult>;
}
