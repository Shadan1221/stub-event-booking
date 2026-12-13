# ADR 04 — Bearer JWT & SessionStorage Trade-off

- **Status**: Accepted
- **Decision**: Store the short-lived Bearer JWT in browser `sessionStorage` and clear it immediately on `401 Unauthorized` while preserving `returnTo` so users resume their route after signing back in.
- **Trade-off**: `sessionStorage` scopes the token to the current browser tab (automatically clearing when closed, unlike `localStorage`), though like any JS-readable storage it requires strict XSS hygiene (no `dangerouslySetInnerHTML`, React escaping, Helmet headers). An `HttpOnly; SameSite=Lax` cookie would harden against XSS at the cost of CSRF token plumbing; `sessionStorage` matches the Bearer JWT contract cleanly for this SPA.
