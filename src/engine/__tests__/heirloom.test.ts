import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyDawnRecharge,
  applyLongRest,
  applyShortRest,
  collectGrantedSpells,
  computeCharacterStats,
  computeHeirloomSpiritSpent,
  computeWeaponMasteryDc,
} from '../index.js';
import { parseAndValidateProfileJson } from '../../services/importValidation.js';
import {
  clearMemoryFallbackStorage,
  isUsingMemoryFallback,
  safeGetLocalStorageItem,
  safeRemoveLocalStorageItem,
  safeSetLocalStorageItem,
} from '../../services/localStorageUtils.js';
import type { CharacterState, CustomItemEntry } from '../../types/index.js';
import { makeBaseCharacter } from './testHelpers.js';

afterEach(() => {
  vi.unstubAllGlobals();
  clearMemoryFallbackStorage();
});

function makeHeirloomHammer(): CustomItemEntry {
  return {
    id: 'heirloom_sunhammer',
    name: 'Ancestral Sunhammer',
    category: 'heirloom',
    rarity: 'heirloom',
    isHeirloom: true,
    spiritPointsMax: 3,
    quantity: 1,
    weightLb: 4,
    equipped: true,
    requiresAttunement: false,
    attuned: false,
    damageDice: '1d6',
    damageType: 'bludgeoning',
    rangeLabel: '5 ft.',
    weaponProperties: 'Versatile (1d8)',
    weaponMastery: {
      name: 'Topple',
      ability: 'str',
      saveAbility: 'con',
      notes: 'Target makes a CON save or falls Prone.',
    },
    upgrades: [
      {
        id: 'up_radiant_strike',
        name: 'Radiant Strike',
        level: 1,
        spiritCost: 1,
        limited: true,
        description: 'Deal +1d6 radiant damage on hit.',
        maxUses: 2,
        currentUses: 1,
        recharge: 'short',
      },
      {
        id: 'up_sun_bulwark',
        name: 'Bulwark of Dawn',
        level: 3,
        spiritCost: 2,
        limited: true,
        description: 'Grant 1d8 temporary HP as a reaction.',
        maxUses: 1,
        currentUses: 0,
        recharge: 'long',
      },
      {
        id: 'up_dawn_flare',
        name: 'Solar Flare',
        spiritCost: 0,
        description: 'Emit bright sunlight for 1 minute.',
        maxUses: 1,
        currentUses: 0,
        recharge: 'dawn',
      },
      {
        id: 'up_manual_seal',
        name: 'Ancestral Seal',
        spiritCost: 0,
        description: 'Manual campaign charge.',
        maxUses: 1,
        currentUses: 0,
        recharge: 'none',
      },
    ],
    modifiers: [],
    grantedSpells: [
      {
        id: 'gs_sacred_flame',
        spellId: 'sacred_flame',
        usesMax: 2,
        usesRemaining: 1,
        recharge: 'long',
        fixedAttackBonus: 4,
        fixedSaveDc: 12,
      },
    ],
    ancestralLore: 'Forged in the Light.\n\nPassed down through three generations of Silver Hand champions.',
    description: 'Evolving ancestral mace.',
  };
}

