import type { AppDatabase } from '../db/drizzle.js';
import { AppError } from '../domain/errors.js';
import type { Event } from '../domain/event.js';
import type { CreateEventInput, EventRepository } from './eventRepository.js';

export class PgEventRepository implements EventRepository {
  constructor(private readonly db: AppDatabase) {}

  findByCode(_code: string): Promise<Event | null> {
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Not implemented (${typeof this.db})`),
    );
  }

  create(_input: CreateEventInput): Promise<Event> {
    return Promise.reject(
      new AppError(501, 'NOT_IMPLEMENTED', `Not implemented (${typeof this.db})`),
    );
  }
}
