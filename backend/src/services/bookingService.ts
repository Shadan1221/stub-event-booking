import type { BookingDto } from '../domain/booking.js';
import type { Clock } from '../domain/clock.js';
import type { BookingRepository } from '../repositories/bookingRepository.js';

export class BookingService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly clock: Clock,
  ) {}

  book(_userId: string, _eventId: unknown, _input: unknown): Promise<BookingDto> {
    return Promise.reject(
      new Error(
        `BookingService.book not implemented (${this.bookingRepository.constructor.name} @ ${this.clock.now().toISOString()})`,
      ),
    );
  }
}
