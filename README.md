# Stub — Editorial Event Ticket Booking Platform

**Stub** is a full-stack Event Ticket Booking platform pairing a strict-TypeScript RESTful API (Express 5, Drizzle ORM, PostgreSQL 17) with an editorial React 19 + Tailwind CSS v4 Single-Page Application.

Designed around printed gig-guide typography rather than generic dashboard cards, Stub treats every event as an editorial listing with deterministic generative poster art, tactile seat-tick meters, and perforated ticket stubs with live barcode rendering and `VOID` cancellation stamps.

---

## Key Features

- **Editorial Event Listings & Search (`GET /api/events`, `GET /api/events/search`)**: Upcoming non-deleted programmes sorted by date or price, filterable by title, venue, category (`concert`, `conference`, `sports`, `theatre`), date range, INR price range, and admin-only `includePast=true`.
- **Atomic Seat Reservations (`POST /api/events/:id/book`)**: Single-transaction PostgreSQL conditional decrement (`seats_available >= tickets AND starts_at > now`) preventing overselling under parallel load, snapshotting `unitPricePaise` and `totalPricePaise` at booking time.
- **Owner-Only Cancellation (`POST /api/bookings/:id/cancel`)**: Conditional `confirmed -> cancelled` state transition restoring seats once before start time, strictly enforced for the booking owner (`403` for other users and admins).
- **Backstage Admin Console (`/admin`)**: Create events with normalized lifetime-unique codes, update metadata/price before start (`seatsAvailable` locked), replenish seats atomically (`POST /api/events/:id/add-seats`), and soft-delete unbooked events (`409 EVENT_HAS_BOOKINGS` when confirmed bookings exist).
- **Swagger / OpenAPI Docs (`/api/docs`, `/api/docs.json`)**: Public interactive API documentation plus static export at [docs/openapi.json](docs/openapi.json).

---

## Architecture

```mermaid
flowchart LR
  SPA["React 19 + Tailwind v4 SPA<br/>(Vite, TanStack Query, RHF + Zod)"]
  API["Express 5 REST API<br/>(/api/auth, /api/events, /api/bookings, /api/docs)"]
  CTRL["Controllers (HTTP Mapping)"]
  SVC["Services (Business Rules + Clock)"]
  REPO["Repositories (Domain Ports)"]
  PG["PostgreSQL 17<br/>(Drizzle ORM + Check Constraints)"]

  SPA -- "Bearer JWT + JSON" --> API
  API --> CTRL --> SVC --> REPO --> PG
```

See [docs/architecture.md](docs/architecture.md) and the Architecture Decision Records:

- [ADR 01 — Backend Stack & Drizzle ORM](docs/adr/01-stack-and-orm.md)
- [ADR 02 — Atomic Seat Reservations & Cancellations](docs/adr/02-atomic-seats.md)
- [ADR 03 — Integer Minor Units for Money](docs/adr/03-integer-money.md)
- [ADR 04 — Bearer JWT & SessionStorage Trade-off](docs/adr/04-auth-token-storage.md)

---

## API Overview

| Method   | Endpoint                    | Auth / Role                     | Purpose                                       |
| :------- | :-------------------------- | :------------------------------ | :-------------------------------------------- |
| `GET`    | `/api/health`               | Public                          | API & PostgreSQL health probe                 |
| `GET`    | `/api/docs`                 | Public                          | Swagger UI & `/api/docs.json` OpenAPI spec    |
| `POST`   | `/api/auth/register`        | Public                          | Register attendee (`USER` role enforced)      |
| `POST`   | `/api/auth/login`           | Public                          | Authenticate & issue Bearer JWT               |
| `GET`    | `/api/auth/me`              | JWT                             | Current authenticated user profile            |
| `GET`    | `/api/events`               | JWT                             | List upcoming active events (paginated)       |
| `GET`    | `/api/events/search`        | JWT (`ADMIN` for `includePast`) | Multi-filter search + range validation        |
| `POST`   | `/api/events`               | `ADMIN`                         | Create event with normalized unique code      |
| `PUT`    | `/api/events/:id`           | `ADMIN`                         | Update event metadata/price before start      |
| `DELETE` | `/api/events/:id`           | `ADMIN`                         | Soft-delete event (409 if confirmed bookings) |
| `POST`   | `/api/events/:id/book`      | JWT                             | Reserve integer tickets atomically            |
| `POST`   | `/api/events/:id/add-seats` | `ADMIN`                         | Atomically increment available seats          |
| `GET`    | `/api/bookings/me`          | JWT                             | Caller's booking history (newest first)       |
| `POST`   | `/api/bookings/:id/cancel`  | Booking Owner                   | Cancel before start & restore seats once      |

