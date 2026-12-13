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
  findByCode(code: string): Promise<Event | null>;
  create(input: CreateEventInput): Promise<Event>;
  listUpcoming(options: ListUpcomingOptions): Promise<PaginatedEvents>;
  searchEvents(options: SearchEventsOptions): Promise<PaginatedEvents>;
}
