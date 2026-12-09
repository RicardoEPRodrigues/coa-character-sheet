# AGENTS.md — Heroes of Azeroth (5e) Character Sheet (`v1.1.0` Modular Web App)

Modular, offline-capable character builder and interactive sheet for *Champions of Azeroth* (5e) built with React 19, TypeScript, Zustand, Tailwind CSS v4, and Vite, with `index.html` at the project root as the launching point. All Electron / `.exe` and single-file IIFE HTML monolith code has been retired. Licensed under `GPL-3.0-only` (`LICENSE`).

## Folder Map
- `index.html` — Root HTML launching point for development and Vite production builds.
- `README.md` & `LICENSE` — Project overview, dev/build/usage documentation, CoA acknowledgements, and verbatim GNU GPL v3 (`GPL-3.0-only`) license.
- `handbooks/` & `extracted/` — Local, gitignored source materials at the repo root: CoA handbook PDF/DOCX files (`handbooks/`) and their Markdown conversions (`extracted/*.md`) produced by `scripts/extract_pdfs.mjs` and consumed by `scripts/extract/*.mjs` (`npm.cmd run data:extract`). Not committed; see README "Scripts & Data Pipeline". Raw WoW UI assets (`wow-raw/`, `wow-converted/`) are likewise local-only and gitignored.
- `public/images/` & `public/favicon.png` — Local Blizzard UI assets (race/class/faction crests, spec icons, ally symbols) served statically from `./images/`. Some legacy textures and `.ttf` fonts remain on disk but are no longer referenced by the UI. Fonts (Cinzel + Inter) are bundled from `@fontsource` npm packages, imported in `src/main.tsx`.
- `src/data/*.json` — 10 statically bundled, validated handbook datasets (`races`, `classes`, `progression`, `talents`, `spells`, `items`, `backgrounds`, `conditions`, `companions`, `languages`).
- `src/engine/` — Pure TypeScript rules & math engine (`computeCharacter.ts`, `attacksAndSpells.ts`, `modifiers.ts`, `resourcesAndRest.ts`, `levelUp.ts`, etc.) + Vitest suite in `src/engine/__tests__/`.
- `src/pages/` — Top-level page views (`ProfileHubPage.tsx` = main menu, and `src/pages/sheet/` containing `CharacterSheetPage.tsx`, `SheetPageCore.tsx`, `SheetPageGear.tsx`, `SheetPagePowers.tsx`, `SheetPageBio.tsx`).
- `src/components/` — Reusable UI components (`compendium/`, `homebrew/`, `layout/`, `shared/`, `sheet/`, `wizard/`).
- `src/styles/` — Modular stylesheets (`index.css`, `fonts.css`, `theme-map.css`, `base.css`, `surfaces.css`, `wow-controls.css`, `sheet-layout.css`, `print.css`).
- `src/themes/`, `src/store/`, `src/services/`, `src/types/` — Design tokens (`tokens.css`), `themeRegistry.ts` (faction + race nameplate swatches), `assetResolver.ts`, Zustand stores, `imageUtils.ts`, `backupStorage.ts`, `importValidation.ts`, and `localStorageUtils.ts`.
- `.github/workflows/deploy-pages.yml` — GitHub Actions CI: runs `data:validate`, `typecheck`, `test` and `build` on pushes and PRs to `main`, and deploys `dist/` to GitHub Pages on `main`. Keep asset URLs relative (`base: './'`) so the site works under the `/coa-character-sheet/` sub-path.
- `scripts/` — Data validation (`validate_data.mjs`), asset sync (`sync_images.mjs`), modular Vite build (`build.mjs`), and local HTTP headless Chromium verifier (`verify_build.mjs`).

## Current Architecture (`v1.1.0`)
- **Modular Multi-File Vite Build**: `npm.cmd run build` syncs assets and outputs a standard multi-file static web app to `dist/` (`dist/index.html`, code-split `dist/assets/*.js` and `dist/assets/*.css`, `dist/images/`, and `dist/favicon.png`).
- **4-Page Sheet Layout**: `Core`, `Gear`, `Powers`, `Bio`, plus `All pages` (`src/pages/sheet/CharacterSheetPage.tsx`). The sheet top bar holds page tabs, Compendium, an icon-only Theme button and a ☰ menu (Export hero, Print sheet, Revert last level, zoom). Level up sits beside the level in the Core nameplate. Gear shows equipped items in a 3-column grid.
- **WoW `Heirloom` System**: First-class `heirloom` rarity (`#00CCFF` sky-blue accents), circular Spirit Points (`SP`) tracking, evolving upgrades with independent Short/Long/Dawn Rest usage pips, auto-computed Weapon Mastery DC (`8 + ability mod + PB`), fixed or hero-scaled granted spell Attack/Save DC, custom compressed artwork, and interactive Front/Back **Heirloom Card** flip modal (`HeirloomCardModal.tsx`).
- **Theme System** (`useThemeStore`, attributes on `<html>`): `data-mode` = `light` | `dark` (the app-wide Light/Dark/System preference, stored in `localStorage` key `hoa-color-mode`), `data-faction` = `neutral` | `alliance` | `horde` (overall palette, per hero, auto or manual), and `data-theme` = `base-simple` | `race-*` | `variant-*` (race colours, used **only** by the nameplate: `.nameplate`, `bg-race-banner`, `border-race-trim`, `bg-race-jewel`). `@media print` in `tokens.css` forces a white page and black text. Legacy utility names (`bg-chrome`, `text-ink`, `bg-banner`, `faction-trim`…) are aliases in `theme-map.css` onto the core tokens (`bg`, `surface`, `surface-2`, `border`, `text`, `text-muted`, `accent`, `on-accent`, `accent-soft`, `accent-text`). Component CSS lives in `@layer components` so Tailwind utilities override it. Class accents, stone/parchment surfaces and the Theme Gallery were retired in the redesign; old `themePreference.classAccent*` fields are still accepted and ignored. Every faction × mode combination is contrast-tested (WCAG AA) in `src/themes/__tests__/themeRegistry.test.ts`.
- **Persistence & Portable Backups**: Resilient `localStorage` with automatic `SecurityError` in-memory fallback (`localStorageUtils.ts`), `Import hero` / `Import bundle` / `Export bundle` on the main menu and `Export hero` in the sheet ☰ menu (`.json`), a Homebrew dropdown (import / export / manage) on the main menu, portrait/weapon image compression (`imageUtils.ts`), and `CP`/`SP`/`GP` coinage only.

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
- `npm.cmd run verify:build` — Serve `dist/` over local HTTP and verify headless Chromium rendering, Cinzel/Inter fonts, light-mode contrast, Heirloom flip card, rests & bundle export/import round-trip (`VERIFY_BUILD_PASSED`). On Linux/macOS set `HOA_BROWSER_PATH` if Chrome is not in `/usr/bin`.
