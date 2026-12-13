import type { AppDatabase } from '../db/drizzle.js';
import type { BookAtomicInput, BookAtomicResult, BookingRepository } from './bookingRepository.js';

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly db: AppDatabase) {}

  bookAtomic(_input: BookAtomicInput): Promise<BookAtomicResult> {
    return Promise.reject(
      new Error(`PgBookingRepository.bookAtomic not implemented (${typeof this.db})`),
    );
  }
}
