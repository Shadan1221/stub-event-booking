# Test Report — Stub Event Ticket Booking Platform

## Summary

| Suite                                             | Command                                  | Test Files | Tests | Status | Notes                                                                                          |
| :------------------------------------------------ | :--------------------------------------- | :--------: | :---: | :----: | :--------------------------------------------------------------------------------------------- |
| Backend Unit & Postgres Integration + v8 Coverage | `npm --prefix backend run test:coverage` |     27     |  79   | Passed | 100% Stmts, 99.01% Branch, 100% Funcs, 100% Lines across `src/domain/**` and `src/services/**` |
| Frontend Component & MSW Flow Suite               | `npm --prefix frontend run test`         |     3      |   6   | Passed | Vitest + React Testing Library + MSW HTTP mocks                                                |
| End-to-End Smoke & Screenshots                    | `node frontend/e2e/smoke.mjs`            |     1      |   1   | Passed | Playwright against live Express + seeded PostgreSQL 17 + Vite preview                          |

---

## Backend Coverage (`vitest run --coverage`)

| Layer                                                                                                                     | % Stmts | % Branch  | % Funcs | % Lines |
| :------------------------------------------------------------------------------------------------------------------------ | :-----: | :-------: | :-----: | :-----: |
| `domain/**` (`booking.ts`, `clock.ts`, `errors.ts`, `event.ts`, `user.ts`, `validation.ts`)                               |   100   |    100    |   100   |   100   |
| `services/**` (`argon2PasswordHasher.ts`, `authService.ts`, `bookingService.ts`, `eventService.ts`, `jwtTokenService.ts`) |   100   |   98.63   |   100   |   100   |
| **All Tracked Domain & Service Files**                                                                                    | **100** | **99.01** | **100** | **100** |

## Key Verified Invariants

- **Concurrency & Atomicity**: 20 parallel `1`-ticket bookings on an event with `10` seats result in exactly `10` HTTP `201` confirmations and `10` HTTP `409 INSUFFICIENT_SEATS`, leaving `seats_available = 0`. Two parallel cancellation requests on the same booking return `[200, 409]` and restore seats exactly once.
- **Validation & Business Rules**: Non-integer, zero, negative, string (`"2"`), `null`, and missing `tickets` / `seats` payloads reject with `400 VALIDATION_ERROR` without mutating seats; price updates (`PUT /api/events/:id`) never alter existing booking snapshots; events with confirmed bookings reject `DELETE /api/events/:id` with `409 EVENT_HAS_BOOKINGS`.
- **Security & Access Control**: Registration enforces `USER` role; login returns generic `401` errors; owner-only cancellation rejects non-owners (and admins who did not create the booking) with `403 FORBIDDEN`.
