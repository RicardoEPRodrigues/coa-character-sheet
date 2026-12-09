import type { AbilityKey, DieSize, FactionId, SizeCategory, SkillKey } from './common.js';

export type AbilityScoreMethod = 'standard_array' | 'point_buy' | 'manual_roll';

/**
 * 0 = not proficient, 0.5 = half proficiency (e.g. Gnome Expansive Mind),
 * 1 = proficient, 2 = expertise (double proficiency bonus).
 */
export type SkillProficiencyLevel = 0 | 0.5 | 1 | 2;

export interface ManualOverrides {
  proficiencyBonus?: number;
  ac?: number;
  initiative?: number;
  speedWalk?: number;
  maxHp?: number;
  passivePerception?: number;
  spellSaveDc?: number;
  spellAttackBonus?: number;
  abilities?: Partial<Record<AbilityKey, number>>;
  savingThrows?: Partial<Record<AbilityKey, number>>;
  skills?: Partial<Record<SkillKey, number>>;
}

export interface CharacterClassEntry {
  classId: string;
  level: number;
  specializationId?: string;
  selectedOptions?: Record<string, string[]>; // e.g., wildGifts, focusTechniques, felMutations, runeforging
}

export interface LevelHistoryEntry {
  levelAfter: number;
  classId: string;
  hpGained: number;
  hpMethod: 'roll' | 'average' | 'max_level_1';
  specializationPicked?: string;
  asiApplied?: Partial<Record<AbilityKey, number>>;
  featPicked?: string;
  spellsAdded?: string[];
  snapshot: {
    classes: CharacterClassEntry[];
    hpRolls: number[];
    featIds: string[];
    featAsiChoices: Record<string, Partial<Record<AbilityKey, number>>>;
    asiLevels: Record<number, Partial<Record<AbilityKey, number>>>;
    knownSpellIds: string[];
  };
}

export interface InventoryItemEntry {
  instanceId: string;
  itemId: string;
  quantity: number;
  equipped: boolean;
  attuned?: boolean;
  customName?: string;
  notes?: string;
}

export interface CurrencyPurse {
  cp: number;
  sp: number;
  ep: number;
  gp: number;
  pp: number;
}

export type FactionThemeMode = 'auto' | 'manual';

export type ThemeMode = 'auto' | 'manual';

/** @deprecated Class accents were retired in the v1.2 redesign; kept so old exports still parse. */
export type ClassAccentMode = 'auto' | 'manual' | 'none';

/** App-wide colour mode (stored per device, not per hero). */
export type ColorModePreference = 'light' | 'dark' | 'system';

/**
 * Per-hero theme preference.
 * - factionThemeId: overall app palette (neutral / alliance / horde).
 * - themeId: race nameplate palette (`base-simple`, `race-*`, `variant-*`).
 */
export interface ProfileThemePreference {
  factionThemeMode?: FactionThemeMode;
  factionThemeId?: FactionId;
  themeId: string;
  mode: ThemeMode;
  /** @deprecated ignored since v1.2 */
  classAccentMode?: ClassAccentMode;
  /** @deprecated ignored since v1.2 */
  classAccentId?: string;
}

export interface ProfileSummary {
  id: string;
  name: string;
  faction: FactionId;
  raceId: string;
  subraceId?: string;
  specialHeritageId?: string;
  primaryClassId: string;
  primarySpecId?: string;
  totalLevel: number;
  themePreference: ProfileThemePreference;
  updatedAt: string;
}

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'artifact' | 'heirloom';

export interface WeaponMasterySpec {
  name: string;
  ability?: AbilityKey;
  saveAbility?: AbilityKey;
  notes?: string;
}

export interface HeirloomUpgrade {
  id: string;
  name: string;
  level?: number;
  spiritCost: number;
  limited?: boolean;
  description: string;
  maxUses?: number;
  currentUses?: number;
  recharge?: 'short' | 'long' | 'dawn' | 'none';
}

export type ModifierMode = 'add' | 'set' | 'min' | 'advantage' | 'disadvantage' | 'grant';

export type ModifierActivation = 'always' | 'equipped' | 'attuned' | 'toggle';

