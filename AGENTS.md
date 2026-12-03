# Pic Rivals engineering rules (mandatory)

Apply these rules to every change, including AI-assisted changes, bug fixes, redesigns and new features.

## Architecture and maintainability

1. Keep one focused file per screen and one per substantial popup/dialog. Use `ui/screens/` and `ui/popups/` for new UI, and extract existing oversized screen files when modifying them. The lobby and settings may retain their existing entry points while being migrated.
2. Keep `index.html` a lightweight shell. Put styles in CSS files; keep screen-specific styles with their screen where practical and shared design tokens/components in shared files.
3. Separate presentation, navigation, game rules/state, persistence, networking and backend access. A cosmetic change must not alter scoring, timers, turns, difficulty, rewards, inventory, authentication or database behaviour. Do not copy business logic into screen or popup files.
4. Prefer small, cohesive functions, descriptive names, explicit dependencies and shared reusable components (headers, buttons, dialogs, coins). Avoid new global mutable state, circular dependencies, duplicated handlers, and unrelated rewrites. Existing classic-script shared bindings are transitional; preserve their load order until explicitly migrated.
5. Review any hand-written file approaching 300–500 lines for sensible extraction; this is a guideline, not a reason to split cohesive logic artificially. Generated data/assets and cohesive stylesheets may be exceptions. Never introduce a giant catch-all file.
6. Keep approved branding, assets, layout, identifiers and established user journeys intact unless the requested change explicitly targets them. Reuse the approved asset files; do not recreate them.
7. Keep existing public interfaces, backend contracts, persistence formats and compatibility intact during pure refactors. Document intentional architectural changes in the relevant README.

## Change and release discipline

- Inspect current code and dependencies before editing. Keep each change scoped; separate behaviour changes from mechanical refactors wherever practical.
- Add or update regression tests for affected functionality. Run JavaScript syntax checks, `npm test`, and the mobile browser smoke suite (`node scripts/browser-smoke.cjs`, with Playwright installed). Extend browser coverage to affected screens and interactions, especially category selection, gameplay, results, popups and navigation.
- Check mobile layout, loading/error states, refresh/retry behaviour and relevant multiplayer flows. Never claim unrun tests passed.
- Use a branch and pull request for substantial changes. Review the diff, require passing relevant checks and verify the preview before merging or promoting to production. Report any untested paths, blockers or remaining technical debt rather than hiding them.
- Never hardcode secrets or bypass server-side authorization, validation or accounting to make UI changes easier.

## Performance and data integrity (existing rules)

When changing a screen or background job, check the requests triggered by opening, refreshing and retrying it. Use a bounded page or a batch for collections. Reuse data already returned by an action when it is still current, and measure request counts with more than one match. Keep balances, inventory, identity and turn permissions scoped to the signed-in player. Preserve server-side checks, failed-write recovery and freshness when sharing reads.

## Picture library quality (mandatory)

- Inspect every new or replacement picture visually at actual mobile game-board size, not just at thumbnail scale. Match its canonical answer; keep subjects recognizable to the intended age group.
- Use sharp, clean source imagery, ideally at least 384 × 384 pixels after cropping. Never upscale a blurry or low-resolution source and call it fixed.
- Backgrounds must be seamless and appropriate to the category. Reject inset rectangles, collage seams, letterboxing, unwanted adjacent objects, watermarks, stray text, distorted objects and unintended clipping. Do not change approved images simply to standardize their style.
- Within each category, target 65% centred/clear, 25% intentionally offset, 10% intentionally partial/trickier, with varied placement. Intentional partial framing is not permission to include another image or a pasted-on background. Check that the object can be identified using the available tile allowance.
- Deliver square, optimized WebP assets; target 384–512 px and generally below 100 KiB, without visible compression damage. Larger justified exceptions must be documented. Keep IDs, canonical answers and approved category assignments stable unless expressly requested.
- Before publishing a batch, check actual files for decode failures, dimensions, duplicate images and missing catalogue paths; inspect every image visually for the above defects. Record flagged files and dispositions. Automated metrics are a screening aid, not a substitute for visual QA.
- Replace poor assets only, not the good ones; use a separate branch, verify catalogue links and preview in the real game. Never overwrite the deployed assets with unreviewed candidates or alter scoring, reveal limits, or gameplay to compensate for image defects.

## Foreground connection feedback (mandatory)

- Every server-dependent screen transition must acknowledge the initiating control immediately and use the shared `ui/inline-wait.js` component. Keep the current screen or destination shell visible; show a small inline spinner only if still pending after 500ms. No full-screen loading splash. Clear feedback on success, error, or cancellation. Local-only navigation and background polling must not trigger spinners.
- Preserve existing idempotency and duplicate-submit guards; do not blindly retry non-idempotent writes or purchases after an uncertain response. Test fast completion, slow response, failure and recovery.

- Returning from a paused match to the lobby is local navigation, not a network-dependent document reload. Persist the round before leaving, retain the lobby shell while offline, and refresh server data on reconnection. Do not let stale pagehide handlers overwrite the saved round.

- Return to the already-loaded lobby locally; preserve paused progress. Offline match entry must keep the current screen responsive and use a bounded connection wait. Previously opened installations may fall back to the public app shell only; never cache account, auth, API or per-player data. Update the service-worker shell version and exact static manifest when shell files change, and test offline reopening.