describe('WoW Heirloom System & file:// Resilience', () => {
  it('computes Spirit Point totals and Weapon Mastery DC (8 + ability mod + PB)', () => {
    const hammer = makeHeirloomHammer();
    expect(computeHeirloomSpiritSpent(hammer.upgrades)).toBe(3);
    expect(computeWeaponMasteryDc(3, 2)).toBe(13);

    const hero = makeBaseCharacter({
      classes: [{ classId: 'paladin', level: 4 }], // PB +2
      baseAbilities: { str: 16, dex: 10, con: 14, int: 10, wis: 12, cha: 14 }, // STR +3
      customItems: [hammer],
    });
    const stats = computeCharacterStats(hero);
    const atk = stats.weaponAttacks.find((w) => w.itemId === 'heirloom_sunhammer')!;
    expect(atk).toBeDefined();
    expect(atk.isHeirloom).toBe(true);
    expect(atk.rarity).toBe('heirloom');
    expect(atk.weaponProperties).toBe('Versatile (1d8)');
    expect(atk.mastery?.dc).toBe(13);
    expect(atk.mastery?.formattedLabel).toBe('Topple — CON Save DC 13');
  });

  it('recovers independent Heirloom upgrade uses accurately on Short Rest, Long Rest, and Dawn Recharge', () => {
    const hero = makeBaseCharacter({
      classes: [{ classId: 'warrior', level: 3 }],
      hpRolls: [10, 6, 6],
      customItems: [makeHeirloomHammer()],
    });
    const stats = computeCharacterStats(hero);

    // Short Rest restores only 'short' upgrade uses
    const afterShort = applyShortRest(hero, stats.resourcePools, {}, 0, stats.maxHp);
    const shortUpgrades = afterShort.customItems![0].upgrades!;
    expect(shortUpgrades.find((u) => u.id === 'up_radiant_strike')?.currentUses).toBe(2);
    expect(shortUpgrades.find((u) => u.id === 'up_sun_bulwark')?.currentUses).toBe(0);
    expect(shortUpgrades.find((u) => u.id === 'up_dawn_flare')?.currentUses).toBe(0);
    expect(shortUpgrades.find((u) => u.id === 'up_manual_seal')?.currentUses).toBe(0);

    // Dawn Recharge restores only 'dawn' upgrade uses
    const afterDawn = applyDawnRecharge(afterShort);
    const dawnUpgrades = afterDawn.customItems![0].upgrades!;
    expect(dawnUpgrades.find((u) => u.id === 'up_dawn_flare')?.currentUses).toBe(1);
    expect(dawnUpgrades.find((u) => u.id === 'up_sun_bulwark')?.currentUses).toBe(0);
    expect(dawnUpgrades.find((u) => u.id === 'up_manual_seal')?.currentUses).toBe(0);

    // Long Rest restores 'short', 'long', and 'dawn' upgrades + granted spell uses, while leaving 'none' untouched
    const afterLong = applyLongRest(hero, stats.resourcePools, stats.maxHp, stats.hitDiceMax);
    const longUpgrades = afterLong.customItems![0].upgrades!;
    expect(longUpgrades.find((u) => u.id === 'up_radiant_strike')?.currentUses).toBe(2);
    expect(longUpgrades.find((u) => u.id === 'up_sun_bulwark')?.currentUses).toBe(1);
    expect(longUpgrades.find((u) => u.id === 'up_dawn_flare')?.currentUses).toBe(1);
    expect(longUpgrades.find((u) => u.id === 'up_manual_seal')?.currentUses).toBe(0);
    expect(afterLong.customItems![0].grantedSpells![0].usesRemaining).toBe(2);
  });

  it('preserves fixed attack bonus and fixed save DC on Heirloom granted spells', () => {
    const hero = makeBaseCharacter({
      classes: [{ classId: 'warrior', level: 1 }], // Non-caster martial
      customItems: [makeHeirloomHammer()],
    });
    const granted = collectGrantedSpells(hero);
    expect(granted).toHaveLength(1);
    expect(granted[0].sourceRarity).toBe('heirloom');
    expect(granted[0].fixedAttackBonus).toBe(4);
    expect(granted[0].fixedSaveDc).toBe(12);
    expect(granted[0].entry.usesRemaining).toBe(1);
    expect(granted[0].entry.usesMax).toBe(2);
  });

  it('maintains 100% backward compatibility with v1.0.0 character JSON exports', () => {
    const v100Payload = {
      id: 'char_legacy_v100',
      name: 'Varian Legacy',
      playerName: 'Player',
      alignment: 'Lawful Good',
      xp: 900,
      faction: 'alliance',
      raceId: 'human',
      subraceId: 'stormwind_human',
      useTashaCustomOrigin: false,
      extendedContentEnabled: false,
      classes: [{ classId: 'warrior', level: 3, specializationId: 'arms' }],
      abilityScoreMethod: 'standard_array',
      baseAbilities: { str: 15, dex: 13, con: 14, int: 10, wis: 12, cha: 8 },
      hpRolls: [10, 6, 6],
      currentHp: 28,
      tempHp: 0,
      exhaustionLevel: 0,
      customItems: [
        {
          id: 'legacy_blade',
          name: "Shalamayne's Echo",
          category: 'artifact',
          rarity: 'artifact',
          quantity: 1,
          weightLb: 4,
          equipped: true,
          requiresAttunement: true,
          attuned: true,
          damageDice: '1d8',
          damageType: 'slashing',
          modifiers: [],
          description: 'Legacy v1.0.0 artifact.',
        },
      ],
    };

    const validated = parseAndValidateProfileJson(JSON.stringify(v100Payload)) as CharacterState;
    const stats = computeCharacterStats(validated);
    expect(stats.totalLevel).toBe(3);
    expect(stats.weaponAttacks[0].name).toBe("Shalamayne's Echo");
    expect(stats.weaponAttacks[0].isHeirloom).toBeUndefined();
    expect(stats.weaponAttacks[0].mastery).toBeUndefined();
  });

  it('falls back gracefully to in-memory storage when localStorage throws SecurityError under strict file://', () => {
    const secErr = new Error('The operation is insecure.');
    secErr.name = 'SecurityError';
    vi.stubGlobal('localStorage', {
      getItem: () => {
        throw secErr;
      },
      setItem: () => {
        throw secErr;
      },
      removeItem: () => {
        throw secErr;
      },
    });

    expect(() => safeSetLocalStorageItem('hoa.test', '{"ok":true}')).not.toThrow();
    expect(isUsingMemoryFallback()).toBe(true);
    expect(safeGetLocalStorageItem('hoa.test')).toBe('{"ok":true}');
    safeRemoveLocalStorageItem('hoa.test');
    expect(safeGetLocalStorageItem('hoa.test')).toBeNull();
  });
});
