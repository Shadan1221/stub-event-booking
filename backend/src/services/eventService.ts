import { z } from 'zod';
import type { Clock } from '../domain/clock.js';
import { AppError, EventCodeTakenError, ValidationError } from '../domain/errors.js';
import { normalizeEventCode, toEventDto, type EventDto } from '../domain/event.js';
import { parseOrThrow } from '../domain/validation.js';
import type { EventListResult, EventRepository } from '../repositories/eventRepository.js';

const createEventSchema = z.object({
  code: z
    .string()
    .trim()
    .min(1, 'Event code is required')
    .max(32, 'Event code is too long')
    .transform(normalizeEventCode),
  name: z.string().trim().min(1, 'Event name is required').max(160),
  venue: z.string().trim().min(1, 'Venue is required').max(160),
  category: z.enum(['concert', 'conference', 'sports', 'theatre']),
  startsAt: z.iso.datetime({ offset: true }).transform((iso) => new Date(iso)),
  ticketPricePaise: z.number().int().min(0),
  seatsAvailable: z.number().int().min(0),
});

/**
 * Coordinates event catalogue creation and lifecycle business rules.
 */
export class EventService {
  constructor(
    private readonly eventRepository: EventRepository,
    private readonly clock: Clock,
  ) {}

  /**
   * Creates a new upcoming event with a normalized lifetime-unique code.
   */
  async create(input: unknown): Promise<EventDto> {
    const parsed = parseOrThrow(createEventSchema, input, 'Invalid event payload');
    const now = this.clock.now();

    if (parsed.startsAt.getTime() <= now.getTime()) {
      throw new ValidationError('Event start time must be in the future');
    }

    const existing = await this.eventRepository.findByCode(parsed.code);
    if (existing) {
      throw new EventCodeTakenError(parsed.code);
    }

    const created = await this.eventRepository.create(parsed);
    return toEventDto(created, now);
  }

  listUpcoming(_query: unknown): Promise<EventListResult> {
    return Promise.reject(new AppError(501, 'NOT_IMPLEMENTED', 'List upcoming not implemented'));
  }
}
