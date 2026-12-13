# Stub delivery plan

The reviewer should be able to register, find a show by venue and price, reserve the last two seats, see the paid price on a ticket, cancel it, and see both seats return. A second account should be able to book those seats. This walkthrough connects the interface to the most consequential database rule in the assessment.

## Starting point

At `00297d8`, health and registration work. The only application table is `users`. Registration already returns a token, and the password hasher, token verifier, user lookup and public profile projection are available for login. The frontend renders a heading and a scaffold message. The README and seed command describe work still to come.

The baseline suite has 20 backend tests and one frontend smoke test. The 100% coverage figure applies to the configured domain and service files. The current registration integration tests exercise PostgreSQL. The health integration tests substitute a database probe.

## Delivery order

| Work                                                       | Evidence at the checkpoint                                                                                                                                                                                                  |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 2 · Login, session and roles                               | A returning user can log in and reload their profile. Unknown email and wrong password produce the same response. An attendee receives 403 on an admin operation.                                                           |
| 3–5 · Event creation, listing and search                   | A seeded admin fixture creates events. The database enforces normalized code uniqueness. A fixed clock, stable pagination and combined filters determine exactly which events appear.                                       |
| 8 · Booking and its migration                              | Reserve seats and insert the priced booking in one transaction. Verify whole-ticket validation, exact capacity, unchanged inventory on failure and the cutoff at the start time.                                            |
| 6–7 · Editing and deletion                                 | Exercise both rules against actual bookings. Changing the ticket price preserves a buyer's receipt. A confirmed booking blocks deletion. Cancelled history survives soft deletion.                                          |
| 9–11 · Add seats, list my bookings and cancel              | Verify ownership, ordering, start-time boundaries and single restoration of seats in PostgreSQL.                                                                                                                            |
| 12 · Concurrent requests, seeds and API reference          | Across independent requests, ten of twenty buyers get the ten available seats. Two cancellations of one booking restore inventory once. Use the same database invariants for admin operations. Document the verified API.   |
| Frontend · Auth, programme, booking, tickets and backstage | Use React Testing Library and MSW for interactions. Exercise the full flow against the live API in Playwright. Review the layouts at 375, 768 and 1280 pixels.                                                              |
| Submission                                                 | Run the documented setup in a fresh checkout, record real suite results, and capture desktop and mobile screenshots with seeded events. Complete the README, decision notes, AI disclosure and the developer's raw exports. |

Moving slice 8 before slices 6 and 7 lets their tests use real booking records. It also makes it possible to cover a booking racing an admin deletion. When deletion wins, the booking must fail. When booking wins, the event must remain visible. Finalize the list of locking operations together when implementing these transactions.

The handoff allows reuse of an event code after soft deletion. The assignment says that no two events may share a code. My recommendation for the event-schema checkpoint is lifetime uniqueness, so a cancelled ticket's printed code always refers to its original event. Confirm this change with the developer before writing the migration.

## Art direction

Treat the catalogue as a venue's printed programme. At narrow widths, lead with the day and event title, then venue, start time, price and availability. At desktop widths, give one original, code-seeded category poster enough room to establish the issue's identity. Set the other events in rows that are easy to scan. Reserve vermilion for actions and use text for availability.

Carry the same event code, date setting and poster motif from the programme to the purchased ticket. Keep the price paid and ticket count legible after cancellation, with the VOID stamp clear of both. In backstage, prioritize capacity, start time and editable fields in a compact ledger. Check keyboard focus when the booking panel closes, announce inventory changes, and test with a long venue name and a sold-out show.

## Submission evidence

- Keep the three TDD commits per backend slice and record the actual command results at review. Preserve the existing history.
- The historical `6867b20` CI fix has no AI co-author trailer. The running notes record AI involvement and developer approval of that omission. Disclose the discrepancy in the final README and use an accurate trailer for each new assisted commit.
- The developer exports each complete raw AI session into `prompts/` and writes their personal reflection. The running log supports the disclosure. The evaluator separately requires the original conversations.
