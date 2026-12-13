import { and, asc, count, desc, eq, gt, isNull } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { events } from '../db/schema.js';
import { AppError, EventCodeTakenError } from '../domain/errors.js';
import type { Event } from '../domain/event.js';
import type {
  CreateEventInput,
  EventRepository,
  EventSort,
  ListUpcomingOptions,
  PaginatedEvents,
  SearchEventsOptions,
} from './eventRepository.js';
import { isPgUniqueViolation } from './pgErrors.js';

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

  async listUpcoming(options: ListUpcomingOptions): Promise<PaginatedEvents> {
    const whereClause = and(isNull(events.deletedAt), gt(events.startsAt, options.now));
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

  searchEvents(_options: SearchEventsOptions): Promise<PaginatedEvents> {
    return Promise.reject(new AppError(501, 'NOT_IMPLEMENTED', 'Search events not implemented'));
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
}
