# Pic Rivals iOS TestFlight

This project bundles the existing game client and approved assets. It uses the same Supabase configuration as the web version and leaves the Vercel deployment independent.

The initial build is intended for **internal guest testing**. Enter a challenge code in the app or send the public challenge link to a web player. Native sign-in callbacks, inbound universal links, push notifications, purchases and the public App Store submission checklist are pending.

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
