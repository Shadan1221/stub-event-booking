import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type SyntheticEvent } from 'react';
import { EditorialSkeleton, ErrorState } from '../components/kit/States.tsx';
import { useToast } from '../components/kit/ToastProvider.tsx';
import {
  ApiError,
  apiClient,
  type CreateEventPayload,
  type UpdateEventPayload,
} from '../lib/api.ts';
import {
  CATEGORY_LABELS,
  formatInr,
  formatLocalDateBlock,
  toDatetimeLocalValue,
} from '../lib/format.ts';
import type { EventCategory, EventDto } from '../lib/types.ts';

interface FormState {
  code: string;
  name: string;
  venue: string;
  category: EventCategory;
  startsAtLocal: string;
  priceRupees: string;
  seatsAvailable: string;
}

function emptyFormState(): FormState {
  const nextWeek = new Date(Date.now() + 7 * 86400000);
  return {
    code: '',
    name: '',
    venue: '',
    category: 'concert',
    startsAtLocal: toDatetimeLocalValue(nextWeek.toISOString()),
    priceRupees: '500',
    seatsAvailable: '50',
  };
}

export function AdminPage() {
  const queryClient = useQueryClient();
  const { notify } = useToast();
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingEvent, setEditingEvent] = useState<EventDto | null>(null);
  const [form, setForm] = useState<FormState>(emptyFormState);
  const [formError, setFormError] = useState<string | null>(null);
  const [seatInputs, setSeatInputs] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<EventDto | null>(null);

  const query = useQuery({
    queryKey: ['events', 'admin-ledger'],
    queryFn: () =>
      apiClient.searchEvents({ includePast: true, sort: 'startsAt:asc', page: 1, limit: 100 }),
  });

  const invalidateAll = () => {
    void queryClient.invalidateQueries({ queryKey: ['events'] });
  };

  const createMutation = useMutation({
    mutationFn: (payload: CreateEventPayload) => apiClient.createEvent(payload),
    onSuccess: (created) => {
      invalidateAll();
      setDrawerMode('closed');
      notify(`Created ${created.code}`);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to create event');
    },
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateEventPayload }) =>
      apiClient.updateEvent(id, payload),
    onSuccess: (updated) => {
      invalidateAll();
      setDrawerMode('closed');
      setEditingEvent(null);
      notify(`Updated ${updated.code}`);
    },
    onError: (err) => {
      setFormError(err instanceof ApiError ? err.message : 'Failed to update event');
    },
  });

  const addSeatsMutation = useMutation({
    mutationFn: ({ id, seats }: { id: string; seats: number }) => apiClient.addSeats(id, seats),
    onSuccess: (updated) => {
      invalidateAll();
      notify(`Added seats to ${updated.code} (now ${String(updated.seatsAvailable)})`);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : 'Failed to add seats', 'error');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiClient.deleteEvent(id),
    onSuccess: () => {
      invalidateAll();
      notify(`Removed ${deleteTarget?.code ?? 'event'}`);
      setDeleteTarget(null);
    },
    onError: (err) => {
      notify(err instanceof ApiError ? err.message : 'Delete blocked', 'error');
      setDeleteTarget(null);
    },
  });

  const openCreate = () => {
    setFormError(null);
    setEditingEvent(null);
    setForm(emptyFormState());
    setDrawerMode('create');
  };

  const openEdit = (event: EventDto) => {
    setFormError(null);
    setEditingEvent(event);
    setForm({
      code: event.code,
      name: event.name,
      venue: event.venue,
      category: event.category,
      startsAtLocal: toDatetimeLocalValue(event.startsAt),
      priceRupees: String(event.ticketPricePaise / 100),
      seatsAvailable: String(event.seatsAvailable),
    });
    setDrawerMode('edit');
  };

  const handleSubmit = (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);
    const pricePaise = Math.round(Number(form.priceRupees) * 100);
    const startsAtIso = new Date(form.startsAtLocal).toISOString();

    if (drawerMode === 'create') {
      createMutation.mutate({
        code: form.code,
        name: form.name,
        venue: form.venue,
        category: form.category,
        startsAt: startsAtIso,
        ticketPricePaise: pricePaise,
        seatsAvailable: Number(form.seatsAvailable),
      });
    } else if (drawerMode === 'edit' && editingEvent) {
      updateMutation.mutate({
        id: editingEvent.id,
        payload: {
          code: form.code,
          name: form.name,
          venue: form.venue,
          category: form.category,
          startsAt: startsAtIso,
          ticketPricePaise: pricePaise,
        },
      });
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="flex flex-col justify-between gap-4 border-b border-[#171614] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="font-mono text-xs tracking-[0.2em] text-[#D9381E] uppercase">
            Operator Console
          </p>
          <h1 className="mt-2 font-display text-4xl font-extrabold tracking-tight">
            Backstage Ledger
          </h1>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 bg-[#D9381E] px-4 py-2.5 font-mono text-xs font-semibold tracking-widest text-[#F6F2E9] uppercase hover:bg-[#B32912]"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Event
        </button>
      </div>

      <section className="mt-6" aria-label="Events inventory table">
        {query.isLoading && <EditorialSkeleton rows={5} />}

        {query.isError && (
          <ErrorState
            message={query.error instanceof Error ? query.error.message : 'Failed to load ledger'}
            onRetry={() => {
              void query.refetch();
            }}
          />
        )}

        {query.data && (
          <div className="overflow-x-auto border border-[#171614] bg-[#FAF7F0]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="border-b border-[#171614] bg-[#EFE9DC] font-mono text-[11px] tracking-wider uppercase">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Programme</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Showtime</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Seats</th>
                  <th className="px-4 py-3">Add Seats</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D3CBB9]">
                {query.data.items.map((ev) => {
                  const seatVal = seatInputs[ev.id] ?? '10';
                  return (
                    <tr key={ev.id} className="hover:bg-[#F6F2E9]/70">
                      <td className="px-4 py-3 font-mono text-xs font-semibold">{ev.code}</td>
                      <td className="px-4 py-3">
                        <div className="font-semibold">{ev.name}</div>
                        <div className="text-xs text-[#57524A]">{ev.venue}</div>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs uppercase">
                        {CATEGORY_LABELS[ev.category]}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">
                        {formatLocalDateBlock(ev.startsAt).full}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs font-semibold">
                        {formatInr(ev.ticketPricePaise)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs">{String(ev.seatsAvailable)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min={1}
                            aria-label={`Seat count for ${ev.code}`}
                            value={seatVal}
                            onChange={(e) => {
                              setSeatInputs((prev) => ({ ...prev, [ev.id]: e.target.value }));
                            }}
                            className="w-16 border border-[#171614] bg-[#F6F2E9] px-2 py-1 font-mono text-xs"
                          />
                          <button
                            type="button"
                            aria-label={`Add seats to ${ev.code}`}
                            disabled={ev.started || addSeatsMutation.isPending}
                            onClick={() => {
                              const n = Number(seatVal);
                              if (Number.isInteger(n) && n >= 1) {
                                addSeatsMutation.mutate({ id: ev.id, seats: n });
                              }
                            }}
                            className="border border-[#171614] px-2 py-1 font-mono text-[11px] uppercase hover:bg-[#171614] hover:text-[#F6F2E9] disabled:opacity-40"
                          >
                            +Add
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            aria-label={`Edit ${ev.code}`}
                            disabled={ev.started}
                            onClick={() => {
                              openEdit(ev);
                            }}
                            className="border border-[#171614] p-1.5 hover:bg-[#171614] hover:text-[#F6F2E9] disabled:opacity-35"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${ev.code}`}
                            onClick={() => {
                              setDeleteTarget(ev);
                            }}
                            className="border border-[#D9381E] p-1.5 text-[#D9381E] hover:bg-[#D9381E] hover:text-[#F6F2E9]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {drawerMode !== 'closed' && (
        <div className="fixed inset-0 z-40 flex justify-end bg-[#171614]/50" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-drawer-title"
            className="h-full w-full max-w-md overflow-y-auto border-l border-[#171614] bg-[#F6F2E9] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#D3CBB9] pb-4">
              <h2 id="admin-drawer-title" className="font-display text-2xl font-bold">
                {drawerMode === 'create' ? 'New Programme' : `Edit ${editingEvent?.code ?? ''}`}
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => {
                  setDrawerMode('closed');
                }}
                className="border border-[#171614] p-2"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="mt-4 border border-[#D9381E] bg-[#FAF7F0] px-3 py-2 text-xs text-[#D9381E]"
              >
                {formError}
              </div>
            )}

            <form className="mt-5 space-y-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="ev-code" className="block font-mono text-xs uppercase">
                  Event Code
                </label>
                <input
                  id="ev-code"
                  required
                  value={form.code}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, code: e.target.value }));
                  }}
                  className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-sm uppercase"
                />
              </div>

              <div>
                <label htmlFor="ev-name" className="block font-mono text-xs uppercase">
                  Title
                </label>
                <input
                  id="ev-name"
                  required
                  value={form.name}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, name: e.target.value }));
                  }}
                  className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label htmlFor="ev-venue" className="block font-mono text-xs uppercase">
                  Venue
                </label>
                <input
                  id="ev-venue"
                  required
                  value={form.venue}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, venue: e.target.value }));
                  }}
                  className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="ev-cat" className="block font-mono text-xs uppercase">
                    Category
                  </label>
                  <select
                    id="ev-cat"
                    value={form.category}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, category: e.target.value as EventCategory }));
                    }}
                    className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 text-sm"
                  >
                    <option value="concert">Concert</option>
                    <option value="conference">Conference</option>
                    <option value="sports">Sports</option>
                    <option value="theatre">Theatre</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-price" className="block font-mono text-xs uppercase">
                    Price (₹)
                  </label>
                  <input
                    id="ev-price"
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={form.priceRupees}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, priceRupees: e.target.value }));
                    }}
                    className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-start" className="block font-mono text-xs uppercase">
                  Starts At (Local)
                </label>
                <input
                  id="ev-start"
                  type="datetime-local"
                  required
                  value={form.startsAtLocal}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, startsAtLocal: e.target.value }));
                  }}
                  className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-sm"
                />
              </div>

              {drawerMode === 'create' ? (
                <div>
                  <label htmlFor="ev-seats" className="block font-mono text-xs uppercase">
                    Initial Seats
                  </label>
                  <input
                    id="ev-seats"
                    type="number"
                    min="0"
                    required
                    value={form.seatsAvailable}
                    onChange={(e) => {
                      setForm((f) => ({ ...f, seatsAvailable: e.target.value }));
                    }}
                    className="mt-1 w-full border border-[#171614] bg-[#FAF7F0] px-3 py-2 font-mono text-sm"
                  />
                </div>
              ) : (
                <p className="border border-dashed border-[#D3CBB9] bg-[#FAF7F0] p-3 font-mono text-[11px] text-[#57524A]">
                  Seats are locked on edit ({form.seatsAvailable} available). Use inline +Add on the
                  ledger to replenish inventory.
                </p>
              )}

              <button
                type="submit"
                disabled={createMutation.isPending || updateMutation.isPending}
                className="w-full bg-[#D9381E] py-3 font-mono text-xs font-semibold tracking-widest text-[#F6F2E9] uppercase hover:bg-[#B32912]"
              >
                {drawerMode === 'create' ? 'Create Programme' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#171614]/55 p-4"
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="w-full max-w-md border border-[#171614] bg-[#F6F2E9] p-6 shadow-2xl"
          >
            <p className="font-mono text-xs font-semibold tracking-widest text-[#D9381E] uppercase">
              Archive Listing
            </p>
            <h2 id="delete-dialog-title" className="mt-1 font-display text-2xl font-bold">
              Delete {deleteTarget.code}?
            </h2>
            <p className="mt-2 text-sm text-[#57524A]">
              Confirmed bookings block deletion with 409 Conflict. Unbooked events are soft-deleted
              while reserving the event code.
            </p>
            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                }}
                className="border border-[#171614] px-4 py-2 font-mono text-xs uppercase"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleteMutation.isPending}
                onClick={() => {
                  deleteMutation.mutate(deleteTarget.id);
                }}
                className="bg-[#D9381E] px-4 py-2 font-mono text-xs font-semibold text-[#F6F2E9] uppercase"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
