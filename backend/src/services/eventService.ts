import { z } from 'zod';
import type { Clock } from '../domain/clock.js';
import {
  EventAlreadyStartedError,
  EventCodeTakenError,
  EventHasBookingsError,
  EventNotFoundError,
  ForbiddenError,
  ValidationError,
} from '../domain/errors.js';
import { normalizeEventCode, toEventDto, type Event, type EventDto } from '../domain/event.js';
import type { UserRole } from '../domain/user.js';
import { parseOrThrow, strictPositiveIntSchema, uuidParamSchema } from '../domain/validation.js';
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

const paginationSortSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
  sort: z
    .enum(['startsAt:asc', 'startsAt:desc', 'price:asc', 'price:desc'])
    .default('startsAt:asc'),
});

const emptyToUndefined = (val: unknown): unknown => {
  if (typeof val === 'string' && val.trim() === '') {
    return undefined;
  }
  return val;
};

const parseBooleanFlag = (val: unknown): unknown => {
  if (val === 'true' || val === true) return true;
  if (val === 'false' || val === false || val === undefined || val === '') return false;
  return val;
};

const optionalTextFilter = z.preprocess(emptyToUndefined, z.string().trim().min(1).optional());
const optionalPriceFilter = z.preprocess(
  emptyToUndefined,
  z.coerce.number().int().min(0).optional(),
);
const optionalDateFilter = z.preprocess(
  emptyToUndefined,
  z.iso
    .datetime({ offset: true })
    .transform((iso) => new Date(iso))
    .optional(),
);

const searchEventsSchema = paginationSortSchema.extend({
  name: optionalTextFilter,
  venue: optionalTextFilter,
  category: z.preprocess(
    emptyToUndefined,
    z.enum(['concert', 'conference', 'sports', 'theatre']).optional(),
  ),
  from: optionalDateFilter,
  to: optionalDateFilter,
  minPrice: optionalPriceFilter,
  maxPrice: optionalPriceFilter,
  includePast: z.preprocess(parseBooleanFlag, z.boolean()),
});

const eventIdSchema = uuidParamSchema('event ID');

const updateEventSchema = createEventSchema
  .omit({ seatsAvailable: true })
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, {
    error: 'At least one editable field must be provided',
  });

const addSeatsSchema = z
  .object({
    seats: strictPositiveIntSchema('Seats'),
  })
  .strict();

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
    this.ensureFutureStartTime(parsed.startsAt, now);

    const existing = await this.eventRepository.findByCode(parsed.code);
    if (existing) {
      throw new EventCodeTakenError(parsed.code);
    }

    const created = await this.eventRepository.create(parsed);
    return toEventDto(created, now);
  }

  /**
   * Lists upcoming non-deleted events with deterministic sorting and pagination.
   */
  async listUpcoming(query: unknown): Promise<EventListResult> {
    const { page, limit, sort } = parseOrThrow(
      paginationSortSchema,
      query,
      'Invalid pagination or sort parameters',
    );
    const now = this.clock.now();
    const result = await this.eventRepository.listUpcoming({
      now,
      page,
      limit,
      sort,
    });

    return this.toPaginatedResponse(result.items, result.total, page, limit, now);
  }

  /**
   * Searches events using optional filters, validating ranges and admin-only includePast access.
   */
  async search(query: unknown, requesterRole: UserRole): Promise<EventListResult> {
    const parsed = parseOrThrow(searchEventsSchema, query, 'Invalid search parameters');

    if (parsed.includePast && requesterRole !== 'ADMIN') {
      throw new ForbiddenError('Only admins can search past events');
    }
    if (parsed.from && parsed.to && parsed.from.getTime() > parsed.to.getTime()) {
      throw new ValidationError('Start of date range must not exceed end of date range');
    }
    if (
      parsed.minPrice !== undefined &&
      parsed.maxPrice !== undefined &&
      parsed.minPrice > parsed.maxPrice
    ) {
      throw new ValidationError('Minimum price must not exceed maximum price');
    }

    const now = this.clock.now();
    const result = await this.eventRepository.searchEvents({
      ...parsed,
      now,
    });

    return this.toPaginatedResponse(result.items, result.total, parsed.page, parsed.limit, now);
  }

  /**
   * Updates event metadata and price without allowing direct inventory mutation or past moves.
   */
  async update(id: unknown, input: unknown): Promise<EventDto> {
    const eventId = parseOrThrow(eventIdSchema, id, 'Invalid event ID');
    const parsed = parseOrThrow(updateEventSchema, input, 'Invalid event update payload');
    const now = this.clock.now();

    if (parsed.startsAt) {
      this.ensureFutureStartTime(parsed.startsAt, now);
    }

    const existing = await this.requireUpcomingEvent(
      eventId,
      now,
      'Cannot update an event that has already started',
    );

    if (parsed.code !== undefined && parsed.code !== existing.code) {
      const taken = await this.eventRepository.findByCode(parsed.code);
      if (taken) {
        throw new EventCodeTakenError(parsed.code);
      }
    }

    const updated = await this.eventRepository.update(eventId, {
      ...parsed,
      updatedAt: now,
    });
    if (!updated) {
      throw new EventNotFoundError(eventId);
    }
    return toEventDto(updated, now);
  }

  /**
   * Soft-deletes an active event unless confirmed bookings reference it, preserving code history.
   */
  async delete(id: unknown): Promise<void> {
    const eventId = parseOrThrow(eventIdSchema, id, 'Invalid event ID');
    await this.requireExistingEvent(eventId);
    if (await this.eventRepository.hasConfirmedBookings(eventId)) {
      throw new EventHasBookingsError(eventId);
    }

    const now = this.clock.now();
    const deleted = await this.eventRepository.softDelete(eventId, now);
    if (!deleted) {
      throw new EventNotFoundError(eventId);
    }
  }

  /**
   * Atomically increments seatsAvailable for an active future event.
   */
  async addSeats(id: unknown, input: unknown): Promise<EventDto> {
    const eventId = parseOrThrow(eventIdSchema, id, 'Invalid event ID');
    const parsed = parseOrThrow(addSeatsSchema, input, 'Invalid add-seats payload');
    const now = this.clock.now();

    await this.requireUpcomingEvent(
      eventId,
      now,
      'Cannot add seats to an event that has already started',
    );

    const updated = await this.eventRepository.addSeats(eventId, parsed.seats, now);
    if (!updated) {
      throw new EventNotFoundError(eventId);
    }
    return toEventDto(updated, now);
  }

  private async requireUpcomingEvent(
    eventId: string,
    now: Date,
    startedMessage: string,
  ): Promise<Event> {
    const existing = await this.requireExistingEvent(eventId);
    if (existing.startsAt.getTime() <= now.getTime()) {
      throw new EventAlreadyStartedError(startedMessage);
    }
    return existing;
  }

  private async requireExistingEvent(eventId: string): Promise<Event> {
    const existing = await this.eventRepository.findById(eventId);
    if (!existing) {
      throw new EventNotFoundError(eventId);
    }
    return existing;
  }

  private ensureFutureStartTime(startsAt: Date, now: Date): void {
    if (startsAt.getTime() <= now.getTime()) {
      throw new ValidationError('Event start time must be in the future');
    }
  }

  private toPaginatedResponse(
    items: readonly Event[],
    total: number,
    page: number,
    limit: number,
    now: Date,
  ): EventListResult {
    return {
      items: items.map((event) => toEventDto(event, now)),
      total,
      page,
      limit,
    };
  }
}
