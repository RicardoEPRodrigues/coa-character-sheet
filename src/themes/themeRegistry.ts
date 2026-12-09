import type { CharacterState, FactionId } from '../types/index.js';
import { FACTION_CREST_PATHS, RACE_CREST_PATHS, SUBRACE_CREST_PATHS } from './assetResolver.js';
import type { FallbackEmblemKey } from './FallbackEmblems.js';

/** Swatch metadata mirroring src/themes/tokens.css (used for previews only). */
export interface FactionModeSwatch {
  bg: string;
  surface: string;
  accent: string;
  onAccent: string;
}

export interface FactionFramePalette {
  dark: FactionModeSwatch;
  light: FactionModeSwatch;
}

export interface FactionFrameMeta {
  id: FactionId;
  name: string;
  tagline: string;
  crestPath?: string;
  fallbackKey: FallbackEmblemKey;
  palette: FactionFramePalette;
}

/** Race nameplate swatch metadata mirroring src/themes/tokens.css. */
export interface ThemePalette {
  banner: string;
  trim: string;
  jewel: string;
}

export interface ThemeMeta {
  id: string;
  name: string;
  group: 'base' | 'race';
  raceId?: string;
  faction?: FactionId;
  parentThemeId?: string;
  shortLabel?: string;
  tagline: string;
  crestPath?: string;
  fallbackKey: FallbackEmblemKey;
  palette: ThemePalette;
}

export interface ThemeVariantMeta extends ThemeMeta {
  parentThemeId: string;
  shortLabel: string;
  subraceIds: string[];
  specialHeritageIds: string[];
}

export const FACTION_FRAME_REGISTRY: FactionFrameMeta[] = [
  {
    id: 'alliance',
    name: 'Alliance',
    tagline: 'Navy and gold of Stormwind',
    crestPath: FACTION_CREST_PATHS.alliance,
    fallbackKey: 'default',
    palette: {
      dark: { bg: '#0A1120', surface: '#101A2D', accent: '#D4A93C', onAccent: '#0A1120' },
      light: { bg: '#EEF2F8', surface: '#FFFFFF', accent: '#1D4A96', onAccent: '#FFFFFF' },
    },
  },
  {
    id: 'horde',
    name: 'Horde',
    tagline: 'Iron and crimson of Orgrimmar',
    crestPath: FACTION_CREST_PATHS.horde,
    fallbackKey: 'default',
    palette: {
      dark: { bg: '#140E0D', surface: '#1D1514', accent: '#C8372F', onAccent: '#FFFFFF' },
      light: { bg: '#F6F1F0', surface: '#FFFFFF', accent: '#9C1C1C', onAccent: '#FFFFFF' },
    },
  },
  {
    id: 'neutral',
    name: 'Neutral',
    tagline: 'Slate and brass, no allegiance',
    crestPath: FACTION_CREST_PATHS.neutral,
    fallbackKey: 'neutral',
    palette: {
      dark: { bg: '#121416', surface: '#1A1D21', accent: '#C9A45C', onAccent: '#17130A' },
      light: { bg: '#F1F2F4', surface: '#FFFFFF', accent: '#7D5F24', onAccent: '#FFFFFF' },
    },
  },
];

const factionFrameByIdMap = new Map<string, FactionFrameMeta>(FACTION_FRAME_REGISTRY.map((f) => [f.id, f]));

export function getFactionFrameMeta(factionId: string): FactionFrameMeta {
  return factionFrameByIdMap.get(factionId) ?? FACTION_FRAME_REGISTRY[2];
}

export function getAutoFactionFrameForCharacter(character: Pick<CharacterState, 'faction'>): FactionId {
  if (character.faction === 'alliance' || character.faction === 'horde') {
    return character.faction;
  }
  return 'neutral';
}

