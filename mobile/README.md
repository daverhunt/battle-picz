# Pic Rivals iPhone beta

This is a manual build from a clean Git checkout. The site root stays unchanged. Capacitor 8 generates the Xcode project under mobile/ios using Swift Package Manager. The app bundles the game and images, connects to the existing live Pic Rivals Supabase project and uses the existing analytics. Test players and their games are real production data. Live ads must stay off.

## From Windows

1. Connect daverhunt/battle-picz to Codemagic. Select launch/ios-testflight and the repository's codemagic.yaml. No automatic builds or store releases are configured.
2. Run **Pic Rivals iPhone simulator** first. This workflow requires a macOS runner and no Apple signing assets. The ZIP is for a Mac simulator only. Check that Xcode 26 or newer built it. Review the build logs before signing.
3. Check the existing Apple Developer membership and agreements. Confirm that com.flatworldgames.picrivals is available before registering the explicit identifier. If it changes, update mobile/capacitor.config.json and codemagic.yaml together.
4. In App Store Connect create the iOS app Pic Rivals using that bundle ID, English (UK), and an unused SKU such as PICRIVALS-IOS-001. In Codemagic connect the Apple Developer Portal integration named PicRivalsApple. Use the secure integration for the App Store Connect API key. Add an Apple Distribution certificate with its private key and matching App Store provisioning profile to Codemagic signing identities. Never put signing material in Git or chat.
5. Run **Pic Rivals TestFlight upload** manually on this branch. The project build number must exceed any existing build for version 1.0. This workflow uploads to App Store Connect and leaves beta review and public submission manual. Complete Apple's export compliance questions for the actual build.
6. Check the processed build in TestFlight. Test internally first. Add contact details and beta information, create a private external testing group and submit for TestFlight review. Invite family once approved.

## Beta scope

Guest accounts only. Progress belongs to this installation. Do not uninstall if you want to keep the guest. Google, email linking and browser push are hidden in the iOS build. Native sign-in, APNs, universal links and purchases are outside this build. The Share sheet sends a web challenge URL, so recipients open Safari. Try random matchmaking from two devices for an app-to-app test. The guest can delete their own account in Settings.

## Suggested What to Test

Start as a guest and choose a display name. Find an opponent, take turns revealing pictures and check that both phones show the same result. Try a boost and check your coin total. Close the app between turns and resume. Share a challenge, open the link in Safari and report any unexpected screen or lost progress. Include the iPhone model and iOS version in feedback.

## Release checks

Check small and large iPhones, keyboard dismissal, safe areas, sound, reconnects, delete-account flow and weekly results. Verify no live ads or unsupported account controls appear. Review privacy disclosures before inviting testers. Start with a new checkout for every build. For macOS development use Node 24, cd mobile, npm ci --ignore-scripts, npm run ios, then npx cap open ios.
