import { and, count, desc, eq, gt, gte, isNull, sql } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { bookings, events } from '../db/schema.js';
import type {
  BookAtomicInput,
  BookAtomicResult,
  BookingRepository,
  CancelAtomicInput,
  CancelAtomicResult,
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

  async listByUser(options: ListUserBookingsOptions): Promise<PaginatedBookings> {
    const offset = (options.page - 1) * options.limit;
    const whereClause = eq(bookings.userId, options.userId);
    const [countRow] = await this.db.select({ total: count() }).from(bookings).where(whereClause);

    const rows = await this.db
      .select({
        booking: bookings,
        event: {
          id: events.id,
          code: events.code,
          name: events.name,
          venue: events.venue,
          category: events.category,
          startsAt: events.startsAt,
          ticketPricePaise: events.ticketPricePaise,
          seatsAvailable: events.seatsAvailable,
          deletedAt: events.deletedAt,
        },
      })
      .from(bookings)
      .innerJoin(events, eq(bookings.eventId, events.id))
      .where(whereClause)
      .orderBy(desc(bookings.bookedAt), desc(bookings.id))
      .limit(options.limit)
      .offset(offset);

    return {
      items: rows,
      total: countRow?.total ?? 0,
    };
  }

  async cancelAtomic(input: CancelAtomicInput): Promise<CancelAtomicResult> {
    return this.db.transaction(async (tx) => {
      const [row] = await tx
        .select({
          booking: bookings,
          event: {
            id: events.id,
            code: events.code,
            name: events.name,
            venue: events.venue,
            category: events.category,
            startsAt: events.startsAt,
            ticketPricePaise: events.ticketPricePaise,
            seatsAvailable: events.seatsAvailable,
            deletedAt: events.deletedAt,
          },
        })
        .from(bookings)
        .innerJoin(events, eq(bookings.eventId, events.id))
        .where(eq(bookings.id, input.bookingId))
        .limit(1);

      if (!row) {
        return { outcome: 'not_found' };
      }
      if (row.booking.userId !== input.userId) {
        return { outcome: 'forbidden' };
      }
      if (row.booking.status === 'cancelled') {
        return { outcome: 'already_cancelled' };
      }
      if (row.event.startsAt.getTime() <= input.now.getTime()) {
        return { outcome: 'already_started' };
      }

      // Conditional status flip ensures two concurrent cancels cannot both restore seats.
      const [updatedBooking] = await tx
        .update(bookings)
        .set({
          status: 'cancelled',
          cancelledAt: input.now,
        })
        .where(
          and(
            eq(bookings.id, input.bookingId),
            eq(bookings.userId, input.userId),
            eq(bookings.status, 'confirmed'),
          ),
        )
        .returning();

      if (!updatedBooking) {
        return { outcome: 'already_cancelled' };
      }

      const [updatedEvent] = await tx
        .update(events)
        .set({
          seatsAvailable: sql`${events.seatsAvailable} + ${updatedBooking.tickets}`,
          updatedAt: input.now,
        })
        .where(eq(events.id, updatedBooking.eventId))
        .returning({
          id: events.id,
          code: events.code,
          name: events.name,
          venue: events.venue,
          category: events.category,
          startsAt: events.startsAt,
          ticketPricePaise: events.ticketPricePaise,
          seatsAvailable: events.seatsAvailable,
          deletedAt: events.deletedAt,
        });

      if (!updatedEvent) {
        throw new Error('Failed to restore seats on cancelled booking');
      }

      return {
        outcome: 'cancelled',
        record: {
          booking: updatedBooking,
          event: updatedEvent,
        },
      };
    });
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
