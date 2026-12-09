import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { RACES_DATA } from '../../engine/index.js';
import { makeBaseCharacter } from '../../engine/__tests__/testHelpers.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useThemeStore } from '../../store/useThemeStore.js';
import {
  ALLY_SYMBOL_GALLERY,
  CLASS_CREST_PATHS,
  CLASS_ICON_64_PATHS,
  FACTION_CREST_PATHS,
  RACE_CREST_PATHS,
  SPEC_ICON_PATHS,
  SUBRACE_CREST_PATHS,
  WOW_UI_ASSET_PATHS,
} from '../assetResolver.js';
import {
  FACTION_FRAME_REGISTRY,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
  getFactionFrameMeta,
  getParentThemeId,
  getThemeMeta,
  getVariantsForParentTheme,
  THEME_REGISTRY,
  THEME_VARIANT_REGISTRY,
} from '../themeRegistry.js';

const TOKENS_CSS = fs.readFileSync(path.resolve(process.cwd(), 'src', 'themes', 'tokens.css'), 'utf8');

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [parseInt(full.slice(0, 2), 16), parseInt(full.slice(2, 4), 16), parseInt(full.slice(4, 6), 16)];
}

function relLuminance([r, g, b]: [number, number, number]): number {
  const conv = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * conv(r) + 0.7152 * conv(g) + 0.0722 * conv(b);
}

function contrastRatio(hex1: string, hex2: string): number {
  const l1 = relLuminance(hexToRgb(hex1));
  const l2 = relLuminance(hexToRgb(hex2));
  const [bright, dark] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (bright + 0.05) / (dark + 0.05);
}

/** Splits tokens.css into top-level rules and the body of the @media print block. */
function splitPrint(css: string): { screen: string; print: string } {
  const clean = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const idx = clean.indexOf('@media print');
  if (idx < 0) return { screen: clean, print: '' };
  const open = clean.indexOf('{', idx);
  let depth = 0;
  let end = open;
  for (let i = open; i < clean.length; i++) {
    if (clean[i] === '{') depth++;
    if (clean[i] === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  return { screen: clean.slice(0, idx) + clean.slice(end + 1), print: clean.slice(open + 1, end) };
}

/** Resolves custom properties for an element matching every selector in `matches`, in source order. */
function resolveVars(css: string, matches: (selector: string) => boolean): Record<string, string> {
  const vars: Record<string, string> = {};
  const ruleRx = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = ruleRx.exec(css)) !== null) {
    const selectors = m[1].split(',').map((s) => s.trim()).filter(Boolean);
    if (!selectors.some(matches)) continue;
    const varRx = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
    let vm: RegExpExecArray | null;
    while ((vm = varRx.exec(m[2])) !== null) vars[vm[1]] = vm[2].trim();
  }
  return vars;
}

const { screen: SCREEN_CSS, print: PRINT_CSS } = splitPrint(TOKENS_CSS);

function appVars(faction: string, mode: 'light' | 'dark'): Record<string, string> {
  // Order of rules in tokens.css: :root → [data-mode='light'] → [data-faction][data-mode]; specificity matches source order.
  return resolveVars(SCREEN_CSS, (sel) => {
    if (sel === ':root') return true;
    if (sel === `[data-mode='${mode}']`) return true;
    if (sel === `[data-faction='${faction}'][data-mode='${mode}']`) return true;
    return false;
  });
}

function raceVars(themeId: string): Record<string, string> {
  return resolveVars(SCREEN_CSS, (sel) => sel === '[data-theme]' || sel === `[data-theme='${themeId}']`);
}

const FACTIONS = ['neutral', 'alliance', 'horde'] as const;
const MODES = ['light', 'dark'] as const;

afterEach(() => {
  useThemeStore.getState().syncFromCharacter(null);
  useProfileStore.setState({ activeCharacter: null, activeProfileId: null });
});

