import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { CLASSES_DATA, RACES_DATA } from '../../engine/index.js';
import { makeBaseCharacter } from '../../engine/__tests__/testHelpers.js';
import { useProfileStore } from '../../store/useProfileStore.js';
import { useThemeStore } from '../../store/useThemeStore.js';
import { useUiScaleStore } from '../../store/useUiScaleStore.js';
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
  CLASS_ACCENT_REGISTRY,
  FACTION_FRAME_REGISTRY,
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
  getFactionFrameMeta,
  getParentThemeId,
  getThemeMeta,
  getVariantsForParentTheme,
  THEME_REGISTRY,
  THEME_VARIANT_REGISTRY,
} from '../themeRegistry.js';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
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

/**
 * Simulates CSS cascade in tokens.css for single or comma-separated [attr='val'] rules,
 * so sparse variant rules inherit parent tokens cleanly in source order.
 */
function readAllStylesCss(): string {
  const stylesDir = path.resolve(process.cwd(), 'src', 'styles');
  return fs
    .readdirSync(stylesDir)
    .filter((f) => f.endsWith('.css'))
    .sort()
    .map((f) => fs.readFileSync(path.join(stylesDir, f), 'utf8'))
    .join('\n');
}

function resolveRootVars(css: string): Record<string, string> {
  const cleanedCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const vars: Record<string, string> = {};
  const ruleRx = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = ruleRx.exec(cleanedCss)) !== null) {
    const selectors = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!selectors.includes(':root')) continue;
    const varRx = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
    let vm: RegExpExecArray | null;
    while ((vm = varRx.exec(m[2])) !== null) {
      vars[vm[1]] = vm[2].trim();
    }
  }
  return vars;
}

function resolveCssVarsForSelector(css: string, attrName: string, attrVal: string): Record<string, string> {
  const cleanedCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const vars: Record<string, string> = {};
  const ruleRx = /([^{}]+)\{([^{}]*)\}/g;
  const targetSelector = `[${attrName}='${attrVal}']`;
  let m: RegExpExecArray | null;
  while ((m = ruleRx.exec(cleanedCss)) !== null) {
    const selectors = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!selectors.includes(targetSelector)) continue;

    const decls = m[2];
    const varRx = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
    let vm: RegExpExecArray | null;
    while ((vm = varRx.exec(decls)) !== null) {
      vars[vm[1]] = vm[2].trim();
    }
  }
  return vars;
}

function resolveStoneCssVars(css: string, attrName: string, attrVal: string): Record<string, string> {
  const cleanedCss = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const vars: Record<string, string> = {};
  const ruleRx = /([^{}]+)\{([^{}]*)\}/g;
  const targetExact = `[data-surface='stone'][${attrName}='${attrVal}']`;
  let m: RegExpExecArray | null;
  while ((m = ruleRx.exec(cleanedCss)) !== null) {
    const selectors = m[1]
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const isStoneBase = attrName === 'data-theme' && selectors.includes("[data-surface='stone']");
    const isExactMatch = selectors.includes(targetExact);
    if (!isStoneBase && !isExactMatch) continue;

    const decls = m[2];
    const varRx = /(--[a-zA-Z0-9-]+)\s*:\s*([^;]+);/g;
    let vm: RegExpExecArray | null;
    while ((vm = varRx.exec(decls)) !== null) {
      vars[vm[1]] = vm[2].trim();
    }
  }
  return vars;
}

afterEach(() => {
  useThemeStore.getState().syncFromCharacter(null);
  useProfileStore.setState({ activeCharacter: null, activeProfileId: null });
});

