# AI Usage Notes (Running Factual Log)

This file tracks per-phase and per-slice factual collaboration notes (what the AI generated, what the developer reviewed/changed, and any issues caught). It serves as raw material for the **My AI Usage** section of `README.md`.

## Collaboration Model (AI-Assisted Development)

- **Developer direction & ownership**: The developer set all architectural constraints, SOLID boundaries, TDD (`[RED]` → `[GREEN]` → `[REFACTOR]`) rules, domain policies, visual design direction, git/trailer policies, and reviewed/approved every phase and slice checkpoint.
- **AI-assisted implementation**: **Antigravity** (AI pair-programmer) drafted plans, generated scaffolding, tests, and implementation code under those instructions, verified checks against real command output, and flagged environment/dependency issues for developer decisions.

## Phase 0 — Planning & Architecture

- **AI generated**: Checked local environment (`node v22.14.0`, `npm 10.9.2`, `git 2.45.1`), looked up verified npm versions (catching the TypeScript 7.0 vs `typescript-eslint` compiler-API incompatibility early), and drafted `implementation_plan.md` (SOLID layers, Drizzle PostgreSQL schema, atomic conditional seat updates, API contract, and editorial "Stub" frontend design) plus `task.md`.
- **Developer reviewed / decided**: Approved the plan and locked in all six domain & process decisions: Docker Desktop + npm, `409 Conflict` when deleting events with confirmed bookings (soft-delete otherwise), immutable `seatsAvailable` and past-event guards on `PUT`, upcoming-only search default (`includePast=true` admin-only), INR stored as integer paise, product name **Stub** with Bricolage/Familjen/JetBrains Mono + `sessionStorage` JWT, `Antigravity <antigravity@users.noreply.github.com>` co-author trailer, and Phase 5 deployment decision.
- **Caught early**: Local `docker` and `psql` were missing from Windows PATH; TypeScript `7.0.2` lacks the programmatic Compiler API needed by `typescript-eslint` v8, so we selected TypeScript `^6.0.2`.

## Phase 1 — Bootstrap

- **AI generated**: Git repository initialization, `.gitignore`, `.editorconfig`, Prettier config, `docker-compose.yml` + `docker/postgres/init.sql`, CI workflow skeleton, `.env.example` files, `backend/` and `frontend/` tool scaffolds, and `README.md` skeleton.
- **Caught & fixed during verification**:
  - `swagger-ui-express@^5.0.2` from search results did not exist on npm (`5.0.1` is latest); verified exact versions directly against `registry.npmjs.org`.
  - `jsdom@31.2.0` (via `undici@8.14.1`) crashed on Node `v22.14.0` (`zlib.createZstdDecompress` missing before Node `22.15`) and `react-router@8.5.4` required `>=22.22.0`; downgraded to `jsdom@^29.1.1` and `react-router@^7.18.7`.
  - `strictTypeChecked` in ESLint flat configs initially ran on `eslint.config.mjs`; scoped typed lint rules strictly to `*.ts` / `*.tsx` and ignored `eslint.config.mjs`.
- **Developer reviewed / changed**: Approved Phase 1 commit (`d3e8f34`) and Slice 0 TDD trailer progression (`yes to all for this slice`).

## Phase 2 — Slice 0 (Scaffold + Env + Error Envelope + Health)

- **AI generated**:
  - `[RED]`: `parseEnv` & `Clock` / `AppError` contracts, `501` stubs, 5 unit tests (`env.test.ts`), and 4 Supertest integration tests (`health.test.ts`).
  - `[GREEN]`: Zod startup env validation, Helmet + CORS allowlist, `/api/health` readiness endpoint, and central `errorHandler`.
  - `[REFACTOR]`: Extracted `healthRouter`, added Pino logger with token/password redaction, `requestLogger` with `x-request-id`, `PgHealthProbe` (`pg.Pool`), `container.ts` composition root, and `server.ts` graceful shutdown.
- **Caught & fixed**: ESLint 10 `no-useless-assignment` flagged `let dbUp = false` overwritten in `try/catch`; extracted `isDbHealthy` helper.
- **Developer reviewed / changed**: Reviewed Slice 0 checkpoint, created the public repository (`https://github.com/Shadan1221/stub-event-booking`), and directed explicitly documenting the AI-assisted workflow (developer sets direction and reviews; AI implements).
- **CI feedback caught & fixed**:
  - Pushing `1c40792` triggered GitHub Actions CI and exposed three baseline gaps: `SystemClock.now()` in `src/domain/clock.ts` had 0% coverage (bringing `src/domain/` below the 90% threshold), `frontend/src` did not exist yet for `tsc -b` / `vitest`, and `actions/*@v4` emitted Node 20 deprecation warnings.
  - Added `backend/tests/unit/clock.test.ts` (raising `src/domain/` coverage to 100%), added a minimal Vite/React entrypoint (`frontend/src/*` + `vite-env.d.ts` for strict CSS side-effect import typing) with a baseline RTL smoke test, and upgraded workflow actions to `v7`.

