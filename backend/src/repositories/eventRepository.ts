import type { Event, EventCategory } from '../domain/event.js';

export interface CreateEventInput {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPricePaise: number;
  seatsAvailable: number;
}

export interface EventRepository {
  findByCode(code: string): Promise<Event | null>;
  create(input: CreateEventInput): Promise<Event>;
}
