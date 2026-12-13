# AI Usage Notes (Running Factual Log)

This file tracks per-phase and per-slice factual collaboration notes (what the AI generated, what the developer reviewed/changed, and any issues caught). It serves as raw material for the **My AI Usage** section of `README.md`.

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
- **Developer reviewed / changed**: _(pending checkpoint review)_
