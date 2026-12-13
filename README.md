# Stub — Event Ticket Booking Platform

> Editorial gig guide & event ticket booking platform built with strict TypeScript, Express 5, Drizzle + PostgreSQL, and React + Tailwind CSS v4.

_Status: Phase 1 bootstrap skeleton. Architecture diagrams, live screenshots, test/coverage report, and full setup instructions will be completed across Phases 2–5._

## Repository Layout

- `backend/` — Express 5 + TypeScript REST API, Drizzle schema/migrations, Vitest + Supertest suite
- `frontend/` — Vite + React 19 + Tailwind CSS v4 SPA, Vitest + React Testing Library + MSW, Playwright
- `docs/` — Architecture overview, decision records, OpenAPI export, test report, and AI collaboration log
- `prompts/` — Raw, unedited AI session transcripts
- `docker-compose.yml` — PostgreSQL 17 service (`stub_dev` and `stub_test`)

## Local Prerequisites

- Node.js `>= 22` and npm
- Docker Desktop (for `docker compose up -d`)

## Quick Start (Skeleton)

1. Start PostgreSQL:
   ```bash
   docker compose up -d
   ```
2. Configure environment files from `.env.example` in `backend/` and `frontend/`.
3. Install dependencies:
   ```bash
   npm install
   npm --prefix backend install
   npm --prefix frontend install
   ```

## My AI Usage

_(To be completed in Phase 5 from `docs/ai-usage-notes.md` and developer reflection.)_
