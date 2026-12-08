# Pic Rivals iOS TestFlight

This project bundles the existing game client and approved assets. It uses the same Supabase configuration as the web version and leaves the Vercel deployment independent.

The initial build is for **internal TestFlight**. Enter a challenge code in the app or send the public challenge link to a web player. Third-party sign-in is opt-in per build. Inbound match links and native notifications still need device validation. The build uses earnable coins and ships without paid packs.

## Prepare and archive on a Mac

Install Node.js 22 or newer and an Xcode release with an iOS SDK currently accepted by App Store Connect. Start from a checkout of this branch at the repo root.

1. Confirm the Apple Developer team and register the app's explicit bundle ID. The checked-in identifier, `com.flatworldgames.picrivals`, is provisional. Update `native/ios/capacitor.config.json` before the first generation if the registered identifier differs. If the Xcode project already exists, update its App target bundle ID as well.
2. Create the Pic Rivals iOS app record in App Store Connect using the same bundle ID.
3. Prepare the project and open it in Xcode.

   ```sh
   npm --prefix native/ios ci
   npm --prefix native/ios run prepare:ios
   open native/ios/ios/App/App.xcodeproj
   ```

4. In the App target's **Signing & Capabilities**, choose the authorised Apple Developer team and turn on **Automatically manage signing**. Set the version and a unique build number in the App target's **General** tab. Select **Any iOS Device (arm64)** and choose **Product → Archive**.
5. In Xcode Organizer, select the archive and choose **Distribute App → App Store Connect → Upload**. In App Store Connect, wait for processing, complete any export-compliance prompts, and add the build to an internal TestFlight group. For testers outside the App Store Connect team, use external testing and submit the build for Beta App Review.

Keep certificates, private keys and API keys in Xcode, Keychain or the selected build provider's secrets store. These commands do not require adding credentials to this repository.

## Test the first build

Install it from TestFlight on an iPhone. Start as a guest, set a name, create a challenge and join it with a second player on an iPhone or the live web app. Play both turns, reopen the result and test saving a round after the connection drops. Guest accounts created in the app have separate device storage from Safari. Before expanding to external testers, revisit the [store-release plan](../../docs/artwork-and-store-release-policy.md).

Run `npm --prefix native/ios run stage` on Linux to validate the bundled web files. Signing, archive generation and upload require access to macOS and the Apple team.

## Enable sign-in providers

1. Configure each provider in the Supabase authentication dashboard for the environment you are testing. Register the Supabase provider callback URL shown there with the provider. Keep provider secrets on the server and out of the iOS bundle.
2. Add the native app callback to the Supabase redirect allowlist using the registered bundle ID, for example `com.flatworldgames.picrivals://auth/*`. Keep the web redirects already in use. For email sign-in, verify that Supabase's email template uses the confirmation URL with the requested redirect destination.
3. Enable the configured buttons when preparing the build.

   ```sh
   PIC_RIVALS_IOS_AUTH_PROVIDERS=google,email npm --prefix native/ios run prepare:ios
   ```

Supported values are `apple`, `google`, `email`, `facebook` and `twitter` (X). Leave the variable unset for guest play only. Test sign-in, cancellation and reopening the app for every enabled provider on an actual iPhone. Native sign-in loads the provider account. Linking an existing guest profile remains a web feature.

Apple OAuth requires the Apple team, Sign in with Apple configuration, and a server-side token revocation flow for deletion. Complete and test revocation before enabling Apple on a distributed build. If any other social login ships in the App Store version, complete Apple sign-in and revocation before submission.

## Account deletion and privacy

Apply the account deletion and ended-match display name migrations to a test Supabase database first. Run the rollback test in `supabase/tests/security/delete_own_account_rollback.sql`. Use a disposable guest on an iPhone to verify confirmation, successful deletion and retry after a failed request. Apply the migration to the release backend before shipping the Settings action. Shared matches involving the deleted player are removed, as are archived copies. Verify that the surviving player sees an ended match in My Turn with the former opponent’s display name and a Remove button and that a stale match link routes them back to the lobby.

The web client bundles and links to `privacy.html`. Review the policy against the actual release build, replace the temporary project contact with the confirmed support address, and publish the public policy URL before entering it in App Store Connect. Fill in App Privacy using the data and SDKs in the submitted build. StoreKit and server-side purchase verification can be added when paid packs are planned.
