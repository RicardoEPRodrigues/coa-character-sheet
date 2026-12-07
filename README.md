# Heroes of Azeroth (5e) — Character Sheet & Builder

A modular, local-first interactive character builder and play sheet for **Champions of Azeroth** (*Medivh's Codex of Champions*, a D&D 5e World of Warcraft homebrew expansion), built with **React 19**, **TypeScript**, **Zustand**, **Tailwind CSS v4**, and **Vite**.

`index.html` at the project root serves as the application launching point. Character profiles and custom homebrew data are persisted locally in the browser (`localStorage` with automatic in-memory fallback) and can be exported/restored anytime via portable `.json` backups.

---

## Features

- **Guided Creation & Level-Up Wizards**: Step-by-step character creation (`CharacterBuilderWizard`) and multi-level progression (`LevelUpWizard`) driven directly by validated handbook datasets (`src/data/*.json`).
- **Reactive Rules & Auto-Math Engine**: Pure TypeScript calculation engine (`src/engine/`) that automatically computes ability modifiers, AC, saving throws, skill bonuses, attack rolls, spell save DCs, weapon masteries, class resources, and active condition modifiers—while supporting manual override pins.
- **4-Page Interactive Sheet + Floating Dice Tray**:
  - **Page 1 (`Core`)**: Abilities, saves, skills, HP & vitality, defenses, class resources, attacks, short/long rest actions, and active conditions.
  - **Page 2 (`Gear`)**: Equipment, encumbrance, `CP`/`SP`/`GP` coinage, and custom/standard items.
  - **Page 3 (`Powers`)**: Class features, racial traits, feats, spells, and spell slots/casting stats.
  - **Page 4 (`Bio`)**: Portrait, backstory, personality, allies/organizations, and companions.
  - **All Pages & Print Support**: View all four pages together and print cleanly via `Ctrl+P` / `Cmd+P`.
- **WoW Heirloom System**: First-class `heirloom` rarity (`#00CCFF` sky-blue accents), circular Spirit Points (`SP`) tracking, evolving upgrades with independent Short/Long/Dawn Rest usage pips, auto-computed Weapon Mastery DC, fixed or hero-scaled granted spells, custom artwork compression, and an interactive Front/Back flip modal (`HeirloomCardModal`).
- **3-Layer Warcraft Theme Engine**: Independently combines **Faction Frame** (3 frames), **Sheet Heritage** (17 base/race themes + 7 subrace/heritage variants), and **Class Accent** (13 classes + `none`), paired with **WoW Stone** and **Parchment** surface modes—enforcing WCAG AA/AAA (`>= 4.5:1`) text contrast across all combinations.
- **Compendium & Homebrew Support**: Instant `Ctrl+K` / `Cmd+K` fuzzy search across spells, items, talents, races, classes, backgrounds, conditions, and companions, plus custom item/spell/feature creation.
- **Portable Backups**: One-click `Save Backup` and `Load Backup` (`.json`) in the top bar for saving or sharing full character rosters.

---

## Project Structure

```text
.
├── index.html                  # Root HTML launching point
├── package.json                # Dependencies, scripts, and GPL-3.0-only metadata
├── vite.config.ts              # Multi-file Vite & Tailwind CSS v4 configuration
├── vitest.config.ts            # Vitest test configuration
├── LICENSE                     # GNU General Public License v3.0 (GPL-3.0-only)
├── public/                     # Static favicon & synced UI images/fonts (public/images/)
├── scripts/                    # Data validation, image sync, Vite build, and E2E verification
├── .github/workflows/          # GitHub Actions: validate, test, build & deploy to GitHub Pages
└── src/
    ├── main.tsx                # React root bootstrap
    ├── App.tsx                 # Top-level view shell, global shortcuts, wizards & drawers
    ├── pages/                  # Page-level views
    │   ├── ProfileHubPage.tsx  # Character roster, starter templates & backup hub
    │   ├── ThemeGalleryPage.tsx# 3-layer theme preview gallery
    │   └── sheet/              # 4-page character sheet shell & page views
    │       ├── CharacterSheetPage.tsx
    │       ├── SheetPageCore.tsx
    │       ├── SheetPageGear.tsx
    │       ├── SheetPagePowers.tsx
    │       └── SheetPageBio.tsx
    ├── components/             # Reusable UI components
    │   ├── compendium/         # Compendium modal, rule tooltips & inspector drawer
    │   ├── homebrew/           # Custom item/power modals & Heirloom flip card
    │   ├── layout/             # Top bar & 3-row ThemePicker
    │   ├── shared/             # Error boundary & sheet utilities
    │   ├── sheet/              # Sheet header, core columns, ornaments, modals & popovers
    │   └── wizard/             # Character creation & level-up wizards
    ├── styles/                 # Modular CSS imported by src/styles/index.css
    │   ├── index.css           # Master stylesheet entry point
    │   ├── fonts.css           # Warcraft @font-face rules & typography helpers
    │   ├── theme-map.css       # Tailwind v4 @theme inline token mappings
    │   ├── base.css            # Base body, scrollbar, select & pulse animations
    │   ├── surfaces.css        # Desk vignette, Stone/Parchment & 9-slice frames
    │   ├── wow-controls.css    # WoW buttons, tabs, bars, plaques & money frames
    │   ├── sheet-layout.css    # Container-query responsive grids & ornaments
    │   └── print.css           # Print stylesheet overrides
    ├── themes/                 # Semantic tokens (tokens.css), theme registry & asset resolver
    ├── data/                   # 10 validated handbook JSON datasets
    ├── engine/                 # Pure TypeScript rules/math engine & Vitest unit suites
    ├── store/                  # Zustand state stores (profiles, themes, inspector, homebrew, UI scale)
    ├── services/               # Local storage, backup export/import, validation & image compression
    └── types/                  # Shared TypeScript interfaces & types
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+ and **npm**
- *(Windows PowerShell users)*: Replace `npm` with `npm.cmd` if PowerShell blocks `.ps1` shims.

### Installation

```bash
npm install
```

---

## Development, Building & Usage

### Develop

Start the Vite development server with hot module replacement (HMR) on `http://localhost:5173`:

```bash
npm run dev
```

### Compile (Production Build)

Sync local artwork into `public/images/` and compile the modular multi-file production bundle into `dist/`:

```bash
npm run build
```

This outputs `dist/index.html`, code-split JS/CSS bundles in `dist/assets/`, `dist/favicon.png`, and static media in `dist/images/`.

### Preview / Run the Compiled App

Serve the compiled `dist/` directory locally via Vite's preview server (or deploy `dist/` to any static web host):

```bash
npm run preview
```

### Validate, Typecheck, Test & Verify

```bash
npm run data:validate   # Validate all 10 handbook JSON datasets in src/data/
npm run typecheck       # Run TypeScript compiler checks (tsc --noEmit)
npm test                # Run all Vitest unit, rules, Heirloom & WCAG contrast suites
npm run verify:build    # Serve dist/ over local HTTP and run headless Chromium E2E checks
```

### Using the Sheet

1. **Create or Load a Hero**: Use **New Hero** in the top bar (or Profile Hub) to step through the creation wizard, load a starter profile, or import a saved `.json` file via **Load Backup**.
2. **Navigate Sheet Pages**: Switch between `PAGE 1: CORE`, `PAGE 2: GEAR`, `PAGE 3: POWERS`, `PAGE 4: BIO`, or `ALL PAGES` from the top bar.
3. **Customize Theme & Surface**: Open **Tools** or the **Theme Gallery** to toggle between **WoW Stone** and **Parchment** surfaces or override Faction Frame, Sheet Heritage, and Class Accent layers.
4. **Search Rules & Print**: Press `Ctrl+K` (`Cmd+K`) anytime to search the Compendium, and `Ctrl+P` (`Cmd+P`) to print your character sheet.
5. **Back Up Your Roster**: Click **Save Backup** in the top bar to export your profiles and custom homebrew to a `.json` file.

---

## Scripts & Data Pipeline

The `scripts/` folder holds Node.js (ESM) tooling. Some scripts are wired into the app's day-to-day workflow; the rest make up a one-off **data pipeline** that turns the *Champions of Azeroth* handbooks (PDF/DOCX) into the JSON datasets in `src/data/`.

> **You don't need the handbooks to develop, build, or run the sheet.** The generated `src/data/*.json` files are committed and are the canonical game data. Run the pipeline only when you want to regenerate those datasets from the source books.

### Overview

| Script | npm command | Purpose |
| --- | --- | --- |
| `sync_images.mjs` | `npm run sync:images` | Copies new or changed files from the root `images/` folder into `public/images/` (incremental: compares size and modification time). |
| `build.mjs` | `npm run build` | Runs `sync_images.mjs`, then `vite build`, then checks that `dist/` contains `index.html`, `favicon.png`, `images/`, and at least one JS and CSS bundle. |
| `validate_data.mjs` | `npm run data:validate` | Checks the 10 datasets in `src/data/`: required `id`/`name` fields, duplicate IDs, and cross-references (for example, spells pointing to classes that exist). Exits non-zero on any error. |
| `verify_build.mjs` | `npm run verify:build` | Serves `dist/` over a local HTTP server and drives headless Chrome/Edge to test rendering, fonts, contrast, the Heirloom flip card, rests, and backup round-trips. Prints `VERIFY_BUILD_PASSED` on success. |
| `extract_pdfs.mjs` | `node scripts/extract_pdfs.mjs` | **Pipeline step 1.** Converts every PDF/DOCX in `handbooks/` into Markdown in `extracted/` (text, headings, tables, and form fields). |
| `extract_all_data.mjs` + `extract/*.mjs` | `npm run data:extract` | **Pipeline step 2.** Parses the Markdown in `extracted/` and writes `src/data/*.json`. |
| `build_index.mjs` | `node scripts/build_index.mjs` | Optional. Generates `HANDBOOK_INDEX.md` at the repo root: a catalogue of the extracted books (edition, pages, tables, section outline) and the local image assets. |

### Regenerating the Game Data from the Handbooks

The pipeline runs in two stages:

```text
handbooks/*.pdf|*.docx  ──extract_pdfs.mjs──▶  extracted/*.md  ──extract_all_data.mjs──▶  src/data/*.json
```

`handbooks/` and `extracted/` are listed in `.gitignore`. The books are not distributed with this repository, so you need your own copies.

**1. Install the extractor's dependency.** `scripts/` has its own `package.json`, which adds [`pdfjs-dist`](https://www.npmjs.com/package/pdfjs-dist) for PDF parsing:

```bash
npm install --prefix scripts
```

**2. Put the source books in `handbooks/`** at the repository root (subfolders are fine; every `.pdf` and `.docx` is picked up). The data extractors look for the Markdown output by **file name**, so the books must keep these names:

| Expected file in `handbooks/` | Used for |
| --- | --- |
| `Champions of Azeroth.pdf` | Core v1.0 races, classes, spells, items, conditions |
| `Champions of Azeroth - Adventurer_s Guide.pdf` | v1.9 (5.5e) races, backgrounds, spells |
| `CoA_ Medivh_s Codex of Champions.pdf` | v2.0 (5.5e) classes, spells, items, conditions |
| `Champions of Northrend.pdf` | Northrend races, classes, spells, diseases |
| `Champions of Outland.pdf` | Outland races, classes, weapons |
| `Champions of Pandaria.pdf` | Pandaria races and classes |
| `Champions of the Clans.pdf` | Orc clan options |
| `Preview - CoA_ Thrall_s Tome of Talents.pdf` | Talents |

Other books in the folder are converted to Markdown too, which helps with browsing, but nothing reads them into the datasets. If `5E_CharacterSheet_Fillable.pdf` is at the repo root, it is converted as well, as a field reference.

**3. Convert the books to Markdown:**

```bash
node scripts/extract_pdfs.mjs
```

Each book becomes `extracted/<Book Name>.md`, with a metadata header, `## Page N` sections, Markdown tables, and form-field listings.

**4. Generate the JSON datasets:**

```bash
npm run data:extract
```

This writes `languages`, `races`, `classes`, `progression`, `talents`, `spells`, `items`, `backgrounds`, `conditions`, and `companions` (`.json`) into `src/data/` and prints how many entries each one has.

**5. Validate and test:**

```bash
npm run data:validate
npm test
```

> **⚠️ Caveats**
> - **Step 4 overwrites `src/data/*.json`.** Any manual corrections made directly to those files will be lost. Commit first, then compare with `git diff src/data` afterwards.
> - **The extractors are tied to specific book versions.** The modules in `scripts/extract/` read content by **fixed line ranges** in each extracted Markdown file (for example, `readLineRange('Champions of Azeroth.md', 3568, 3583)`). A different revision of a book, or a change to `extract_pdfs.mjs`, will shift those lines and silently produce wrong or empty entries. If you update a book, re-check the line ranges in the matching `extract_*.mjs` module and review the resulting diff carefully.
> - Most dataset entries (all except `progression.json`) have a `source: { book, line, edition }` field pointing back to the Markdown line it came from, which makes it easier to trace and fix extraction issues.

### Running `verify:build` on Linux/macOS

`verify_build.mjs` searches only standard Windows install paths for Chrome or Edge. On other platforms, set `HOA_BROWSER_PATH` to a Chromium-based browser:

```bash
npm run build
HOA_BROWSER_PATH="$(command -v chromium || command -v google-chrome)" npm run verify:build
```

---

## Deployment (GitHub Pages)

The site is built and published by the GitHub Actions workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml):