export const THEME_REGISTRY: ThemeMeta[] = [
  {
    id: 'base-simple',
    name: 'Base Simple',
    group: 'base',
    tagline: 'Minimal slate iron & clean crisp ink',
    fallbackKey: 'base-simple',
    palette: {
      banner: '#2C313A',
      trim: '#7A828E',
      jewel: '#7A828E',
    },
  },
  {
    id: 'race-human',
    name: 'Human',
    group: 'race',
    raceId: 'human',
    faction: 'alliance',
    tagline: 'Stormwind cobalt, gold & crimson seal',
    crestPath: RACE_CREST_PATHS.human,
    fallbackKey: 'default',
    palette: {
      banner: '#183B74',
      trim: '#C89B3C',
      jewel: '#9E2A2B',
    },
  },
  {
    id: 'race-dwarf',
    name: 'Dwarf',
    group: 'race',
    raceId: 'dwarf',
    faction: 'alliance',
    tagline: 'Ironforge slate, bronze & forge ember',
    crestPath: RACE_CREST_PATHS.dwarf,
    fallbackKey: 'default',
    palette: {
      banner: '#2F3B47',
      trim: '#B86B35',
      jewel: '#D97706',
    },
  },
  {
    id: 'race-night_elf',
    name: 'Night Elf',
    group: 'race',
    raceId: 'night_elf',
    faction: 'alliance',
    tagline: 'Kaldorei midnight indigo, moon silver & emerald',
    crestPath: RACE_CREST_PATHS.night_elf,
    fallbackKey: 'default',
    palette: {
      banner: '#2B2252',
      trim: '#A8B5C8',
      jewel: '#1F8A70',
    },
  },
  {
    id: 'race-gnome',
    name: 'Gnome',
    group: 'race',
    raceId: 'gnome',
    faction: 'alliance',
    tagline: 'Tinker steel-teal, clockwork copper & arc cyan',
    crestPath: RACE_CREST_PATHS.gnome,
    fallbackKey: 'default',
    palette: {
      banner: '#1A4F5C',
      trim: '#D47D2A',
      jewel: '#06B6D4',
    },
  },
  {
    id: 'race-orc',
    name: 'Orc',
    group: 'race',
    raceId: 'orc',
    faction: 'horde',
    tagline: 'Durotar war-olive, hammered bronze & blood fury',
    crestPath: RACE_CREST_PATHS.orc,
    fallbackKey: 'default',
    palette: {
      banner: '#2E352B',
      trim: '#B07234',
      jewel: '#A61C1C',
    },
  },
  {
    id: 'race-undead',
    name: 'Undead (Forsaken)',
    group: 'race',
    raceId: 'undead',
    faction: 'horde',
    tagline: 'Undercity plum, tarnished steel & blight green',
    crestPath: RACE_CREST_PATHS.undead,
    fallbackKey: 'default',
    palette: {
      banner: '#352342',
      trim: '#6E737B',
      jewel: '#4D8B2F',
    },
  },
  {
    id: 'race-tauren',
    name: 'Tauren',
    group: 'race',
    raceId: 'tauren',
    faction: 'horde',
    tagline: 'Thunder Bluff cedar, sun ochre & totem turquoise',
    crestPath: RACE_CREST_PATHS.tauren,
    fallbackKey: 'default',
    palette: {
      banner: '#3F2F21',
      trim: '#C78D32',
      jewel: '#178080',
    },
  },
  {
    id: 'race-troll',
    name: 'Troll',
    group: 'race',
    raceId: 'troll',
    faction: 'horde',
    tagline: 'Darkspear abyssal teal, Loa gold & warpaint vermilion',
    crestPath: RACE_CREST_PATHS.troll,
    fallbackKey: 'default',
    palette: {
      banner: '#144A4D',
      trim: '#C99D44',
      jewel: '#B53324',
    },
  },
  {
    id: 'race-worgen',
    name: 'Worgen',
    group: 'race',
    raceId: 'worgen',
    faction: 'alliance',
    tagline: 'Gilnean slate, pewter filigree & burgundy',
    crestPath: RACE_CREST_PATHS.worgen,
    fallbackKey: 'default',
    palette: {
      banner: '#2B3036',
      trim: '#9AA3AD',
      jewel: '#7F1D2C',
    },
  },
  {
    id: 'race-blood_elf',
    name: 'Blood Elf',
    group: 'race',
    raceId: 'blood_elf',
    faction: 'horde',
    tagline: 'Silvermoon crimson, Elven gold & jade crystal',
    crestPath: RACE_CREST_PATHS.blood_elf,
    fallbackKey: 'blood_elf',
    palette: {
      banner: '#7A1120',
      trim: '#D4A438',
      jewel: '#1E8E68',
    },
  },
  {
    id: 'race-draenei',
    name: 'Draenei',
    group: 'race',
    raceId: 'draenei',
    faction: 'alliance',
    tagline: 'Naaru indigo, crystal gold & amethyst',
    crestPath: RACE_CREST_PATHS.draenei,
    fallbackKey: 'default',
    palette: {
      banner: '#2D2766',
      trim: '#DFC06C',
      jewel: '#9333EA',
    },
  },
  {
    id: 'race-pandaren',
    name: 'Pandaren',
    group: 'race',
    raceId: 'pandaren',
    faction: 'neutral',
    tagline: 'Temple jade, bamboo gold & imperial lacquer seal',
    crestPath: RACE_CREST_PATHS.pandaren,
    fallbackKey: 'default',
    palette: {
      banner: '#1B5142',
      trim: '#D4A843',
      jewel: '#B82525',
    },
  },
  {
    id: 'race-goblin',
    name: 'Goblin',
    group: 'race',
    raceId: 'goblin',
    faction: 'horde',
    tagline: 'Bilgewater emerald, cartel gold & ignition orange',
    crestPath: RACE_CREST_PATHS.goblin,
    fallbackKey: 'default',
    palette: {
      banner: '#144D36',
      trim: '#D19D2B',
      jewel: '#C85214',
    },
  },
  {
    id: 'race-dracthyr',
    name: 'Dracthyr',
    group: 'race',
    raceId: 'dracthyr',
    faction: 'neutral',
    tagline: 'Aspect burgundy, aspect gold & emerald flame',
    crestPath: RACE_CREST_PATHS.dracthyr,
    fallbackKey: 'evoker',
    palette: {
      banner: '#3D1C33',
      trim: '#D6A43E',
      jewel: '#1E8A75',
    },
  },
  {
    id: 'race-haranir',
    name: 'Haranir',
    group: 'race',
    raceId: 'haranir',
    faction: 'neutral',
    tagline: 'Harandar deepmoss, amber root & twilight bloom',
    crestPath: RACE_CREST_PATHS.haranir,
    fallbackKey: 'default',
    palette: {
      banner: '#243A32',
      trim: '#B87D32',
      jewel: '#6D4C9E',
    },
  },
  {
    id: 'race-vulpera',
    name: 'Vulpera',
    group: 'race',
    raceId: 'vulpera',
    faction: 'horde',
    tagline: "Vol'dun rust, caravan brass & oasis teal",
    crestPath: RACE_CREST_PATHS.vulpera,
    fallbackKey: 'default',
    palette: {
      banner: '#8A3B1E',
      trim: '#E0A94B',
      jewel: '#147A8F',
    },
  },
];

