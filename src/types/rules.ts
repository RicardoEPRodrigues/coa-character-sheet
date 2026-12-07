import type {
  AbilityKey,
  DamageType,
  DieSize,
  EditionTag,
  FactionId,
  RestType,
  SizeCategory,
  SkillKey,
  SourceRef,
} from './common.js';

export interface AsiChoiceRule {
  count: number;
  amount: number;
  from?: AbilityKey[];
  distinct?: boolean;
  maxTotalRacial?: number;
}

export interface AsiRule {
  fixed?: Partial<Record<AbilityKey, number>>;
  choices?: AsiChoiceRule[];
  supportsTashaCustom?: boolean;
  tashaDefaultSuggested?: Partial<Record<AbilityKey, number>>;
}

export interface TraitDef {
  id: string;
  name: string;
  description: string;
  levelRequirement?: number;
  actionType?: 'action' | 'bonus_action' | 'reaction' | 'passive' | 'special';
  usesFormula?: string;
  recharge?: RestType;
  spellcastingAbilityOptions?: AbilityKey[];
  grantsSpells?: string[];
  grantsCantrips?: string[];
  grantsLanguages?: string[];
  grantsSkillChoices?: { count: number; from: SkillKey[] };
  grantsToolChoices?: { count: number; from: string[] };
  resistances?: DamageType[];
  hpPerLevelBonus?: number;
  speedBonus?: number;
  climbSpeed?: number | 'equal_to_walk';
  darkvision?: number;
  darkvisionBonus?: number;
  ultravision?: number;
  unarmoredAcFormula?: string;
  saveAdvantageVs?: string[];
}

export interface SubraceDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  factions?: FactionId[];
  sizeOverride?: SizeCategory;
  asi: AsiRule;
  speedBonus?: number;
  climbSpeed?: number | 'equal_to_walk';
  darkvision?: number;
  darkvisionBonus?: number;
  ultravision?: number;
  languages?: string[];
  extraLanguageChoices?: number;
  resistances?: DamageType[];
  hpPerLevelBonus?: number;
  traits: TraitDef[];
  source: SourceRef;
}

export interface RaceDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  defaultFaction: FactionId;
  availableFactions: FactionId[];
  creatureTypes: string[];
  size: SizeCategory;
  baseSpeed: number;
  climbSpeed?: number;
  heavyArmorSpeedPenaltyImmune?: boolean;
  darkvision?: number;
  ultravision?: number;
  languages: string[];
  extraLanguageChoices?: number;
  asi: AsiRule;
  resistances?: DamageType[];
  hpPerLevelBonus?: number;
  traits: TraitDef[];
  subraces: SubraceDef[];
  source: SourceRef;
}

export interface SpecialHeritageDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  replacesSubrace: boolean;
  excludedBaseRaces?: string[];
  creatureTypesAdded?: string[];
  asi: AsiRule;
  languages?: string[];
  darkvision?: number;
  darkvisionBonus?: number;
  resistances?: DamageType[];
  resistanceChoices?: { count: number; from: DamageType[] };
  traits: TraitDef[];
  source: SourceRef;
}

export interface RacesDataset {
  races: RaceDef[];
  specialHeritages: SpecialHeritageDef[];
}

export interface ResourcePoolDef {
  id: string;
  name: string;
  kind: 'points' | 'dice' | 'slots' | 'uses' | 'pool_hp';
  recharge: RestType;
  shortRestRecovery?: number | 'all' | 'one';
  maxByLevel?: number[]; // length 20 (level 1..20)
  maxFormula?: string; // e.g. 'wisMod', 'level', 'level*5', '1+conMod'
  minMax?: number;
  dieByLevel?: DieSize[]; // length 20
  dieSize?: DieSize;
  subclassOnly?: string[];
  clearsOutOfCombat?: boolean;
  description: string;
}

export interface SpellcastingConfig {
  type: 'full' | 'half' | 'pact' | 'custom_wild_lore' | 'none';
  ability: AbilityKey;
  preparationMode: 'prepared' | 'known' | 'spellbook' | 'custom';
  ritualCasting?: boolean;
  cantripsKnownByLevel?: number[];
  spellsKnownByLevel?: number[];
  subclassOverrides?: Record<
    string,
    {
      type: 'full' | 'half' | 'third_custom' | 'none';
      ability?: AbilityKey;
      preparationMode?: 'prepared' | 'known';
    }
  >;
}

export interface ClassFeatureDef {
  id: string;
  name: string;
  level: number;
  description: string;
  options?: { id: string; name: string; description: string }[];
}

export interface SpecializationDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  shortSummary?: string;
  features: ClassFeatureDef[];
  bonusSpells?: Record<number, string[]>;
  source: SourceRef;
}

export interface ClassDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  chassisNote?: string;
  prerequisiteSubrace?: string;
  hitDie: 6 | 8 | 10 | 12;
  primaryAbilities: AbilityKey[];
  savingThrows: AbilityKey[];
  savingThrowsAtLevel?: Record<number, AbilityKey[]>;
  armorProficiencies: string[];
  weaponProficiencies: string[];
  toolProficiencies: string[];
  skillChoices: { count: number; from: SkillKey[] };
  startingWealthFormula: string;
  startingWealthAverageGp: number;
  startingEquipmentText: string[];
  multiclassRequirement: {
    abilities: { ability: AbilityKey; min: number }[];
    mode: 'and' | 'or';
    proficienciesGained: string[];
  };
  spellcasting: SpellcastingConfig;
  subclassLevel: 2 | 3;
  features: ClassFeatureDef[];
  specializations: SpecializationDef[];
  resourcePools: ResourcePoolDef[];
  extraLists?: {
    id: string;
    name: string;
    items: { id: string; name: string; prerequisite?: string; cost?: string; description: string }[];
  }[];
  source: SourceRef;
}

