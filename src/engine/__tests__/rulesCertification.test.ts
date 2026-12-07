import { describe, expect, it } from 'vitest';
import {
  applyLongRest,
  applyShortRest,
  computeCharacterStats,
} from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('v1.0 Rules Certification — 5 Golden Reference Heroes & 5e/CoA Edge Cases', () => {
  it('Reference 1 (Lv1 Martial): Mulgore Tauren Warrior with Chain Mail, Shield & Longsword', () => {
    const hero = makeBaseCharacter({
      name: 'Baine Bloodhoof Jr.',
      faction: 'horde',
      raceId: 'tauren',
      subraceId: 'mulgore_tauren',
      subraceAsiChoices: { str: 1 },
      useTashaCustomOrigin: false,
      backgroundId: 'soldier',
      classes: [{ classId: 'warrior', level: 1 }],
      baseAbilities: { str: 15, dex: 12, con: 14, int: 8, wis: 13, cha: 10 },
      skillProficiencies: { athletics: 1, intimidation: 1, perception: 1 },
      hpRolls: [10],
      inventory: [
        { instanceId: 'arm-1', itemId: 'chain_mail', quantity: 1, equipped: true },
        { instanceId: 'sh-1', itemId: 'shield', quantity: 1, equipped: true },
        { instanceId: 'wp-1', itemId: 'longsword', quantity: 1, equipped: true },
      ],
    });

    const stats = computeCharacterStats(hero);

    expect(stats.totalLevel).toBe(1);
    expect(stats.proficiencyBonus).toBe(2);
    expect(stats.abilities).toEqual({ str: 16, dex: 12, con: 16, int: 8, wis: 13, cha: 10 });
    expect(stats.maxHp).toBe(14); // 10 (d10) + 3 (CON) + 1 (Tauren Endurance)
    expect(stats.armorClass).toBe(18); // Chain Mail (16) + Shield (2)
    expect(stats.savingThrows.str).toMatchObject({ bonus: 5, proficient: true });
    expect(stats.savingThrows.con).toMatchObject({ bonus: 5, proficient: true });
    expect(stats.skills.athletics.bonus).toBe(5);
    expect(stats.skills.perception.bonus).toBe(3);
    expect(stats.passivePerception).toBe(13);
    expect(stats.weaponAttacks[0]).toMatchObject({
      name: 'Longsword',
      attackBonus: 5,
      damageExpression: '1d8 + 3',
    });
    expect(stats.resourcePools.find((p) => p.id === 'second_wind')?.max).toBe(1);
    expect(stats.activeConditionReminders.some((r) => r.includes('Stealth'))).toBe(true);
  });

  it('Reference 2 (Lv5 Full Caster): Silvermoon Blood Elf Arcane Mage with Noble Background', () => {
    const hero = makeBaseCharacter({
      name: 'Kaelas Sunstrider',
      faction: 'horde',
      raceId: 'blood_elf',
      subraceId: 'silvermoon_blood_elf',
      subraceAsiChoices: { int: 1 },
      backgroundId: 'noble',
      classes: [{ classId: 'mage', level: 5, specializationId: 'arcane' }],
      baseAbilities: { str: 8, dex: 14, con: 14, int: 15, wis: 12, cha: 10 },
      asiLevels: { 4: { int: 2 } },
      skillProficiencies: { arcana: 1, history: 1, persuasion: 1 },
      hpRolls: [6, 4, 4, 4, 4],
    });

    const stats = computeCharacterStats(hero);

    expect(stats.proficiencyBonus).toBe(3);
    expect(stats.abilities.dex).toBe(16);
    expect(stats.abilities.int).toBe(18);
    expect(stats.maxHp).toBe(32); // 6 + 4*4 + 2*5
    expect(stats.armorClass).toBe(13); // 10 + 3 DEX
    expect(stats.savingThrows.int).toMatchObject({ bonus: 7, proficient: true });
    expect(stats.savingThrows.wis).toMatchObject({ bonus: 4, proficient: true });
    expect(stats.skills.history.bonus).toBe(7); // +4 INT + 3 PB
    expect(stats.skills.persuasion.bonus).toBe(3); // 0 CHA + 3 PB
    expect(stats.spellcasting.spellSaveDc).toBe(15); // 8 + 3 + 4
    expect(stats.spellcasting.spellAttackBonus).toBe(7); // 3 + 4
    expect(stats.spellcasting.spellSlotsMax[1]).toBe(4);
    expect(stats.spellcasting.spellSlotsMax[2]).toBe(3);
    expect(stats.spellcasting.spellSlotsMax[3]).toBe(2);
    expect(stats.spellcasting.spellSlotsMax[4]).toBe(0);
    expect(stats.resistances).toContain('force');
    expect(stats.senses).toContain('Darkvision 60 ft.');
    expect(stats.resourcePools.find((p) => p.id === 'arcane_brilliance')?.max).toBe(4);
    expect(stats.resourcePools.find((p) => p.id === 'arcane_charges')?.max).toBe(5);
  });

  it('Reference 3 (Lv10 Armored Hybrid): Stormwind Human Retribution Paladin with Expertise & Attuned Artifact', () => {
    const hero = makeBaseCharacter({
      name: 'Uther Vanguard',
      faction: 'alliance',
      raceId: 'human',
      subraceId: 'stormwind_human',
      subraceAsiChoices: { str: 1, con: 1, wis: 1 },
      backgroundId: 'crusader',
      classes: [{ classId: 'paladin', level: 10, specializationId: 'retribution' }],
      baseAbilities: { str: 15, dex: 10, con: 13, int: 8, wis: 10, cha: 15 },
      asiLevels: { 4: { str: 2 }, 8: { str: 2 } },
      skillProficiencies: { athletics: 1, persuasion: 2, religion: 1 },
      hpRolls: [10, 6, 6, 6, 6, 6, 6, 6, 6, 6],
      inventory: [{ instanceId: 'plate-1', itemId: 'plate_armor', quantity: 1, equipped: true }],
      customItems: [
        {
          id: 'ashbringer-ref',
          name: 'Shard of Light',
          category: 'artifact',
          rarity: 'artifact',
          quantity: 1,
          weightLb: 6,
          description: 'Radiant relic blade.',
          equipped: true,
          requiresAttunement: true,
          attuned: true,
          modifiers: [
            { id: 'mod-ac', target: 'ac', mode: 'add', value: 1, activeWhen: 'attuned', sourceLabel: 'Shard of Light' },
            { id: 'mod-res', target: 'damageResistance', mode: 'grant', value: 'necrotic', activeWhen: 'attuned', sourceLabel: 'Shard of Light' },
          ],
          artifactTraits: [
            {
              id: 'trait-1',
              name: 'Blazing Edge',
              unlocked: true,
              description: '+2 Attack and Damage with weapon strikes.',
              modifiers: [
                { id: 'mod-atk', target: 'attackBonus', mode: 'add', value: 2, activeWhen: 'attuned', sourceLabel: 'Blazing Edge' },
                { id: 'mod-dmg', target: 'damageBonus', mode: 'add', value: 2, activeWhen: 'attuned', sourceLabel: 'Blazing Edge' },
              ],
            },
          ],
        },
      ],
    });

    const stats = computeCharacterStats(hero);

    expect(stats.proficiencyBonus).toBe(4);
    expect(stats.abilities).toMatchObject({ str: 20, con: 14, cha: 16 });
    expect(stats.maxHp).toBe(84); // (10 + 9*6) + 2*10
    expect(stats.armorClass).toBe(19); // Plate (18) + Artifact (+1)
    expect(stats.resistances).toContain('necrotic');
    // Paladin Lv6+ Aura of Protection adds CHA (+3) to all saves
    expect(stats.savingThrows.wis).toMatchObject({ bonus: 7, proficient: true }); // 0 + 4 PB + 3 Aura
    expect(stats.savingThrows.con).toMatchObject({ bonus: 5, proficient: false }); // 2 CON + 3 Aura
    expect(stats.skills.persuasion.bonus).toBe(11); // 3 CHA + 2*4 PB (Expertise)
    expect(stats.spellcasting.spellSaveDc).toBe(15); // 8 + 4 + 3 CHA
    expect(stats.spellcasting.spellAttackBonus).toBe(7);
    expect(stats.spellcasting.spellSlotsMax[1]).toBe(4);
    expect(stats.spellcasting.spellSlotsMax[2]).toBe(3);
    expect(stats.spellcasting.spellSlotsMax[3]).toBe(2);
    expect(stats.resourcePools.find((p) => p.id === 'lay_on_hands')?.max).toBe(50);
  });

  it('Reference 4 (Lv15 Runic & Pact Casters): Undead Unholy Death Knight & Warlock Short/Long Rest', () => {
    const dk = makeBaseCharacter({
      name: 'Thassarian Shadowbane',
      faction: 'horde',
      raceId: 'undead',
      subraceId: 'undead_human',
      subraceAsiChoices: { str: 1, con: 1, cha: 1 },
      backgroundId: 'outsider',
      classes: [{ classId: 'death_knight', level: 15, specializationId: 'unholy' }],
      baseAbilities: { str: 15, dex: 10, con: 14, int: 8, wis: 12, cha: 13 },
      asiLevels: { 4: { str: 2 }, 8: { str: 2 }, 12: { cha: 2 } },
      hpRolls: Array(15).fill(6).map((v, i) => (i === 0 ? 10 : v)),
      resourceCurrent: { runes: 2 },
      spellSlotsUsed: { 1: 2 },
      exhaustionLevel: 1,
      currentHp: 50,
    });

    const dkStats = computeCharacterStats(dk);
    expect(dkStats.proficiencyBonus).toBe(5);
    expect(dkStats.resistances).toContain('poison');
    expect(dkStats.creatureTypes).toEqual(expect.arrayContaining(['Humanoid', 'Undead']));
    expect(dkStats.senses).toContain('Darkvision 60 ft.');
    const runes = dkStats.resourcePools.find((p) => p.id === 'runes');
    expect(runes).toMatchObject({ max: 5, current: 2 });
    expect(runes?.description).toContain('Rune Damage: 3d8');
    expect(dkStats.spellcasting.spellSlotsMax[4]).toBe(2);

    const dkAfterShort = applyShortRest(dk, dkStats.resourcePools, { d10: 2 }, 12, dkStats.maxHp);
    expect(dkAfterShort.resourceCurrent.runes).toBe(3); // +1 Rune per Short Rest
    expect(dkAfterShort.currentHp).toBe(62);
    expect(dkAfterShort.hitDiceUsed.d10).toBe(2);

    const dkAfterLong = applyLongRest(dkAfterShort, dkStats.resourcePools, dkStats.maxHp, dkStats.hitDiceMax);
    expect(dkAfterLong.currentHp).toBe(dkStats.maxHp);
    expect(dkAfterLong.resourceCurrent.runes).toBe(5);
    expect(dkAfterLong.spellSlotsUsed[1] ?? 0).toBe(0);
    expect(dkAfterLong.exhaustionLevel).toBe(0);

    // Lv15 Warlock Pact Magic Short Rest check
    const lock = makeBaseCharacter({
      raceId: 'undead',
      subraceId: 'undead_human',
      classes: [{ classId: 'warlock', level: 15, specializationId: 'affliction' }],
      pactSlotsUsed: 3,
      hpRolls: Array(15).fill(4).map((v, i) => (i === 0 ? 6 : v)),
    });
    const lockStats = computeCharacterStats(lock);
    expect(lockStats.spellcasting.pactSlotsMax).toBe(3);
    expect(lockStats.spellcasting.pactSlotLevel).toBe(5);
    const lockAfterShort = applyShortRest(lock, lockStats.resourcePools, {}, 0, lockStats.maxHp);
    expect(lockAfterShort.pactSlotsUsed).toBe(0);
  });

  it('Reference 5 (Lv20 Capstone): Darnassus Night Elf Arms Warrior with Custom Background & Flexible Bonuses', () => {
    const hero = makeBaseCharacter({
      name: 'Shandris Feathermoon',
      faction: 'alliance',
      raceId: 'night_elf',
      subraceId: 'darnassus_night_elf',
      useTashaCustomOrigin: true,
      tashaAsi: { str: 2, con: 1 },
      backgroundId: 'custom',
      customBackground: {
        name: 'Sentinel Commander',
        skillProficiencies: ['stealth', 'survival'],
        toolProficiencies: ["Cartographer's Tools"],
        languages: ['Thalassian'],
        featureName: 'Moonlit Dispatch',
        featureDescription: 'Free lodging and scouts at Night Elf outposts.',
      },
      classes: [{ classId: 'warrior', level: 20, specializationId: 'arms' }],
      baseAbilities: { str: 15, dex: 14, con: 15, int: 10, wis: 12, cha: 8 },
      asiLevels: {
        4: { str: 2 },
        6: { con: 2 },
        8: { con: 2 },
        12: { str: 1 },
      },
      skillProficiencies: { athletics: 1, perception: 1 },
      hpRolls: Array(20).fill(6).map((v, i) => (i === 0 ? 10 : v)),
    });

    const stats = computeCharacterStats(hero);

    expect(stats.totalLevel).toBe(20);
    expect(stats.proficiencyBonus).toBe(6);
    expect(stats.abilities).toMatchObject({ str: 20, dex: 14, con: 20 });
    expect(stats.maxHp).toBe((10 + 19 * 6) + 5 * 20); // 124 + 100 = 224
    expect(stats.speeds.walk).toBe(35); // Night Elf 30 + Darnassus Quickness +5
    expect(stats.skills.stealth.bonus).toBe(8); // +2 DEX + 6 PB from customBackground
    expect(stats.skills.survival.bonus).toBe(7); // +1 WIS + 6 PB from customBackground
    expect(stats.languages).toContain('Thalassian');
    expect(stats.resourcePools.find((p) => p.id === 'rage_points')?.max).toBe(10);
    expect(stats.resourcePools.find((p) => p.id === 'action_surge')?.max).toBe(2);
    expect(stats.resourcePools.find((p) => p.id === 'indomitable')?.max).toBe(3);
  });

  it('Enforces fixed 5e/CoA edge cases: heavy armor w/ negative DEX, min-1 HP/level, multiclass saves, Monk gating, Priest Lv20 short rest & mod dedupe', () => {
    // 1. Heavy armor ignores negative DEX modifier
    const dumpedDexPaladin = computeCharacterStats(
      makeBaseCharacter({
        baseAbilities: { str: 16, dex: 8, con: 14, int: 10, wis: 10, cha: 12 },
        inventory: [{ instanceId: 'p1', itemId: 'plate_armor', quantity: 1, equipped: true }],
      })
    );
    expect(dumpedDexPaladin.modifiers.dex).toBe(-1);
    expect(dumpedDexPaladin.armorClass).toBe(18);

    // 2. Minimum 1 HP gained per level with low CON & low rolls
    const frailWiz = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'mage', level: 3 }],
        baseAbilities: { str: 8, dex: 10, con: 6, int: 16, wis: 12, cha: 10 }, // CON -2
        hpRolls: [6, 1, 1],
      })
    );
    // Lv1: max(1, 6 - 2) = 4; Lv2: max(1, 1 - 2) = 1; Lv3: max(1, 1 - 2) = 1 => 6
    expect(frailWiz.maxHp).toBe(6);

    // 3. Multiclass saving throws come only from starting class
    const warriorMage = computeCharacterStats(
      makeBaseCharacter({
        classes: [
          { classId: 'warrior', level: 3 },
          { classId: 'mage', level: 2 },
        ],
        hpRolls: [10, 6, 6, 4, 4],
      })
    );
    expect(warriorMage.savingThrows.str.proficient).toBe(true);
    expect(warriorMage.savingThrows.con.proficient).toBe(true);
    expect(warriorMage.savingThrows.int.proficient).toBe(false);
    expect(warriorMage.savingThrows.wis.proficient).toBe(false);

    // 4. Monk armored speed penalty + non-downgraded 1d6 quarterstaff
    const armoredMonk = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'monk', level: 3 }],
        hpRolls: [8, 5, 5],
        inventory: [
          { instanceId: 'la1', itemId: 'leather_armor', quantity: 1, equipped: true },
          { instanceId: 'qs1', itemId: 'quarterstaff', quantity: 1, equipped: true },
        ],
      })
    );
    expect(armoredMonk.speeds.walk).toBe(30); // No +10 ft. Unarmored Movement while armored
    expect(armoredMonk.weaponAttacks[0].damageExpression).toMatch(/^1d6/); // Not downgraded to 1d4

    // 5. Priest Lv20 regains 4 faith_points on Short Rest
    const priest20 = makeBaseCharacter({
      classes: [{ classId: 'priest', level: 20, specializationId: 'holy' }],
      hpRolls: Array(20).fill(4).map((v, i) => (i === 0 ? 6 : v)),
      resourceCurrent: { faith_points: 10 },
    });
    const priestStats = computeCharacterStats(priest20);
    const priestAfterShort = applyShortRest(priest20, priestStats.resourcePools, {}, 0, priestStats.maxHp);
    expect(priestAfterShort.resourceCurrent.faith_points).toBe(14);

    // 6. Duplicate modifier IDs are not double-counted
    const dupHero = computeCharacterStats(
      makeBaseCharacter({
        customItems: [
          {
            id: 'item-a',
            name: 'Ring A',
            category: 'wondrous',
            rarity: 'rare',
            quantity: 1,
            weightLb: 0,
            description: 'Ring A',
            equipped: true,
            requiresAttunement: false,
            attuned: false,
            modifiers: [{ id: 'dup-mod', target: 'ac', mode: 'add', value: 2, activeWhen: 'equipped', sourceLabel: 'Ring A' }],
          },
          {
            id: 'item-b',
            name: 'Ring B',
            category: 'wondrous',
            rarity: 'rare',
            quantity: 1,
            weightLb: 0,
            description: 'Ring B',
            equipped: true,
            requiresAttunement: false,
            attuned: false,
            modifiers: [{ id: 'dup-mod', target: 'ac', mode: 'add', value: 2, activeWhen: 'equipped', sourceLabel: 'Ring B' }],
          },
        ],
      })
    );
    expect(dupHero.armorClass).toBe(14); // 10 + 2 DEX + 2 once (not +4)
  });
});