export type ModifierTarget =
  | 'ac'
  | 'maxHp'
  | 'speed'
  | 'initiative'
  | 'proficiencyBonus'
  | 'attackBonus'
  | 'damageBonus'
  | 'spellSaveDc'
  | 'spellAttackBonus'
  | 'passivePerception'
  | `ability:${AbilityKey}`
  | `save:${AbilityKey}`
  | `skill:${SkillKey}`
  | 'damageResistance'
  | 'damageImmunity'
  | 'damageVulnerability'
  | 'extraDamageDice'
  | 'customNote';

export interface CustomModifier {
  id: string;
  target: ModifierTarget;
  mode: ModifierMode;
  value: number | string;
  activeWhen: ModifierActivation;
  sourceLabel: string;
}

export interface ItemCharges {
  current: number;
  max: number;
  rechargeRule: 'short' | 'long' | 'dawn' | 'manual';
  rechargeFormula?: string;
}

export interface CustomSpellEntry {
  id: string;
  name: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  attackRoll?: boolean;
  damageFormula?: string;
  damageType?: string;
  resourceCostText?: string;
  description: string;
  higherLevels?: string;
}

export interface GrantedSpellEntry {
  id: string;
  spellId?: string;
  customSpell?: CustomSpellEntry;
  chargeCost?: number;
  usesMax?: number;
  usesRemaining?: number;
  recharge?: 'short' | 'long' | 'dawn' | 'charges';
  fixedAttackBonus?: number;
  fixedSaveDc?: number;
}

export interface ArtifactTraitEntry {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
  modifiers?: CustomModifier[];
}

export interface CustomItemEntry {
  id: string;
  name: string;
  category: 'weapon' | 'armor' | 'shield' | 'wondrous' | 'artifact' | 'heirloom' | 'consumable' | 'gear';
  rarity: ItemRarity;
  quantity: number;
  weightLb: number;
  equipped: boolean;
  requiresAttunement: boolean;
  attuned: boolean;
  damageDice?: string;
  damageType?: string;
  rangeLabel?: string;
  isFirearm?: boolean;
  baseAc?: number;
  armorType?: 'light' | 'medium' | 'heavy' | 'shield';
  dexCap?: number | null;
  charges?: ItemCharges;
  modifiers: CustomModifier[];
  grantedSpells?: GrantedSpellEntry[];
  specialAbilities?: { id: string; name: string; actionType?: string; description: string }[];
  artifactTraits?: ArtifactTraitEntry[];
  loreText?: string;
  description: string;
  isHeirloom?: boolean;
  spiritPointsMax?: number;
  weaponProperties?: string;
  weaponMastery?: WeaponMasterySpec;
  upgrades?: HeirloomUpgrade[];
  ancestralLore?: string;
  artworkDataUrl?: string;
}

export interface CustomFeatureEntry {
  id: string;
  name: string;
  source: string;
  actionType?: 'action' | 'bonus_action' | 'reaction' | 'passive';
  active?: boolean;
  description: string;
  modifiers?: CustomModifier[];
}

export interface CustomResourcePoolEntry {
  id: string;
  name: string;
  max: number;
  current: number;
  dieSize?: DieSize;
  recharge: 'short' | 'long' | 'manual';
  description?: string;
}

export interface CustomConditionEntry {
  id: string;
  name: string;
  active: boolean;
  description: string;
  reminders?: string[];
  modifiers?: CustomModifier[];
}

export interface AllyOrganizationEntry {
  id: string;
  name: string;
  roleTag: string;
  symbolRelPath?: string;
  imageDataUrl?: string;
  description: string;
}

export interface HomebrewLibrary {
  items: CustomItemEntry[];
  spells: CustomSpellEntry[];
  features: CustomFeatureEntry[];
  conditions: CustomConditionEntry[];
  updatedAt: string;
}

export interface DiceRollEntry {
  id: string;
  label: string;
  detail: string;
  total: number;
  advState?: 'advantage' | 'disadvantage' | 'normal';
  natFlag?: 'nat20' | 'nat1';
  timestamp: string;
}

export interface CustomBackgroundData {
  name: string;
  skillProficiencies: SkillKey[];
  toolProficiencies: string[];
  languages: string[];
  featureName?: string;
  featureDescription?: string;
}

