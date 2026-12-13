import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import {
  EventAlreadyStartedError,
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
  public simulateRaceOnAddSeats = false;

  findById(id: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.id === id && e.deletedAt === null) ?? null);
  }

  findByCode(code: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventInput): Promise<Event> {
    return Promise.reject(new Error(`Unexpected create: ${input.code}`));
  }

  update(_id: string, _input: UpdateEventInput): Promise<Event | null> {
    return Promise.resolve(null);
  }

  addSeats(id: string, seats: number, updatedAt: Date): Promise<Event | null> {
    if (this.simulateRaceOnAddSeats) {
      return Promise.resolve(null);
    }
    const target = this.events.find((e) => e.id === id && e.deletedAt === null);
    if (!target) {
      return Promise.resolve(null);
    }
    target.seatsAvailable += seats;
    target.updatedAt = updatedAt;
    return Promise.resolve({ ...target });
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

describe('EventService.addSeats', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const soldOutId = '11111111-1111-4111-8111-111111111111';
  const startedId = '22222222-2222-4222-8222-222222222222';
  let repo: FakeEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new FakeEventRepository();
    service = new EventService(repo, fixedClock);
    repo.events.push(
      {
        id: soldOutId,
        code: 'RESTOCK-1',
        name: 'Sold Out Show',
        venue: 'Foundry Stage',
        category: 'concert',
        startsAt: new Date('2027-02-01T18:00:00.000Z'),
        ticketPricePaise: 50000,
        seatsAvailable: 0,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
      {
        id: startedId,
        code: 'DONE-1',
        name: 'Started Show',
        venue: 'Old Stage',
        category: 'sports',
        startsAt: fixedNow,
        ticketPricePaise: 30000,
        seatsAvailable: 5,
        deletedAt: null,
        createdAt: fixedNow,
        updatedAt: fixedNow,
      },
    );
  });

  it('increments seatsAvailable atomically and flips derived soldOut/bookable status', async () => {
    const updated = await service.addSeats(soldOutId, { seats: 25 });

    expect(updated).toMatchObject({
      id: soldOutId,
      seatsAvailable: 25,
      soldOut: false,
      bookable: true,
      bookableReason: null,
    });
  });

  it('rejects non-positive, fractional, string, null, or missing seat counts without changing inventory', async () => {
    await expect(service.addSeats('not-a-uuid', { seats: 10 })).rejects.toBeInstanceOf(
      ValidationError,
    );

    for (const badBody of [
      { seats: 0 },
      { seats: -5 },
      { seats: 1.5 },
      { seats: '10' },
      { seats: null },
      {},
      { seats: 10, ticketPricePaise: 100 },
    ]) {
      await expect(service.addSeats(soldOutId, badBody)).rejects.toBeInstanceOf(ValidationError);
    }

    expect(repo.events[0]?.seatsAvailable).toBe(0);
  });

  it('throws EventNotFoundError for missing events/delete races and EventAlreadyStartedError for started shows', async () => {
    await expect(
      service.addSeats('99999999-9999-4999-8999-999999999999', { seats: 5 }),
    ).rejects.toBeInstanceOf(EventNotFoundError);

    await expect(service.addSeats(startedId, { seats: 5 })).rejects.toBeInstanceOf(
      EventAlreadyStartedError,
    );

    repo.simulateRaceOnAddSeats = true;
    await expect(service.addSeats(soldOutId, { seats: 5 })).rejects.toBeInstanceOf(
      EventNotFoundError,
    );
  });
});
