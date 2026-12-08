# AGENTS.md — Heroes of Azeroth (5e) Character Sheet (`v1.1.0` Modular Web App)

Modular, offline-capable character builder and interactive sheet for *Champions of Azeroth* (5e) built with React 19, TypeScript, Zustand, Tailwind CSS v4, and Vite, with `index.html` at the project root as the launching point. All Electron / `.exe` and single-file IIFE HTML monolith code has been retired. Licensed under `GPL-3.0-only` (`LICENSE`).

## Folder Map
- `index.html` — Root HTML launching point for development and Vite production builds.
- `README.md` & `LICENSE` — Project overview, dev/build/usage documentation, CoA acknowledgements, and verbatim GNU GPL v3 (`GPL-3.0-only`) license.
- `handbooks/` & `extracted/` — Local, gitignored source materials at the repo root: CoA handbook PDF/DOCX files (`handbooks/`) and their Markdown conversions (`extracted/*.md`) produced by `scripts/extract_pdfs.mjs` and consumed by `scripts/extract/*.mjs` (`npm.cmd run data:extract`). Not committed; see README "Scripts & Data Pipeline". Raw WoW UI assets (`wow-raw/`, `wow-converted/`) are likewise local-only and gitignored.
- `public/images/` & `public/favicon.png` — 260+ local Blizzard UI assets (crests, 9-slice frames, stone/parchment textures) and 3 custom `.ttf` Warcraft fonts (`font-parchment.ttf`, `font-titles.ttf`, `fonte-titless-bold_and_italic.ttf`) served statically from `./images/`.
- `src/data/*.json` — 10 statically bundled, validated handbook datasets (`races`, `classes`, `progression`, `talents`, `spells`, `items`, `backgrounds`, `conditions`, `companions`, `languages`).
- `src/engine/` — Pure TypeScript rules & math engine (`computeCharacter.ts`, `attacksAndSpells.ts`, `modifiers.ts`, `resourcesAndRest.ts`, `levelUp.ts`, etc.) + Vitest suite in `src/engine/__tests__/`.
- `src/pages/` — Top-level page views (`ProfileHubPage.tsx`, `ThemeGalleryPage.tsx`, and `src/pages/sheet/` containing `CharacterSheetPage.tsx`, `SheetPageCore.tsx`, `SheetPageGear.tsx`, `SheetPagePowers.tsx`, `SheetPageBio.tsx`).
- `src/components/` — Reusable UI components (`compendium/`, `homebrew/`, `layout/`, `shared/`, `sheet/`, `wizard/`).
- `src/styles/` — Modular stylesheets (`index.css`, `fonts.css`, `theme-map.css`, `base.css`, `surfaces.css`, `wow-controls.css`, `sheet-layout.css`, `print.css`).
- `src/themes/`, `src/store/`, `src/services/`, `src/types/` — Semantic tokens (`tokens.css`), 3-layer `themeRegistry.ts`, `assetResolver.ts`, Zustand stores, `imageUtils.ts`, `backupStorage.ts`, `importValidation.ts`, and `localStorageUtils.ts`.
- `.github/workflows/deploy-pages.yml` — GitHub Actions CI: runs `data:validate`, `typecheck`, `test` and `build` on pushes and PRs to `main`, and deploys `dist/` to GitHub Pages on `main`. Keep asset URLs relative (`base: './'`) so the site works under the `/coa-character-sheet/` sub-path.
- `scripts/` — Data validation (`validate_data.mjs`), asset sync (`sync_images.mjs`), modular Vite build (`build.mjs`), and local HTTP headless Chromium verifier (`verify_build.mjs`).

## Current Architecture (`v1.1.0`)
- **Modular Multi-File Vite Build**: `npm.cmd run build` syncs assets and outputs a standard multi-file static web app to `dist/` (`dist/index.html`, code-split `dist/assets/*.js` and `dist/assets/*.css`, `dist/images/`, and `dist/favicon.png`).
- **4-Page Sheet Layout**: `PAGE 1: CORE`, `PAGE 2: GEAR`, `PAGE 3: POWERS`, `PAGE 4: BIO`, plus `ALL PAGES` (`src/pages/sheet/CharacterSheetPage.tsx`).
- **WoW `Heirloom` System**: First-class `heirloom` rarity (`#00CCFF` sky-blue accents), circular Spirit Points (`SP`) tracking, evolving upgrades with independent Short/Long/Dawn Rest usage pips, auto-computed Weapon Mastery DC (`8 + ability mod + PB`), fixed or hero-scaled granted spell Attack/Save DC, custom compressed artwork, and interactive Front/Back **Heirloom Card** flip modal (`HeirloomCardModal.tsx`).
- **3-Layer Warcraft Theme & Contrast System**: `WoW Stone` + `Parchment` surface modes paired with `data-faction` (3 frames), `data-theme` (17 base/race themes + 7 variants), and `data-class-accent` (13 class accents + `none`). All `.wow-btn-*`, `:disabled`, and `bg-banner` selected cards enforce WCAG AA/AAA (`>= 4.5:1`) contrast.
- **Persistence & Portable Backups**: Resilient `localStorage` with automatic `SecurityError` in-memory fallback (`localStorageUtils.ts`), direct `Save Backup` / `Load Backup` (`.json`) buttons in `TopBar`, portrait/weapon image compression (`imageUtils.ts`), and `CP`/`SP`/`GP` coinage only.

## Hard Rules for Agents
1. **NEVER read `handbooks/` or `extracted/`** (`extracted/*.md`) unless explicitly instructed by the user. All canonical game data lives in `src/data/*.json`.
2. **100% Profile Backward Compatibility**: Never break existing `v1.0.0` character JSON exports. New `CharacterState` or `CustomItemEntry` fields must be optional or safely normalized (`src/services/importValidation.ts` & `src/services/profileStorage.ts`).
3. **Zero Hardcoded Theme Colors Outside `tokens.css`**: Define palette variables exclusively in `src/themes/tokens.css` (mirrored only in `src/themes/themeRegistry.ts` swatch metadata) and consume semantic classes (`bg-banner`, `text-banner-muted`, `border-rarity-heirloom-border`, etc.).
4. **Preserve Directory Structure**: Do not move or reorganize existing files across `src/`, `scripts/`, or `public/` unless explicitly asked.
5. **Regular Git Commit & Push Reminders**: Whenever you finish making changes to the project, remind the user to commit and push their changes to GitHub (`origin/main`).
6. **Always `git pull` Before Making Changes**: Before making any edits to the project, always run `git pull` (using `& 'C:\Program Files\Git\cmd\git.exe' pull` if `git` is not on `PATH`) to sync the latest changes from `origin/main`.

## Verification & Build Commands
Run on Windows PowerShell via `npm.cmd`:
- `npm.cmd run data:validate` — Validate all 10 JSON datasets in `src/data/` (0 errors).
- `npm.cmd run typecheck` — Type-check TypeScript (`tsc --noEmit`).
- `npm.cmd test` — Run Vitest unit, contrast, Heirloom & rules certification suites.
- `npm.cmd run dev` — Start Vite dev server at `http://localhost:5173`.
- `npm.cmd run build` — Sync assets and build modular `dist/` web output (`dist/index.html`, `dist/assets/`, `dist/images/`).
- `npm.cmd run preview` — Serve the compiled `dist/` build locally via `vite preview`.
- `npm.cmd run verify:build` — Serve `dist/` over local HTTP and verify headless Chromium rendering, fonts, contrast, Heirloom flip card, rests & backup round-trip (`VERIFY_BUILD_PASSED`).
