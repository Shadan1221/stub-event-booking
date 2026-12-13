export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: Date;
  ticketPricePaise: number;
  seatsAvailable: number;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface EventDto {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
  started: boolean;
  soldOut: boolean;
  bookable: boolean;
  bookableReason: string | null;
}

export function normalizeEventCode(rawCode: string): string {
  return rawCode.trim().toUpperCase();
}

export function toEventDto(event: Event, now: Date): EventDto {
  const started = event.startsAt.getTime() <= now.getTime();
  const soldOut = event.seatsAvailable === 0;
  const bookable = !started && !soldOut && event.deletedAt === null;

  let bookableReason: string | null = null;
  if (started) {
    bookableReason = 'Event already started';
  } else if (soldOut) {
    bookableReason = 'Sold out';
  }

  return {
    id: event.id,
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: event.startsAt.toISOString(),
    ticketPricePaise: event.ticketPricePaise,
    seatsAvailable: event.seatsAvailable,
    started,
    soldOut,
    bookable,
    bookableReason,
  };
}
