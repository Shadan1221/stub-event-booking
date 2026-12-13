import { z } from 'zod';
import { toBookingDto, type BookingDto } from '../domain/booking.js';
import type { Clock } from '../domain/clock.js';
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventAlreadyStartedError,
  EventNotFoundError,
  ForbiddenError,
  InsufficientSeatsError,
} from '../domain/errors.js';
import {
  createPaginationSchema,
  parseOrThrow,
  strictPositiveIntSchema,
  uuidParamSchema,
} from '../domain/validation.js';
import type { BookingListResult, BookingRepository } from '../repositories/bookingRepository.js';

const eventIdSchema = uuidParamSchema('event ID');
const bookingIdSchema = uuidParamSchema('booking ID');

// Reject coerced strings, floats, zero, negatives, and unknown fields at the API boundary.
const bookTicketsSchema = z
  .object({
    tickets: strictPositiveIntSchema('Tickets'),
  })
  .strict();

const listBookingsQuerySchema = createPaginationSchema(20);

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

  /**
   * Lists only the authenticated caller's bookings sorted newest first with derived cancel eligibility.
   */
  async listMyBookings(userId: string, query: unknown): Promise<BookingListResult> {
    const parsed = parseOrThrow(listBookingsQuerySchema, query ?? {}, 'Invalid booking pagination');
    const now = this.clock.now();
    const result = await this.bookingRepository.listByUser({
      userId,
      page: parsed.page,
      limit: parsed.limit,
    });

    return {
      items: result.items.map((record) => toBookingDto(record, now)),
      total: result.total,
      page: parsed.page,
      limit: parsed.limit,
    };
  }

  /**
   * Cancels a confirmed booking owned by the caller before the event starts and restores seats.
   */
  async cancel(userId: string, bookingId: unknown): Promise<BookingDto> {
    const parsedBookingId = parseOrThrow(bookingIdSchema, bookingId, 'Invalid booking ID');
    const now = this.clock.now();

    const result = await this.bookingRepository.cancelAtomic({
      userId,
      bookingId: parsedBookingId,
      now,
    });

    switch (result.outcome) {
      case 'not_found':
        throw new BookingNotFoundError(parsedBookingId);
      case 'forbidden':
        throw new ForbiddenError('Only the booking owner can cancel this booking');
      case 'already_cancelled':
        throw new BookingAlreadyCancelledError(parsedBookingId);
      case 'already_started':
        throw new EventAlreadyStartedError('Cannot cancel a booking after the event has started');
      case 'cancelled':
        return toBookingDto(result.record, now);
    }
  }
}