export interface CharacterState {
  id: string;
  name: string;
  playerName: string;
  alignment: string;
  xp: number;
  faction: FactionId;
  raceId: string;
  subraceId?: string;
  specialHeritageId?: string;
  useTashaCustomOrigin: boolean;
  tashaAsi?: Partial<Record<AbilityKey, number>>;
  subraceAsiChoices?: Partial<Record<AbilityKey, number>>;
  useRacialDcVariant12PlusPb?: boolean;
  extendedContentEnabled: boolean;
  themePreference?: ProfileThemePreference;

  classes: CharacterClassEntry[];
  backgroundId?: string;
  customBackground?: CustomBackgroundData;
  backgroundAsi?: Partial<Record<AbilityKey, number>>;

  abilityScoreMethod: AbilityScoreMethod;
  baseAbilities: Record<AbilityKey, number>;
  asiLevels: Record<number, Partial<Record<AbilityKey, number>>>;

  featIds: string[];
  featAsiChoices: Record<string, Partial<Record<AbilityKey, number>>>;

  skillProficiencies: Partial<Record<SkillKey, SkillProficiencyLevel>>;
  savingThrowProficiencies: AbilityKey[];
  extraLanguages: string[];
  extraToolProficiencies: string[];

  hpRolls: number[]; // per-level rolled/average HP gain (excluding CON mod & level-1 max die handled cleanly)
  currentHp: number;
  tempHp: number;
  hitDiceUsed: Record<DieSize, number>;
  deathSaves: { successes: number; failures: number };
  inspiration: boolean;

  resourceCurrent: Record<string, number>;
  spellSlotsUsed: Record<number, number>; // spell level 1..9 -> used count
  pactSlotsUsed: number;

  knownSpellIds: string[];
  preparedSpellIds: string[];

  inventory: InventoryItemEntry[];
  currency: CurrencyPurse;

  activeConditions: string[];
  exhaustionLevel: number; // 0..6
  activeFormId?: string;

  personalityTraits: string;
  ideals: string;
  bonds: string;
  flaws: string;
  age: string;
  height: string;
  weight: string;
  eyes: string;
  skin: string;
  hair: string;
  allies: string;
  backstory: string;
  treasureNotes: string;
  portraitDataUrl?: string;

  professions?: { id: string; name: string; skill: number; maxSkill: number }[];
  customResistances?: Record<string, 'resistant' | 'immune'>;
  customTraits?: { id: string; title: string; source?: string; description: string }[];
  customAttacks?: {
    id: string;
    name: string;
    attackBonus: string;
    damage: string;
    damageType: string;
    notes?: string;
  }[];
  attackNotes?: string;
  factionOrgName?: string;
  activeCompanionIds?: string[];
  additionalFeaturesNotes?: string;
  rollHistory?: DiceRollEntry[];

  customItems?: CustomItemEntry[];
  customSpells?: CustomSpellEntry[];
  customFeatures?: CustomFeatureEntry[];
  customResources?: CustomResourcePoolEntry[];
  customConditions?: CustomConditionEntry[];
  concentratingSpellName?: string;
  companionStates?: Record<string, { currentHp: number; maxHp: number; notes?: string }>;
  sessionNotes?: string;
  reputations?: { id: string; org: string; standing: string; notes?: string }[];
  allyEntries?: AllyOrganizationEntry[];
  /** Structured session notes and quests (Bio page). Optional; older profiles use sessionNotes only. */
  questLog?: QuestLogEntry[];
  /** Short descriptive tags shown under Appearance (e.g. Tank, Support). */
  appearanceTags?: string[];

  manualOverrides: ManualOverrides;
  levelHistory: LevelHistoryEntry[];
  updatedAt: string;
}

export interface QuestLogEntry {
  id: string;
  kind: 'quest' | 'note';
  title: string;
  /** Free text shown after the kind, e.g. a location or date. */
  meta?: string;
  description?: string;
  done?: boolean;
}

export interface WeaponAttackEntry {
  instanceId: string;
  itemId: string;
  name: string;
  attackBonus: number;
  damageExpression: string;
  damageType: string;
  isFirearm: boolean;
  addsAbilityModToDamage: boolean;
  rangeLabel: string;
  notes: string[];
  rarity?: ItemRarity;
  charges?: ItemCharges;
  isCustomItem?: boolean;
  extraDamageDice?: string[];
  isHeirloom?: boolean;
  weaponProperties?: string;
  mastery?: {
    name: string;
    dc: number;
    ability: AbilityKey;
    saveAbility?: AbilityKey;
    notes?: string;
    formattedLabel: string;
  };
}