const baseThemeByIdMap = new Map(THEME_REGISTRY.map((t) => [t.id, t]));

interface SparseVariantSpec {
  id: string;
  parentThemeId: string;
  name: string;
  shortLabel: string;
  tagline: string;
  crestPath?: string;
  fallbackKey?: FallbackEmblemKey;
  faction?: FactionId;
  subraceIds: string[];
  specialHeritageIds: string[];
  banner: string;
  trim: string;
  jewel: string;
}

function buildSparseVariant(spec: SparseVariantSpec): ThemeVariantMeta {
  const parent = baseThemeByIdMap.get(spec.parentThemeId) ?? THEME_REGISTRY[0];
  return {
    id: spec.id,
    name: spec.name,
    shortLabel: spec.shortLabel,
    group: parent.group,
    raceId: parent.raceId,
    faction: spec.faction ?? parent.faction,
    parentThemeId: spec.parentThemeId,
    tagline: spec.tagline,
    crestPath: spec.crestPath ?? parent.crestPath,
    fallbackKey: spec.fallbackKey ?? parent.fallbackKey,
    subraceIds: spec.subraceIds,
    specialHeritageIds: spec.specialHeritageIds,
    palette: {
      banner: spec.banner,
      trim: spec.trim,
      jewel: spec.jewel,
    },
  };
}

