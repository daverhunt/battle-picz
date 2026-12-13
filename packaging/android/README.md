# Pic Rivals for Google Play closed testing

## Packaging

The repository has a web PWA and no production Android app. Start with a Trusted Web Activity (TWA) so the packaged game uses the verified `picrivals.flatworldgames.com` origin and its existing browser authentication. It does not embed an AdMob SDK. The first closed-testing release should ship without ads. The advertising provider contract remains available for a future native implementation.

Decide the permanent package ID before the first upload. The suggested ID is `com.flatworldgames.picrivals`. On a machine with a supported JDK and Android SDK, generate an Android project through Bubblewrap. Run the command from a clean folder outside the game source.

```sh
npx --yes @bubblewrap/cli@1.28.1 init --manifest=https://picrivals.flatworldgames.com/manifest.webmanifest
npx --yes @bubblewrap/cli@1.28.1 build
```

Choose the approved Pic Rivals artwork and Flat World Games publisher details. Use standalone presentation and verify that the generated build targets the Android API level required by Play Console at upload. Upgrade the wrapper if its target is below the current requirement. Keep the upload keystore and passwords in the build machine's secure storage. Do not copy them into the repository. Increment Android versionCode for each uploaded bundle. Inspect the signed AAB and install the app on a physical Android device before submitting it.

Once Play App Signing lists the **app signing** SHA-256 certificate, generate the association file for the exact ID enrolled in Play.

```sh
node packaging/android/generate-assetlinks.mjs com.flatworldgames.picrivals SHA256_FINGERPRINT > assetlinks.json
```

Publish that JSON to `https://picrivals.flatworldgames.com/.well-known/assetlinks.json`. Use the Play signing fingerprint for Play-distributed builds. Confirm the file is returned as JSON over HTTPS without redirects and verify that a Play-installed build opens in the TWA and retains a guest or linked session. An upload or debug certificate used on a separate local test build will not verify against the Play signing fingerprint.

## Closed track

- **Account owner:** confirm Google Play Developer membership, developer verification and publisher name. Create the app, finalise package ID and Play App Signing, and complete console declarations.
- **Release engineer:** build the signed AAB, verify Digital Asset Links, run a two-device match and cover guest, returning Google and email, invite, rematch, boost deduction, reconnection, notifications and deletion on the installed build.
- **Account owner:** set up the closed track, manage tester access and submit for review. Where Play applies the new personal-account testing rules, confirm the console’s tester count and continuous testing period before requesting production access.
- **Account owner:** an AdMob account, app registration, consent configuration and verified testing are needed only before enabling live native ads.

## Listing copy

- **Title:** Pic Rivals
- **Short description:** Reveal tiles, guess the picture and challenge a friend.
- **Full description:** Play quick picture battles with friends in Pic Rivals, a turn-based game from Flat World Games. Reveal tiles to see part of an image, then use the letters to spell your guess. Solve quickly and reveal fewer tiles to earn more points. Each round gives both players the same boosts, so choosing when to use them matters. Invite a friend, find an opponent or check your weekly results.
- **Support:** support@flatworldgames.com
- **Privacy:** https://picrivals.flatworldgames.com/privacy
- **Account deletion:** https://picrivals.flatworldgames.com/privacy#deleting-your-account

Capture actual Android screens after the last UI check. Suggested sequence: lobby, category chooser, active picture, and round results. Use test names with no personal information. Prepare the approved high-resolution app icon and feature graphic, then check Play Console's current dimensions and file limits. Avoid claims about price, ranking or functionality the submitted build does not provide.

## Data Safety and advertising declarations

Review the exact AAB and deployed web client together. Document account IDs, optional email and provider profile data, match and game activity, earned and spent coins, optional notification tokens and, if deployed, the minimised analytics events. Confirm which data are collected, shared, optional, encrypted in transit and deletable. Review both Supabase and Vercel data handling and backup retention. Do not copy these notes into the declaration without checking the shipped build.

For an ad-free closed build, verify the web configuration and the lack of an ad provider before completing the Ads declaration. Update the declaration, consent and Data Safety answers before enabling a live ad provider. Paid purchases and revenue are outside this first closed build.
