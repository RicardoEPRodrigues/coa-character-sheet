import racesJson from '../data/races.json' with { type: 'json' };
import classesJson from '../data/classes.json' with { type: 'json' };
import progressionJson from '../data/progression.json' with { type: 'json' };
import talentsJson from '../data/talents.json' with { type: 'json' };
import spellsJson from '../data/spells.json' with { type: 'json' };
import itemsJson from '../data/items.json' with { type: 'json' };
import backgroundsJson from '../data/backgrounds.json' with { type: 'json' };
import conditionsJson from '../data/conditions.json' with { type: 'json' };
import companionsJson from '../data/companions.json' with { type: 'json' };
import languagesJson from '../data/languages.json' with { type: 'json' };

import type {
  BackgroundDef,
  ClassDef,
  ClassProgressionTable,
  CompanionStatBlockDef,
  ConditionDef,
  FeatDef,
  ItemDef,
  LanguageDef,
  RaceDef,
  RacesDataset,
  SpecialHeritageDef,
  SpellDef,
  SubraceDef,
} from '../types/index.js';

export const RACES_DATA = racesJson as RacesDataset;
export const CLASSES_DATA = classesJson as ClassDef[];
export const PROGRESSION_DATA = progressionJson as ClassProgressionTable[];
export const TALENTS_DATA = talentsJson as FeatDef[];
export const SPELLS_DATA = spellsJson as SpellDef[];
export const ITEMS_DATA = itemsJson as ItemDef[];
export const BACKGROUNDS_DATA = backgroundsJson as BackgroundDef[];
export const CONDITIONS_DATA = conditionsJson as ConditionDef[];
export const COMPANIONS_DATA = companionsJson as CompanionStatBlockDef[];
export const LANGUAGES_DATA = languagesJson as LanguageDef[];

const raceMap = new Map<string, RaceDef>(RACES_DATA.races.map((r) => [r.id, r]));
const specialHeritageMap = new Map<string, SpecialHeritageDef>(
  RACES_DATA.specialHeritages.map((s) => [s.id, s])
);
const classMap = new Map<string, ClassDef>(CLASSES_DATA.map((c) => [c.id, c]));
const progressionMap = new Map<string, ClassProgressionTable>(
  PROGRESSION_DATA.map((p) => [p.classId, p])
);
const featMap = new Map<string, FeatDef>(TALENTS_DATA.map((f) => [f.id, f]));
const spellMap = new Map<string, SpellDef>(SPELLS_DATA.map((s) => [s.id, s]));
const itemMap = new Map<string, ItemDef>(ITEMS_DATA.map((i) => [i.id, i]));
const backgroundMap = new Map<string, BackgroundDef>(BACKGROUNDS_DATA.map((b) => [b.id, b]));
const conditionMap = new Map<string, ConditionDef>(CONDITIONS_DATA.map((c) => [c.id, c]));
const companionMap = new Map<string, CompanionStatBlockDef>(COMPANIONS_DATA.map((c) => [c.id, c]));
const languageMap = new Map<string, LanguageDef>(LANGUAGES_DATA.map((l) => [l.id, l]));

export function getRaceById(id: string): RaceDef | undefined {
  return raceMap.get(id);
}

export function getSubraceById(raceId: string, subraceId?: string): SubraceDef | undefined {
  if (!subraceId) return undefined;
  return raceMap.get(raceId)?.subraces.find((s) => s.id === subraceId);
}

export function getSpecialHeritageById(id?: string): SpecialHeritageDef | undefined {
  return id ? specialHeritageMap.get(id) : undefined;
}

export function getClassById(id: string): ClassDef | undefined {
  return classMap.get(id);
}

export function getProgressionByClassId(id: string): ClassProgressionTable | undefined {
  return progressionMap.get(id);
}

export function getFeatById(id: string): FeatDef | undefined {
  return featMap.get(id) ?? featMap.get(LEGACY_FEAT_ID_ALIASES[id] ?? '');
}

export function getSpellById(id: string): SpellDef | undefined {
  return spellMap.get(id) ?? spellMap.get(LEGACY_SPELL_ID_ALIASES[id] ?? '');
}

const LEGACY_FEAT_ID_ALIASES: Record<string, string> = {
  crafter_revised_v19: 'crafter_revised_v20',
  dark_accord_v19: 'dark_accord_v20',
  dungeon_delver_v19: 'dungeon_delver_v20',
  mystic_technique_v19: 'mystic_technique_v20',
  glaive_master_v19: 'glaive_master_v20',
  profession_artisan_v19: 'profession_artisan_v20',
  quick_draw_v19: 'quick_draw_v20',
};

const LEGACY_SPELL_ID_ALIASES: Record<string, string> = {
  void_spirit: 'summon_voidspawn',
  demonic_champion: 'shadowburn',
};

export function getItemById(id: string): ItemDef | undefined {
  return itemMap.get(id);
}

export function getBackgroundById(id?: string): BackgroundDef | undefined {
  return id ? backgroundMap.get(id) : undefined;
}

export function getConditionById(id: string): ConditionDef | undefined {
  return conditionMap.get(id);
}

export function getCompanionById(id: string): CompanionStatBlockDef | undefined {
  return companionMap.get(id);
}

export function getLanguageById(id: string): LanguageDef | undefined {
  return languageMap.get(id);
}
