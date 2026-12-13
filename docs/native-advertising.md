# Native advertising release notes

All advertising begins disabled. The checked-in web client has no provider. It fetches settings on launch, every five minutes while visible and when returning to the foreground. A failed or invalid response disables every format. The global and platform switches must both be on. This release's admin API refuses to turn off test mode.

The reusable adapter contract is `load(format, {test:true})` and `show(format, loaded)`. Register a native adapter before the Pic Rivals advertising bootstrap. Use `createTestAdapter` with fake load/show functions for automated tests. Only trigger the interstitial entry point once the match results are available. The runtime checks the visible results screen before and after the load. Test frequency caps are per installation and UTC day.

There is no native Android project on main. Once it is available, add the current Google Mobile Ads and consent SDKs, use official platform-specific test units, and validate pause/resume and consent on device. No banner mounts in the current client. The rewarded method is test-only and must be initiated by a player action.

Before a live launch, implement server-side AdMob callback signature validation and match the verified ad unit and one-time challenge to the signed-in player. Persist the provider transaction ID with a unique constraint and grant coins atomically. Duplicate callbacks must return the original result. A client-side completion can never mint currency. Move production interstitial reservations into the server if the cap must persist across devices. Do not remove the test-only guard until these checks and the applicable consent flow pass.
