import type { Event, EventCategory, EventDto } from '../domain/event.js';

export type EventSort = 'startsAt:asc' | 'startsAt:desc' | 'price:asc' | 'price:desc';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPricePaise: number;
  seatsAvailable: number;
}

export interface UpdateEventInput {
  code?: string;
  name?: string;
  venue?: string;
  category?: EventCategory;
  startsAt?: Date;
  ticketPricePaise?: number;
  updatedAt: Date;
}

export interface ListUpcomingOptions {
  now: Date;
  page: number;
  limit: number;
  sort: EventSort;
}

export interface SearchEventsOptions extends ListUpcomingOptions {
  name?: string;
  venue?: string;
  category?: EventCategory;
  from?: Date;
  to?: Date;
  minPrice?: number;
  maxPrice?: number;
  includePast: boolean;
}

export interface PaginatedEvents {
  items: Event[];
  total: number;
}

export interface EventListResult {
  items: EventDto[];
  total: number;
  page: number;
  limit: number;
}

export interface EventRepository {
  findById(id: string): Promise<Event | null>;
  findByCode(code: string): Promise<Event | null>;
  create(input: CreateEventInput): Promise<Event>;
  update(id: string, input: UpdateEventInput): Promise<Event | null>;
  addSeats(id: string, seats: number, updatedAt: Date): Promise<Event | null>;
  hasConfirmedBookings(eventId: string): Promise<boolean>;
  softDelete(id: string, deletedAt: Date): Promise<boolean>;
  listUpcoming(options: ListUpcomingOptions): Promise<PaginatedEvents>;
  searchEvents(options: SearchEventsOptions): Promise<PaginatedEvents>;
}
