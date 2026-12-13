import { and, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { bookings, events } from '../db/schema.js';
import type {
  BookAtomicInput,
  BookAtomicResult,
  BookingRepository,
  ListUserBookingsOptions,
  PaginatedBookings,
} from './bookingRepository.js';

type DbTransaction = Parameters<Parameters<AppDatabase['transaction']>[0]>[0];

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
        return this.diagnoseBookFailure(tx, input.eventId, input.now);
      }

      const unitPricePaise = updatedEvent.ticketPricePaise;
      const [createdBooking] = await tx
        .insert(bookings)
        .values({
          userId: input.userId,
          eventId: updatedEvent.id,
          tickets: input.tickets,
          unitPricePaise,
          totalPricePaise: unitPricePaise * input.tickets,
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

  listByUser(_options: ListUserBookingsOptions): Promise<PaginatedBookings> {
    return Promise.resolve({ items: [], total: 0 });
  }

  private async diagnoseBookFailure(
    tx: DbTransaction,
    eventId: string,
    now: Date,
  ): Promise<BookAtomicResult> {
    const [existing] = await tx
      .select({
        startsAt: events.startsAt,
        seatsAvailable: events.seatsAvailable,
      })
      .from(events)
      .where(and(eq(events.id, eventId), isNull(events.deletedAt)))
      .limit(1);

    if (!existing) {
      return { outcome: 'not_found' };
    }
    if (existing.startsAt.getTime() <= now.getTime()) {
      return { outcome: 'already_started' };
    }
    return {
      outcome: 'insufficient_seats',
      available: existing.seatsAvailable,
    };
  }
}
