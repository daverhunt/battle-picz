# Tools & DIY — approved 100-picture release

Source: tools-approved.zip, supplied and approved by the user. All 100 WebP files are copied byte for byte; none are regenerated, cropped, recompressed or upscaled.

- ZIP SHA-256: `6479667665278eea48a47a6b36480c602c5ed89a6e3786d868c40f5fc731e751`
- Every source is 384 × 384 pixels and below 100 KiB. All decode successfully.
- 100 unique images, 97 distinct answers. Hand saw, Drill and Timber each have two approved image variants. Existing server dealing already selects three different answers.
- Reuse existing IDs for matching answers. Retain old assets and inactive rows for saved rounds.
- Ten release categories: Animals, Food & Drink, Everyday Objects, Transport, Sport, Famous Landmarks, Tools & DIY, Nature, Technology, Flags. Four existing free packs remain free; all six paid packs cost 20 coins, including the first purchase. Earlier unlocks remain owned.

## Visual review and source exceptions

Inspected all 100 images at 320px mobile board size. The supplied pictures include flat coloured top/bottom borders, soft collage-source detail and some partial framing. Picture 017 is visually similar to combination pliers, 043 is shovel-shaped, 068 is bolt-like and 098 visibly carries its FILLER answer. These source limitations are recorded, not silently corrected: the user's explicit instruction is to publish this exact full approved set without generating replacements. All approved labels are preserved. No claim is made that these source images meet the usual seamless-background rule.

## Release procedure

Run the automated tests and mobile browser suite. Verify the preview and all 100 image hashes. Merge and confirm the production deployment, then run `docs/tools-approved-release.sql`. The release transaction replaces the active Tools catalogue and aligns server listing/prices. Verify the live catalogue, prices, idempotent purchase and shared three-question deals with the transaction-only integration test.
