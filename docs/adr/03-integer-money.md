# ADR 03 — Integer Minor Units for Money

- **Status**: Accepted
- **Decision**: Store and transmit all monetary amounts in integer paise (`ticketPricePaise`, `unitPricePaise`, `totalPricePaise`).
- **Why**: Avoids IEEE-754 floating-point rounding drift (`0.1 + 0.2 !== 0.3`) in totals, comparisons, and price-range search filters. Bookings snapshot `unitPricePaise` and `totalPricePaise = unitPricePaise * tickets` at confirmation time so subsequent event price updates never alter historical receipts.
