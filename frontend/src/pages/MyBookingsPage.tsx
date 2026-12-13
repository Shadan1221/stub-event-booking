import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { EditorialSkeleton, EmptyState, ErrorState } from '../components/kit/States.tsx';
import { TicketStub } from '../components/kit/TicketStub.tsx';
import { useToast } from '../components/kit/ToastProvider.tsx';
import { ApiError, apiClient } from '../lib/api.ts';
import type { BookingDto } from '../lib/types.ts';

function cancelReasonLabel(reason: string | null): string {
  if (reason === 'EVENT_ALREADY_STARTED') return 'Event already started';
  if (reason === 'EVENT_REMOVED') return 'Listing archived';
  if (reason === 'ALREADY_CANCELLED') return 'Cancelled';
  return 'Not cancellable';
}

export function MyBookingsPage() {
  const [confirmTarget, setConfirmTarget] = useState<BookingDto | null>(null);
  const queryClient = useQueryClient();
  const { notify } = useToast();

  const query = useQuery({
    queryKey: ['bookings', 'me'],
    queryFn: () => apiClient.myBookings({ page: 1, limit: 50 }),
  });

  const cancelMutation = useMutation({
    mutationFn: (bookingId: string) => apiClient.cancelBooking(bookingId),
    onSuccess: (updated) => {
      setConfirmTarget(null);
      void queryClient.invalidateQueries({ queryKey: ['bookings'] });
      void queryClient.invalidateQueries({ queryKey: ['events'] });
      notify(`Cancelled ${updated.event.code} — seats returned to box office`);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : 'Unable to cancel booking', 'error');
      setConfirmTarget(null);
    },
  });

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="border-b border-[#171614] pb-6">
        <p className="font-mono text-xs tracking-[0.2em] text-[#D9381E] uppercase">
          Printed Stubs &amp; Receipts
        </p>
        <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">My Bookings</h1>
      </div>

      <section className="mt-6 space-y-5" aria-label="Booking history">
        {query.isLoading && <EditorialSkeleton rows={3} />}

        {query.isError && (
          <ErrorState
            message={query.error instanceof Error ? query.error.message : 'Could not load bookings'}
            onRetry={() => {
              void query.refetch();
            }}
          />
        )}

        {query.data && query.data.items.length === 0 && (
          <EmptyState
            eyebrow="No Stubs Yet"
            title="Your wallet is empty"
            description="Browse upcoming nights and reserve your seat — every booking appears here as a dated ticket stub."
            action={
              <Link
                to="/events"
                className="bg-[#D9381E] px-5 py-2.5 font-mono text-xs font-semibold tracking-widest text-[#F6F2E9] uppercase hover:bg-[#B32912]"
              >
                Browse What&apos;s On
              </Link>
            }
          />
        )}

        {query.data?.items.map((booking) => (
          <TicketStub
            key={booking.id}
            code={booking.event.code}
            eventName={booking.event.name}
            venue={booking.event.venue}
            category={booking.event.category}
            startsAt={booking.event.startsAt}
            tickets={booking.tickets}
            totalPricePaise={booking.totalPricePaise}
            status={booking.status}
            bookedAt={booking.bookedAt}
            actions={
              booking.cancellable ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmTarget(booking);
                  }}
                  className="w-full border border-[#D9381E] bg-[#FAF7F0] px-3 py-2 font-mono text-xs font-semibold tracking-wider text-[#D9381E] uppercase hover:bg-[#D9381E] hover:text-[#F6F2E9]"
                >
                  Cancel Booking
                </button>
              ) : (
                <span className="font-mono text-[11px] text-[#57524A]">
                  {cancelReasonLabel(booking.cancellableReason)}
                </span>
              )
            }
          />
        ))}
      </section>

      {confirmTarget && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#171614]/55 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cancel-dialog-title"
            className="w-full max-w-md border border-[#171614] bg-[#F6F2E9] p-6 shadow-2xl"
          >
            <p className="font-mono text-xs font-semibold tracking-widest text-[#D9381E] uppercase">
              Void Ticket Stub
            </p>
            <h2 id="cancel-dialog-title" className="mt-1 font-display text-2xl font-bold">
              Cancel {confirmTarget.event.name}?
            </h2>
            <p className="mt-2 text-sm text-[#57524A]">
              This will mark your stub as VOID and immediately return{' '}
              <span className="font-semibold text-[#171614]">
                {String(confirmTarget.tickets)} seat(s)
              </span>{' '}
              back to the box office.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setConfirmTarget(null);
                }}
                className="border border-[#171614] px-4 py-2 font-mono text-xs uppercase"
              >
                Keep Stub
              </button>
              <button
                type="button"
                disabled={cancelMutation.isPending}
                onClick={() => {
                  cancelMutation.mutate(confirmTarget.id);
                }}
                className="bg-[#D9381E] px-4 py-2 font-mono text-xs font-semibold text-[#F6F2E9] uppercase hover:bg-[#B32912] disabled:opacity-60"
              >
                {cancelMutation.isPending ? 'Cancelling...' : 'Confirm Cancellation'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