describe('Theme system: colour mode × faction, race nameplate', () => {
  it('keeps 3 factions, 17 nameplate themes and 7 variants in sync with races.json', () => {
    expect(FACTION_FRAME_REGISTRY.map((f) => f.id)).toEqual(['alliance', 'horde', 'neutral']);
    expect(getFactionFrameMeta('unknown').id).toBe('neutral');

    const ids = new Set(THEME_REGISTRY.map((t) => t.id));
    expect(ids.has('base-simple')).toBe(true);
    for (const race of RACES_DATA.races) {
      expect(ids.has(`race-${race.id}`)).toBe(true);
      expect(getAutoThemeForCharacter({ raceId: race.id, faction: race.defaultFaction })).toBe(`race-${race.id}`);
    }
    expect(THEME_REGISTRY.length).toBe(17);
    expect(THEME_VARIANT_REGISTRY.length).toBe(7);

    const allSubraceIds = new Set(RACES_DATA.races.flatMap((r) => r.subraces.map((s) => s.id)));
    const allHeritageIds = new Set(RACES_DATA.specialHeritages.map((h) => h.id));
    for (const v of THEME_VARIANT_REGISTRY) {
      expect(ids.has(v.parentThemeId)).toBe(true);
      expect(getParentThemeId(v.id)).toBe(v.parentThemeId);
      for (const sId of v.subraceIds) expect(allSubraceIds.has(sId), sId).toBe(true);
      for (const hId of v.specialHeritageIds) expect(allHeritageIds.has(hId), hId).toBe(true);
    }
    expect(getVariantsForParentTheme('race-blood_elf').map((v) => v.id)).toEqual(['variant-void_elf', 'variant-high_elf']);
    expect(getThemeMeta('variant-dark_iron_dwarf').parentThemeId).toBe('race-dwarf');
  });

  it('auto-resolves faction and nameplate (heritage → subrace → race → base)', () => {
    expect(getAutoFactionFrameForCharacter({ faction: 'alliance' })).toBe('alliance');
    expect(getAutoFactionFrameForCharacter({ faction: 'horde' })).toBe('horde');
    expect(getAutoFactionFrameForCharacter({ faction: 'neutral' })).toBe('neutral');

    // Layer 2: specialHeritage -> subrace -> race -> faction -> base-simple
    expect(
      getAutoThemeForCharacter({
        raceId: 'dwarf',
        subraceId: 'dark_iron_dwarf',
        specialHeritageId: 'voidwarped',
        faction: 'alliance',
      })
    ).toBe('variant-void_elf');
    expect(
      getAutoThemeForCharacter({
        raceId: 'draenei',
        subraceId: 'exodar_draenei',
        specialHeritageId: 'lightforged',
        faction: 'alliance',
      })
    ).toBe('variant-lightforged');

    expect(
      getAutoThemeForCharacter({ raceId: 'dwarf', subraceId: 'dark_iron_dwarf', faction: 'alliance' })
    ).toBe('variant-dark_iron_dwarf');
    expect(
      getAutoThemeForCharacter({ raceId: 'blood_elf', subraceId: 'nightborne_elf', faction: 'horde' })
    ).toBe('variant-nightborne');
    expect(
      getAutoThemeForCharacter({ raceId: 'troll', subraceId: 'zandalari_troll', faction: 'horde' })
    ).toBe('variant-zandalari_troll');

    // 2b. Faction-aware High Elf auto-resolution for Alliance Blood Elves (while Voidwarped still wins above)
    expect(
      getAutoThemeForCharacter({ raceId: 'blood_elf', subraceId: 'silvermoon_blood_elf', faction: 'alliance' })
    ).toBe('variant-high_elf');
    expect(
      getAutoThemeForCharacter({ raceId: 'blood_elf', subraceId: 'silvermoon_blood_elf', faction: 'horde' })
    ).toBe('race-blood_elf');
    expect(
      getAutoThemeForCharacter({
        raceId: 'blood_elf',
        subraceId: 'silvermoon_blood_elf',
        specialHeritageId: 'voidwarped',
        faction: 'alliance',
      })
    ).toBe('variant-void_elf');

    // Classic Orc clans resolve to base race-orc (Mag'har remains a manual variant under Orc)
    expect(
      getAutoThemeForCharacter({ raceId: 'orc', subraceId: 'warsong_orc', faction: 'horde' })
    ).toBe('race-orc');
    expect(
      getAutoThemeForCharacter({ raceId: 'orc', subraceId: 'frostwolf_orc', faction: 'horde' })
    ).toBe('race-orc');
    expect(
      getAutoThemeForCharacter({ raceId: 'orc', subraceId: 'blackrock_orc', faction: 'horde' })
    ).toBe('race-orc');
    expect(getVariantsForParentTheme('race-orc').map((v) => v.id)).toContain('variant-maghar_orc');

    expect(
      getAutoThemeForCharacter({ raceId: 'dwarf', subraceId: 'bronzebeard_dwarf', faction: 'alliance' })
    ).toBe('race-dwarf');
    expect(
      getAutoThemeForCharacter({ raceId: 'orc', subraceId: 'durotar_orc', faction: 'horde' })
    ).toBe('race-orc');
    expect(
      getAutoThemeForCharacter({ raceId: 'troll', subraceId: 'jungle_troll', faction: 'horde' })
    ).toBe('race-troll');

    expect(getAutoThemeForCharacter({ raceId: 'unknown_race', faction: 'horde' })).toBe('base-simple');
    expect(getAutoThemeForCharacter({ raceId: 'unknown_race', faction: 'alliance' })).toBe('base-simple');
    expect(getAutoThemeForCharacter({ raceId: 'unknown_race', faction: 'neutral' })).toBe('base-simple');

  });

  it('resolves every referenced local crest/icon path to an existing file in public/images/', () => {
    expect(RACE_CREST_PATHS.blood_elf).toBe('More icons/134px-Icon_of_Blood.png');
    expect(getThemeMeta('race-blood_elf').crestPath).toBe('More icons/134px-Icon_of_Blood.png');
    const publicImgDir = path.resolve(process.cwd(), 'public', 'images');
    const allMaps = [
      FACTION_CREST_PATHS,
      RACE_CREST_PATHS,
      SUBRACE_CREST_PATHS,
      CLASS_CREST_PATHS,
      CLASS_ICON_64_PATHS,
      SPEC_ICON_PATHS,
      WOW_UI_ASSET_PATHS,
    ];
    for (const map of allMaps) {
      for (const [key, relPath] of Object.entries(map)) {
        if (!relPath) continue;
        const full = path.join(publicImgDir, relPath);
        expect(fs.existsSync(full), `Missing local image for '${key}': ${full}`).toBe(true);
      }
    }
    for (const sym of ALLY_SYMBOL_GALLERY) {
      const full = path.join(publicImgDir, sym.relPath);
      expect(fs.existsSync(full), `Missing Ally symbol image for '${sym.id}': ${full}`).toBe(true);
    }

  });

  it('mirrors registry swatches exactly in tokens.css (race nameplates and faction palettes)', () => {
    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const vars = raceVars(theme.id);
      expect(vars['--race-banner']?.toLowerCase(), `${theme.id} banner`).toBe(theme.palette.banner.toLowerCase());
      expect(vars['--race-trim']?.toLowerCase(), `${theme.id} trim`).toBe(theme.palette.trim.toLowerCase());
      expect(vars['--race-jewel']?.toLowerCase(), `${theme.id} jewel`).toBe(theme.palette.jewel.toLowerCase());
    }
    for (const f of FACTION_FRAME_REGISTRY) {
      for (const mode of MODES) {
        const vars = appVars(f.id, mode);
        const sw = f.palette[mode];
        expect(vars['--bg']?.toLowerCase(), `${f.id}/${mode} bg`).toBe(sw.bg.toLowerCase());
        expect(vars['--surface']?.toLowerCase(), `${f.id}/${mode} surface`).toBe(sw.surface.toLowerCase());
        expect(vars['--accent']?.toLowerCase(), `${f.id}/${mode} accent`).toBe(sw.accent.toLowerCase());
        expect(vars['--on-accent']?.toLowerCase(), `${f.id}/${mode} on-accent`).toBe(sw.onAccent.toLowerCase());
      }
    }
  });

  it('meets WCAG AA (>= 4.5:1) for text, accents, status and rarity in every faction × mode', () => {
    for (const faction of FACTIONS) {
      for (const mode of MODES) {
        const v = appVars(faction, mode);
        const label = `${faction}/${mode}`;
        for (const bgKey of ['--bg', '--surface', '--surface-2']) {
          expect(contrastRatio(v['--text'], v[bgKey]), `${label} text on ${bgKey}`).toBeGreaterThanOrEqual(7);
          expect(contrastRatio(v['--text-muted'], v[bgKey]), `${label} muted on ${bgKey}`).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrastRatio(v['--on-accent'], v['--accent']), `${label} on-accent`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(v['--accent-text'], v['--surface']), `${label} accent-text`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(v['--accent-text'], v['--accent-soft']), `${label} accent-text on soft`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(v['--text'], v['--accent-soft']), `${label} text on soft`).toBeGreaterThanOrEqual(7);
        for (const key of ['--success', '--danger', '--warning', '--heirloom']) {
          expect(contrastRatio(v[key], v['--surface']), `${label} ${key}`).toBeGreaterThanOrEqual(4.5);
        }
        for (const r of ['poor', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'artifact', 'heirloom']) {
          expect(contrastRatio(v[`--rarity-${r}`], v['--surface']), `${label} rarity ${r}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps nameplate text readable on every race banner', () => {
    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const v = raceVars(theme.id);
      expect(contrastRatio(v['--race-on-banner'], v['--race-banner']), theme.id).toBeGreaterThanOrEqual(7);
    }
  });

  it('prints on white with black text regardless of theme', () => {
    const htmlPrint = resolveVars(PRINT_CSS, (sel) => sel === 'html' || sel === 'html[data-mode][data-faction]');
    expect(htmlPrint['--bg']).toBe('#FFFFFF');
    expect(htmlPrint['--surface']).toBe('#FFFFFF');
    expect(htmlPrint['--text']).toBe('#000000');
    expect(htmlPrint['--accent']).toBe('#000000');
    const racePrint = resolveVars(PRINT_CSS, (sel) => sel === 'html [data-theme]');
    expect(racePrint['--race-banner']).toBe('#FFFFFF');
    expect(racePrint['--race-on-banner']).toBe('#000000');
  });

  it('keeps hex colours out of components (tokens.css and registry swatches only)', () => {
    const roots = ['components', 'pages'].map((d) => path.resolve(process.cwd(), 'src', d));
    const offenders: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.tsx?$/.test(entry.name)) {
          const src = fs.readFileSync(full, 'utf8');
          if (/['"`(\s]#[0-9a-fA-F]{6}\b/.test(src)) offenders.push(path.relative(process.cwd(), full));
        }
      }
    };
    roots.forEach(walk);
    expect(offenders).toEqual([]);
  });
});

