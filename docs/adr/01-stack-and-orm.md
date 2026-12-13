# ADR 01 — Backend Stack & Drizzle ORM

- **Status**: Accepted
- **Decision**: Node.js 22 + strict TypeScript + Express 5 + Drizzle ORM (`pg`) + Zod 4.
- **Why**: Express 5 handles async route rejections natively without wrapper boilerplate, Zod 4 validates strict integer/date boundaries at the service entry point, and Drizzle exposes explicit SQL predicates (`UPDATE ... WHERE seats_available >= $n`) inside transactions without hiding locking semantics behind an active-record magic layer.
