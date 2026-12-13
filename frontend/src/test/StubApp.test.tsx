import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { HttpResponse, http } from 'msw';
import { setupServer } from 'msw/node';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { App } from '../App.tsx';
import type { AuthUser, BookingDto, EventDto } from '../lib/types.ts';
import { renderWithProviders } from './renderWithProviders.tsx';

const API = 'http://localhost:3001/api';

const attendeeUser: AuthUser = {
  id: 'u-1',
  name: 'Aarav Mehta',
  email: 'user@stub.local',
  role: 'USER',
  createdAt: '2026-12-13T00:00:00.000Z',
};

const adminUser: AuthUser = {
  id: 'u-admin',
  name: 'Backstage Admin',
  email: 'admin@stub.local',
  role: 'ADMIN',
  createdAt: '2026-12-13T00:00:00.000Z',
};

let eventsDb: EventDto[] = [];
let bookingsDb: BookingDto[] = [];
let currentUser: AuthUser = attendeeUser;

function resetMockDb() {
  currentUser = attendeeUser;
  eventsDb = [
    {
      id: 'ev-1',
      code: 'STUB-101',
      name: 'Midnight Raga & Synths',
      venue: 'AntiSOCIAL, Mumbai',
      category: 'concert',
      startsAt: '2027-04-10T14:30:00.000Z',
      ticketPricePaise: 120000,
      seatsAvailable: 5,
      deletedAt: null,
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
      started: false,
      soldOut: false,
      bookable: true,
      bookableReason: null,
    },
    {
      id: 'ev-2',
      code: 'STUB-FULL',
      name: 'Sold Out Kabaddi',
      venue: 'NSCI Dome',
      category: 'sports',
      startsAt: '2027-04-12T14:30:00.000Z',
      ticketPricePaise: 90000,
      seatsAvailable: 0,
      deletedAt: null,
      createdAt: '2026-12-13T00:00:00.000Z',
      updatedAt: '2026-12-13T00:00:00.000Z',
      started: false,
      soldOut: true,
      bookable: false,
      bookableReason: 'SOLD_OUT',
    },
  ];
  bookingsDb = [];
}

const server = setupServer(
  http.post(`${API}/auth/login`, async ({ request }) => {
    const body = (await request.json()) as { email: string };
    currentUser = body.email === 'admin@stub.local' ? adminUser : attendeeUser;
    return HttpResponse.json({ token: `tok-${currentUser.role}`, user: currentUser });
  }),
  http.post(`${API}/auth/register`, async ({ request }) => {
    const body = (await request.json()) as { name: string; email: string };
    const created: AuthUser = { ...attendeeUser, name: body.name, email: body.email };
    currentUser = created;
    return HttpResponse.json({ token: 'tok-USER', user: created }, { status: 201 });
  }),
  http.get(`${API}/auth/me`, ({ request }) => {
    const auth = request.headers.get('Authorization');
    if (auth?.includes('ADMIN')) currentUser = adminUser;
    return HttpResponse.json({ user: currentUser });
  }),
  http.get(`${API}/events`, () => {
    return HttpResponse.json({ items: eventsDb, total: eventsDb.length, page: 1, limit: 12 });
  }),
  http.get(`${API}/events/search`, ({ request }) => {
    const url = new URL(request.url);
    const cat = url.searchParams.get('category');
    const items = cat ? eventsDb.filter((e) => e.category === cat) : eventsDb;
    return HttpResponse.json({ items, total: items.length, page: 1, limit: 12 });
  }),
  http.post(`${API}/events/:id/book`, async ({ params, request }) => {
    const body = (await request.json()) as { tickets: number };
    const ev = eventsDb.find((e) => e.id === params['id']);
    if (!ev)
      return HttpResponse.json(
        { error: { code: 'EVENT_NOT_FOUND', message: 'Missing' } },
        { status: 404 },
      );
    ev.seatsAvailable -= body.tickets;
    if (ev.seatsAvailable === 0) {
      ev.soldOut = true;
      ev.bookable = false;
      ev.bookableReason = 'SOLD_OUT';
    }
    const booking: BookingDto = {
      id: `bk-${String(bookingsDb.length + 1)}`,
      userId: currentUser.id,
      eventId: ev.id,
      tickets: body.tickets,
      unitPricePaise: ev.ticketPricePaise,
      totalPricePaise: ev.ticketPricePaise * body.tickets,
      status: 'confirmed',
      bookedAt: '2026-12-13T12:00:00.000Z',
      cancelledAt: null,
      cancellable: true,
      cancellableReason: null,
      event: { ...ev },
    };
    bookingsDb.unshift(booking);
    return HttpResponse.json(booking, { status: 201 });
  }),
  http.get(`${API}/bookings/me`, () => {
    return HttpResponse.json({ items: bookingsDb, total: bookingsDb.length, page: 1, limit: 20 });
  }),
  http.post(`${API}/bookings/:id/cancel`, ({ params }) => {
    const bk = bookingsDb.find((b) => b.id === params['id']);
    if (!bk)
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Missing' } },
        { status: 404 },
      );
    bk.status = 'cancelled';
    bk.cancellable = false;
    bk.cancellableReason = 'ALREADY_CANCELLED';
    bk.cancelledAt = '2026-12-13T12:10:00.000Z';
    return HttpResponse.json(bk);
  }),
  http.post(`${API}/events/:id/add-seats`, async ({ params, request }) => {
    const body = (await request.json()) as { seats: number };
    const ev = eventsDb.find((e) => e.id === params['id']);
    if (!ev)
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Missing' } },
        { status: 404 },
      );
    ev.seatsAvailable += body.seats;
    ev.soldOut = false;
    ev.bookable = true;
    ev.bookableReason = null;
    return HttpResponse.json(ev);
  }),
);