- **Push to `main`** (or a manual run from the **Actions** tab): runs `data:validate`, `typecheck`, `test`, and `build`, then deploys `dist/` to GitHub Pages.
- **Pull requests to `main`**: run the same checks and build, but don't deploy.

The site is served at `https://<user>.github.io/coa-character-sheet/`. Vite is configured with `base: './'`, so every asset URL in the build is relative and the app works under that sub-path without further configuration.

**One-time setup:** in the GitHub repository, open **Settings → Pages** and set **Source** to **GitHub Actions**.

---

## Acknowledgements

- **Champions of Azeroth (CoA)**: All homebrew classes, races, subraces, spells, talents, items, and 5e Warcraft rules in this sheet are based on the *Champions of Azeroth* / *Medivh's Codex of Champions* homebrew expansion:
  - [Medivh's Codex of Champions — A Homebrew Expansion (Reddit r/UnearthedArcana)](https://www.reddit.com/r/UnearthedArcana/comments/1y29uwt/medivhs_codex_of_champions_a_homebrew_expansion/)
- **World of Warcraft / Blizzard Entertainment**: World of Warcraft lore, UI aesthetics, crests, and setting names belong to Blizzard Entertainment. This is an unofficial, non-commercial fan tool built for tabletop RPG play.

---

## License

This project is licensed under the **GNU General Public License, version 3 (`GPL-3.0-only`)**. See the [LICENSE](./LICENSE) file for the full license text.
