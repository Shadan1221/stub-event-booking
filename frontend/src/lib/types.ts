export type UserRole = 'USER' | 'ADMIN';
export type EventCategory = 'concert' | 'conference' | 'sports' | 'theatre';
export type BookingStatus = 'confirmed' | 'cancelled';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface AuthResponse {
  token: string;
  user: AuthUser;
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
  deletedAt: string | null;
  createdAt: string;
  updatedAt: string;
  started: boolean;
  soldOut: boolean;
  bookable: boolean;
  bookableReason: string | null;
}

export interface EventListResult {
  items: EventDto[];
  total: number;
  page: number;
  limit: number;
}

export interface BookingEventSummary {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
  deletedAt: string | null;
}

export interface BookingDto {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  unitPricePaise: number;
  totalPricePaise: number;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  cancellable: boolean;
  cancellableReason: string | null;
  event: BookingEventSummary;
}

export interface BookingListResult {
  items: BookingDto[];
  total: number;
  page: number;
  limit: number;
}

export interface ApiErrorPayload {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}
