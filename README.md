# Stub — Event Ticket Booking Platform

> Editorial gig guide & event ticket booking platform built with strict TypeScript, Express 5, Drizzle + PostgreSQL, and React + Tailwind CSS v4.

The API supports health checks, registration, login and authenticated profile lookup. The React homepage currently displays the Stub scaffold. Event listings and booking screens are planned.

## Repository Layout

- `backend/` — Express 5 + TypeScript REST API, Drizzle schema/migrations, Vitest + Supertest suite
- `frontend/` — Vite + React 19 + Tailwind CSS v4 SPA, Vitest + React Testing Library + MSW, Playwright
- `docs/` — Architecture overview, decision records, OpenAPI export, test report, and AI collaboration log
- `prompts/` — Raw, unedited AI session transcripts
- `docker-compose.yml` — PostgreSQL 17 service (`stub_dev` and `stub_test`)

## Local Prerequisites

- Node.js `>= 22` and npm
- Docker Desktop (for `docker compose up -d`)

## Run locally on Windows

Open Docker Desktop and start PowerShell in the repository root. For a fresh checkout, install the locked dependencies and create the local environment files once.

```powershell
npm ci
npm --prefix backend ci
npm --prefix frontend ci

if (!(Test-Path backend/.env)) {
  $signingKey = node -p "require('node:crypto').randomBytes(32).toString('hex')"
  (Get-Content backend/.env.example) -replace '^JWT_SECRET=.*', "JWT_SECRET=$signingKey" |
    Set-Content -Encoding ascii backend/.env
}
if (!(Test-Path frontend/.env)) { Copy-Item frontend/.env.example frontend/.env }
```

Start PostgreSQL, apply any pending migrations to `stub_dev`, then start the API. Keep that terminal open.

```powershell
docker compose up -d --wait postgres
npm --prefix backend run db:migrate
npm --prefix backend run dev
```

In a second PowerShell terminal at the repository root, start the frontend.

```powershell
npm --prefix frontend run dev
```

Open the homepage on port 5173. The API health response should contain `"status": "ok"` and `"db": "up"`. [Stub homepage](http://localhost:5173/) · [API health](http://localhost:3001/api/health)

### Try a login

Run this in a third PowerShell terminal. It creates a fresh local attendee, signs in with the same credentials and uses the returned token to load the profile.

```powershell
$api = 'http://localhost:3001/api'
$credentials = @{
  email = "demo-$([guid]::NewGuid().ToString('N'))@example.test"
  password = [guid]::NewGuid().ToString('N')
}
$registration = ($credentials + @{ name = 'Stub Demo' }) | ConvertTo-Json
Invoke-RestMethod "$api/auth/register" -Method Post -ContentType 'application/json' -Body $registration | Out-Null
$session = Invoke-RestMethod "$api/auth/login" -Method Post -ContentType 'application/json' -Body ($credentials | ConvertTo-Json)
(Invoke-RestMethod "$api/auth/me" -Headers @{ Authorization = "Bearer $($session.token)" }).user
```

The profile should show the attendee's ID, name, email and `USER` role. Opening the same profile URL without a token should return HTTP 401.

### Run the tests

With PostgreSQL running, use the following commands from the repository root. The integration fixtures reset data in the dedicated `stub_test` database. The default setup keeps manual demo accounts in `stub_dev`.

```powershell
npm --prefix backend run test:coverage
npm --prefix frontend test
```

To stop a dev server started in your terminal, press Ctrl+C. To stop this project's database and keep the data, run `docker compose stop postgres`.

## My AI Usage

_(To be completed in Phase 5 from `docs/ai-usage-notes.md` and developer reflection.)_
