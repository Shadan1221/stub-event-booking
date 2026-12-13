import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import { toBookingDto, type BookingEventSummary } from '../../src/domain/booking.js';
import {
  EventAlreadyStartedError,
  EventNotFoundError,
  InsufficientSeatsError,
  ValidationError,
} from '../../src/domain/errors.js';
import type {
  BookAtomicInput,
  BookAtomicResult,
  BookingRepository,
  CancelAtomicInput,
  CancelAtomicResult,
  ListUserBookingsOptions,
  PaginatedBookings,
} from '../../src/repositories/bookingRepository.js';
import { BookingService } from '../../src/services/bookingService.js';

class FakeBookingRepository implements BookingRepository {
  public readonly events = new Map<string, BookingEventSummary>();
  private seq = 1;

  bookAtomic(input: BookAtomicInput): Promise<BookAtomicResult> {
    const event = this.events.get(input.eventId);
    if (!event || event.deletedAt !== null) {
      return Promise.resolve({ outcome: 'not_found' });
    }
    if (event.startsAt.getTime() <= input.now.getTime()) {
      return Promise.resolve({ outcome: 'already_started' });
    }
    if (event.seatsAvailable < input.tickets) {
      return Promise.resolve({
        outcome: 'insufficient_seats',
        available: event.seatsAvailable,
      });
    }

    event.seatsAvailable -= input.tickets;
    const bookingId = `aaaaaaaa-aaaa-4aaa-8aaa-00000000000${String(this.seq++)}`;
    return Promise.resolve({
      outcome: 'booked',
      record: {
        booking: {
          id: bookingId,
          userId: input.userId,
          eventId: event.id,
          tickets: input.tickets,
          unitPricePaise: event.ticketPricePaise,
          totalPricePaise: event.ticketPricePaise * input.tickets,
          status: 'confirmed',
          bookedAt: input.now,
          cancelledAt: null,
        },
        event: { ...event },
      },
    });
  }

  listByUser(_options: ListUserBookingsOptions): Promise<PaginatedBookings> {
    return Promise.resolve({ items: [], total: 0 });
  }

  cancelAtomic(_input: CancelAtomicInput): Promise<CancelAtomicResult> {
    return Promise.resolve({ outcome: 'not_found' });
  }
}

