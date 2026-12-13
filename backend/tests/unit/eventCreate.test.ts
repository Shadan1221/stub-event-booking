import { beforeEach, describe, expect, it } from 'vitest';
import type { Clock } from '../../src/domain/clock.js';
import { EventCodeTakenError, ValidationError } from '../../src/domain/errors.js';
import { toEventDto, type Event } from '../../src/domain/event.js';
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

  findByCode(code: string): Promise<Event | null> {
    return Promise.resolve(this.events.find((e) => e.code === code) ?? null);
  }

  create(input: CreateEventInput): Promise<Event> {
    if (this.events.some((e) => e.code === input.code)) {
      return Promise.reject(new EventCodeTakenError(input.code));
    }
    const now = new Date('2026-12-13T10:00:00.000Z');
    const created: Event = {
      id: `00000000-0000-0000-0000-00000000010${String(this.seq++)}`,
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

  listUpcoming(_options: ListUpcomingOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
  }

  searchEvents(_options: SearchEventsOptions): Promise<PaginatedEvents> {
    return Promise.resolve({ items: [], total: 0 });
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

describe('EventService.create', () => {
  const fixedNow = new Date('2026-12-13T10:00:00.000Z');
  const fixedClock: Clock = { now: () => fixedNow };
  let repo: FakeEventRepository;
  let service: EventService;

  const validPayload = {
    code: '  con-101  ',
    name: '  Midnight Raga Collective  ',
    venue: '  Indiranagar Acoustic Hall  ',
    category: 'concert' as const,
    startsAt: '2027-01-15T14:30:00.000Z',
    ticketPricePaise: 149900,
    seatsAvailable: 120,
  };

  beforeEach(() => {
    repo = new FakeEventRepository();
    service = new EventService(repo, fixedClock);
  });

  it('normalizes code, trims text fields, and returns bookable EventDto', async () => {
    const created = await service.create(validPayload);

    expect(created).toEqual({
      id: expect.any(String) as string,
      code: 'CON-101',
      name: 'Midnight Raga Collective',
      venue: 'Indiranagar Acoustic Hall',
      category: 'concert',
      startsAt: '2027-01-15T14:30:00.000Z',
      ticketPricePaise: 149900,
      seatsAvailable: 120,
      started: false,
      soldOut: false,
      bookable: true,
      bookableReason: null,
    });
  });

  it('marks event with 0 seats as soldOut and non-bookable with explicit reason', async () => {
    const created = await service.create({
      ...validPayload,
      code: 'THE-000',
      category: 'theatre',
      seatsAvailable: 0,
    });

    expect(created.soldOut).toBe(true);
    expect(created.bookable).toBe(false);
    expect(created.bookableReason).toBe('Sold out');
  });

  it('rejects duplicate normalized event code with EventCodeTakenError', async () => {
    await service.create(validPayload);

    await expect(
      service.create({
        ...validPayload,
        code: 'CON-101',
      }),
    ).rejects.toBeInstanceOf(EventCodeTakenError);
  });

  it('rejects startsAt in the past or equal to current Clock time with ValidationError', async () => {
    await expect(
      service.create({ ...validPayload, startsAt: '2026-12-13T09:59:59.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);

    await expect(
      service.create({ ...validPayload, startsAt: '2026-12-13T10:00:00.000Z' }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it('rejects invalid category, negative or float price, and non-integer/negative seats', async () => {
    for (const bad of [
      { ...validPayload, code: '   ' },
      { ...validPayload, category: 'festival' },
      { ...validPayload, ticketPricePaise: -1 },
      { ...validPayload, ticketPricePaise: 99.5 },
      { ...validPayload, ticketPricePaise: '1000' },
      { ...validPayload, seatsAvailable: -1 },
      { ...validPayload, seatsAvailable: 2.5 },
      { ...validPayload, seatsAvailable: '10' },
      { ...validPayload, startsAt: 'not-a-date' },
    ]) {
      await expect(service.create(bad)).rejects.toBeInstanceOf(ValidationError);
    }
    expect(repo.events).toHaveLength(0);
  });

  it('toEventDto marks already-started events as non-bookable with explicit reason', () => {
    const pastEvent: Event = {
      id: '00000000-0000-0000-0000-000000000999',
      code: 'SPO-010',
      name: 'Past Derby',
      venue: 'Stadium',
      category: 'sports',
      startsAt: new Date('2026-12-13T09:00:00.000Z'),
      ticketPricePaise: 50000,
      seatsAvailable: 25,
      deletedAt: null,
      createdAt: fixedNow,
      updatedAt: fixedNow,
    };

    const dto = toEventDto(pastEvent, fixedNow);
    expect(dto.started).toBe(true);
    expect(dto.bookable).toBe(false);
    expect(dto.bookableReason).toBe('Event already started');
  });
});
