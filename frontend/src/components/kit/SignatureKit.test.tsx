import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { formatInr } from '../../lib/format.ts';
import { PosterArt } from './PosterArt.tsx';
import { SeatTickMeter } from './SeatTickMeter.tsx';
import { StubBarcode } from './StubBarcode.tsx';
import { TicketStub } from './TicketStub.tsx';

describe('Stub signature UI kit', () => {
  it('formats paise into INR currency cleanly', () => {
    expect(formatInr(120000)).toBe('₹1,200');
    expect(formatInr(52550)).toBe('₹525.5');
  });

  it('renders deterministic PosterArt and StubBarcode with accessible labels', () => {
    render(
      <div>
        <PosterArt code="STUB-101" category="concert" />
        <StubBarcode code="stub-101" />
      </div>,
    );

    expect(
      screen.getByRole('img', { name: 'Generative print motif for STUB-101' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Ticket barcode STUB-101' })).toBeInTheDocument();
  });

  it('renders SeatTickMeter sold-out and low-seat labels plus TicketStub VOID stamp when cancelled', () => {
    const { rerender } = render(<SeatTickMeter seatsAvailable={0} />);
    expect(screen.getByText('Sold out')).toBeInTheDocument();

    rerender(<SeatTickMeter seatsAvailable={3} />);
    expect(screen.getByText('Only 3 left')).toBeInTheDocument();

    render(
      <TicketStub
        code="STUB-102"
        eventName="Midnight Quartet"
        venue="Piano Man"
        category="concert"
        startsAt="2027-01-15T18:00:00.000Z"
        tickets={2}
        totalPricePaise={150000}
        status="cancelled"
      />,
    );

    expect(screen.getByLabelText('Status stamp: VOID')).toBeInTheDocument();
    expect(screen.getByText('2 Tickets')).toBeInTheDocument();
  });
});
