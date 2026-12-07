

# Project: Heroes of Azeroth — Interactive Character Sheet & Builder (Desktop App)

## 1. Mission & Context
Build a standalone, offline-first desktop application for creating, managing, and playing characters in the **Heroes of Azeroth** homebrew TTRPG campaign.

- **Source of Truth (Rules):** Read all handbook files located in this project folder. Every race, faction, class, specialization/talent tree, spell, item, condition, and math formula MUST be derived strictly from these handbooks—never invent rules or fall back to generic D&D 5e defaults when the handbooks define something different.
- **Visual/Structural Baseline:** Use the attached blank character sheet PDF as the structural reference for every stat, field, resource box, and section required on a character sheet. Translate it into a modern, responsive, fully interactive desktop interface rather than a cramped static form.

---

## 2. Recommended Tech Stack
Use **Electron + React + TypeScript + Vite + Tailwind CSS** (with Zustand for state management and local JSON/SQLite storage in the user's app data directory) so the app packages cleanly into a standalone desktop executable with zero cloud dependencies.
*(If you see a stronger local desktop architecture during planning, propose it in the Plan Artifact before scaffolding.)*

---

## 3. Core Functional Requirements

### A. Full Character Builder & Auto-Math Engine
- Guided step-by-step character creation wizard driven directly by parsed handbook data:
  1. Faction & Race selection (applies racial stat bonuses, traits, languages, speeds, and sizes automatically).
  2. Class, Subclass/Specialization, and Talent selection (populates proficiencies, starting resources, abilities, and feature choices).
  3. Ability scores / core attributes (supports methods defined in the handbooks, with live recalculation).
  4. Background, skills, starting equipment, and spells/abilities.
- **Reactive Auto-Math:** Changing any base stat, level, equipped item, buff, or active condition automatically recalculates all modifiers, Armor/Defense, saving throws, skill bonuses, attack/spell DCs, and derived values—while still allowing manual override pins (with a visual indicator showing an override is active).

### B. Interactive Play Sheet & Live Trackers
- **HP & Vitality Tracker:** Quick +/- buttons, custom damage/heal input, temporary HP, and death/dying state tracking per handbook rules.
- **Dynamic Class Resources:** Interactive trackers for Mana, Rage, Energy, Focus, Runes, Spell Slots, or any custom resource pool defined in the handbooks—automatically configured based on the character's class.
- **Conditions & Status Effects:** Toggleable condition badges (from the handbooks) that display their mechanical reminders and apply automatic stat penalties/modifiers where applicable.
- **Rest / Reset Controls:** One-click Short Rest / Long Rest (or campaign-equivalent recovery actions) that reset the appropriate resources and abilities.

### C. Searchable Handbook Tooltips & Compendium
- **Inline Rich Tooltips:** Hovering or clicking any spell, racial trait, class feature, talent, item, or condition on the sheet opens a clean tooltip or slide-over inspector showing the exact handbook description, costs, range, and mechanics.
- **Global Quick-Search (`Ctrl+K` / `Cmd+K`):** Instant fuzzy search across all extracted handbook spells, abilities, talents, items, rules, and conditions, with one-click "Add to Character" actions where appropriate.

### D. Guided Level-Up Progression Wizard
- Clicking **Level Up** launches a structured wizard that reads the character's class and race progression tables from the handbooks.
- Walks the player through HP gain (roll or average), new class features, talent/specialization choices, spell/ability unlocks, and stat/feat increases.
- Shows a clear "Before vs. After" summary diff before committing changes, and supports undoing/stepping down a level if needed.

### E. Multi-Character Roster & Local Persistence
- Auto-save every edit locally with zero save-button friction.
- Character launcher/sidebar to create, duplicate, switch, and delete characters, plus JSON export/import for backups or sharing with the GM.

---

## 4. Customizable Theme Engine (Factions & Races)
Build a token-driven CSS variable theme architecture (`data-theme`) with zero hardcoded colors in components:

1. **Theme Library:**
   - **Base Simple:** Clean, minimalist, high-contrast neutral UI for distraction-free play.
   - **Faction Themes:** Dedicated **Horde** and **Alliance** themes.
   - **Race Themes:** One distinct theme for **every playable race** listed in the handbooks.
2. **Rich Visual Identity per Theme:**
   - Curated color palette (backgrounds, elevated cards, borders, primary/accent colors, readable text contrast meeting WCAG AA).
   - Custom inline SVG emblems, faction crests, race symbols, subtle header watermarks, and themed iconography (generate clean local SVG assets—do not rely on external image URLs that can break offline).
   - Subtle stylistic accents (border trim, typography pairing, resource bar styling).
3. **Smart Auto-Selection + Free User Override:**
   - When creating a character or selecting a Race/Faction, the app automatically applies the corresponding theme.
   - Provide a persistent **Theme Picker** in the top bar letting the user switch to *any* theme at any time (Base, Horde, Alliance, or any Race) regardless of their character's actual race/faction. Include an **"Auto-match character" vs. "Manual lock"** toggle so manual choices are respected across sessions.

---

## 5. Phased Execution Workflow (CRITICAL)
Do NOT try to generate the entire app in one pass. Work strictly in phases and pause for my approval after Phase 1:

### Phase 1: Workspace Audit, Data Schema & Implementation Plan (STOP & REVIEW)
1. Inspect all handbook files in the workspace and the attached blank character sheet PDF.
2. Output a clear **Plan Artifact** containing:
   - Inventory of handbooks found and every playable Faction, Race, Class, and core mechanic discovered.
   - Field-by-field mapping from the blank character sheet PDF to interactive UI components.
   - Proposed folder structure (keep rules math, handbook JSON data, theme tokens, and UI components cleanly separated).
   - Any ambiguities or missing details in the handbooks you need me to clarify.
3. Wait for my approval before writing code.

### Phase 2: Handbook Data Extraction & Pure Rules Engine
- Extract handbook content into structured, validated JSON/TypeScript datasets (`src/data/races.json`, `classes.json`, `talents.json`, `spells.json`, `items.json`, `conditions.json`, `progression.json`).
- Build the pure TypeScript calculation engine (`src/engine/`) with unit tests verifying stat math, modifiers, racial bonuses, and level-up calculations against the handbooks.

### Phase 3: Desktop App Shell & Theme Engine
- Scaffold the Electron + React + Vite + Tailwind app.
- Implement the full Theme Engine (Base, Horde, Alliance, and all Race themes with custom SVG crests/icons, auto-select logic, and manual override picker).

### Phase 4: Character Builder, Interactive Sheet & Live Trackers
- Build the Character Creation Wizard, Main Interactive Sheet (mapped to the PDF sections), Live HP/Resource/Condition trackers, and Local Storage + JSON Import/Export.

### Phase 5: Compendium Search, Tooltips & Guided Level-Up
- Implement rich inline tooltips, `Ctrl+K` / `Cmd+K` Handbook Search, and the Guided Level-Up Wizard.

### Phase 6: Verification & Packaging
- Launch the app, test creating a full character from Level 1 to Level 5 across at least two different races/factions, verify theme auto-switching and manual override, verify auto-math calculations, and provide build commands to package the standalone desktop installer.