export const THEME_VARIANT_REGISTRY: ThemeVariantMeta[] = [
  buildSparseVariant({
    id: 'variant-void_elf',
    parentThemeId: 'race-blood_elf',
    name: 'Void Elf / Voidwarped',
    shortLabel: 'Void Elf',
    tagline: 'Telogrus cosmic void, silver trim & violet rift',
    crestPath: SUBRACE_CREST_PATHS.voidwarped,
    faction: 'alliance',
    subraceIds: [],
    specialHeritageIds: ['voidwarped'],
    banner: '#1E1438',
    trim: '#9CA8C4',
    jewel: '#7E22CE',
  }),
  buildSparseVariant({
    id: 'variant-high_elf',
    parentThemeId: 'race-blood_elf',
    name: "High Elf (Quel'dorei)",
    shortLabel: 'High Elf',
    tagline: "Quel'dorei sapphire, silver filigree & arcane sky",
    crestPath: RACE_CREST_PATHS.blood_elf,
    faction: 'alliance',
    subraceIds: [],
    specialHeritageIds: [],
    banner: '#17467A',
    trim: '#C8D4E3',
    jewel: '#0EA5E9',
  }),
  buildSparseVariant({
    id: 'variant-dark_iron_dwarf',
    parentThemeId: 'race-dwarf',
    name: 'Dark Iron Dwarf',
    shortLabel: 'Dark Iron',
    tagline: 'Shadowforge obsidian iron, soot & molten ember',
    crestPath: SUBRACE_CREST_PATHS.dark_iron_dwarf,
    faction: 'alliance',
    subraceIds: ['dark_iron_dwarf'],
    specialHeritageIds: [],
    banner: '#241F22',
    trim: '#6E6063',
    jewel: '#E65100',
  }),
  buildSparseVariant({
    id: 'variant-lightforged',
    parentThemeId: 'race-draenei',
    name: 'Lightforged',
    shortLabel: 'Lightforged',
    tagline: 'Army of the Light bronze, gold plate & holy amber',
    crestPath: SUBRACE_CREST_PATHS.lightforged,
    faction: 'alliance',
    subraceIds: [],
    specialHeritageIds: ['lightforged'],
    banner: '#4D3A12',
    trim: '#E8C252',
    jewel: '#B45309',
  }),
  buildSparseVariant({
    id: 'variant-nightborne',
    parentThemeId: 'race-night_elf',
    name: 'Nightborne (Suramar)',
    shortLabel: 'Nightborne',
    tagline: 'Suramar dusk indigo, silvered arc & Nightwell magenta',
    crestPath: SUBRACE_CREST_PATHS.nightborne_elf,
    faction: 'horde',
    subraceIds: ['nightborne_elf'],
    specialHeritageIds: [],
    banner: '#251C4A',
    trim: '#B8C2DC',
    jewel: '#A21CAF',
  }),
  buildSparseVariant({
    id: 'variant-maghar_orc',
    parentThemeId: 'race-orc',
    name: "Mag'har Orc",
    shortLabel: "Mag'har",
    tagline: 'Draenor redclay ochre, Blackrock iron & furnace glow',
    crestPath: SUBRACE_CREST_PATHS.maghar_orc,
    faction: 'horde',
    subraceIds: [],
    specialHeritageIds: [],
    banner: '#4A281E',
    trim: '#6C6F75',
    jewel: '#C26B2B',
  }),
  buildSparseVariant({
    id: 'variant-zandalari_troll',
    parentThemeId: 'race-troll',
    name: 'Zandalari Troll',
    shortLabel: 'Zandalari',
    tagline: "Dazar'alor jungle jade, Loa gold & turquoise sea",
    crestPath: SUBRACE_CREST_PATHS.zandalari_troll,
    faction: 'horde',
    subraceIds: ['zandalari_troll'],
    specialHeritageIds: [],
    banner: '#183D32',
    trim: '#D9A434',
    jewel: '#168A8A',
  }),
];