## Phase 2 — Slice 1 (`POST /api/auth/register`)

- **AI generated**:
  - `[RED]`: `users` Drizzle schema + migration (`0000_rapid_stature.sql`), `UserRepository` / `PasswordHasher` / `TokenService` ports, `AuthService` / `AuthController` / `PgUserRepository` stubs, 4 unit specs (`authRegister.test.ts`), and 2 PostgreSQL integration specs (`tests/integration/authRegister.test.ts`).
  - `[GREEN]`: `Argon2PasswordHasher`, `JwtTokenService` (Zod-verified JWT claims), Zod-validated `AuthService.register` forcing `role: 'USER'`, `PgUserRepository` mapping SQLSTATE `23505` to `409 EMAIL_TAKEN`, and rate-limited `authRouter`.
  - `[REFACTOR]`: Extracted shared `parseOrThrow` Zod helper (`domain/validation.ts`), added malformed JSON `400` mapping in `errorHandler`, wired configurable `authRateLimitMax` with `429` integration coverage, and added TSDoc on `AuthService`.
- **Caught & fixed**:
  - Zod 4 deprecations (`z.email()`, `z.treeifyError`), `express-rate-limit` v8 `limit` option, and `JwtPayload` index signature `any` leak fixed via Zod claim parsing.
  - Located Docker Desktop CLI under `%LOCALAPPDATA%\Programs\DockerDesktop\resources\bin` and started `stub-postgres`.
- **Developer reviewed / changed**: Approved `fix(ci)` (`6867b20`, without co-author trailer), approved Slice 1 trailer progression (`yes to all for this slice`), and started Docker Desktop.

## Phase 2 — Slice 2 (login and session access)

OpenAI Codex compared the assignment and handoff with the tracked source, migrations, tests, workflow, README and local history. It drafted `implementation_plan.md`, including a change in slice order so event editing and deletion can be tested with persisted bookings. The developer requested a submission-readiness review and an original interface.

Codex wrote the RED integration tests and the two middleware stubs. The tests use the dedicated PostgreSQL database, the existing password and token adapters, and a test-only admin route. The original backend baseline passed all 20 tests with 100% coverage of the configured domain and service files. With the new tests, Vitest reported 9 failed and 20 passed. The absent login and profile routes returned 404, and the protected test route returned 501. Commit and implementation review are pending.

The developer approved the RED co-author trailer and requested a push to GitHub. Codex verified the trailer and the remote `main` commit (`2fb3ac6`).

For GREEN, Codex implemented login, bearer authentication, role checks and the profile endpoint. Role checks use the current database record. Registration and login share the credential-attempt limit. On the dedicated test database, all 29 backend tests passed. Coverage for the configured domain and service files was 98.21% statements, 93.75% branches, 100% functions and 100% lines. Backend lint, typecheck and build also passed.

The developer approved the GREEN trailer and requested local run instructions. Codex recorded the GREEN commit (`d51fe3f`), extracted the common session response used by registration and login, documented the service methods and added a test for a signed session whose account is absent. All 30 backend tests and the frontend scaffold test passed. The configured domain and service files reached 100% across all four coverage metrics. Backend lint, typecheck and build passed.

Codex added the Windows walkthrough to the README and exercised it on the developer's machine. PostgreSQL reported healthy, the development migration succeeded and the homepage returned HTTP 200. A disposable attendee registered and logged in, the token loaded its public profile and the same endpoint returned 401 without a token. It also created a draft all-in-one `boxOffice.test.ts` file before running out of usage credits.

## Phase 2 — Slice 3 (`POST /api/events` + `events` schema)

- **AI generated (Antigravity)**:
  - `[RED]`: `events` Drizzle schema + migration (`0001_shiny_king_bedlam.sql`), `EventRepository` / `PgEventRepository` / `EventService` / `EventController` / `eventRouter` stubs, 5 unit specs (`eventCreate.test.ts`), and 3 Postgres integration specs (`tests/integration/eventCreate.test.ts`).
  - `[GREEN]`: `EventService.create` (Zod `z.iso.datetime`, normalized lifetime-unique code, `Clock` future-start guard), `PgEventRepository.create` (23505 -> `409`), and `ADMIN` router wiring.
  - `[REFACTOR]`: Extracted shared `isPgUniqueViolation` (`pgErrors.ts`), switched `requireRole` to `ForbiddenError`, and covered `toEventDto` started-event projection.
