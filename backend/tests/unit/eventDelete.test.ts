import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import {
  EventHasBookingsError,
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
  public readonly confirmedBookingEventIds = new Set<string>();
  public simulateRaceOnSoftDelete = false;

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

  addSeats(_id: string, _seats: number, _updatedAt: Date): Promise<Event | null> {
    return Promise.resolve(null);
  }

  hasConfirmedBookings(eventId: string): Promise<boolean> {
    return Promise.resolve(this.confirmedBookingEventIds.has(eventId));
  }

  softDelete(id: string, deletedAt: Date): Promise<boolean> {
    if (this.simulateRaceOnSoftDelete) {
      return Promise.resolve(false);
    }
    const target = this.events.find((e) => e.id === id && e.deletedAt === null);
    if (!target) {
      return Promise.resolve(false);
    }
    target.deletedAt = deletedAt;
    target.updatedAt = deletedAt;
    return Promise.resolve(true);
  }

  listUpcoming(_options: ListUpcomingOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }

  searchEvents(_options: SearchEventsOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }
}

describe('EventService.delete', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const eventId = '11111111-1111-4111-8111-111111111111';
  let repo: FakeEventRepository;
  let service: EventService;

  beforeEach(() => {
    repo = new FakeEventRepository();
    service = new EventService(repo, fixedClock);
    repo.events.push({
      id: eventId,
      code: 'DEL-1',
      name: 'Deletable Event',
      venue: 'Small Hall',
      category: 'theatre',
      startsAt: new Date('2027-02-01T18:00:00.000Z'),
      ticketPricePaise: 50000,
      seatsAvailable: 40,
      deletedAt: null,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    });
  });

  it('soft-deletes an active event with no confirmed bookings while keeping code reserved', async () => {
    await service.delete(eventId);

    expect(repo.events[0]?.deletedAt?.toISOString()).toBe(fixedNow.toISOString());
    await expect(repo.findById(eventId)).resolves.toBeNull();
    await expect(repo.findByCode('DEL-1')).resolves.not.toBeNull();
  });

  it('rejects malformed UUIDs with ValidationError', async () => {
    await expect(service.delete('not-a-uuid')).rejects.toBeInstanceOf(ValidationError);
  });

  it('throws EventNotFoundError for missing or already soft-deleted events', async () => {
    await expect(service.delete('99999999-9999-4999-8999-999999999999')).rejects.toBeInstanceOf(
      EventNotFoundError,
    );

    const target = repo.events[0];
    if (target) {
      target.deletedAt = new Date('2026-12-12T10:00:00.000Z');
    }
    await expect(service.delete(eventId)).rejects.toBeInstanceOf(EventNotFoundError);
  });

  it('throws EventHasBookingsError and skips softDelete when confirmed bookings exist', async () => {
    repo.confirmedBookingEventIds.add(eventId);

    await expect(service.delete(eventId)).rejects.toBeInstanceOf(EventHasBookingsError);
    expect(repo.events[0]?.deletedAt).toBeNull();
  });

  it('throws EventNotFoundError if concurrent delete wins before softDelete completes', async () => {
    repo.simulateRaceOnSoftDelete = true;

    await expect(service.delete(eventId)).rejects.toBeInstanceOf(EventNotFoundError);
  });
});
