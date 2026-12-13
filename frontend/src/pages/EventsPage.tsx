import { useQuery } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal } from 'lucide-react';
import { useState } from 'react';
import { BookingSheet } from '../components/BookingSheet.tsx';
import { PosterArt } from '../components/kit/PosterArt.tsx';
import { SeatTickMeter } from '../components/kit/SeatTickMeter.tsx';
import { EditorialSkeleton, EmptyState, ErrorState } from '../components/kit/States.tsx';
import { apiClient, type SearchEventsParams } from '../lib/api.ts';
import { useAuth } from '../lib/auth.tsx';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatInr,
  formatLocalDateBlock,
} from '../lib/format.ts';
import type { EventCategory, EventDto } from '../lib/types.ts';

const CATEGORIES: Array<EventCategory | ''> = ['', 'concert', 'conference', 'sports', 'theatre'];

function disabledBookLabel(event: EventDto): string {
  if (event.bookableReason === 'EVENT_ALREADY_STARTED' || event.started) {
    return 'Event started';
  }
  return 'Sold out';
}

export function EventsPage() {
  const { user } = useAuth();
  const [filters, setFilters] = useState<SearchEventsParams>({
    name: '',
    venue: '',
    category: '',
    minPrice: '',
    maxPrice: '',
    from: '',
    to: '',
    includePast: false,
    sort: 'startsAt:asc',
    page: 1,
    limit: 10,
  });
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [bookingEvent, setBookingEvent] = useState<EventDto | null>(null);

  const hasSearchFilters = Boolean(
    filters.name?.trim() ||
    filters.venue?.trim() ||
    filters.category ||
    filters.minPrice?.trim() ||
    filters.maxPrice?.trim() ||
    filters.from ||
    filters.to ||
    filters.includePast,
  );

  const query = useQuery({
    queryKey: ['events', 'listing', filters],
    queryFn: () =>
      hasSearchFilters
        ? apiClient.searchEvents(filters)
        : apiClient.listEvents({ page: filters.page, limit: filters.limit, sort: filters.sort }),
  });

  const totalPages = query.data ? Math.max(1, Math.ceil(query.data.total / query.data.limit)) : 1;

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="border-b border-[#171614] pb-6">
        <p className="font-mono text-xs tracking-[0.2em] text-[#D9381E] uppercase">
          Curated Gig &amp; Stage Guide
        </p>
        <div className="mt-2 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <h1 className="font-display text-4xl font-extrabold tracking-tight sm:text-5xl">
            What&apos;s On
          </h1>
          <p className="font-mono text-xs text-[#57524A]">
            {query.data ? `${String(query.data.total)} listed programmes` : 'Loading schedule...'}
          </p>
        </div>

        <div className="mt-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by category">
            {CATEGORIES.map((cat) => {
              const active = filters.category === cat;
              return (
                <button
                  key={cat || 'all'}
                  type="button"
                  onClick={() => {
                    setFilters((f) => ({ ...f, category: cat, page: 1 }));
                  }}
                  className={`border px-3 py-1.5 font-mono text-xs tracking-wider uppercase transition-colors ${
                    active
                      ? 'border-[#171614] bg-[#171614] text-[#F6F2E9]'
                      : 'border-[#D3CBB9] bg-[#FAF7F0] text-[#171614] hover:border-[#171614]'
                  }`}
                >
                  {cat ? CATEGORY_LABELS[cat] : 'All'}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-64 sm:flex-none">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#57524A]"
                aria-hidden="true"
              />
              <input
                type="search"
                aria-label="Search event title"
                placeholder="Search title..."
                value={filters.name ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, name: e.target.value, page: 1 }));
                }}
                className="w-full border border-[#171614] bg-[#FAF7F0] py-2 pr-3 pl-9 text-sm"
              />
            </div>

            <select
              aria-label="Sort events"
              value={filters.sort}
              onChange={(e) => {
                setFilters((f) => ({
                  ...f,
                  sort: e.target.value as SearchEventsParams['sort'],
                  page: 1,
                }));
              }}
              className="border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-xs"
            >
              <option value="startsAt:asc">Soonest first</option>
              <option value="startsAt:desc">Latest first</option>
              <option value="price:asc">Price: Low to High</option>
              <option value="price:desc">Price: High to Low</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setShowAdvanced((v) => !v);
              }}
              aria-expanded={showAdvanced}
              className="inline-flex items-center gap-1.5 border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-xs uppercase hover:bg-[#EFE9DC]"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filters
            </button>
          </div>
        </div>

        {showAdvanced && (
          <div className="mt-4 grid grid-cols-1 gap-3 border border-[#D3CBB9] bg-[#FAF7F0] p-4 sm:grid-cols-2 lg:grid-cols-5">
            <div>
              <label htmlFor="f-venue" className="block font-mono text-[10px] uppercase">
                Venue
              </label>
              <input
                id="f-venue"
                type="text"
                placeholder="City or room..."
                value={filters.venue ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, venue: e.target.value, page: 1 }));
                }}
                className="mt-1 w-full border border-[#D3CBB9] bg-[#F6F2E9] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="f-min" className="block font-mono text-[10px] uppercase">
                Min Price (₹)
              </label>
              <input
                id="f-min"
                type="number"
                min="0"
                value={filters.minPrice ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, minPrice: e.target.value, page: 1 }));
                }}
                className="mt-1 w-full border border-[#D3CBB9] bg-[#F6F2E9] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="f-max" className="block font-mono text-[10px] uppercase">
                Max Price (₹)
              </label>
              <input
                id="f-max"
                type="number"
                min="0"
                value={filters.maxPrice ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, maxPrice: e.target.value, page: 1 }));
                }}
                className="mt-1 w-full border border-[#D3CBB9] bg-[#F6F2E9] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="f-from" className="block font-mono text-[10px] uppercase">
                From Date
              </label>
              <input
                id="f-from"
                type="datetime-local"
                value={filters.from ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, from: e.target.value, page: 1 }));
                }}
                className="mt-1 w-full border border-[#D3CBB9] bg-[#F6F2E9] px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label htmlFor="f-to" className="block font-mono text-[10px] uppercase">
                To Date
              </label>
              <input
                id="f-to"
                type="datetime-local"
                value={filters.to ?? ''}
                onChange={(e) => {
                  setFilters((f) => ({ ...f, to: e.target.value, page: 1 }));
                }}
                className="mt-1 w-full border border-[#D3CBB9] bg-[#F6F2E9] px-2.5 py-1.5 text-xs"
              />
            </div>
            {user?.role === 'ADMIN' && (
              <label className="col-span-full flex items-center gap-2 font-mono text-xs">
                <input
                  type="checkbox"
                  checked={Boolean(filters.includePast)}
                  onChange={(e) => {
                    setFilters((f) => ({ ...f, includePast: e.target.checked, page: 1 }));
                  }}
                />
                Include past events (Admin only)
              </label>
            )}
          </div>
        )}
      </div>

      <section className="mt-4" aria-label="Event listings">
        {query.isLoading && <EditorialSkeleton rows={5} />}

        {query.isError && (
          <div className="py-6">
            <ErrorState
              message={query.error instanceof Error ? query.error.message : 'Failed to load events'}
              onRetry={() => {
                void query.refetch();
              }}
            />
          </div>
        )}

        {query.data && query.data.items.length === 0 && (
          <div className="py-8">
            <EmptyState
              eyebrow="Quiet Stage"
              title="No matching programmes"
              description="Try clearing a price ceiling or switching categories to browse upcoming nights."
              action={
                hasSearchFilters ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((f) => ({
                        ...f,
                        name: '',
                        venue: '',
                        category: '',
                        minPrice: '',
                        maxPrice: '',
                        from: '',
                        to: '',
                        includePast: false,
                        page: 1,
                      }));
                    }}
                    className="border border-[#171614] bg-[#171614] px-4 py-2 font-mono text-xs text-[#F6F2E9] uppercase"
                  >
                    Reset filters
                  </button>
                ) : undefined
              }
            />
          </div>
        )}

        {query.data && query.data.items.length > 0 && (
          <ul className="divide-y divide-[#D3CBB9]">
            {query.data.items.map((event) => {
              const dateBlock = formatLocalDateBlock(event.startsAt);
              const accent = CATEGORY_COLORS[event.category];
              return (
                <li
                  key={event.id}
                  className="grid grid-cols-1 gap-5 py-6 md:grid-cols-[120px_1fr_210px] md:items-center"
                >
                  <div className="flex items-baseline gap-3 md:block">
                    <span className="font-display text-3xl font-extrabold leading-none md:text-4xl">
                      {dateBlock.day}
                    </span>
                    <div className="mt-1 font-mono text-xs text-[#57524A]">
                      {dateBlock.month} &middot; {dateBlock.weekday}
                      <div className="text-[#171614]">{dateBlock.time}</div>
                    </div>
                  </div>

                  <div className="flex items-start gap-4">
                    <PosterArt
                      code={event.code}
                      category={event.category}
                      className="h-20 w-20 shrink-0 sm:h-24 sm:w-24"
                    />
                    <div className="min-w-0">
                      <span
                        className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-wider uppercase"
                        style={{ color: accent }}
                      >
                        <span
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: accent }}
                        />
                        {CATEGORY_LABELS[event.category]} &middot; {event.code}
                      </span>
                      <h2 className="mt-1 font-display text-xl font-bold leading-snug sm:text-2xl">
                        {event.name}
                      </h2>
                      <p className="mt-0.5 text-sm text-[#57524A]">{event.venue}</p>
                      <div className="mt-2.5">
                        <SeatTickMeter seatsAvailable={event.seatsAvailable} />
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 border-t border-dashed border-[#D3CBB9] pt-4 md:flex-col md:items-end md:border-t-0 md:pt-0">
                    <div className="text-left md:text-right">
                      <span className="block font-mono text-[10px] tracking-wider text-[#57524A] uppercase">
                        Ticket Price
                      </span>
                      <span className="font-mono text-xl font-bold">
                        {formatInr(event.ticketPricePaise)}
                      </span>
                    </div>

                    {event.bookable ? (
                      <button
                        type="button"
                        aria-label={`Book tickets for ${event.name}`}
                        onClick={() => {
                          setBookingEvent(event);
                        }}
                        className="bg-[#D9381E] px-5 py-2.5 font-mono text-xs font-semibold tracking-widest text-[#F6F2E9] uppercase hover:bg-[#B32912]"
                      >
                        Book
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="cursor-not-allowed border border-[#D3CBB9] bg-[#EFE9DC] px-4 py-2.5 font-mono text-xs font-medium tracking-wider text-[#57524A] uppercase"
                      >
                        {disabledBookLabel(event)}
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {query.data && totalPages > 1 && (
          <div className="mt-6 flex items-center justify-between border-t border-[#171614] pt-4 font-mono text-xs">
            <span>
              Page {String(query.data.page)} of {String(totalPages)}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={(filters.page ?? 1) <= 1}
                onClick={() => {
                  setFilters((f) => ({ ...f, page: Math.max(1, (f.page ?? 1) - 1) }));
                }}
                className="inline-flex items-center gap-1 border border-[#171614] px-3 py-1.5 disabled:opacity-35"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Prev
              </button>
              <button
                type="button"
                disabled={(filters.page ?? 1) >= totalPages}
                onClick={() => {
                  setFilters((f) => ({ ...f, page: (f.page ?? 1) + 1 }));
                }}
                className="inline-flex items-center gap-1 border border-[#171614] px-3 py-1.5 disabled:opacity-35"
              >
                Next <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </section>

      {bookingEvent && (
        <BookingSheet
          event={bookingEvent}
          onClose={() => {
            setBookingEvent(null);
          }}
        />
      )}
    </main>
  );
}