describe('BookingService.book', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const userId = '11111111-1111-4111-8111-111111111111';
  const openEventId = '22222222-2222-4222-8222-222222222222';
  const startedEventId = '33333333-3333-4333-8333-333333333333';
  const soldOutEventId = '44444444-4444-4444-8444-444444444444';
  let repo: FakeBookingRepository;
  let service: BookingService;

  beforeEach(() => {
    repo = new FakeBookingRepository();
    service = new BookingService(repo, fixedClock);
    repo.events.set(openEventId, {
      id: openEventId,
      code: 'IND-1',
      name: 'Indie Night',
      venue: 'Yard Stage',
      category: 'concert',
      startsAt: new Date('2027-01-15T19:00:00.000Z'),
      ticketPricePaise: 52550,
      seatsAvailable: 4,
      deletedAt: null,
    });
    repo.events.set(startedEventId, {
      id: startedEventId,
      code: 'PAST-1',
      name: 'Past Show',
      venue: 'Old Hall',
      category: 'theatre',
      startsAt: new Date('2026-12-13T10:00:00.000Z'),
      ticketPricePaise: 40000,
      seatsAvailable: 10,
      deletedAt: null,
    });
    repo.events.set(soldOutEventId, {
      id: soldOutEventId,
      code: 'FULL-1',
      name: 'Full House',
      venue: 'Main Arena',
      category: 'sports',
      startsAt: new Date('2027-02-01T18:00:00.000Z'),
      ticketPricePaise: 80000,
      seatsAvailable: 0,
      deletedAt: null,
    });
  });

  it('books exact remaining seats with price snapshot and returns confirmed BookingDto', async () => {
    const receipt = await service.book(userId, openEventId, { tickets: 4 });

    expect(receipt).toMatchObject({
      userId,
      eventId: openEventId,
      tickets: 4,
      unitPricePaise: 52550,
      totalPricePaise: 210200,
      status: 'confirmed',
      cancelledAt: null,
      cancellable: true,
      cancellableReason: null,
      event: {
        code: 'IND-1',
        seatsAvailable: 0,
      },
    });
    expect(repo.events.get(openEventId)?.seatsAvailable).toBe(0);
  });

  it('rejects malformed UUIDs and non-positive, fractional, string, null, or missing ticket counts without mutating seats', async () => {
    await expect(service.book(userId, 'not-a-uuid', { tickets: 1 })).rejects.toBeInstanceOf(
      ValidationError,
    );

    for (const invalidBody of [
      { tickets: 0 },
      { tickets: -1 },
      { tickets: 2.5 },
      { tickets: '2' },
      { tickets: null },
      {},
      null,
      { tickets: 1, unitPricePaise: 1 },
    ]) {
      await expect(service.book(userId, openEventId, invalidBody)).rejects.toBeInstanceOf(
        ValidationError,
      );
    }

    expect(repo.events.get(openEventId)?.seatsAvailable).toBe(4);
  });

  it('rejects missing/deleted events, started events, and insufficient seats without altering seats', async () => {
    await expect(
      service.book(userId, '99999999-9999-4999-8999-999999999999', { tickets: 1 }),
    ).rejects.toBeInstanceOf(EventNotFoundError);

    await expect(service.book(userId, startedEventId, { tickets: 1 })).rejects.toBeInstanceOf(
      EventAlreadyStartedError,
    );
    expect(repo.events.get(startedEventId)?.seatsAvailable).toBe(10);

    await expect(service.book(userId, openEventId, { tickets: 5 })).rejects.toBeInstanceOf(
      InsufficientSeatsError,
    );
    expect(repo.events.get(openEventId)?.seatsAvailable).toBe(4);

    await expect(service.book(userId, soldOutEventId, { tickets: 1 })).rejects.toBeInstanceOf(
      InsufficientSeatsError,
    );
  });

  it('derives non-cancellable states cleanly in toBookingDto for cancelled, removed, and started events', () => {
    const baseEvent = repo.events.get(openEventId);
    if (!baseEvent) throw new Error('Expected openEvent');

    const cancelled = toBookingDto(
      {
        booking: {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000001',
          userId,
          eventId: openEventId,
          tickets: 2,
          unitPricePaise: 52550,
          totalPricePaise: 105100,
          status: 'cancelled',
          bookedAt: fixedNow,
          cancelledAt: fixedNow,
        },
        event: baseEvent,
      },
      fixedNow,
    );
    expect(cancelled).toMatchObject({
      cancellable: false,
      cancellableReason: 'ALREADY_CANCELLED',
    });

    const removed = toBookingDto(
      {
        booking: {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000002',
          userId,
          eventId: openEventId,
          tickets: 1,
          unitPricePaise: 52550,
          totalPricePaise: 52550,
          status: 'confirmed',
          bookedAt: fixedNow,
          cancelledAt: null,
        },
        event: { ...baseEvent, deletedAt: fixedNow },
      },
      fixedNow,
    );
    expect(removed).toMatchObject({ cancellable: false, cancellableReason: 'EVENT_REMOVED' });

    const started = toBookingDto(
      {
        booking: {
          id: 'bbbbbbbb-bbbb-4bbb-8bbb-000000000003',
          userId,
          eventId: openEventId,
          tickets: 1,
          unitPricePaise: 52550,
          totalPricePaise: 52550,
          status: 'confirmed',
          bookedAt: fixedNow,
          cancelledAt: null,
        },
        event: { ...baseEvent, startsAt: fixedNow },
      },
      fixedNow,
    );
    expect(started).toMatchObject({
      cancellable: false,
      cancellableReason: 'EVENT_ALREADY_STARTED',
    });
  });
});
