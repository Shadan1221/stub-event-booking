import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import { EventCodeTakenError, ValidationError } from '../../src/domain/errors.js';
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
  private seq = 1;

  findById(id: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.id === id) ?? null);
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

  findByCode(code: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventInput): Promise<Event> {
    if (this.events.some((e) => e.code === input.code)) {
      return Promise.reject(new EventCodeTakenError(input.code));
    }
    const now = new Date('2026-12-13T10:00:00.000Z');
    const created: Event = {
      id: `00000000-0000-0000-0000-00000000020${String(this.seq++)}`,
      code: input.code,
      name: input.name,
      venue: input.venue,
      category: input.category,
      startsAt: input.startsAt,
      ticketPricePaise: input.ticketPricePaise,
      seatsAvailable: input.seatsAvailable,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.events.push(created);
    return Promise.resolve(created);
  }

  listUpcoming(options: ListUpcomingOptions): Promise<PaginatedEvents> {
    const filtered = this.events.filter(
      (e) => e.deletedAt === null && e.startsAt.getTime() > options.now.getTime(),
    );
    const sorted = [...filtered].sort((a, b) => {
      switch (options.sort) {
        case 'startsAt:asc':
          return a.startsAt.getTime() - b.startsAt.getTime();
        case 'startsAt:desc':
          return b.startsAt.getTime() - a.startsAt.getTime();
        case 'price:asc':
          return a.ticketPricePaise - b.ticketPricePaise;
        case 'price:desc':
          return b.ticketPricePaise - a.ticketPricePaise;
      }
    });
    const start = (options.page - 1) * options.limit;
    return Promise.resolve({
      items: sorted.slice(start, start + options.limit),
      total: sorted.length,
    });
  }

  searchEvents(_options: SearchEventsOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }

  update(_id: string, _input: UpdateEventInput): Promise<Event | null> {
    return Promise.resolve(null);
  }
}

describe('EventService.listUpcoming', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  let repo: FakeEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new FakeEventRepository();
    service = new EventService(repo, fixedClock);

    repo.events.push(
      {
        id: '1',
        code: 'PAST-1',
        name: 'Past Show',
        venue: 'Old Hall',
        category: 'concert',
        startsAt: new Date('2026-12-13T09:00:00.000Z'),
        ticketPricePaise: 10000,
        seatsAvailable: 10,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: '2',
        code: 'DEL-1',
        name: 'Deleted Upcoming Show',
        venue: 'Yard',
        category: 'theatre',
        startsAt: new Date('2026-12-20T10:00:00.000Z'),
        ticketPricePaise: 20000,
        seatsAvailable: 10,
        deletedAt: fixedNow,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: '3',
        code: 'UP-2',
        name: 'Later Expensive',
        venue: 'Arena',
        category: 'sports',
        startsAt: new Date('2026-12-25T10:00:00.000Z'),
        ticketPricePaise: 80000,
        seatsAvailable: 15,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: '4',
        code: 'UP-1',
        name: 'Earlier Affordable',
        venue: 'Studio',
        category: 'conference',
        startsAt: new Date('2026-12-18T10:00:00.000Z'),
        ticketPricePaise: 30000,
        seatsAvailable: 0,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    );
  });

  it('lists only upcoming non-deleted events sorted by startsAt:asc by default', async () => {
    const result = await service.listUpcoming({});

    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(12);
    expect(result.items.map((e) => e.code)).toEqual(['UP-1', 'UP-2']);
    expect(result.items[0]).toMatchObject({
      soldOut: true,
      bookable: false,
      bookableReason: 'Sold out',
    });
  });

  it('supports pagination and explicit sorting', async () => {
    const page2 = await service.listUpcoming({ page: '2', limit: '1', sort: 'price:desc' });

    expect(page2.total).toBe(2);
    expect(page2.page).toBe(2);
    expect(page2.limit).toBe(1);
    expect(page2.items.map((e) => e.code)).toEqual(['UP-1']);
  });

  it('rejects invalid page, limit, or sort parameters with ValidationError', async () => {
    await expect(service.listUpcoming({ page: '0' })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.listUpcoming({ limit: '101' })).rejects.toBeInstanceOf(ValidationError);
    await expect(service.listUpcoming({ sort: 'invalid:asc' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
