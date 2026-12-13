import { z } from 'zod';
import { toBookingDto, type BookingDto } from '../domain/booking.js';
import type { Clock } from '../domain/clock.js';
import {
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
} from '../domain/errors.js';
import { parseOrThrow } from '../domain/validation.js';
import type { BookingRepository } from '../repositories/bookingRepository.js';

const eventIdSchema = z.uuid('Invalid event ID');

// Reject coerced strings, floats, zero, negatives, and unknown fields at the API boundary.
const bookTicketsSchema = z
  .object({
    tickets: z
      .number('Tickets must be a whole number')
      .int('Tickets must be a whole number')
      .min(1, 'Tickets must be at least 1'),
  })
  .strict();

export class BookingService {
  constructor(
    private readonly bookingRepository: BookingRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Reserves seats and snapshots ticket pricing inside a single atomic transaction.
   */
  async book(userId: string, eventId: unknown, input: unknown): Promise<BookingDto> {
    const parsedEventId = parseOrThrow(eventIdSchema, eventId, 'Invalid event ID');
    const parsedBody = parseOrThrow(bookTicketsSchema, input, 'Invalid booking payload');
    const now = this.clock.now();

    const result = await this.bookingRepository.bookAtomic({
      userId,
      eventId: parsedEventId,
      tickets: parsedBody.tickets,
      now,
    });

    switch (result.outcome) {
      case 'not_found':
        throw new EventNotFoundError(parsedEventId);
      case 'already_started':
        throw new EventAlreadyStartedError('Cannot book an event that has already started');
      case 'insufficient_seats':
        throw new InsufficientSeatsError(result.available, parsedBody.tickets);
      case 'booked':
        return toBookingDto(result.record, now);
    }
  }
}
