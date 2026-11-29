# Picture quality review

Catalogue snapshot: 29 November 2026, 591 active database records. The snapshot contains only public asset paths, answer IDs and categories; no player data.

All 100 Objects were visually inspected on 29 November. Six urgently need replacements: toothbrush, toothpaste, soap, ruler, towel, watering can. Many additional Objects have inset rectangle/background seams, requiring separate correction; preserve intentional offset and partial compositions. Do not mark an image as approved solely because the automated scan passes.

Run the audit workflow or install Pillow 11.3.0 and execute `python scripts/audit-pictures.py docs/picture-catalogue-snapshot.json`. The CSV and contact sheets are review evidence. Refresh the snapshot from the active catalogue when adding or removing pictures. Review every image at game-board size before shipping. The audit records the pre-replacement baseline. The six replacement assets are staged in this branch for independent preview review; production is not modified until release.

## Audit results — 29 November 2026

The GitHub Actions catalogue audit (run 46267977805) completed successfully. All 591 active catalogue paths were present and decodable, all were WebP, and no exact binary duplicates were detected. The checks flagged 440 images (overlapping signals): 217 below 384 px on the shorter side, 132 non-square, 143 above 100 KiB, 85 with possibly flat outer borders. These are screening flags, not 440 confirmed visual defects.

| Category | Active | Flagged | Visual review and disposition |
|---|---:|---:|---|
| Animals | 100 | 79 | Sharp, recognizable at contact-sheet size; optimize file sizes without changing artwork. |
| Food | 100 | 64 | Sharp, consistent; optimize file sizes without changing artwork. |
| Objects | 100 | 71 | Six confirmed urgent replacements, further inset/background seam corrections. |
| Technology | 80 | 80 | Critical: labels from adjacent cells, split images, clipped subjects and low resolution. Entire category requires replacement or clean recropping from high-resolution sources. |
| Nature | 79 | 79 | Non-square/low-resolution throughout; visibly blurry or seam-contaminated examples include bramble, chestnut, creek, heather, bark, branch, moss, pebble, lichen, reeds, rock, stone, ivy/vine and swamp. Rebuild with clean sources, preserve correct labels. |
| Sport | 74 | 9 | Visible inset borders on archery, baseball, cycling, gymnastics, ice hockey, swimming, table tennis, volleyball, weightlifting; additional light edges on several action images. Retain clear images. |
| Clothing | 10 | 10 | Low-resolution, non-square; hat, glove and shoe are poor multi-item/illustration examples. |
| Jobs | 8 | 8 | Low-resolution; chef is an old painting, other examples inconsistent. |
| Landmarks | 5 | 5 | Subjects recognizable; source higher-resolution square crops. |
| Music | 8 | 8 | Inconsistent backgrounds, diagrams and multiple instruments; refresh sources. |
| Plants | 8 | 8 | Low-resolution, cactus and fern are diagrams; replace with recognizable photographs. |
| Space | 7 | 7 | Recognizable subjects; use higher-resolution square images, preserve scientific authenticity. |
| Tools | 6 | 6 | Low-resolution, multiple objects in some images, sparse margins. |
| Transport | 6 | 6 | Low-resolution, non-square; improve source/crops. |

Visual screening was conducted on the category contact sheets (all 491 non-Objects images) plus the previous inspection of 100 Objects at individual image size. This is not a substitute for checking each replacement at full mobile board size. Do not automatically disable categories, change answers or alter live pictures based on the screening flags. The baseline audit itself made no asset or Supabase catalogue updates.

## Six Objects replacements

Commit 23b3a44a8e761a2d4dc5b591701467ef709f93ed replaces ruler, soap, toothbrush, toothpaste, towel and watering can at the original asset paths. All six are 384×384 WebP, total 75,230 bytes, visually verified from the committed repository, with hashes checked against the generated source files before upload. Existing IDs, canonical answers and database records are unchanged. The previous scan counts are a baseline, not post-replacement measurements.