- **Developer reviewed / changed**: Directed completing the full platform end-to-end with mixed AI co-author trailers and developer-only commits; lifetime code uniqueness and direct DTO projection locked in.

## Phase 2 — Slice 4 (`GET /api/events`)

- **AI generated (Antigravity)**:
  - `[RED]`: `listUpcoming` repository/service/controller stubs, 3 unit specs (`eventList.test.ts`), and 2 Postgres integration specs (`tests/integration/eventList.test.ts`).
  - `[GREEN]`: Drizzle upcoming/non-deleted query with `count()`, sorting, and pagination.
  - `[REFACTOR]`: Extracted shared `paginationSortSchema` and `toPaginatedResponse` helper for reuse in Slice 5 search; verified 44/44 tests at 100% domain/service coverage.
- **Developer reviewed / changed**: Verified pagination contract (`items`, `total`, `page`, `limit`).

## Phase 2 — Slice 5 (`GET /api/events/search`)

- **AI generated (Antigravity)**:
  - `[RED]`: `searchEvents` repository/service/controller stubs, 3 unit specs (`eventSearch.test.ts`), and 2 Postgres integration specs (`tests/integration/eventSearch.test.ts`).
  - `[GREEN]`: Escaped `ILIKE` filters, date/price range filtering, reversed-range `ValidationError`, and `ADMIN`-only `includePast=true` (`403` for `USER`).
  - `[REFACTOR]`: Extracted `parseBooleanFlag` helper and added blank-query / invalid-flag edge coverage.
- **Developer reviewed / changed**: Search defaults (upcoming-only for attendees, `403` on attendee `includePast`) and developer-only `[REFACTOR]` commit attribution applied.

## Phase 2 — Slice 6 (`PUT /api/events/:id`)

- **AI generated (Antigravity)**:
  - `[RED]`: `findById`/`update` stubs, `EventAlreadyStartedError`/`EventNotFoundError`, 4 unit specs (`eventUpdate.test.ts`), and 1 Postgres integration suite (`tests/integration/eventUpdate.test.ts`).
  - `[GREEN]`: `updateEventSchema` (`.omit({ seatsAvailable: true }).partial().strict()`), UUID validation, future start-time check, started-event 409 lock, self-code exclusion, and Drizzle update with 23505 handling.
  - `[REFACTOR]`: Extracted shared `ensureFutureStartTime` helper and added concurrent-delete race unit coverage.
- **Developer reviewed / changed**: Verified partial/full `PUT` support with strict `seatsAvailable` rejection.

## Phase 2 — Slice 7 (`DELETE /api/events/:id`)

- **AI generated (Antigravity)**:
  - `[RED]`: Added `EventHasBookingsError`, repository stubs (`hasConfirmedBookings`, `softDelete`), controller/router wiring, 5 unit tests (`eventDelete.test.ts`), and 1 Postgres integration suite (`tests/integration/eventDelete.test.ts`).
  - `[GREEN]`: Implemented soft-delete service check and `PgEventRepository.softDelete`, verifying code preservation and `404` exclusion across queries.
- **Developer reviewed / changed**: Extracted shared `requireExistingEvent` helper in `EventService` (`[REFACTOR]`) and logged developer-only attribution on the refactor commit per commit mix guidelines.

## Phase 2 — Slice 8 (`bookings` schema + `POST /api/events/:id/book`)

- **AI generated (Antigravity)**:
  - `[RED]`: Added `bookings` Drizzle table + constraints (`bookings_tickets_positive`, `bookings_unit_price_non_negative`, `bookings_total_price_matches_unit_x_tickets`) and migration `0002_damp_hydra.sql`, domain DTOs (`BookingDto`, `toBookingDto`), repository/service/controller stubs, and unit + Postgres integration tests (`bookingCreate.test.ts`).
  - `[GREEN]`: Implemented `BookingService.book`, `PgBookingRepository.bookAtomic` (single-transaction conditional `UPDATE ... WHERE seats_available >= n AND starts_at > now` + price-snapshot insert), and wired `PgEventRepository.hasConfirmedBookings` to `bookings`.
  - `[REFACTOR]`: Extracted shared `uuidParamSchema` and `strictPositiveIntSchema` validators in `validation.ts`, split `diagnoseBookFailure` in `PgBookingRepository`, and added DTO state unit coverage (`100%` domain/service statements & lines).
