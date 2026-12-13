# Pic Rivals launch readiness

Project `mvatgmgjkbyztdshlwbi` · [Production game](https://picrivals.flatworldgames.com) · support@flatworldgames.com

| Work package | Verified | Release status and next action |
| --- | --- | --- |
| [Sign-in #65](https://github.com/daverhunt/battle-picz/pull/65) | Guest, Google and Email choices, provider routes retained, logout and token refresh regression, GitHub JavaScript and mobile Chrome checks | Merged and Vercel reported a successful build. Both public domains still served the pre-#65 welcome page in the public diagnostic. Verify production alias assignment, then verify real Google and email linking, returning sessions and logout on an Android device. |
| [Notification cleanup #66](https://github.com/daverhunt/battle-picz/pull/66) | Offline logout still removes the local subscription. GitHub JavaScript and mobile Chrome checks passed with #65 integrated. | Merged and production deployment succeeded. Verify a real alert between two devices. |
| [Advertising #67](https://github.com/daverhunt/battle-picz/pull/67) | Default off, config refresh and validation, test adapter failures and caps, signed callback tamper rejection, atomic duplicate-safe reward SQL | Draft. No production migration or provider enabled. Android SDK, consent, real callback testing and account-wide caps remain prerequisites for live ads. |
| [Analytics #68](https://github.com/daverhunt/battle-picz/pull/68) | Minimized client events, daily deduplication, database lifecycle events and retention policy | Draft. No production migration applied. Validate real traffic and matchmaking samples post-release. Unauthenticated auth failures and purchase/revenue reporting still need integrations. |
| [Administration #69](https://github.com/daverhunt/battle-picz/pull/69) | Date ranges, database-enforced administrator permissions, ad settings revision and audit records, denied ordinary-user access in SQL, mobile layout and mocked access at 320px and 393px | Draft. No production migration applied. Approve an administrator UUID and test both access levels after a coordinated deployment. |
| [Google Play #70](https://github.com/daverhunt/battle-picz/pull/70) | Listing, privacy and account deletion guidance, packaging steps, Digital Asset Links generator, hosted JS and mobile checks | Merged and production deployment succeeded. Owner Play Console setup, verified domain association, signed bundle, device checks, screenshots and closed testing remain open. See [Android packaging](../packaging/android/README.md). |

## Production database handoff

The cloud environment returned HTTP 403 when reaching the Supabase project. The combined frontend passed 144 JavaScript tests and the mobile browser gameplay suite at 320px and 393px. All four migrations and both rollback suites ran in an isolated PostgreSQL-compatible PGlite fixture. It models the dependent schema, so validate the release branch against a full Supabase staging database before applying it to production. Keep the four files and matching frontend together as one release.

1. Assemble PRs #67, #68 and #69 on the current main branch and resolve shared script changes. Run the existing release checks and the rollback suites against the assembled code and staging database. Confirm staging uses the migrations already recorded in production.
2. In the authorised Supabase connection, confirm the selected project is `mvatgmgjkbyztdshlwbi`, inspect migration history and confirm a recoverable backup. Preserve all player data. Leave migration `202612070001_delete_own_account.sql` alone because it was already applied.
3. Apply the following files from the exact tested combined release commit in order, skipping versions already recorded. A linked Supabase CLI can use `supabase db push --dry-run` to confirm that the pending list contains only the approved versions, then `supabase db push`. If using the authorised SQL connection instead, execute the files verbatim and record their versions in the deployment ledger through the supported migration workflow.
   - `supabase/migrations/202612130001_launch_advertising.sql`
   - `supabase/migrations/202612130002_launch_analytics.sql`
   - `supabase/migrations/202612130003_launch_dashboard.sql`
   - `supabase/migrations/202612130004_ad_reward_receipts.sql`
4. Check public config returns all formats off and test mode on for each platform. Verify ordinary authenticated users cannot read metrics or write config, and cannot credit reward coins. Use the rollback suites on staging only. Keep the AdMob verification endpoint undeployed during closed testing.
5. For each explicitly approved existing administrator, use the authorised connection to add that person's own Supabase auth UUID. Do not copy passwords or keys into chat or source control.

   ```sql
   insert into private.studio_title_admins (title, user_id)
   values ('pic-rivals', '<approved-user-uuid>'::uuid)
   on conflict do nothing;
   ```

6. Publish the compatible frontend after migration verification in the same release window. Verify ordinary-user denial and authorised reporting at `/admin/`, and confirm no ads appear in normal play.

## Technical audit findings

The existing score RPC checks turn order, the configured picture, score bounds and the submitted scoring breakdown. Boost deductions use server-recorded usage. The browser still supplies timing and guess outcomes. That leaves a competitive-integrity gap before public ranked or prize play. Any stronger verification must preserve the agreed scoring rules and reconnect behavior.

Existing database permissions restrict profile writes to the player's display name. Balance and boost changes use server-side transactions. Verify that grants and functions on production match the repository before treating that review as complete. Thread-level and on-device tests still need to cover simultaneous actions and reconnects against a real Supabase backend.

## Closed-testing checks

- [ ] On real Android devices, verify guest, Google, and email sign-in, guest linking into a supported provider, reload session persistence and logout. Confirm account deletion and the remaining player's ability to remove a deleted opponent.
- [ ] Use two accounts to test random matchmaking, friend invites and conversion, turn notification delivery, rematches, and resuming a round after disconnect. Confirm invite links survive Google and email redirects.
- [ ] Verify guesses, timer expiry, equal boost allocation and scoring deductions, coin balance and one completion on repeated requests. Confirm crash/reload during turn save does not lose progress or award twice.
- [ ] Check small Android viewports, tap targets, screenshots, and game performance. Compare approved artwork and layouts to production.
- [ ] Verify Android App Links on a release-signed device, production support inbox, external account-deletion URL, and Play Data Safety answers for the actual packaged app. Upload the signed AAB to the closed track after the device checks.
- [ ] Review real retention data after cohorts can mature. Keep live ads, purchases and paid competitive advantages out of the closed-testing release.

Gameplay and artwork feature work remains frozen. The old boost shop and loading PRs are superseded. The iOS draft and artwork drafts are outside the Android release package.