---

## Local Setup (Backend & Frontend)

### Prerequisites

- Node.js `>= 22` and npm
- Docker Desktop (or local PostgreSQL 17)

### 1. Start PostgreSQL (`stub_dev` + `stub_test`)

```bash
docker compose up -d
```

### 2. Configure Environment Files

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

_(In PowerShell: `Copy-Item backend\.env.example backend\.env; Copy-Item frontend\.env.example frontend\.env`)_

### 3. Install, Migrate & Seed Database

```bash
npm ci --prefix backend
npm ci --prefix frontend
npm --prefix backend run db:migrate
npm --prefix backend run db:seed
```

### 4. Demo Accounts (Seeded by `db:seed`)

- **Admin Operator**: `admin@stub.local` / `ChangeMe123!`
- **Demo Attendee**: `user@stub.local` / `StubAttendee123!`

### 5. Run Backend & Frontend Dev Servers

```bash
# Terminal 1 (API on http://localhost:3001)
npm --prefix backend run dev

# Terminal 2 (SPA on http://localhost:5173)
npm --prefix frontend run dev
```

---

## Running Tests

```bash
# Format, lint, typecheck
npm run format:check
npm --prefix backend run lint && npm --prefix backend run typecheck
npm --prefix frontend run lint && npm --prefix frontend run typecheck

# Backend unit + real Postgres integration + v8 coverage
npm --prefix backend run test:coverage

# Frontend Vitest + React Testing Library + MSW behavioral tests
npm --prefix frontend run test
```

Full test & coverage output is documented in [docs/test-report.md](docs/test-report.md).

---

## Screenshots

|                   Login Split Screen                    |                   Editorial Event Guide                   |
| :-----------------------------------------------------: | :-------------------------------------------------------: |
| ![Login Desktop](docs/screenshots/01-login-desktop.png) | ![Events Desktop](docs/screenshots/02-events-desktop.png) |

|             Booking Drawer & Price Stepper              |           Perforated Stub & VOID Cancel            |
| :-----------------------------------------------------: | :------------------------------------------------: |
| ![Booking Sheet](docs/screenshots/03-booking-sheet.png) | ![Void Stub](docs/screenshots/06-booking-void.png) |

|                   Admin Backstage Ledger                    |               Mobile Event Guide (375px)                |
| :---------------------------------------------------------: | :-----------------------------------------------------: |
| ![Admin Backstage](docs/screenshots/07-admin-backstage.png) | ![Events Mobile](docs/screenshots/02-events-mobile.png) |

---

## My AI Usage

### Tools & Workflow

- **AI Assistants Used**: Antigravity (planning, backend TDD Slices 0–1, 3–12, editorial React SPA, E2E verification, and documentation) and OpenAI Codex (backend Slice 2 authentication/session implementation and Windows run verification).
- **How AI Was Used**: All backend features were developed slice-by-slice under a strict `[RED] -> [GREEN] -> [REFACTOR]` TDD workflow documented in [docs/ai-usage-notes.md](docs/ai-usage-notes.md). The developer specified architecture boundaries, domain rules (INR paise integer pricing, lifetime-unique event codes, soft-delete blocking on confirmed bookings, owner-only cancellation, and editorial design tokens), reviewed every diff, and exported raw session prompts under `/prompts/`.
- **Attribution**: AI-assisted commits carry `Co-authored-by` trailers; commits driven directly by developer review and refactoring omit AI trailers.

### Personal Reflection

Working with AI assistants in a strict Red-Green-Refactor loop felt much closer to pair programming than code generation. Whenever I gave clear upfront constraints—like storing money in integer paise, enforcing lifetime-unique event codes even after soft deletes, or requiring single-statement atomic Postgres updates instead of read-then-write checks—the generated code stayed focused and testable. When a task was left too broad (such as an early multi-slice draft test file), it was harder to defend and had to be scaled back into small vertical slices.

The biggest takeaway for me was how much of the engineering still sits in verification and taste. Writing integration tests against real PostgreSQL caught edge cases that mocked unit tests alone would miss, such as concurrent seat exhaustion, SQL `23505` duplicate handling, and owner-only cancellation guards. On the frontend, pushing away from generic dashboard cards toward printed ticket stubs, local-timezone date blocks, and explicit disabled button reasons made the product feel intentional and easy to walk through line by line.