- **Developer reviewed / changed**: Confirmed exact price snapshot invariance across admin edits, delete protection while bookings are confirmed, and strict integer rejection (`'2'`, `2.5`, `0`, `-1`, `null`).

## Phase 2 — Slice 9 (`POST /api/events/:id/add-seats`)

- **AI generated (Antigravity)**:
  - `[RED]`: Added `EventRepository.addSeats` interface + controller/router/service stubs and unit + Postgres integration suites (`eventAddSeats.test.ts`).
  - `[GREEN]`: Implemented `EventService.addSeats` (`strictPositiveIntSchema`, `ADMIN` guard, started-event check) and `PgEventRepository.addSeats` SQL atomic increment.
- **Developer reviewed / changed**: Extracted shared `requireUpcomingEvent` guard across `update` and `addSeats` (`[REFACTOR]`) and kept developer-only attribution on the refactor commit.

## Phase 2 — Slice 10 (`GET /api/bookings/me`)

- **AI generated (Antigravity)**:
  - `[RED]`: Added `BookingRepository.listByUser`, `createBookingRouter`, `BookingController.listMine`, and unit + Postgres integration tests (`bookingListMine.test.ts`).
  - `[GREEN]`: Implemented `PgBookingRepository.listByUser` (`innerJoin` preserving deleted events, `bookedAt DESC, id DESC`) and `BookingService.listMyBookings`.
- **Developer reviewed / changed**: Extracted `createPaginationSchema` in `validation.ts` (`[REFACTOR]`) and verified owner isolation with developer-only refactor attribution.

## Phase 2 — Slice 11 (`POST /api/bookings/:id/cancel`)

- **AI generated (Antigravity)**:
  - `[RED]`: Added `BookingNotFoundError`, `BookingAlreadyCancelledError`, `cancelAtomic` repository interface, controller/router wiring, and unit + Postgres integration suites (`bookingCancel.test.ts`).
  - `[GREEN]`: Implemented conditional transactional flip + atomic seat restoration in `PgBookingRepository.cancelAtomic` and domain mapping in `BookingService.cancel`.
- **Developer reviewed / changed**: Extracted shared `bookingEventSummaryColumns` projection in `PgBookingRepository` (`[REFACTOR]`) and kept developer-only attribution on the refactor commit.

## Phase 2 — Slice 12 (Concurrency, OpenAPI `/api/docs`, Seed & Backend Gate)

- **AI generated (Antigravity)**:
  - `[RED]`: Added 20-way concurrent booking + 2-way double-cancel race Postgres integration test (`bookingConcurrency.test.ts`) and `/api/docs` + `/api/docs.json` contract tests (`openApiDocs.test.ts`).
  - `[GREEN]`: Added OpenAPI 3.0.3 spec (`openApiSpec.ts`), Swagger UI mount in `app.ts`, and idempotent CLI seed (`src/db/seed.ts` with admin from env, demo user, and 21 events across all categories including sold-out and started).
- **Developer reviewed / changed**: Verified full backend test/coverage gate (`>= 90%`), ran migrations + seed against `stub_dev`, and marked backend complete (`[REFACTOR]`).

## Phase 3–5 — Editorial Frontend SPA, Playwright E2E, and Documentation

- **AI generated (Antigravity)**:
  - Implemented Tailwind v4 `@theme` design tokens, self-hosted `@fontsource-variable/*` fonts, and signature kit (`PosterArt`, `TicketStub`, `SeatTickMeter`, `StubBarcode`, `VoidStamp`, `ToastProvider`, `States`).
  - Wrote MSW + React Testing Library integration tests (`SignatureKit.test.tsx`, `StubApp.test.tsx`) `[RED]` before implementing `AuthPage`, `EventsPage`, `BookingSheet`, `MyBookingsPage`, and `AdminPage` `[GREEN]`.
  - Built Playwright + Edge E2E smoke script (`frontend/e2e/smoke.mjs`) against the seeded PostgreSQL backend, captured desktop/mobile screenshots in `docs/screenshots/`, and authored architecture docs, ADRs, `docs/openapi.json`, `docs/test-report.md`, and `README.md`.
- **Developer reviewed / changed**: Directed the warm-paper/vermilion editorial direction, approved Playwright screenshots, and retains final personal reflection and `/prompts/` export for submission.
