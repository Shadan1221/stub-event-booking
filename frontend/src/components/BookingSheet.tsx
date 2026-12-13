import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ApiError, apiClient } from '../lib/api.ts';
import { CATEGORY_LABELS, formatInr, formatLocalDateBlock } from '../lib/format.ts';
import type { BookingDto, EventDto } from '../lib/types.ts';
import { TicketStub } from './kit/TicketStub.tsx';
import { useToast } from './kit/ToastProvider.tsx';

export function BookingSheet({ event, onClose }: { event: EventDto; onClose: () => void }) {
  const [tickets, setTickets] = useState(1);
  const [confirmed, setConfirmed] = useState<BookingDto | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  const mutation = useMutation({
    mutationFn: (count: number) => apiClient.bookEvent(event.id, count),
    onSuccess: (booking) => {
      setErrorMsg(null);
      setConfirmed(booking);
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      notify(`Confirmed ${String(booking.tickets)} ticket(s) for ${event.name}`);
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Could not complete booking. Please retry.');
      }
    },
  });

  const dateBlock = formatLocalDateBlock(event.startsAt);
  const maxTickets = Math.max(1, event.seatsAvailable);
  const totalPaise = event.ticketPricePaise * tickets;

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-end bg-[#171614]/50 md:items-stretch"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="booking-sheet-title"
        className="w-full max-w-lg border-t border-[#171614] bg-[#F6F2E9] p-6 shadow-2xl md:h-full md:overflow-y-auto md:border-t-0 md:border-l sm:p-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#D3CBB9] pb-4">
          <div>
            <p className="font-mono text-xs tracking-widest text-[#D9381E] uppercase">
              {confirmed ? 'Ticket Issued' : 'Reserve Seats'} &middot; {event.code}
            </p>
            <h2 id="booking-sheet-title" className="mt-1 font-display text-2xl font-bold">
              {event.name}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="border border-[#171614] p-2 hover:bg-[#171614] hover:text-[#F6F2E9]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmed ? (
          <div className="mt-6 space-y-5">
            <TicketStub
              code={confirmed.event.code}
              eventName={confirmed.event.name}
              venue={confirmed.event.venue}
              category={confirmed.event.category}
              startsAt={confirmed.event.startsAt}
              tickets={confirmed.tickets}
              totalPricePaise={confirmed.totalPricePaise}
              status={confirmed.status}
              bookedAt={confirmed.bookedAt}
            />
            <p className="font-mono text-xs text-[#57524A]">
              Saved in My Bookings. Price locked at {formatInr(confirmed.unitPricePaise)} per seat.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full border border-[#171614] bg-[#171614] py-3 font-mono text-xs font-semibold tracking-widest text-[#F6F2E9] uppercase hover:bg-[#D9381E] hover:border-[#D9381E]"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <div className="border border-[#D3CBB9] bg-[#FAF7F0] p-4 text-sm">
              <p className="font-semibold">{event.venue}</p>
              <p className="mt-1 font-mono text-xs text-[#57524A]">
                {CATEGORY_LABELS[event.category]} &middot; {dateBlock.full}
              </p>
              <p className="mt-2 font-mono text-xs text-[#171614]">
                {String(event.seatsAvailable)} seat(s) left at{' '}
                <span className="font-semibold">{formatInr(event.ticketPricePaise)}</span> each
              </p>
            </div>

            <div>
              <span className="block font-mono text-xs tracking-wider text-[#57524A] uppercase">
                How many tickets?
              </span>
              <div className="mt-2 flex items-center justify-between border border-[#171614] bg-[#FAF7F0] p-2">
                <button
                  type="button"
                  aria-label="Decrease tickets"
                  disabled={tickets <= 1 || mutation.isPending}
                  onClick={() => {
                    setTickets((n) => Math.max(1, n - 1));
                  }}
                  className="border border-[#171614] p-2.5 disabled:opacity-30 hover:bg-[#EFE9DC]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="font-mono text-2xl font-bold" aria-live="polite">
                  {String(tickets)}
                </span>
                <button
                  type="button"
                  aria-label="Increase tickets"
                  disabled={tickets >= maxTickets || mutation.isPending}
                  onClick={() => {
                    setTickets((n) => Math.min(maxTickets, n + 1));
                  }}
                  className="border border-[#171614] p-2.5 disabled:opacity-30 hover:bg-[#EFE9DC]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex items-baseline justify-between border-t border-b border-dashed border-[#171614]/30 py-4">
              <span className="font-mono text-xs tracking-wider text-[#57524A] uppercase">
                Total Due
              </span>
              <span className="font-mono text-2xl font-bold">{formatInr(totalPaise)}</span>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="border border-[#D9381E] bg-[#FAF7F0] px-4 py-3 text-sm text-[#D9381E]"
              >
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={mutation.isPending}
              onClick={() => {
                mutation.mutate(tickets);
              }}
              className="w-full bg-[#D9381E] py-3.5 font-mono text-xs font-semibold tracking-[0.18em] text-[#F6F2E9] uppercase hover:bg-[#B32912] disabled:opacity-60"
            >
              {mutation.isPending
                ? 'Confirming...'
                : `Confirm ${String(tickets)} ${tickets === 1 ? 'Ticket' : 'Tickets'}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
