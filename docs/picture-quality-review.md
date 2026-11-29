# Picture quality review

Catalogue snapshot: 29 November 2026, 591 active database records. The snapshot contains only public asset paths, answer IDs and categories; no player data.

All 100 Objects were visually inspected on 29 November. Six urgently need replacements: toothbrush, toothpaste, soap, ruler, towel, watering can. Many additional Objects have inset rectangle/background seams, requiring separate correction; preserve intentional offset and partial compositions. Do not mark an image as approved solely because the automated scan passes.

Run the audit workflow or install Pillow 11.3.0 and execute `python scripts/audit-pictures.py docs/picture-catalogue-snapshot.json`. The CSV and contact sheets are review evidence. Refresh the snapshot from the active catalogue when adding or removing pictures. Review every image at game-board size before shipping. The six replacement assets must be independently inspected and uploaded separately; the audit branch does not modify deployed artwork.
