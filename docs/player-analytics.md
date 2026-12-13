# Pic Rivals analytics definitions

All date boundaries use UTC. Analytics starts when the migration is applied. No historical game events are fabricated.

| Signal | Definition |
| --- | --- |
| Registrations | Current player profiles grouped by creation date. A guest receives a profile. |
| Active players | Distinct player IDs with an authenticated visit or a submitted turn during the window. |
| D1 / D7 / D30 | Share of a registration cohort active on that exact UTC day after registration. Cohorts must have reached that day before entering the denominator. |
| First-game completion | Share of registrations in the selected window who completed at least one full match by the time of the report. First-round completion separately measures a submitted playable round. |
| Game starts and joins | Distinct server-created games and the second participant joining. Challenge joins count as invite conversions. |
| Completed and abandoned | A persisted match status transition to complete or cancelled. Closing the browser alone is not an abandonment. |
| Rematches and matchmaking | Rematch creation and seconds between creation and activation of random matches. Earlier queue events are not reconstructed. |
| Categories | Category on the server-validated turn. Both participants' turns count. |
| Boosts and coins | Server-recorded boost use and balance deltas. Refunds or grants are reported as earnings until a reason ledger exists. |
| Sign-in and failures | Successful return and failed callback when the browser has a valid account session. Failures before sign-in are unavailable. |
| Ads and app errors | Best-effort daily unique player signals per format or error class. No raw messages or stack traces are submitted. |
| Purchases and revenue | Unavailable until a server-verified payment or reward ledger exists. Coins are not receipts. |

The private metrics table stores a player UUID, an event type, an opaque deduplication key, timestamp, a limited dimension and an optional numeric measure. It stores no names, emails, IP addresses, tokens, answer strings or error messages. Client events cannot write match, balance or purchase events. Browser signals are deduplicated by account, UTC day and signal and do not initiate an account request.

A daily database job deletes raw metrics older than 180 days. Deleting a profile cascades into its metrics. All-time analytics means the captured retention window, where applicable, with total profile count based on the current database.