describe('Unified 3-Layer Theme Engine (Faction Frame + Sheet Heritage + Class Accent)', () => {
  it('keeps 3 Faction Frames, 17 Sheet Themes, 7 Sparse Variants, and 13 Class Accents synced with races.json and classes.json', () => {
    expect(FACTION_FRAME_REGISTRY.map((f) => f.id)).toEqual(['alliance', 'horde', 'neutral']);
    expect(getFactionFrameMeta('unknown').id).toBe('neutral');

    const ids = new Set(THEME_REGISTRY.map((t) => t.id));
    expect(ids.has('base-simple')).toBe(true);
    expect(ids.has('alliance')).toBe(false);
    expect(ids.has('horde')).toBe(false);

    for (const race of RACES_DATA.races) {
      expect(ids.has(`race-${race.id}`)).toBe(true);
      expect(getAutoThemeForCharacter({ raceId: race.id, faction: race.defaultFaction })).toBe(`race-${race.id}`);
    }
    expect(THEME_REGISTRY.length).toBe(1 + RACES_DATA.races.length);
    expect(THEME_REGISTRY.length).toBe(17);
    expect(THEME_VARIANT_REGISTRY.length).toBe(7);

    const allSubraceIds = new Set(RACES_DATA.races.flatMap((r) => r.subraces.map((s) => s.id)));
    const allHeritageIds = new Set(RACES_DATA.specialHeritages.map((h) => h.id));

    for (const v of THEME_VARIANT_REGISTRY) {
      expect(ids.has(v.parentThemeId), `Invalid parentThemeId '${v.parentThemeId}'`).toBe(true);
      expect(getParentThemeId(v.id)).toBe(v.parentThemeId);
      for (const sId of v.subraceIds) {
        expect(allSubraceIds.has(sId), `Missing subraceId '${sId}' in races.json`).toBe(true);
      }
      for (const hId of v.specialHeritageIds) {
        expect(allHeritageIds.has(hId), `Missing specialHeritageId '${hId}' in races.json`).toBe(true);
      }
    }

    const classIds = new Set(CLASS_ACCENT_REGISTRY.map((c) => c.id));
    for (const cls of CLASSES_DATA) {
      expect(classIds.has(cls.id), `Missing class accent for '${cls.id}'`).toBe(true);
      expect(getAutoClassAccentForCharacter({ classes: [{ classId: cls.id, level: 1 }] })).toBe(cls.id);
    }
    expect(CLASS_ACCENT_REGISTRY.length).toBe(CLASSES_DATA.length);
  });

  it('enforces exact 3-layer auto-resolution order across Faction, Sheet Heritage, and Class', () => {
    // Layer 1: Faction Frame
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

    // Layer 3: Class Accent
    expect(getAutoClassAccentForCharacter({ classes: [{ classId: 'death_knight', level: 5 }] })).toBe('death_knight');
    expect(getAutoClassAccentForCharacter({ classes: [] })).toBe('none');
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

    const fontsDir = path.join(publicImgDir, 'ui', 'fonts');
    const indexCss = readAllStylesCss();
    const discoveredFonts = fs
      .readdirSync(fontsDir)
      .filter((f) => /\.(ttf|otf|woff2?)$/i.test(f));
    expect(discoveredFonts.length).toBeGreaterThanOrEqual(3);
    for (const fontFile of discoveredFonts) {
      expect(indexCss, `Missing @font-face src for '${fontFile}' in src/index.css`).toContain(
        `/images/ui/fonts/${fontFile}`
      );
    }
  });

  it('enforces strict CSS territory separation & hex sync across all 3 layers in tokens.css and index.css', () => {
    const indexCss = readAllStylesCss();
    expect(indexCss).toContain('@theme inline {');
    expect(indexCss).toContain('--color-faction-trim:');
    expect(indexCss).toContain('--color-faction-on-trim:');
    expect(indexCss).toContain('--color-faction-secondary:');
    expect(indexCss).toContain('--color-ornament:');
    expect(indexCss).toContain('--color-jewel:');
    expect(indexCss).toContain('--color-jewel-ink:');
    expect(indexCss).toContain('--color-class-vibrant:');
    expect(indexCss).toContain('--color-class-ink:');

    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src', 'themes', 'tokens.css'), 'utf8');

    for (const frame of FACTION_FRAME_REGISTRY) {
      const vars = resolveCssVarsForSelector(tokensCss, 'data-faction', frame.id);
      expect(frame.palette.desk.toLowerCase()).toBe(vars['--bg-desk']?.toLowerCase());
      expect(frame.palette.chrome.toLowerCase()).toBe(vars['--bg-chrome']?.toLowerCase());
      expect(frame.palette.chromeElevated.toLowerCase()).toBe(vars['--bg-chrome-elevated']?.toLowerCase());
      expect(frame.palette.trim.toLowerCase()).toBe(vars['--faction-trim']?.toLowerCase());
      expect(frame.palette.onTrim.toLowerCase()).toBe(vars['--faction-on-trim']?.toLowerCase());
      expect(frame.palette.secondary.toLowerCase()).toBe(vars['--faction-secondary']?.toLowerCase());
      // Strict boundary: Faction frame never defines sheet parchment/banner tokens
      expect(vars['--bg-canvas']).toBeUndefined();
      expect(vars['--banner-bg']).toBeUndefined();
    }

    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const vars = resolveCssVarsForSelector(tokensCss, 'data-theme', theme.id);
      // Strict boundary: Sheet theme never defines Layer 1 desk/chrome tokens
      expect(vars['--bg-desk'], `${theme.id} should not override --bg-desk`).toBeUndefined();
      expect(vars['--bg-chrome'], `${theme.id} should not override --bg-chrome`).toBeUndefined();

      expect(theme.palette.banner.toLowerCase()).toBe(vars['--banner-bg']?.toLowerCase());
      expect(theme.palette.trim.toLowerCase()).toBe(vars['--banner-trim']?.toLowerCase());
      expect(theme.palette.trim.toLowerCase()).toBe(vars['--ornament-metal']?.toLowerCase());
      expect(theme.palette.jewel.toLowerCase()).toBe(vars['--jewel-accent']?.toLowerCase());
      expect(theme.palette.jewelInk.toLowerCase()).toBe(vars['--jewel-ink']?.toLowerCase());
      expect(theme.palette.parchment.toLowerCase()).toBe(vars['--bg-canvas']?.toLowerCase());
      expect(theme.palette.accent.toLowerCase()).toBe(vars['--accent-primary']?.toLowerCase());
      expect(theme.palette.ink.toLowerCase()).toBe(vars['--text-primary']?.toLowerCase());

      if (theme.parentThemeId) {
        const parentVars = resolveCssVarsForSelector(tokensCss, 'data-theme', theme.parentThemeId);
        expect(vars['--bg-canvas']).toBe(parentVars['--bg-canvas']);
      }
    }

    for (const cls of CLASS_ACCENT_REGISTRY) {
      const vars = resolveCssVarsForSelector(tokensCss, 'data-class-accent', cls.id);
      expect(cls.vibrant.toLowerCase()).toBe(vars['--class-vibrant']?.toLowerCase());
      expect(cls.ink.toLowerCase()).toBe(vars['--class-ink']?.toLowerCase());
    }
  });

  it('passes WCAG AA (>= 4.5:1) across 3 Faction Frames, 17 Core + 7 Variants, and all 24x13 Class Ink combinations', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src', 'themes', 'tokens.css'), 'utf8');

    for (const frame of FACTION_FRAME_REGISTRY) {
      const vars = resolveCssVarsForSelector(css, 'data-faction', frame.id);
      expect(contrastRatio(vars['--text-chrome'], vars['--bg-chrome']), `${frame.id} text/chrome`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--text-chrome'], vars['--bg-chrome-elevated']), `${frame.id} text/elevated`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--text-chrome-muted'], vars['--bg-chrome']), `${frame.id} muted/chrome`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--text-chrome-muted'], vars['--bg-chrome-elevated']), `${frame.id} muted/elevated`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--faction-on-trim'], vars['--faction-trim']), `${frame.id} onTrim/trim`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--faction-secondary'], vars['--bg-chrome']), `${frame.id} secondary/chrome`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(vars['--faction-secondary'], vars['--bg-chrome-elevated']), `${frame.id} secondary/elevated`).toBeGreaterThanOrEqual(4.5);
    }

    const parchmentPairs: { id: string; bgCanvas: string; bgSurface: string }[] = [];

    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const vars = resolveCssVarsForSelector(css, 'data-theme', theme.id);
      const getVar = (name: string) => {
        const val = vars[name];
        expect(val, `Missing resolved CSS variable '${name}' for '${theme.id}'`).toBeTruthy();
        return val;
      };

      const bgCanvas = getVar('--bg-canvas');
      const bgSurface = getVar('--bg-surface');
      const textPrimary = getVar('--text-primary');
      const textMuted = getVar('--text-muted');
      const textOnAccent = getVar('--text-on-accent');
      const accentPrimary = getVar('--accent-primary');
      const bannerBg = getVar('--banner-bg');
      const bannerText = getVar('--banner-text');
      const jewelInk = getVar('--jewel-ink');

      expect(contrastRatio(textPrimary, bgCanvas), `${theme.id} text/canvas contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textPrimary, bgSurface), `${theme.id} text/surface contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textMuted, bgSurface), `${theme.id} muted/surface contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textOnAccent, accentPrimary), `${theme.id} on-accent/accent contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(bannerText, bannerBg), `${theme.id} bannerText/bannerBg contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(jewelInk, bgCanvas), `${theme.id} jewelInk/canvas contrast`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(jewelInk, bgSurface), `${theme.id} jewelInk/surface contrast`).toBeGreaterThanOrEqual(4.5);

      parchmentPairs.push({ id: theme.id, bgCanvas, bgSurface });
    }

    // Validate all (17 + 7) x 13 = 312 Race/Variant parchment x Class Ink combinations
    let checkedCombos = 0;
    for (const pair of parchmentPairs) {
      for (const cls of CLASS_ACCENT_REGISTRY) {
        const classVars = resolveCssVarsForSelector(css, 'data-class-accent', cls.id);
        const classInk = classVars['--class-ink'];
        expect(classInk, `Missing --class-ink for ${cls.id}`).toBeTruthy();

        expect(
          contrastRatio(classInk, pair.bgCanvas),
          `${pair.id} x ${cls.id} classInk/canvas contrast`
        ).toBeGreaterThanOrEqual(4.5);
        expect(
          contrastRatio(classInk, pair.bgSurface),
          `${pair.id} x ${cls.id} classInk/surface contrast`
        ).toBeGreaterThanOrEqual(4.5);
        checkedCombos++;
      }
    }
    expect(checkedCombos).toBe(24 * 13);
  });

  it('passes WCAG AA (>= 4.5:1) in WoW Stone mode across 17 Core + 7 Variants, rarities, and 24x13 Class Ink combinations', () => {
    const css = fs.readFileSync(path.resolve(process.cwd(), 'src', 'themes', 'tokens.css'), 'utf8');

    const stonePairs: { id: string; bgCanvas: string; bgSurface: string; bgElevated: string; accentSoft: string }[] = [];

    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const baseVars = resolveCssVarsForSelector(css, 'data-theme', theme.id);
      const stoneVars = resolveStoneCssVars(css, 'data-theme', theme.id);
      const vars = { ...baseVars, ...stoneVars };

      expect(stoneVars['--bg-desk'], `${theme.id} stone should not override --bg-desk`).toBeUndefined();
      expect(stoneVars['--bg-chrome'], `${theme.id} stone should not override --bg-chrome`).toBeUndefined();

      const getVar = (name: string) => {
        const val = vars[name];
        expect(val, `Missing Stone CSS variable '${name}' for '${theme.id}'`).toBeTruthy();
        return val;
      };

      const bgCanvas = getVar('--bg-canvas');
      const bgSurface = getVar('--bg-surface');
      const bgElevated = getVar('--bg-elevated');
      const accentSoft = getVar('--accent-soft');
      const textPrimary = getVar('--text-primary');
      const textSecondary = getVar('--text-secondary');
      const textMuted = getVar('--text-muted');
      const textOnAccent = getVar('--text-on-accent');
      const accentPrimary = getVar('--accent-primary');
      const accentSecondary = getVar('--accent-secondary');
      const jewelInk = getVar('--jewel-ink');
      const danger = getVar('--danger');
      const warning = getVar('--warning');
      const success = getVar('--success');
      const rarities = [
        getVar('--rarity-common'),
        getVar('--rarity-uncommon'),
        getVar('--rarity-rare'),
        getVar('--rarity-epic'),
        getVar('--rarity-legendary'),
        getVar('--rarity-artifact'),
        getVar('--rarity-heirloom'),
      ];

      for (const bg of [bgCanvas, bgSurface, bgElevated, accentSoft]) {
        expect(contrastRatio(textPrimary, bg), `${theme.id} stone textPrimary`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(textSecondary, bg), `${theme.id} stone textSecondary`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(textMuted, bg), `${theme.id} stone textMuted`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(accentPrimary, bg), `${theme.id} stone accentPrimary`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(accentSecondary, bg), `${theme.id} stone accentSecondary`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(jewelInk, bg), `${theme.id} stone jewelInk`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(danger, bg), `${theme.id} stone danger`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(warning, bg), `${theme.id} stone warning`).toBeGreaterThanOrEqual(4.5);
        expect(contrastRatio(success, bg), `${theme.id} stone success`).toBeGreaterThanOrEqual(4.5);
        for (const rHex of rarities) {
          expect(contrastRatio(rHex, bg), `${theme.id} stone rarity ${rHex}`).toBeGreaterThanOrEqual(4.5);
        }
      }

      expect(contrastRatio(textOnAccent, accentPrimary), `${theme.id} stone onAccent/accent`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textOnAccent, jewelInk), `${theme.id} stone onAccent/jewelInk`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textOnAccent, danger), `${theme.id} stone onAccent/danger`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(textOnAccent, success), `${theme.id} stone onAccent/success`).toBeGreaterThanOrEqual(4.5);
      expect(
        relLuminance(hexToRgb(bgCanvas)),
        `${theme.id} stone bgCanvas should be lighter than recessed bgSurface`
      ).toBeGreaterThan(relLuminance(hexToRgb(bgSurface)));

      stonePairs.push({ id: theme.id, bgCanvas, bgSurface, bgElevated, accentSoft });
    }

    // Validate :root Parchment heirloom ink contrast on every Parchment theme canvas & surface
    const rootVars = resolveRootVars(css);
    const parchmentHeirloom = rootVars['--rarity-heirloom'];
    expect(parchmentHeirloom).toBeTruthy();
    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const vars = resolveCssVarsForSelector(css, 'data-theme', theme.id);
      const bgCanvas = vars['--bg-canvas'];
      const bgSurface = vars['--bg-surface'];
      if (bgCanvas) {
        expect(contrastRatio(parchmentHeirloom, bgCanvas), `${theme.id} parchment heirloom/canvas`).toBeGreaterThanOrEqual(4.5);
      }
      if (bgSurface) {
        expect(contrastRatio(parchmentHeirloom, bgSurface), `${theme.id} parchment heirloom/surface`).toBeGreaterThanOrEqual(4.5);
      }
    }

    let checkedCombos = 0;
    for (const pair of stonePairs) {
      for (const cls of CLASS_ACCENT_REGISTRY) {
        const stoneClassVars = resolveStoneCssVars(css, 'data-class-accent', cls.id);
        const classInk = stoneClassVars['--class-ink'];
        expect(classInk, `Missing Stone --class-ink for ${cls.id}`).toBeTruthy();

        for (const bg of [pair.bgCanvas, pair.bgSurface, pair.bgElevated, pair.accentSoft]) {
          expect(
            contrastRatio(classInk, bg),
            `${pair.id} x ${cls.id} stone classInk contrast`
          ).toBeGreaterThanOrEqual(4.5);
        }
        checkedCombos++;
      }
    }
    expect(checkedCombos).toBe(24 * 13);

    // Surface mode store defaults to 'stone' and toggles cleanly to 'parchment'
    expect(useUiScaleStore.getState().surfaceMode).toBe('stone');
    useUiScaleStore.getState().toggleSurfaceMode();
    expect(useUiScaleStore.getState().surfaceMode).toBe('parchment');
    useUiScaleStore.getState().setSurfaceMode('stone');
    expect(useUiScaleStore.getState().surfaceMode).toBe('stone');
  });

  it('scopes ThemeGallery containers independently across all 3 layers and renders 3-row ThemePicker', () => {
    const gallerySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'pages', 'ThemeGalleryPage.tsx'),
      'utf8'
    );
    const pickerSrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src', 'components', 'layout', 'ThemePicker.tsx'),
      'utf8'
    );

    // Gallery keeps strictly 17 cards while rendering independent Faction, Sheet/Variant, and Class preview scoping
    expect(gallerySrc).toContain('THEME_REGISTRY.filter');
    expect(gallerySrc).not.toContain('THEME_VARIANT_REGISTRY.map');
    expect(gallerySrc).toContain('FACTION_FRAME_REGISTRY.map');
    expect(gallerySrc).toContain('data-faction={previewFactionId}');
    expect(gallerySrc).toContain('getVariantsForParentTheme(theme.id)');
    expect(gallerySrc).toContain('selectedCardThemeId');
    expect(gallerySrc).toContain('data-theme={displayTheme.id}');
    expect(gallerySrc).toContain('data-class-accent={previewClassId}');

    // Picker has 3 rows and conditionally renders Variant row only when parent race has registered variants
    expect(pickerSrc).toContain('Row 1 · Faction Frame');
    expect(pickerSrc).toContain('Row 2 · Sheet Theme');
    expect(pickerSrc).toContain('Row 3 · Class Accent');
    expect(pickerSrc).toContain('activeVariants.length > 0');
    expect(getVariantsForParentTheme('race-goblin')).toEqual([]);
    expect(getVariantsForParentTheme('race-blood_elf').map((v) => v.id)).toEqual([
      'variant-void_elf',
      'variant-high_elf',
    ]);
    expect(getThemeMeta('variant-dark_iron_dwarf').parentThemeId).toBe('race-dwarf');
  });

  it('syncs all 3 layers atomically on profile load/edit with backward compatibility for v0.1.0 profiles', () => {
    // Legacy v0.1.0 profile without factionThemeMode or classAccentMode
    const legacyChar = makeBaseCharacter({
      raceId: 'blood_elf',
      faction: 'horde',
      classes: [{ classId: 'paladin', level: 3 }],
      themePreference: { themeId: 'race-blood_elf', mode: 'auto' },
    });
    useThemeStore.getState().syncFromCharacter(legacyChar);
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().factionThemeMode).toBe('auto');
    expect(useThemeStore.getState().themeId).toBe('race-blood_elf');
    expect(useThemeStore.getState().classAccentId).toBe('paladin');
    expect(useThemeStore.getState().classAccentMode).toBe('auto');

    // Auto mode picks up subrace / special heritage variant + faction + class automatically
    const darkIronAuto = makeBaseCharacter({
      raceId: 'dwarf',
      subraceId: 'dark_iron_dwarf',
      faction: 'alliance',
      classes: [{ classId: 'shaman', level: 5 }],
    });
    useThemeStore.getState().syncFromCharacter(darkIronAuto);
    expect(useThemeStore.getState().factionThemeId).toBe('alliance');
    expect(useThemeStore.getState().themeId).toBe('variant-dark_iron_dwarf');
    expect(useThemeStore.getState().classAccentId).toBe('shaman');

    // Manual overrides on all 3 layers persist independently over auto-resolution
    const manualCombo = makeBaseCharacter({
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
    useThemeStore.getState().syncFromCharacter(manualCombo);
    expect(useThemeStore.getState().factionThemeId).toBe('neutral');
    expect(useThemeStore.getState().factionThemeMode).toBe('manual');
    expect(useThemeStore.getState().themeId).toBe('race-night_elf');
    expect(useThemeStore.getState().mode).toBe('manual');
    expect(useThemeStore.getState().classAccentId).toBe('mage');
    expect(useThemeStore.getState().classAccentMode).toBe('manual');

    // Legacy saved profile with deprecated Layer-2 faction theme ('alliance'/'horde') safely falls back to auto racial theme
    const legacyFactionLayer2 = makeBaseCharacter({
      raceId: 'human',
      faction: 'alliance',
      classes: [{ classId: 'paladin', level: 4 }],
      themePreference: { themeId: 'alliance', mode: 'manual' },
    });
    useThemeStore.getState().syncFromCharacter(legacyFactionLayer2);
    expect(useThemeStore.getState().factionThemeId).toBe('alliance');
    expect(useThemeStore.getState().mode).toBe('auto');
    expect(useThemeStore.getState().themeId).toBe('race-human');

    // Live edit to faction/race/class updates auto layers immediately while keeping manual layers locked
    const liveChar = makeBaseCharacter({
      raceId: 'human',
      faction: 'alliance',
      classes: [{ classId: 'warrior', level: 3 }],
      themePreference: {
        factionThemeMode: 'auto',
        factionThemeId: 'alliance',
        themeId: 'race-human',
        mode: 'auto',
        classAccentMode: 'auto',
        classAccentId: 'warrior',
      },
    });
    useProfileStore.setState({ activeCharacter: liveChar, activeProfileId: liveChar.id });
    useThemeStore.getState().syncFromCharacter(liveChar);

    useProfileStore.getState().updateActiveCharacter((prev) => ({
      ...prev,
      faction: 'horde',
      raceId: 'troll',
      subraceId: 'zandalari_troll',
      classes: [{ classId: 'druid', level: 3 }],
    }));
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().themeId).toBe('variant-zandalari_troll');
    expect(useThemeStore.getState().classAccentId).toBe('druid');

    // Live faction swap on an active Blood Elf toggles race-blood_elf <-> variant-high_elf + Layer 1 frame
    const belfChar = makeBaseCharacter({
      raceId: 'blood_elf',
      subraceId: 'silvermoon_blood_elf',
      faction: 'horde',
      classes: [{ classId: 'paladin', level: 5 }],
      themePreference: {
        factionThemeMode: 'auto',
        factionThemeId: 'horde',
        themeId: 'race-blood_elf',
        mode: 'auto',
        classAccentMode: 'auto',
        classAccentId: 'paladin',
      },
    });
    useProfileStore.setState({ activeCharacter: belfChar, activeProfileId: belfChar.id });
    useThemeStore.getState().syncFromCharacter(belfChar);
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().themeId).toBe('race-blood_elf');

    useProfileStore.getState().updateActiveCharacter((prev) => ({ ...prev, faction: 'alliance' }));
    expect(useThemeStore.getState().factionThemeId).toBe('alliance');
    expect(useThemeStore.getState().themeId).toBe('variant-high_elf');
    expect(useProfileStore.getState().activeCharacter?.themePreference?.themeId).toBe('variant-high_elf');

    useProfileStore.getState().updateActiveCharacter((prev) => ({ ...prev, faction: 'horde' }));
    expect(useThemeStore.getState().factionThemeId).toBe('horde');
    expect(useThemeStore.getState().themeId).toBe('race-blood_elf');
    expect(useProfileStore.getState().activeCharacter?.themePreference?.themeId).toBe('race-blood_elf');

    // Race-only (class accent off)
    const raceOnly = makeBaseCharacter({
      raceId: 'night_elf',
      faction: 'alliance',
      classes: [{ classId: 'druid', level: 4 }],
      themePreference: {
        themeId: 'race-night_elf',
        mode: 'auto',
        classAccentMode: 'none',
        classAccentId: 'none',
      },
    });
    useThemeStore.getState().syncFromCharacter(raceOnly);
    expect(useThemeStore.getState().factionThemeId).toBe('alliance');
    expect(useThemeStore.getState().themeId).toBe('race-night_elf');
    expect(useThemeStore.getState().classAccentId).toBe('none');
    expect(useThemeStore.getState().classAccentMode).toBe('none');
  });

  it('passes WCAG AA/AAA contrast on WoW buttons, disabled controls, and selected bg-banner card text/subtext across all 24 themes', () => {
    const tokensCss = fs.readFileSync(path.resolve(process.cwd(), 'src', 'themes', 'tokens.css'), 'utf8');
    const indexCss = readAllStylesCss();
    const rootVars = resolveRootVars(tokensCss);

    // Solid opaque WoW buttons (primary, secondary, dark-gold) & disabled state
    expect(contrastRatio(rootVars['--wow-btn-primary-text'], rootVars['--wow-btn-primary-bg'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-primary-text'], rootVars['--wow-btn-primary-bg-end'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-secondary-text'], rootVars['--wow-btn-secondary-bg'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-secondary-text'], rootVars['--wow-btn-secondary-bg-end'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-dark-gold-text'], rootVars['--wow-btn-dark-gold-bg'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-dark-gold-text'], rootVars['--wow-btn-dark-gold-bg-end'])).toBeGreaterThanOrEqual(7.0);
    expect(contrastRatio(rootVars['--wow-btn-disabled-text'], rootVars['--wow-btn-disabled-bg'])).toBeGreaterThanOrEqual(4.5);

    // Ensure index.css enforces solid opaque fills (no transparent background override on buttons) and non-faded disabled state
    expect(indexCss).toContain('--color-banner-muted: var(--banner-text-muted);');
    expect(indexCss).toContain('--color-rarity-heirloom: var(--rarity-heirloom);');
    expect(indexCss).toContain('background-color: var(--wow-btn-primary-bg) !important;');
    expect(indexCss).toContain('background-color: var(--wow-btn-secondary-bg) !important;');
    expect(indexCss).toContain('background-color: var(--wow-btn-disabled-bg) !important;');
    expect(indexCss).toContain('opacity: 1 !important;');

    // Selected bg-banner card primary text & secondary subline (--banner-text & --banner-text-muted)
    const bannerMuted = rootVars['--banner-text-muted'];
    expect(bannerMuted).toBeTruthy();
    for (const theme of [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY]) {
      const vars = resolveCssVarsForSelector(tokensCss, 'data-theme', theme.id);
      const bannerBg = vars['--banner-bg'];
      const bannerText = vars['--banner-text'];
      expect(contrastRatio(bannerText, bannerBg), `${theme.id} selected bg-banner primary text`).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(bannerMuted, bannerBg), `${theme.id} selected bg-banner subtext`).toBeGreaterThanOrEqual(4.5);
    }
  });
});
