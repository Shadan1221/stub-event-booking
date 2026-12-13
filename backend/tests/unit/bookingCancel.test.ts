import { beforeEach, describe, expect, it } from 'vitest';
import type { BookingWithEvent } from '../../src/domain/booking.js';
import type { Clock } from '../../src/domain/clock.js';
import {
  BookingAlreadyCancelledError,
  BookingNotFoundError,
  EventAlreadyStartedError,
  ForbiddenError,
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
  public readonly records: BookingWithEvent[] = [];

  bookAtomic(_input: BookAtomicInput): Promise<BookAtomicResult> {
    return Promise.resolve({ outcome: 'not_found' });
  }

  listByUser(_options: ListUserBookingsOptions): Promise<PaginatedBookings> {
    return Promise.resolve({ items: [], total: 0 });
  }

  cancelAtomic(input: CancelAtomicInput): Promise<CancelAtomicResult> {
    const record = this.records.find((r) => r.booking.id === input.bookingId);
    if (!record) {
      return Promise.resolve({ outcome: 'not_found' });
    }
    if (record.booking.userId !== input.userId) {
      return Promise.resolve({ outcome: 'forbidden' });
    }
    if (record.booking.status === 'cancelled') {
      return Promise.resolve({ outcome: 'already_cancelled' });
    }
    if (record.event.startsAt.getTime() <= input.now.getTime()) {
      return Promise.resolve({ outcome: 'already_started' });
    }

    record.booking.status = 'cancelled';
    record.booking.cancelledAt = input.now;
    record.event.seatsAvailable += record.booking.tickets;
    return Promise.resolve({
      outcome: 'cancelled',
      record: {
        booking: { ...record.booking },
        event: { ...record.event },
      },
    });
  }
}

describe('BookingService.cancel', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const otherId = '22222222-2222-4222-8222-222222222222';
  const openBookingId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001';
  const startedBookingId = 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002';
  let repo: FakeBookingRepository;
  let service: BookingService;

  beforeEach(() => {
    repo = new FakeBookingRepository();
    service = new BookingService(repo, fixedClock);
    repo.records.push(
      {
        booking: {
          id: openBookingId,
          userId: ownerId,
          eventId: 'eeeeeeee-eeee-4eee-8eee-000000000001',
          tickets: 3,
          unitPricePaise: 50000,
          totalPricePaise: 150000,
          status: 'confirmed',
          bookedAt: new Date('2026-12-12T10:00:00.000Z'),
          cancelledAt: null,
        },
        event: {
          id: 'eeeeeeee-eeee-4eee-8eee-000000000001',
          code: 'CAN-1',
          name: 'Cancellable Show',
          venue: 'Foundry Hall',
          category: 'concert',
          startsAt: new Date('2027-01-10T18:00:00.000Z'),
          ticketPricePaise: 50000,
          seatsAvailable: 7,
          deletedAt: null,
        },
      },
      {
        booking: {
          id: startedBookingId,
          userId: ownerId,
          eventId: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          tickets: 2,
          unitPricePaise: 40000,
          totalPricePaise: 80000,
          status: 'confirmed',
          bookedAt: new Date('2026-12-10T10:00:00.000Z'),
          cancelledAt: null,
        },
        event: {
          id: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          code: 'OLD-1',
          name: 'Started Show',
          venue: 'Old Stage',
          category: 'theatre',
          startsAt: fixedNow,
          ticketPricePaise: 40000,
          seatsAvailable: 5,
          deletedAt: null,
        },
      },
    );
  });

  it('marks booking cancelled, restores seats once, and rejects double cancel', async () => {
    const cancelled = await service.cancel(ownerId, openBookingId);

    expect(cancelled).toMatchObject({
      id: openBookingId,
      status: 'cancelled',
      cancellable: false,
      cancellableReason: 'ALREADY_CANCELLED',
      event: { seatsAvailable: 10 },
    });
    expect(repo.records[0]?.event.seatsAvailable).toBe(10);

    await expect(service.cancel(ownerId, openBookingId)).rejects.toBeInstanceOf(
      BookingAlreadyCancelledError,
    );
    expect(repo.records[0]?.event.seatsAvailable).toBe(10);
  });

  it('enforces UUID validation, missing booking 404, owner-only 403, and start-time cutoff 409', async () => {
    await expect(service.cancel(ownerId, 'not-a-uuid')).rejects.toBeInstanceOf(ValidationError);

    await expect(
      service.cancel(ownerId, '99999999-9999-4999-8999-999999999999'),
    ).rejects.toBeInstanceOf(BookingNotFoundError);

    await expect(service.cancel(otherId, openBookingId)).rejects.toBeInstanceOf(ForbiddenError);

    await expect(service.cancel(ownerId, startedBookingId)).rejects.toBeInstanceOf(
      EventAlreadyStartedError,
    );
  });
});