export interface ClassLevelRow {
  level: number;
  proficiencyBonus: number;
  features: string[];
  cantripsKnown?: number;
  spellsKnown?: number;
  spellSlots?: number[]; // [1st..9th]
  pactSlots?: number;
  pactSlotLevel?: number;
  focusDiceCount?: number;
  focusDieSize?: DieSize;
  rageMax?: number;
  ragePerTurn?: number;
  faithPoints?: number;
  chiPoints?: number;
  martialArtsDie?: DieSize;
  unarmoredMovementFt?: number;
  sneakAttackDice?: number;
  runesCount?: number;
  runeDamageDice?: number;
  felPoints?: number;
  chaosDie?: DieSize;
  soulShards?: number;
  sorceryPoints?: number;
}

export interface ClassProgressionTable {
  classId: string;
  levels: ClassLevelRow[];
  subclassSlotOverrides?: Record<
    string,
    {
      spellSlotsByLevel: number[][]; // 20 x 9
    }
  >;
}

export interface FeatDef {
  id: string;
  name: string;
  category:
    | 'general'
    | 'racial'
    | 'profession'
    | 'multiclass'
    | 'class_feat'
    | 'talent_feat'
    | 'origin'
    | 'fighting_style';
  edition: EditionTag;
  extendedOnly?: boolean;
  prerequisiteText?: string;
  prerequisiteRaceIds?: string[];
  prerequisiteSpecialHeritageIds?: string[];
  prerequisiteClassId?: string;
  prerequisiteLevel?: number;
  asiOptions?: { amount: number; from: AbilityKey[] };
  unarmoredAcFormula?: string;
  hpPerLevelBonus?: number;
  initiativeBonus?: number;
  speedBonus?: number;
  description: string;
  source: SourceRef;
}

export interface SpellDef {
  id: string;
  name: string;
  level: number; // 0 for cantrip
  school: string;
  classes: string[];
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  edition: EditionTag;
  extendedOnly?: boolean;
  isStub?: boolean;
  sourceTag?: string; // e.g. 'CoA', 'CoN', 'SRD', 'XGtE', 'TCoE', 'AG', 'MC'
  description: string;
  higherLevels?: string;
  source: SourceRef;
}

export interface ItemDef {
  id: string;
  name: string;
  category: 'weapon' | 'armor' | 'shield' | 'gear' | 'ammunition' | 'tool';
  subcategory?: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  costGp: number;
  weightLb: number;
  // Weapon fields
  damageDice?: string;
  damageType?: DamageType;
  properties?: string[];
  rangeNormal?: number;
  rangeLong?: number;
  isFirearm?: boolean;
  addsAbilityModToDamage?: boolean;
  returning?: boolean;
  masteryProperty?: string; // Optional 5.5e metadata
  // Armor / Shield fields
  armorType?: 'light' | 'medium' | 'heavy' | 'shield';
  baseAc?: number;
  dexCap?: number | null;
  strRequirement?: number;
  stealthDisadvantage?: boolean;
  description: string;
  source: SourceRef;
}

export interface ConditionModifier {
  target:
    | 'speed_multiplier'
    | 'speed_override'
    | 'max_hp_multiplier'
    | 'attack_advantage'
    | 'attack_disadvantage'
    | 'attacks_against_advantage'
    | 'attacks_against_disadvantage'
    | 'ability_check_disadvantage'
    | 'save_disadvantage'
    | 'save_auto_fail'
    | 'weapon_damage_multiplier'
    | 'prevent_healing'
    | 'no_reactions'
    | 'action_or_bonus_only'
    | 'ac_bonus'
    | 'speed_bonus'
    | 'climb_speed_equal'
    | 'darkvision';
  value?: number | string | string[];
  note?: string;
}

export interface ConditionDef {
  id: string;
  name: string;
  category: 'standard_5e' | 'exhaustion' | 'unholy_disease' | 'hazard' | 'state' | 'form';
  edition: EditionTag;
  description: string;
  reminders: string[];
  modifiers: ConditionModifier[];
  source: SourceRef;
}

export interface BackgroundDef {
  id: string;
  name: string;
  edition: EditionTag;
  extendedOnly?: boolean;
  abilityOptions?: AbilityKey[];
  featName?: string;
  skillProficiencies: SkillKey[];
  toolProficiencies: string[];
  languageChoices?: number;
  equipmentText: string;
  featureName?: string;
  featureDescription?: string;
  description: string;
  source: SourceRef;
}

export interface CompanionStatBlockDef {
  id: string;
  name: string;
  category: 'druid_form' | 'hunter_companion' | 'warlock_minion' | 'death_knight_minion' | 'orc_companion' | 'summon';
  edition: EditionTag;
  extendedOnly?: boolean;
  size: SizeCategory;
  creatureType: string;
  alignment?: string;
  acFormula: string;
  hpFormula: string;
  speedText: string;
  abilities: Record<AbilityKey, number>;
  traits: { name: string; description: string }[];
  actions: { name: string; description: string }[];
  source: SourceRef;
}

export interface LanguageDef {
  id: string;
  name: string;
  category: 'common' | 'rare' | 'expansion' | 'secret';
  typicalSpeakers: string;
  source: SourceRef;
}
