import { and, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { bookings, events } from '../db/schema.js';
import type { BookAtomicInput, BookAtomicResult, BookingRepository } from './bookingRepository.js';

export class PgBookingRepository implements BookingRepository {
  constructor(private readonly db: AppDatabase) {}

  async bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult> {
    return this.db.transaction(async (tx) => {
      // Conditional atomic decrement leverages PostgreSQL row-level locking and predicate
      // re-evaluation under READ COMMITTED so concurrent bookings never oversell seats.
      const [updatedEvent] = await tx
        .update(events)
        .set({
          seatsAvailable: sql`${events.seatsAvailable} - ${input.tickets}`,
          updatedAt: input.now,
        })
        .where(
          and(
            eq(events.id, input.eventId),
            isNull(events.deletedAt),
            gt(events.startsAt, input.now),
            gte(events.seatsAvailable, input.tickets),
          ),
        )
        .returning();

      if (!updatedEvent) {
        const [existing] = await tx
          .select({
            startsAt: events.startsAt,
            seatsAvailable: events.seatsAvailable,
          })
          .from(events)
          .where(and(eq(events.id, input.eventId), isNull(events.deletedAt)))
          .limit(1);

        if (!existing) {
          return { outcome: 'not_found' };
        }
        if (existing.startsAt.getTime() <= input.now.getTime()) {
          return { outcome: 'already_started' };
        }
        return {
          outcome: 'insufficient_seats',
          available: existing.seatsAvailable,
        };
      }

      const unitPricePaise = updatedEvent.ticketPricePaise;
      const totalPricePaise = unitPricePaise * input.tickets;

      const [createdBooking] = await tx
        .insert(bookings)
        .values({
          userId: input.userId,
          eventId: updatedEvent.id,
          tickets: input.tickets,
          unitPricePaise,
          totalPricePaise,
          status: 'confirmed',
          bookedAt: input.now,
        })
        .returning();

      if (!createdBooking) {
        throw new Error('Failed to persist confirmed booking');
      }

      return {
        outcome: 'booked',
        record: {
          booking: createdBooking,
          event: updatedEvent,
        },
      };
    });
  }
}
