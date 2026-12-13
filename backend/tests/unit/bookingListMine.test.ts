import { beforeEach, describe, expect, it } from 'vitest';
import type { BookingWithEvent } from '../../src/domain/booking.js';
import type { Clock } from '../../src/domain/clock.js';
import { ValidationError } from '../../src/domain/errors.js';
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

  listByUser(options: ListUserBookingsOptions): Promise<PaginatedBookings> {
    const filtered = this.records
      .filter((r) => r.booking.userId === options.userId)
      .sort((a, b) => b.booking.bookedAt.getTime() - a.booking.bookedAt.getTime());
    const start = (options.page - 1) * options.limit;
    return Promise.resolve({
      items: filtered.slice(start, start + options.limit),
      total: filtered.length,
    });
  }

  cancelAtomic(_input: CancelAtomicInput): Promise<CancelAtomicResult> {
    return Promise.resolve({ outcome: 'not_found' });
  }
}

describe('BookingService.listMyBookings', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  const ownerId = '11111111-1111-4111-8111-111111111111';
  const otherUserId = '22222222-2222-4222-8222-222222222222';
  let repo: FakeBookingRepository;
  let service: BookingService;

  beforeEach(() => {
    repo = new FakeBookingRepository();
    service = new BookingService(repo, fixedClock);
    repo.records.push(
      {
        booking: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000001',
          userId: ownerId,
          eventId: 'eeeeeeee-eeee-4eee-8eee-000000000001',
          tickets: 1,
          unitPricePaise: 30000,
          totalPricePaise: 30000,
          status: 'confirmed',
          bookedAt: new Date('2026-12-10T10:00:00.000Z'),
          cancelledAt: null,
        },
        event: {
          id: 'eeeeeeee-eeee-4eee-8eee-000000000001',
          code: 'OLD-PASS',
          name: 'Earlier Pass',
          venue: 'Club Room',
          category: 'concert',
          startsAt: new Date('2026-12-13T09:00:00.000Z'),
          ticketPricePaise: 30000,
          seatsAvailable: 12,
          deletedAt: null,
        },
      },
      {
        booking: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000002',
          userId: ownerId,
          eventId: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          tickets: 2,
          unitPricePaise: 50000,
          totalPricePaise: 100000,
          status: 'confirmed',
          bookedAt: new Date('2026-12-12T10:00:00.000Z'),
          cancelledAt: null,
        },
        event: {
          id: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          code: 'NEW-PASS',
          name: 'Newest Pass',
          venue: 'Main Arena',
          category: 'conference',
          startsAt: new Date('2027-01-15T10:00:00.000Z'),
          ticketPricePaise: 50000,
          seatsAvailable: 40,
          deletedAt: null,
        },
      },
      {
        booking: {
          id: 'aaaaaaaa-aaaa-4aaa-8aaa-000000000003',
          userId: otherUserId,
          eventId: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          tickets: 3,
          unitPricePaise: 50000,
          totalPricePaise: 150000,
          status: 'confirmed',
          bookedAt: new Date('2026-12-13T09:30:00.000Z'),
          cancelledAt: null,
        },
        event: {
          id: 'eeeeeeee-eeee-4eee-8eee-000000000002',
          code: 'NEW-PASS',
          name: 'Newest Pass',
          venue: 'Main Arena',
          category: 'conference',
          startsAt: new Date('2027-01-15T10:00:00.000Z'),
          ticketPricePaise: 50000,
          seatsAvailable: 40,
          deletedAt: null,
        },
      },
    );
  });

  it('returns only own bookings sorted newest first with derived cancellable flags', async () => {
    const result = await service.listMyBookings(ownerId, undefined);

    expect(result.total).toBe(2);
    expect(result.page).toBe(1);
    expect(result.limit).toBe(20);
    expect(result.items.map((b) => b.event.code)).toEqual(['NEW-PASS', 'OLD-PASS']);
    expect(result.items[0]?.cancellable).toBe(true);
    expect(result.items[1]).toMatchObject({
      cancellable: false,
      cancellableReason: 'EVENT_ALREADY_STARTED',
    });
  });

  it('supports pagination and rejects invalid page or limit values', async () => {
    const paged = await service.listMyBookings(ownerId, { page: '2', limit: '1' });
    expect(paged.items).toHaveLength(1);
    expect(paged.items[0]?.event.code).toBe('OLD-PASS');

    await expect(service.listMyBookings(ownerId, { page: '0' })).rejects.toBeInstanceOf(
      ValidationError,
    );
    await expect(service.listMyBookings(ownerId, { limit: '500' })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
