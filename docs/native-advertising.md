# Native advertising release notes

All advertising begins disabled. The checked-in web client has no provider. It fetches settings on launch, every five minutes while visible and when returning to the foreground. A failed or invalid response disables every format. The global and platform switches must both be on. This release's admin API refuses to turn off test mode.

The reusable adapter contract is `load(format, {test:true})` and `show(format, loaded)`. Register a native adapter before the Pic Rivals advertising bootstrap. Use `createTestAdapter` with fake load/show functions for automated tests. Only trigger the interstitial entry point once the match results are available. The runtime checks the visible results screen before and after the load. Test frequency caps are per installation and UTC day.

There is no native Android project on main. Once it is available, add the current Google Mobile Ads and consent SDKs, use official platform-specific test units, and validate pause/resume and consent on device. No banner mounts in the current client. The rewarded method is test-only and must be initiated by a player action.

The receipt migration reserves the configured amount in a short-lived request. After consent and a voluntary tap, a future native adapter should include the request UUID in AdMob custom_data. The verify-admob-reward Edge Function checks Google's ECDSA signature before calling a service-role-only RPC. The RPC credits the wallet and deduplicates the signed provider transaction in one transaction. Test ads and client completion callbacks cannot mint currency.

Before live use, test real provider callbacks and deploy the signed callback endpoint without Supabase JWT verification (Google signs the query instead). End-to-end native integration, consent and store release are still pending. Move production interstitial reservations into the server if the cap must persist across devices. Do not remove the test-only guard until those checks pass.
