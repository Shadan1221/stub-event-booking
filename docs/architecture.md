# Architecture Overview — Stub

Stub follows a clean, dependency-inverted layered architecture on the backend paired with an editorial React + TanStack Query SPA on the frontend.

```mermaid
flowchart LR
  SPA["React 19 + Tailwind v4 SPA<br/>(Vite, TanStack Query, RHF + Zod)"]
  API["Express 5 REST API<br/>(/api/auth, /api/events, /api/bookings, /api/docs)"]
  CTRL["Controllers (HTTP mapping only)"]
  SVC["Services (Business Rules + Clock)"]
  REPO["Repositories (Domain Ports)"]
  PG["PostgreSQL 17<br/>(Drizzle ORM + Check Constraints)"]

  SPA -- "Bearer JWT + JSON" --> API
  API --> CTRL --> SVC --> REPO --> PG
```

## Backend Layering & SOLID Boundaries

1. **Routes & Middleware (`src/http/routes`, `src/http/middleware`)**: Helmet, CORS allowlist, auth route rate limiting, Pino request logging, JWT authentication (`requireAuth`), role checks (`requireRole('ADMIN')`), and a single centralized `errorHandler` mapping domain `AppError` subclasses to `{ error: { code, message, details? } }`.
2. **Controllers (`src/http/controllers`)**: Translate HTTP params/query/body into service arguments and return HTTP status codes (`200`, `201`, `204`). Zero business logic or SQL.
3. **Services (`src/services`)**: Enforce Zod boundary schemas, time checks via injected `Clock`, ownership checks, and lifecycle transitions (`AuthService`, `EventService`, `BookingService`). Pure domain errors only — zero Express or Drizzle imports.
4. **Repositories (`src/repositories`)**: Interfaces (`UserRepository`, `EventRepository`, `BookingRepository`) implemented by Drizzle/PostgreSQL adapters (`PgUserRepository`, `PgEventRepository`, `PgBookingRepository`), wired together via constructor injection in `src/container.ts`.