describe('Theme store', () => {
  it('resolves light / dark / system colour mode', () => {
    const store = useThemeStore.getState();
    store.setColorMode('light');
    expect(useThemeStore.getState()).toMatchObject({ colorMode: 'light', resolvedMode: 'light' });
    store.setColorMode('dark');
    expect(useThemeStore.getState()).toMatchObject({ colorMode: 'dark', resolvedMode: 'dark' });
    store.setColorMode('system');
    expect(useThemeStore.getState().colorMode).toBe('system');
    expect(['light', 'dark']).toContain(useThemeStore.getState().resolvedMode);
  });

  it('syncs faction and nameplate from profiles, and stays compatible with older profiles', () => {
    // v0.1.0 profile: no faction mode, no class accent
    const legacy = makeBaseCharacter({
      raceId: 'blood_elf',
      faction: 'horde',
      classes: [{ classId: 'paladin', level: 3 }],
      themePreference: { themeId: 'race-blood_elf', mode: 'auto' },
    });
    useThemeStore.getState().syncFromCharacter(legacy);
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().factionThemeMode).toBe('auto');
    expect(useThemeStore.getState().themeId).toBe('race-blood_elf');

    // v1.x profile with retired class-accent fields still loads; the fields are ignored
    const withClassAccent = makeBaseCharacter({
      raceId: 'human',
      faction: 'alliance',
      classes: [{ classId: 'warrior', level: 5 }],
      themePreference: {
        factionThemeMode: 'manual',
        factionThemeId: 'neutral',
        themeId: 'race-night_elf',
        mode: 'manual',
        classAccentMode: 'manual',
        classAccentId: 'mage',
      },
    });
    useThemeStore.getState().syncFromCharacter(withClassAccent);
    expect(useThemeStore.getState().factionThemeId).toBe('neutral');
    expect(useThemeStore.getState().factionThemeMode).toBe('manual');
    expect(useThemeStore.getState().themeId).toBe('race-night_elf');
    expect(useThemeStore.getState().mode).toBe('manual');
    expect(useThemeStore.getState()).not.toHaveProperty('classAccentId');

    // Retired faction "sheet theme" ids fall back to the race nameplate
    const legacyFactionTheme = makeBaseCharacter({
      raceId: 'human',
      faction: 'alliance',
      classes: [{ classId: 'paladin', level: 4 }],
      themePreference: { themeId: 'alliance', mode: 'manual' },
    });
    useThemeStore.getState().syncFromCharacter(legacyFactionTheme);
    expect(useThemeStore.getState().mode).toBe('auto');
    expect(useThemeStore.getState().themeId).toBe('race-human');
  });

  it('follows live identity edits while auto, and keeps manual choices', () => {
    const belf = makeBaseCharacter({
      raceId: 'blood_elf',
      subraceId: 'silvermoon_blood_elf',
      faction: 'horde',
      classes: [{ classId: 'paladin', level: 5 }],
      themePreference: { factionThemeMode: 'auto', factionThemeId: 'horde', themeId: 'race-blood_elf', mode: 'auto' },
    });
    useProfileStore.setState({ activeCharacter: belf, activeProfileId: belf.id });
    useThemeStore.getState().syncFromCharacter(belf);

    useProfileStore.getState().updateActiveCharacter((prev) => ({ ...prev, faction: 'alliance' }));
    expect(useThemeStore.getState().factionThemeId).toBe('alliance');
    expect(useThemeStore.getState().themeId).toBe('variant-high_elf');
    expect(useProfileStore.getState().activeCharacter?.themePreference?.themeId).toBe('variant-high_elf');

    useProfileStore.getState().updateActiveCharacter((prev) => ({
      ...prev,
      faction: 'horde',
      raceId: 'troll',
      subraceId: 'zandalari_troll',
    }));
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().themeId).toBe('variant-zandalari_troll');
  });

  it('has retired the theme gallery, class accents and stone/parchment surfaces', () => {
    expect(fs.existsSync(path.resolve(process.cwd(), 'src', 'pages', 'ThemeGalleryPage.tsx'))).toBe(false);
    const picker = fs.readFileSync(path.resolve(process.cwd(), 'src', 'components', 'layout', 'ThemePicker.tsx'), 'utf8');
    expect(picker).toContain('setColorMode');
    expect(picker).not.toMatch(/classAccent/);
    const styles = fs
      .readdirSync(path.resolve(process.cwd(), 'src', 'styles'))
      .map((f) => fs.readFileSync(path.resolve(process.cwd(), 'src', 'styles', f), 'utf8'))
      .join('\n');
    expect(styles).not.toContain('data-surface');
    expect(styles).not.toContain('border-image');
  });
});
