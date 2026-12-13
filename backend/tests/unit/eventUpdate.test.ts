import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import {
  EventAlreadyStartedError,
  EventCodeTakenError,
  EventNotFoundError,
  ValidationError,
} from '../../src/domain/errors.js';
import type { Event } from '../../src/domain/event.js';
import type {
  CreateEventInput,
  EventRepository,
  ListUpcomingOptions,
  PaginatedEvents,
  SearchEventsOptions,
  UpdateEventInput,
} from '../../src/repositories/eventRepository.js';
import { EventService } from '../../src/services/eventService.js';

class FakeEventRepository implements EventRepository {
  public readonly events: Event[] = [];

  findById(id: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.id === id && e.deletedAt === null) ?? null);
  }

  findByCode(code: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventInput): Promise<Event> {
    return Promise.reject(new Error(`Unexpected create: ${input.code}`));
  }

  update(id: string, input: UpdateEventInput): Promise<Event | null> {
    const idx = this.events.findIndex((e) => e.id === id && e.deletedAt === null);
    if (idx === -1) return Promise.resolve(null);
    const current = this.events[idx];
    if (!current) return Promise.resolve(null);
    const next: Event = {
      ...current,
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.venue !== undefined ? { venue: input.venue } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt } : {}),
      ...(input.ticketPricePaise !== undefined ? { ticketPricePaise: input.ticketPricePaise } : {}),
      updatedAt: input.updatedAt,
    };
    this.events[idx] = next;
    return Promise.resolve(next);
  }

  addSeats(_id: string, _seats: number, _updatedAt: Date): Promise<Event | null> {
    return Promise.resolve(null);
  }

  hasConfirmedBookings(_eventId: string): Promise<boolean> {
    return Promise.resolve(false);
  }

  softDelete(_id: string, _deletedAt: Date): Promise<boolean> {
    return Promise.resolve(false);
  }

  listUpcoming(_options: ListUpcomingOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }

  searchEvents(_options: SearchEventsOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }
}

describe('EventService.update', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const id1 = '11111111-1111-4111-8111-111111111111';
  const id2 = '22222222-2222-4222-8222-222222222222';
  const pastId = '33333333-3333-4333-8333-333333333333';
  let repo: FakeEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new FakeEventRepository();
    service = new EventService(repo, fixedClock);
    repo.events.push(
      {
        id: id1,
        code: 'CON-1',
        name: 'Show One',
        venue: 'Hall A',
        category: 'concert',
        startsAt: new Date('2027-01-10T18:00:00.000Z'),
        ticketPricePaise: 50000,
        seatsAvailable: 20,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: id2,
        code: 'CON-2',
        name: 'Show Two',
        venue: 'Hall B',
        category: 'theatre',
        startsAt: new Date('2027-01-12T18:00:00.000Z'),
        ticketPricePaise: 70000,
        seatsAvailable: 30,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: pastId,
        code: 'PAST-1',
        name: 'Started Show',
        venue: 'Hall C',
        category: 'sports',
        startsAt: new Date('2026-12-13T09:00:00.000Z'),
        ticketPricePaise: 40000,
        seatsAvailable: 10,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    );
  });

  it('updates event metadata and allows keeping its own normalized code', async () => {
    const updated = await service.update(id1, {
      code: ' con-1 ',
      name: 'Show One Revised',
      ticketPricePaise: 65000,
    });

    expect(updated).toMatchObject({
      id: id1,
      code: 'CON-1',
      name: 'Show One Revised',
      ticketPricePaise: 65000,
      seatsAvailable: 20,
    });
  });

  it('rejects changing code to another event code with EventCodeTakenError', async () => {
    await expect(service.update(id1, { code: 'con-2' })).rejects.toBeInstanceOf(
      EventCodeTakenError,
    );
  });

  it('rejects setting seatsAvailable directly, empty updates, invalid UUIDs, or moving startsAt to past', async () => {
    await expect(service.update('not-a-uuid', { name: 'X' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.update(id1, {})).rejects.toBeInstanceOf(ValidationError);
    await expect(service.update(id1, { seatsAvailable: 99 })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(
      service.update(id1, { startsAt: '2026-12-13T09:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects missing events with EventNotFoundError and started events with EventAlreadyStartedError', async () => {
    await expect(
      service.update('99999999-9999-4999-8999-999999999999', { name: 'Missing' }),
    ).rejects.toBeInstanceOf(EventNotFoundError);

    await expect(service.update(pastId, { name: 'Too late' })).rejects.toBeInstanceOf(
      EventAlreadyStartedError,
    );

    const raceRepo: EventRepository = {
      findById: (id) => repo.findById(id),
      findByCode: (code) => repo.findByCode(code),
      create: (input) => repo.create(input),
      update: () => Promise.resolve(null),
      addSeats: () => Promise.resolve(null),
      hasConfirmedBookings: (eventId) => repo.hasConfirmedBookings(eventId),
      softDelete: (id, deletedAt) => repo.softDelete(id, deletedAt),
      listUpcoming: (opts) => repo.listUpcoming(opts),
      searchEvents: (opts) => repo.searchEvents(opts),
    };
    const raceService = new EventService(raceRepo, fixedClock);
    await expect(raceService.update(id1, { name: 'Race' })).rejects.toBeInstanceOf(
      EventNotFoundError,
    );
  });
});
