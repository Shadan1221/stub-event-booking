import { and, asc, count, desc, eq, gt, gte, ilike, isNull, lte, sql, type SQL } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { bookings, events } from '../db/schema.js';
import { EventCodeTakenError } from '../domain/errors.js';
import type { Event } from '../domain/event.js';
import type {
  CreateEventInput,
  EventRepository,
  EventSort,
  ListUpcomingOptions,
  PaginatedEvents,
  SearchEventsOptions,
  UpdateEventInput,
} from './eventRepository.js';
import { isPgUniqueViolation } from './pgErrors.js';

function escapeIlike(term: string): string {
  return term.replace(/[\\%_]/g, '\\$&');
}

function eventOrderBy(sort: EventSort) {
  switch (sort) {
    case 'startsAt:asc':
      return [asc(events.startsAt), asc(events.id)];
    case 'startsAt:desc':
      return [desc(events.startsAt), asc(events.id)];
    case 'price:asc':
      return [asc(events.ticketPricePaise), asc(events.startsAt), asc(events.id)];
    case 'price:desc':
      return [desc(events.ticketPricePaise), asc(events.startsAt), asc(events.id)];
  }
}

export class PgEventRepository implements EventRepository {
  constructor(private readonly db: AppDatabase) {}

  async findByCode(code: string): Promise<Event | null> {
    const [row] = await this.db.select().from(events).where(eq(events.code, code)).limit(1);
    return row ?? null;
  }

  async findById(id: string): Promise<Event | null> {
    const [row] = await this.db
      .select()
      .from(events)
      .where(and(eq(events.id, id), isNull(events.deletedAt)))
      .limit(1);
    return row ?? null;
  }

  async update(id: string, input: UpdateEventInput): Promise<Event | null> {
    try {
      const [updated] = await this.db
        .update(events)
        .set({
          ...(input.code !== undefined ? { code: input.code } : {}),
          ...(input.name !== undefined ? { name: input.name } : {}),
          ...(input.venue !== undefined ? { venue: input.venue } : {}),
          ...(input.category !== undefined ? { category: input.category } : {}),
          ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
          ...(input.ticketPricePaise !== undefined
            ? { ticketPricePaise: input.ticketPricePaise }
            : {}),
          updatedAt: input.updatedAt,
        })
        .where(and(eq(events.id, id), isNull(events.deletedAt)))
        .returning();

      return updated ?? null;
    } catch (err) {
      if (isPgUniqueViolation(err) && input.code) {
        throw new EventCodeTakenError(input.code);
      }
      throw err;
    }
  }

  async addSeats(id: string, seats: number, updatedAt: Date): Promise<Event | null> {
    const [updated] = await this.db
      .update(events)
      .set({
        seatsAvailable: sql`${events.seatsAvailable} + ${seats}`,
        updatedAt,
      })
      .where(and(eq(events.id, id), isNull(events.deletedAt)))
      .returning();
    return updated ?? null;
  }

  async hasConfirmedBookings(eventId: string): Promise<boolean> {
    const [row] = await this.db
      .select({ id: bookings.id })
      .from(bookings)
      .where(and(eq(bookings.eventId, eventId), eq(bookings.status, 'confirmed')))
      .limit(1);
    return row !== undefined;
  }

  async softDelete(id: string, deletedAt: Date): Promise<boolean> {
    const [deleted] = await this.db
      .update(events)
      .set({ deletedAt, updatedAt: deletedAt })
      .where(and(eq(events.id, id), isNull(events.deletedAt)))
      .returning({ id: events.id });
    return deleted !== undefined;
  }

  async listUpcoming(options: ListUpcomingOptions): Promise<PaginatedEvents> {
    const whereClause = and(isNull(events.deletedAt), gt(events.startsAt, options.now));
    return this.queryPaged(whereClause, options);
  }

  async searchEvents(options: SearchEventsOptions): Promise<PaginatedEvents> {
    const conditions: SQL[] = [isNull(events.deletedAt)];

    if (!options.includePast) {
      conditions.push(gt(events.startsAt, options.now));
    }
    if (options.name) {
      conditions.push(ilike(events.name, `%${escapeIlike(options.name)}%`));
    }
    if (options.venue) {
      conditions.push(ilike(events.venue, `%${escapeIlike(options.venue)}%`));
    }
    if (options.category) {
      conditions.push(eq(events.category, options.category));
    }
    if (options.from) {
      conditions.push(gte(events.startsAt, options.from));
    }
    if (options.to) {
      conditions.push(lte(events.startsAt, options.to));
    }
    if (options.minPrice !== undefined) {
      conditions.push(gte(events.ticketPricePaise, options.minPrice));
    }
    if (options.maxPrice !== undefined) {
      conditions.push(lte(events.ticketPricePaise, options.maxPrice));
    }

    return this.queryPaged(and(...conditions), options);
  }

  async create(input: CreateEventInput): Promise<Event> {
    try {
      const [created] = await this.db
        .insert(events)
        .values({
          code: input.code,
          name: input.name,
          venue: input.venue,
          category: input.category,
          startsAt: input.startsAt,
          ticketPricePaise: input.ticketPricePaise,
          seatsAvailable: input.seatsAvailable,
        })
        .returning();

      if (!created) {
        throw new Error('Failed to insert event record');
      }
      return created;
    } catch (err) {
      if (isPgUniqueViolation(err)) {
        throw new EventCodeTakenError(input.code);
      }
      throw err;
    }
  }

  private async queryPaged(
    whereClause: SQL | undefined,
    options: ListUpcomingOptions,
  ): Promise<PaginatedEvents> {
    const offset = (options.page - 1) * options.limit;
    const [countRow] = await this.db.select({ total: count() }).from(events).where(whereClause);

    const items = await this.db
      .select()
      .from(events)
      .where(whereClause)
      .orderBy(...eventOrderBy(options.sort))
      .limit(options.limit)
      .offset(offset);

    return {
      items,
      total: countRow?.total ?? 0,
    };
  }
}
