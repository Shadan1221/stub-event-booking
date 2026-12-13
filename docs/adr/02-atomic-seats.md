# ADR 02 — Atomic Seat Reservations & Cancellations

- **Status**: Accepted
- **Decision**: Execute seat reservation and cancellation as single-statement conditional updates inside PostgreSQL transactions under default `READ COMMITTED`.
- **Why**:
  - **Booking**: `UPDATE events SET seats_available = seats_available - $n WHERE id = $id AND deleted_at IS NULL AND starts_at > $now AND seats_available >= $n RETURNING *` acquires a row lock and re-evaluates the `WHERE` predicate after concurrent transactions commit. Zero overselling occurs even under 20-way contention.
  - **Cancellation**: `UPDATE bookings SET status = 'cancelled', cancelled_at = $now WHERE id = $id AND user_id = $userId AND status = 'confirmed' RETURNING *` ensures concurrent cancel requests restore seats **at most once**.
- **Defense in Depth**: PostgreSQL `CHECK (seats_available >= 0)` and `CHECK (tickets >= 1)` guarantee negative seat counts are impossible even outside application code.
