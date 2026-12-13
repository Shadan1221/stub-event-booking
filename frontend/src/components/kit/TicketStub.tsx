import type { ReactNode } from 'react';
import {
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  formatInr,
  formatLocalDateBlock,
} from '../../lib/format.ts';
import type { EventCategory } from '../../lib/types.ts';
import { StubBarcode } from './StubBarcode.tsx';
import { VoidStamp } from './VoidStamp.tsx';

export interface TicketStubProps {
  code: string;
  eventName: string;
  venue: string;
  category: EventCategory;
  startsAt: string;
  tickets: number;
  totalPricePaise: number;
  status: 'confirmed' | 'cancelled';
  bookedAt?: string;
  actions?: ReactNode;
}

export function TicketStub({
  code,
  eventName,
  venue,
  category,
  startsAt,
  tickets,
  totalPricePaise,
  status,
  bookedAt,
  actions,
}: TicketStubProps) {
  const dateBlock = formatLocalDateBlock(startsAt);
  const accent = CATEGORY_COLORS[category];
  const isCancelled = status === 'cancelled';

  return (
    <article
      className={`stub-perforated border border-[#171614]/20 bg-[#FAF7F0] transition-opacity ${
        isCancelled ? 'opacity-80' : ''
      }`}
    >
      <div className="grid grid-cols-1 md:grid-cols-[1fr_220px]">
        <div className="relative p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold tracking-widest uppercase"
              style={{ color: accent }}
            >
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: accent }} />
              {CATEGORY_LABELS[category]} &middot; {code}
            </span>
            {isCancelled ? (
              <VoidStamp />
            ) : (
              <span className="border border-[#171614] px-2 py-0.5 font-mono text-[10px] font-semibold tracking-widest uppercase">
                CONFIRMED
              </span>
            )}
          </div>

          <h3
            className={`mt-3 font-display text-xl font-bold leading-snug ${isCancelled ? 'line-through decoration-[#D9381E]/60' : ''}`}
          >
            {eventName}
          </h3>
          <p className="mt-1 text-sm text-[#57524A]">{venue}</p>

          <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-[#D3CBB9] pt-3 text-xs sm:grid-cols-3">
            <div>
              <dt className="font-mono text-[10px] tracking-wider text-[#57524A] uppercase">
                Showtime
              </dt>
              <dd className="mt-0.5 font-mono font-medium">
                {dateBlock.day} {dateBlock.month} &middot; {dateBlock.time}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] tracking-wider text-[#57524A] uppercase">
                Admit
              </dt>
              <dd className="mt-0.5 font-mono font-medium">
                {String(tickets)} {tickets === 1 ? 'Ticket' : 'Tickets'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[10px] tracking-wider text-[#57524A] uppercase">
                Total Paid
              </dt>
              <dd className="mt-0.5 font-mono font-semibold">{formatInr(totalPricePaise)}</dd>
            </div>
          </dl>
        </div>

        <div className="flex flex-col justify-between border-t border-dashed border-[#171614]/25 bg-[#EFE9DC]/65 p-5 md:border-t-0 md:border-l">
          <div>
            <StubBarcode code={code} />
            {bookedAt && (
              <p className="mt-2 font-mono text-[10px] text-[#57524A]">
                Issued {formatLocalDateBlock(bookedAt).full}
              </p>
            )}
          </div>
          {actions && <div className="mt-4 flex flex-wrap gap-2">{actions}</div>}
        </div>
      </div>
    </article>
  );
}