export const ALL_THEMES: (ThemeMeta | ThemeVariantMeta)[] = [...THEME_REGISTRY, ...THEME_VARIANT_REGISTRY];

const themeByIdMap = new Map<string, ThemeMeta | ThemeVariantMeta>(ALL_THEMES.map((t) => [t.id, t]));
const variantBySpecialHeritageMap = new Map<string, string>();
const variantBySubraceMap = new Map<string, string>();
const variantsByParentMap = new Map<string, ThemeVariantMeta[]>();

for (const variant of THEME_VARIANT_REGISTRY) {
  for (const hId of variant.specialHeritageIds) {
    variantBySpecialHeritageMap.set(hId, variant.id);
  }
  for (const sId of variant.subraceIds) {
    variantBySubraceMap.set(sId, variant.id);
  }
  const list = variantsByParentMap.get(variant.parentThemeId) ?? [];
  list.push(variant);
  variantsByParentMap.set(variant.parentThemeId, list);
}

export type HeritageMotifFamily =
  | 'minimal'
  | 'elven'
  | 'runic'
  | 'heraldic'
  | 'tribal'
  | 'imperial'
  | 'crystalline'
  | 'clockwork';

export function isRegisteredSheetThemeId(themeId: string): boolean {
  return themeByIdMap.has(themeId);
}

export function getHeritageMotifFamily(themeId: string): HeritageMotifFamily {
  switch (themeId) {
    case 'base-simple':
      return 'minimal';
    case 'race-blood_elf':
    case 'variant-high_elf':
    case 'variant-void_elf':
    case 'race-night_elf':
    case 'variant-nightborne':
      return 'elven';
    case 'race-dwarf':
    case 'variant-dark_iron_dwarf':
    case 'race-orc':
    case 'variant-maghar_orc':
      return 'runic';
    case 'race-human':
    case 'race-worgen':
    case 'race-undead':
      return 'heraldic';
    case 'race-tauren':
    case 'race-troll':
    case 'variant-zandalari_troll':
    case 'race-vulpera':
      return 'tribal';
    case 'race-pandaren':
      return 'imperial';
    case 'race-draenei':
    case 'variant-lightforged':
    case 'race-dracthyr':
    case 'race-haranir':
      return 'crystalline';
    case 'race-gnome':
    case 'race-goblin':
      return 'clockwork';
    default:
      return 'heraldic';
  }
}

export function getThemeMeta(themeId: string): ThemeMeta | ThemeVariantMeta {
  return themeByIdMap.get(themeId) ?? THEME_REGISTRY[0];
}

export function getVariantsForParentTheme(parentThemeId: string): ThemeVariantMeta[] {
  return variantsByParentMap.get(parentThemeId) ?? [];
}

export function getParentThemeId(themeId: string): string {
  const meta = getThemeMeta(themeId);
  return meta.parentThemeId ?? meta.id;
}

export function getAutoThemeForCharacter(
  character: Pick<CharacterState, 'raceId' | 'faction' | 'subraceId' | 'specialHeritageId'>
): string {
  if (character.specialHeritageId) {
    const heritageVariant = variantBySpecialHeritageMap.get(character.specialHeritageId);
    if (heritageVariant) return heritageVariant;
  }
  if (character.subraceId) {
    const subraceVariant = variantBySubraceMap.get(character.subraceId);
    if (subraceVariant) return subraceVariant;
  }
  if (character.raceId === 'blood_elf' && character.faction === 'alliance') {
    return 'variant-high_elf';
  }
  const raceThemeId = `race-${character.raceId}`;
  if (baseThemeByIdMap.has(raceThemeId)) return raceThemeId;
  return 'base-simple';
}