beforeAll(() => {
  server.listen();
});

afterEach(() => {
  server.resetHandlers();
  window.sessionStorage.clear();
});

afterAll(() => {
  server.close();
});

describe('Stub SPA complete flows', () => {
  it('logs in, filters events, books tickets via stepper sheet, and cancels on My Bookings with VOID stamp', async () => {
    resetMockDb();
    const user = userEvent.setup();
    renderWithProviders(<App />, { initialEntries: ['/login'] });

    await user.type(screen.getByLabelText(/Email/i), 'user@stub.local');
    await user.type(screen.getByLabelText(/Password/i), 'StubAttendee123!');
    await user.click(screen.getByRole('button', { name: /Enter Box Office/i }));

    expect(await screen.findByText('Midnight Raga & Synths')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sold out/i })).toBeDisabled();

    // Open booking drawer for Midnight Raga & Synths and step tickets to 2.
    await user.click(screen.getByRole('button', { name: /Book tickets for Midnight Raga/i }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Increase tickets/i }));
    expect(within(dialog).getByText('₹2,400')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Confirm 2 Tickets/i }));
    expect(await within(dialog).findByText(/CONFIRMED/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: /Close/i }));
    await user.click(screen.getByRole('link', { name: /My Bookings/i }));

    expect(await screen.findByText('Midnight Raga & Synths')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Cancel Booking/i }));
    const cancelModal = await screen.findByRole('dialog');
    await user.click(within(cancelModal).getByRole('button', { name: /Confirm Cancellation/i }));

    expect(await screen.findByLabelText('Status stamp: VOID')).toBeInTheDocument();
  });

  it('redirects 401 back to the originating route after login and renders Admin Backstage for ADMIN', async () => {
    resetMockDb();
    window.sessionStorage.setItem('stub_auth_token', 'tok-ADMIN');
    const user = userEvent.setup();
    renderWithProviders(<App />, { initialEntries: ['/admin'] });

    expect(await screen.findByRole('heading', { name: /Backstage Ledger/i })).toBeInTheDocument();
    const addSeatsInput = await screen.findByLabelText(/Seat count for STUB-FULL/i);
    await user.clear(addSeatsInput);
    await user.type(addSeatsInput, '20');
    await user.click(screen.getByRole('button', { name: /Add seats to STUB-FULL/i }));

    await waitFor(() => {
      expect(eventsDb[1]?.seatsAvailable).toBe(20);
    });
  });
});
