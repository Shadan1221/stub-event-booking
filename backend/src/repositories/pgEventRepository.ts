import { eq } from 'drizzle-orm';
import type { AppDatabase } from '../db/drizzle.js';
import { events } from '../db/schema.js';
import { EventCodeTakenError } from '../domain/errors.js';
import type { Event } from '../domain/event.js';
import type { CreateEventInput, EventRepository } from './eventRepository.js';

function isUniqueViolation(err: unknown): boolean {
  if (typeof err !== 'object' || err === null) {
    return false;
  }
  const pgErr = err as { code?: unknown; cause?: { code?: unknown } };
  return pgErr.code === '23505' || pgErr.cause?.code === '23505';
}

export class PgEventRepository implements EventRepository {
  constructor(private readonly db: AppDatabase) {}

  async findByCode(code: string): Promise<Event | null> {
    const [row] = await this.db.select().from(events).where(eq(events.code, code)).limit(1);
    return row ?? null;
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
      if (isUniqueViolation(err)) {
        throw new EventCodeTakenError(input.code);
      }
      throw err;
    }
  }
}
