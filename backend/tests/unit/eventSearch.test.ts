import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import { ForbiddenError, ValidationError } from '../../src/domain/errors.js';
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
    return Promise.resolve(this.events.find((e) => e.id === id) ?? null);
  }

  findByCode(code: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventInput): Promise<Event> {
    return Promise.reject(new Error(`Unexpected create: ${input.code}`));
  }

  listUpcoming(_options: ListUpcomingOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }

  searchEvents(options: SearchEventsOptions): Promise<PaginatedEvents> {
    const filtered = this.events.filter((e) => {
      if (e.deletedAt !== null) return false;
      if (!options.includePast && e.startsAt.getTime() <= options.now.getTime()) return false;
      if (options.name && !e.name.toLowerCase().includes(options.name.toLowerCase())) return false;
      if (options.venue && !e.venue.toLowerCase().includes(options.venue.toLowerCase()))
        return false;
      if (options.category && e.category !== options.category) return false;
      if (options.from && e.startsAt.getTime() < options.from.getTime()) return false;
      if (options.to && e.startsAt.getTime() > options.to.getTime()) return false;
      if (options.minPrice !== undefined && e.ticketPricePaise < options.minPrice) return false;
      if (options.maxPrice !== undefined && e.ticketPricePaise > options.maxPrice) return false;
      return true;
    });
    const start = (options.page - 1) * options.limit;
    return Promise.resolve({
      items: filtered.slice(start, start + options.limit),
      total: filtered.length,
    });
  }

  update(_id: string, _input: UpdateEventInput): Promise<Event | null> {
    return Promise.resolve(null);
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
}

describe('EventService.search', () => {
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
        code: 'CON-1',
        name: 'Midnight Jazz Session',
        venue: 'Blue Note Club',
        category: 'concert',
        startsAt: new Date('2026-12-20T20:00:00.000Z'),
        ticketPricePaise: 150000,
        seatsAvailable: 20,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: '2',
        code: 'CNF-1',
        name: 'Systems Engineering Summit',
        venue: 'Convention Center',
        category: 'conference',
        startsAt: new Date('2026-12-28T09:00:00.000Z'),
        ticketPricePaise: 300000,
        seatsAvailable: 50,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: '3',
        code: 'PAST-1',
        name: 'Vintage Jazz Archive',
        venue: 'Blue Note Club',
        category: 'concert',
        startsAt: new Date('2026-12-10T20:00:00.000Z'),
        ticketPricePaise: 90000,
        seatsAvailable: 5,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    );
  });

  it('filters by each criterion individually and combined, defaulting to upcoming only', async () => {
    const byName = await service.search({ name: 'jazz' }, 'USER');
    expect(byName.items.map((e) => e.code)).toEqual(['CON-1']);

    const byVenue = await service.search({ venue: 'convention' }, 'USER');
    expect(byVenue.items.map((e) => e.code)).toEqual(['CNF-1']);

    const byCategory = await service.search({ category: 'conference' }, 'USER');
    expect(byCategory.items.map((e) => e.code)).toEqual(['CNF-1']);

    const byPrice = await service.search({ minPrice: '200000', maxPrice: '350000' }, 'USER');
    expect(byPrice.items.map((e) => e.code)).toEqual(['CNF-1']);

    const byDate = await service.search(
      { from: '2026-12-25T00:00:00.000Z', to: '2026-12-30T00:00:00.000Z' },
      'USER',
    );
    expect(byDate.items.map((e) => e.code)).toEqual(['CNF-1']);

    const combined = await service.search(
      { name: 'summit', venue: 'convention', category: 'conference', minPrice: '300000' },
      'USER',
    );
    expect(combined.total).toBe(1);
    expect(combined.items[0]?.code).toBe('CNF-1');
  });

  it('rejects includePast=true for USER with ForbiddenError and allows it for ADMIN', async () => {
    await expect(service.search({ includePast: 'true' }, 'USER')).rejects.toBeInstanceOf(
      ForbiddenError,
    );

    const adminRes = await service.search({ includePast: 'true', name: 'jazz' }, 'ADMIN');
    expect(adminRes.items.map((e) => e.code)).toEqual(['CON-1', 'PAST-1']);
  });

  it('rejects reversed date or price ranges and invalid filter values with ValidationError', async () => {
    await expect(
      service.search({ from: '2026-12-30T00:00:00.000Z', to: '2026-12-20T00:00:00.000Z' }, 'USER'),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      service.search({ minPrice: '50000', maxPrice: '10000' }, 'USER'),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(service.search({ category: 'unknown' }, 'USER')).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.search({ minPrice: '-5' }, 'USER')).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.search({ includePast: 'maybe' }, 'ADMIN')).rejects.toBeInstanceOf(
      ValidationError,
    );

    const blankFilters = await service.search(
      { name: '   ', venue: '', category: '', minPrice: '', includePast: '' },
      'USER',
    );
    expect(blankFilters.total).toBe(2);
  });
});
