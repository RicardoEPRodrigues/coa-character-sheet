import type { CharacterState, FactionId } from '../types/index.js';
import { getClassById, getRaceById, getSubraceById } from '../engine/index.js';
import {
  getAutoClassAccentForCharacter,
  getAutoFactionFrameForCharacter,
  getAutoThemeForCharacter,
} from '../themes/themeRegistry.js';

export interface DemoPresetInfo {
  id: string;
  label: string;
  subtitle: string;
}

export const DEMO_PRESETS: DemoPresetInfo[] = [
  { id: 'tauren_warrior', label: 'Cairne-Born Vanguard', subtitle: 'Lv 5 Mulgore Tauren Warrior (Arms) • Horde' },
  { id: 'night_elf_hunter', label: 'Moonblade Sentinel', subtitle: 'Lv 5 Darnassus Night Elf Hunter (Marksmanship) • Alliance' },
  { id: 'blood_elf_mage', label: 'Magister of Quel\'Thalas', subtitle: 'Lv 3 Silvermoon Blood Elf Mage (Arcane) • Horde' },
  { id: 'dracthyr_evoker', label: 'Warder of Neltharion', subtitle: 'Lv 3 Obsidian Warders Dracthyr Evoker (Aspectral) • Alliance' },
];

function newId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `char_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `char_${Math.random().toString(36).slice(2, 14)}`;
}

export function createCustomStubProfile(opts: {
  name: string;
  faction: FactionId;
  raceId: string;
  subraceId?: string;
  specialHeritageId?: string;
  classId: string;
}): CharacterState {
  const race = getRaceById(opts.raceId);
  const sub = getSubraceById(opts.raceId, opts.subraceId);
  const cls = getClassById(opts.classId);
  const hitDie = cls?.hitDie ?? 10;
  const factionThemeId = getAutoFactionFrameForCharacter({ faction: opts.faction });
  const themeId = getAutoThemeForCharacter({
    raceId: opts.raceId,
    subraceId: opts.subraceId,
    specialHeritageId: opts.specialHeritageId,
    faction: opts.faction,
  });
  const classAccentId = getAutoClassAccentForCharacter({
    classes: [{ classId: opts.classId, level: 1 }],
  });

  return {
    id: newId(),
    name: opts.name.trim() || `${sub?.name ?? race?.name ?? 'Hero'} ${cls?.name ?? 'Adventurer'}`,
    playerName: 'Player',
    alignment: opts.faction === 'horde' ? 'Chaotic Neutral' : 'Neutral Good',
    xp: 0,
    faction: opts.faction,
    raceId: opts.raceId,
    ...(opts.subraceId ? { subraceId: opts.subraceId } : {}),
    ...(opts.specialHeritageId ? { specialHeritageId: opts.specialHeritageId } : {}),
    useTashaCustomOrigin: Boolean(race?.extendedOnly || sub?.extendedOnly),
    extendedContentEnabled: Boolean(race?.extendedOnly || sub?.extendedOnly || cls?.id === 'evoker'),
    themePreference: {
      factionThemeMode: 'auto',
      factionThemeId,
      themeId,
      mode: 'auto',
      classAccentMode: 'auto',
      classAccentId,
    },
    classes: [{ classId: opts.classId, level: 1 }],
    abilityScoreMethod: 'standard_array',
    baseAbilities: { str: 14, dex: 13, con: 15, int: 10, wis: 12, cha: 8 },
    asiLevels: {},
    featIds: [],
    featAsiChoices: {},
    skillProficiencies: { perception: 1, athletics: 1 },
    savingThrowProficiencies: [],
    extraLanguages: [],
    extraToolProficiencies: [],
    hpRolls: [hitDie],
    currentHp: hitDie + 2,
    tempHp: 0,
    hitDiceUsed: { d4: 0, d6: 0, d8: 0, d10: 0, d12: 0 },
    deathSaves: { successes: 0, failures: 0 },
    inspiration: false,
    resourceCurrent: {},
    spellSlotsUsed: {},
    pactSlotsUsed: 0,
    knownSpellIds: [],
    preparedSpellIds: [],
    inventory: [],
    currency: { cp: 0, sp: 0, ep: 0, gp: cls?.startingWealthAverageGp ?? 100, pp: 0 },
    activeConditions: [],
    exhaustionLevel: 0,
    personalityTraits: '',
    ideals: '',
    bonds: '',
    flaws: '',
    age: '',
    height: '',
    weight: '',
    eyes: '',
    skin: '',
    hair: '',
    allies: '',
    backstory: '',
    treasureNotes: '',
    professions: [],
    customResistances: {},
    customTraits: [],
    customAttacks: [],
    attackNotes: '',
    factionOrgName: opts.faction === 'horde' ? 'Orgrimmar Vanguard' : opts.faction === 'alliance' ? 'Stormwind Vanguard' : 'Independent',
    activeCompanionIds: [],
    additionalFeaturesNotes: '',
    manualOverrides: {},
    levelHistory: [],
    updatedAt: new Date().toISOString(),
  };
}

export function createProfileFromPreset(presetId: string, customName?: string): CharacterState {
  const now = new Date().toISOString();
  switch (presetId) {
    case 'tauren_warrior':
      return {
        ...createCustomStubProfile({
          name: customName || 'Baine-Sworn Korg',
          faction: 'horde',
          raceId: 'tauren',
          subraceId: 'mulgore_tauren',
          classId: 'warrior',
        }),
        classes: [{ classId: 'warrior', level: 5, specializationId: 'arms' }],
        backgroundId: 'soldier',
        baseAbilities: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
        subraceAsiChoices: { str: 1 },
        asiLevels: { 4: { str: 2 } },
        skillProficiencies: { athletics: 1, intimidation: 1, survival: 1, perception: 1 },
        hpRolls: [10, 6, 6, 6, 6],
        currentHp: 54,
        resourceCurrent: { rage_points: 2, second_wind: 1, action_surge: 1 },
        inventory: [
          { instanceId: 'inv-1', itemId: 'greataxe', quantity: 1, equipped: true },
          { instanceId: 'inv-2', itemId: 'chain_mail', quantity: 1, equipped: true },
        ],
        professions: [
          { id: 'blacksmithing', name: 'Blacksmithing', skill: 290, maxSkill: 375 },
          { id: 'mining', name: 'Mining', skill: 300, maxSkill: 375 },
        ],
        personalityTraits: 'Speaks slowly and carries every fallen comrade’s totem in battle.',
        ideals: 'Honor the Earthmother and stand as an unbreakable shield for Thunder Bluff.',
        bonds: 'Sworn to protect High Chieftain Baine Bloodhoof and the plains of Mulgore.',
        flaws: 'Refuses to retreat while an ally remains in danger.',
        factionOrgName: 'Bloodhoof Brave Company',
        allies: 'Baine Bloodhoof, Hamuul Runetotem, Orgrimmar Outriders',
        allyEntries: [
          {
            id: 'ally_korg_1',
            name: 'Bloodhoof Brave Company',
            roleTag: 'Organization',
            symbolRelPath: 'More icons/147px-Tauren_Crest.png',
            description: 'Defenders of Mulgore and Thunder Bluff serving under High Chieftain Baine Bloodhoof.',
          },
          {
            id: 'ally_korg_2',
            name: 'Orgrimmar Outriders',
            roleTag: 'Ally',
            symbolRelPath: 'More icons/144px-Horde_Crest.png',
            description: 'Horde vanguard scouts operating along the Barrens and Ashenvale borders.',
          },
        ],
        backstory: 'Raised on the windswept mesas of Mulgore, Korg forged his greataxe in Bloodhoof Village before marching with the Horde across Outland and Northrend.',
        updatedAt: now,
      };
    case 'night_elf_hunter':
      return {
        ...createCustomStubProfile({
          name: customName || 'Sylvara Moonstalker',
          faction: 'alliance',
          raceId: 'night_elf',
          subraceId: 'darnassus_night_elf',
          classId: 'hunter',
        }),
        classes: [
          {
            classId: 'hunter',
            level: 5,
            specializationId: 'marksmanship',
            selectedOptions: { hunting_tactics: ['lone_wolf'] },
          },
        ],
        backgroundId: 'outlander',
        baseAbilities: { str: 10, dex: 15, con: 14, int: 10, wis: 13, cha: 8 },
        subraceAsiChoices: { wis: 1 },
        asiLevels: { 4: { dex: 1, wis: 1 } },
        skillProficiencies: { perception: 1, stealth: 1, survival: 1, nature: 1, athletics: 1 },
        hpRolls: [10, 6, 6, 6, 6],
        currentHp: 44,
        resourceCurrent: { focus_dice: 4, wild_lore: 2 },
        knownSpellIds: ['hunters_mark', 'pass_without_trace'],
        inventory: [
          { instanceId: 'inv-1', itemId: 'longbow', quantity: 1, equipped: true },
          { instanceId: 'inv-2', itemId: 'rifle', quantity: 1, equipped: true },
          { instanceId: 'inv-3', itemId: 'throwing_glaive', quantity: 1, equipped: true },
          { instanceId: 'inv-4', itemId: 'studded_leather_armor', quantity: 1, equipped: true },
        ],
        professions: [
          { id: 'leatherworking', name: 'Leatherworking', skill: 275, maxSkill: 375 },
          { id: 'skinning', name: 'Skinning', skill: 300, maxSkill: 375 },
        ],
        activeCompanionIds: ['beast_of_the_land'],
        personalityTraits: 'Silent beneath the boughs; prefers the company of owls and starlight.',
        ideals: 'Balance in the wilds must be defended with swift arrows and sharper patience.',
        bonds: 'Carries an enchanted feather gifted by the Sentinels of Astranaar.',
        flaws: 'Slow to trust arcane practitioners after the War of the Ancients.',
        factionOrgName: 'Silverwing Sentinels',
        allies: 'Tyrande Whisperwind, Shandris Feathermoon, Cenarion Circle Scouts',
        allyEntries: [
          {
            id: 'ally_sylvara_1',
            name: 'Silverwing Sentinels',
            roleTag: 'Guild',
            symbolRelPath: 'More icons/167px-Night_Elf_Crest.png',
            description: 'Ashenvale forest guardians sworn to defend Kaldorei sacred groves.',
          },
          {
            id: 'ally_sylvara_2',
            name: 'Dream Wardens',
            roleTag: 'Order',
            symbolRelPath: 'More icons/180px-MajorFactionsIcons-DreamWardens.png',
            description: 'Cenarion allies preserving the Emerald Dream and wilds of Azeroth.',
          },
        ],
        backstory: 'Patrolled the moonlit canopy of Ashenvale for centuries before riding south to reinforce Alliance outposts.',
        updatedAt: now,
      };
    case 'blood_elf_mage':
      return {
        ...createCustomStubProfile({
          name: customName || 'Kaelen Sunstrider',
          faction: 'horde',
          raceId: 'blood_elf',
          subraceId: 'silvermoon_blood_elf',
          classId: 'mage',
        }),
        classes: [{ classId: 'mage', level: 3, specializationId: 'arcane' }],
        backgroundId: 'sage',
        baseAbilities: { str: 8, dex: 14, con: 13, int: 15, wis: 12, cha: 10 },
        subraceAsiChoices: { int: 1 },
        skillProficiencies: { arcana: 1, history: 1, investigation: 1, persuasion: 1 },
        hpRolls: [6, 4, 4],
        currentHp: 17,
        resourceCurrent: { evocation_recovery: 1, arcane_brilliance: 3, arcane_charges: 2 },
        knownSpellIds: ['arcane_blast', 'fire_bolt', 'magic_missile', 'shield', 'misty_step'],
        preparedSpellIds: ['magic_missile', 'shield', 'misty_step'],
        inventory: [
          { instanceId: 'inv-1', itemId: 'quarterstaff', quantity: 1, equipped: true },
          { instanceId: 'inv-2', itemId: 'dagger', quantity: 1, equipped: true },
        ],
        professions: [
          { id: 'enchanting', name: 'Enchanting', skill: 275, maxSkill: 375 },
          { id: 'tailoring', name: 'Tailoring', skill: 260, maxSkill: 375 },
        ],
        personalityTraits: 'Speaks with measured Quel’Thalas poise until an arcane spell ignites.',
        ideals: 'Knowledge and Light alike must restore the Sunwell and defend Silvermoon.',
        bonds: 'Sworn to the Magisters of Silvermoon and the preservation of ley-line lore.',
        flaws: 'Cannot resist testing volatile arcane theory in live combat.',
        factionOrgName: 'Magisters of Silvermoon',
        allies: 'Grand Magister Rommath, Archmage Aethas Sunreaver',
        allyEntries: [
          {
            id: 'ally_kaelen_1',
            name: 'Silvermoon Court',
            roleTag: 'Organization',
            symbolRelPath: 'More icons/SilvermoonCourt-MajorFactionsIcons.png',
            description: 'Archmages and magisters safeguarding Quel’Thalas and the Sunwell.',
          },
          {
            id: 'ally_kaelen_2',
            name: 'Archmage Aethas Sunreaver',
            roleTag: 'Ally',
            symbolRelPath: 'crests/mage.png',
            description: 'Sunreaver emissary and Dalaran arcane confidant.',
          },
        ],
        backstory: 'Survived the fall of Silvermoon and mastered Arcane Charges among the Sunfury spires.',
        updatedAt: now,
      };
    case 'dracthyr_evoker':
    default:
      return {
        ...createCustomStubProfile({
          name: customName || 'Scalecommander Veris',
          faction: 'alliance',
          raceId: 'dracthyr',
          subraceId: 'obsidian_warders_dracthyr',
          classId: 'evoker',
        }),
        classes: [{ classId: 'evoker', level: 3, specializationId: 'aspectral_sorcery' }],
        backgroundId: 'adept',
        useTashaCustomOrigin: true,
        tashaAsi: { cha: 2, con: 1 },
        extendedContentEnabled: true,
        baseAbilities: { str: 10, dex: 14, con: 13, int: 12, wis: 8, cha: 15 },
        skillProficiencies: { arcana: 1, perception: 1, intimidation: 1, insight: 1 },
        hpRolls: [6, 4, 4],
        currentHp: 20,
        resourceCurrent: { sorcery_points: 3 },
        knownSpellIds: ['fire_bolt', 'chromatic_breath', 'shield', 'scorching_ray'],
        inventory: [
          { instanceId: 'inv-1', itemId: 'studded_leather_armor', quantity: 1, equipped: true },
          { instanceId: 'inv-2', itemId: 'dagger', quantity: 1, equipped: true },
        ],
        professions: [
          { id: 'inscription', name: 'Inscription', skill: 240, maxSkill: 375 },
          { id: 'jewelcrafting', name: 'Jewelcrafting', skill: 215, maxSkill: 375 },
        ],
        personalityTraits: 'Catalogues mortal customs with clinical fascination and draconic dignity.',
        ideals: 'The five Dragonflights were meant to stand united against primordial ruin.',
        bonds: 'Loyal to the Obsidian Warders and the newly awakened Weyrn.',
        flaws: 'Assumes ancient draconic authority settles every mortal debate.',
        factionOrgName: 'Obsidian Warders',
        allies: 'Scalecommander Azurathel, Wrathion',
        allyEntries: [
          {
            id: 'ally_veris_1',
            name: 'Valdrakken Accord',
            roleTag: 'Order',
            symbolRelPath: 'More icons/180px-MajorFactionsIcons-ValdrakkenAccord.png',
            description: 'United Dragonflight coalition overseeing the Dragon Isles and awakened Weyrns.',
          },
          {
            id: 'ally_veris_2',
            name: 'Scalecommander Azurathel',
            roleTag: 'Ally',
            symbolRelPath: 'More icons/158px-Dracthyr_Crest.png',
            description: 'Commander of the Obsidian Warders who led the Alliance-bound Weyrn.',
          },
        ],
        backstory: 'Awakened from stasis beneath the Forbidden Reach wielding the combined magic of the five Aspects.',
        updatedAt: now,
      };
  }
}
