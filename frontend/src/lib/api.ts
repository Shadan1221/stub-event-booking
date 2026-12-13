import type {
  ApiErrorPayload,
  AuthResponse,
  AuthUser,
  BookingDto,
  BookingListResult,
  EventCategory,
  EventDto,
  EventListResult,
} from './types.ts';

const API_BASE_URL =
  (import.meta.env['VITE_API_BASE_URL'] as string | undefined)?.replace(/\/+$/, '') ??
  'http://localhost:3001/api';

const TOKEN_STORAGE_KEY = 'stub_auth_token';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler;
}

export function getStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token === null) {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    } else {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

async function requestJson<T>(
  path: string,
  options: RequestInit & { auth?: boolean } = {},
): Promise<T> {
  const { auth = true, headers, ...init } = options;
  const mergedHeaders = new Headers(headers);
  if (init.body !== undefined && !mergedHeaders.has('Content-Type')) {
    mergedHeaders.set('Content-Type', 'application/json');
  }
  if (auth) {
    const token = getStoredToken();
    if (token) {
      mergedHeaders.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: mergedHeaders,
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : null;

  if (!response.ok) {
    if (response.status === 401 && auth && unauthorizedHandler) {
      unauthorizedHandler();
    }
    const errBody = payload as Partial<ApiErrorPayload> | null;
    const code = errBody?.error?.code ?? 'REQUEST_FAILED';
    const message =
      errBody?.error?.message ?? `Request failed with status ${String(response.status)}`;
    throw new ApiError(response.status, code, message, errBody?.error?.details);
  }

  return payload as T;
}

export interface SearchEventsParams {
  name?: string;
  venue?: string;
  category?: EventCategory | '';
  from?: string;
  to?: string;
  minPrice?: string;
  maxPrice?: string;
  includePast?: boolean;
  sort?: 'startsAt:asc' | 'startsAt:desc' | 'price:asc' | 'price:desc';
  page?: number;
  limit?: number;
}

export interface CreateEventPayload {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  ticketPricePaise: number;
  seatsAvailable: number;
}

export type UpdateEventPayload = Partial<Omit<CreateEventPayload, 'seatsAvailable'>>;

export const apiClient = {
  register(input: { name: string; email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(input),
    });
  },

  login(input: { email: string; password: string }): Promise<AuthResponse> {
    return requestJson<AuthResponse>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(input),
    });
  },

  me(): Promise<{ user: AuthUser }> {
    return requestJson<{ user: AuthUser }>('/auth/me');
  },

  listEvents(
    params: { page?: number; limit?: number; sort?: string } = {},
  ): Promise<EventListResult> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    if (params.sort) query.set('sort', params.sort);
    const qs = query.toString();
    return requestJson<EventListResult>(`/events${qs ? `?${qs}` : ''}`);
  },

  searchEvents(params: SearchEventsParams): Promise<EventListResult> {
    const query = new URLSearchParams();
    if (params.name?.trim()) query.set('name', params.name.trim());
    if (params.venue?.trim()) query.set('venue', params.venue.trim());
    if (params.category) query.set('category', params.category);
    if (params.from) query.set('from', new Date(params.from).toISOString());
    if (params.to) query.set('to', new Date(params.to).toISOString());
    if (params.minPrice?.trim()) {
      const paise = Math.round(Number(params.minPrice) * 100);
      if (Number.isFinite(paise) && paise >= 0) query.set('minPrice', String(paise));
    }
    if (params.maxPrice?.trim()) {
      const paise = Math.round(Number(params.maxPrice) * 100);
      if (Number.isFinite(paise) && paise >= 0) query.set('maxPrice', String(paise));
    }
    if (params.includePast) query.set('includePast', 'true');
    if (params.sort) query.set('sort', params.sort);
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return requestJson<EventListResult>(`/events/search${qs ? `?${qs}` : ''}`);
  },

  createEvent(payload: CreateEventPayload): Promise<EventDto> {
    return requestJson<EventDto>('/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEvent(id: string, payload: UpdateEventPayload): Promise<EventDto> {
    return requestJson<EventDto>(`/events/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  async deleteEvent(id: string): Promise<void> {
    await requestJson<unknown>(`/events/${id}`, { method: 'DELETE' });
  },

  addSeats(id: string, seats: number): Promise<EventDto> {
    return requestJson<EventDto>(`/events/${id}/add-seats`, {
      method: 'POST',
      body: JSON.stringify({ seats }),
    });
  },

  bookEvent(id: string, tickets: number): Promise<BookingDto> {
    return requestJson<BookingDto>(`/events/${id}/book`, {
      method: 'POST',
      body: JSON.stringify({ tickets }),
    });
  },

  myBookings(params: { page?: number; limit?: number } = {}): Promise<BookingListResult> {
    const query = new URLSearchParams();
    if (params.page) query.set('page', String(params.page));
    if (params.limit) query.set('limit', String(params.limit));
    const qs = query.toString();
    return requestJson<BookingListResult>(`/bookings/me${qs ? `?${qs}` : ''}`);
  },

  cancelBooking(id: string): Promise<BookingDto> {
    return requestJson<BookingDto>(`/bookings/${id}/cancel`, { method: 'POST' });
  },
};