export interface ResolvedResourcePool {
  id: string;
  name: string;
  kind: 'points' | 'dice' | 'slots' | 'uses' | 'pool_hp';
  max: number;
  current: number;
  dieSize?: DieSize;
  recharge: string;
  clearsOutOfCombat?: boolean;
  description: string;
}

export interface DerivedCharacterStats {
  totalLevel: number;
  proficiencyBonus: number;
  proficiencyBonusOverridden: boolean;

  abilities: Record<AbilityKey, number>;
  modifiers: Record<AbilityKey, number>;
  overriddenAbilities: AbilityKey[];

  savingThrows: Record<AbilityKey, { bonus: number; proficient: boolean; overridden: boolean }>;
  skills: Record<SkillKey, { bonus: number; proficiency: SkillProficiencyLevel; overridden: boolean }>;
  passivePerception: number;
  passiveInvestigation: number;
  passiveInsight: number;

  maxHp: number;
  maxHpOverridden: boolean;
  isBloodied: boolean;
  hitDiceMax: Record<DieSize, number>;

  armorClass: number;
  acFormulaUsed: string;
  acOverridden: boolean;

  initiative: number;
  initiativeOverridden: boolean;

  speeds: { walk: number; climb: number; fly: number; swim: number; walkOverridden: boolean };
  size: SizeCategory;
  creatureTypes: string[];
  senses: string[];
  languages: string[];
  resistances: string[];
  immunities: string[];
  vulnerabilities: string[];
  attunedCount: number;
  attunedMax: number;

  weaponAttacks: WeaponAttackEntry[];
  spellcasting: {
    hasSpellcasting: boolean;
    castingClasses: string[];
    primaryAbility?: AbilityKey;
    spellSaveDc?: number;
    spellAttackBonus?: number;
    spellSaveDcOverridden: boolean;
    spellAttackOverridden: boolean;
    racialTraitDc: number;
    spellSlotsMax: Record<number, number>;
    pactSlotsMax: number;
    pactSlotLevel: number;
  };

  resourcePools: ResolvedResourcePool[];
  activeConditionReminders: string[];
  rollModifiers: {
    attackAdvantage: boolean;
    attackDisadvantage: boolean;
    abilityCheckAdvantage?: boolean;
    abilityCheckDisadvantage: boolean;
    saveAdvantage?: AbilityKey[];
    saveDisadvantage: AbilityKey[];
    saveAutoFail: AbilityKey[];
  };
  extraDamageDice: { formula: string; sourceLabel: string }[];
  customModifierNotes: { note: string; sourceLabel: string }[];
  modifierBreakdowns: Record<string, { sourceLabel: string; mode: ModifierMode; value: number | string }[]>;
  grantedSpells: {
    sourceItemId: string;
    sourceItemName: string;
    sourceRarity: ItemRarity;
    entry: GrantedSpellEntry;
    spellName: string;
    spellLevel: number;
    school: string;
    description: string;
    castingTime: string;
    range: string;
    components: string;
    duration: string;
    concentration: boolean;
    ritual: boolean;
    damageFormula?: string;
    damageType?: string;
    attackRoll?: boolean;
    fixedAttackBonus?: number;
    fixedSaveDc?: number;
  }[];
  activeOverrides: string[];
}

export interface LevelUpChoice {
  classId: string;
  hpMethod: 'roll' | 'average';
  rolledHp?: number;
  specializationId?: string;
  asi?: Partial<Record<AbilityKey, number>>;
  featId?: string;
  featAsi?: Partial<Record<AbilityKey, number>>;
  newSpellIds?: string[];
  selectedOptions?: Record<string, string[]>;
}

export interface LevelUpDiff {
  previousLevel: number;
  newLevel: number;
  previousProficiencyBonus: number;
  newProficiencyBonus: number;
  previousMaxHp: number;
  newMaxHp: number;
  hpDelta: number;
  unlockedFeatures: string[];
  unlockedSubclasses: string[];
  grantsAsiOrFeat: boolean;
  requiresSpecializationChoice: boolean;
  spellSlotsBefore: Record<number, number>;
  spellSlotsAfter: Record<number, number>;
  resourceChanges: { name: string; before: string; after: string }[];
}
