import { describe, expect, it } from 'vitest';
import { computeCharacterStats } from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

describe('Classes, Spellcasting & Custom Resource Pools', () => {
  it('enforces approved Hunter Focus Die progression d6 (Lv2) -> d8 (Lv5) -> d10 (Lv9) -> d12 (Lv17)', () => {
    const checkFocus = (level: number, loneWolf = false) => {
      const ch = makeBaseCharacter({
        classes: [
          {
            classId: 'hunter',
            level,
            specializationId: 'marksmanship',
            selectedOptions: loneWolf ? { hunting_tactics: ['lone_wolf'] } : {},
          },
        ],
        hpRolls: Array(level).fill(6),
      });
      return computeCharacterStats(ch).resourcePools.find((p) => p.id === 'focus_dice');
    };

    expect(checkFocus(1)).toBeUndefined(); // Unlocked at Lv2
    expect(checkFocus(2)).toMatchObject({ max: 2, dieSize: 'd6' });
    expect(checkFocus(5)).toMatchObject({ max: 4, dieSize: 'd8' });
    expect(checkFocus(6, true)).toMatchObject({ max: 5, dieSize: 'd8' }); // Lone Wolf +1 at Lv6
    expect(checkFocus(9)).toMatchObject({ max: 5, dieSize: 'd10' });
    expect(checkFocus(14, true)).toMatchObject({ max: 8, dieSize: 'd10' }); // 6 + 2 Lone Wolf
    expect(checkFocus(17)).toMatchObject({ max: 7, dieSize: 'd12' });
  });

  it('switches Feral Druid and Enhancement Shaman from Full Caster (Lv1-2) to Half Caster (Lv3+)', () => {
    const druidLv2 = computeCharacterStats(
      makeBaseCharacter({ classes: [{ classId: 'druid', level: 2 }], hpRolls: [8, 5] })
    );
    expect(druidLv2.spellcasting.spellSlotsMax[1]).toBe(3);

    const feralLv3 = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'druid', level: 3, specializationId: 'feral' }],
        hpRolls: [8, 5, 5],
      })
    );
    expect(feralLv3.spellcasting.spellSlotsMax[1]).toBe(3);
    expect(feralLv3.spellcasting.spellSlotsMax[2]).toBe(0); // Half-caster Lv3 has no 2nd-level slots yet

    const balanceLv3 = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'druid', level: 3, specializationId: 'balance' }],
        hpRolls: [8, 5, 5],
      })
    );
    expect(balanceLv3.spellcasting.spellSlotsMax[1]).toBe(4);
    expect(balanceLv3.spellcasting.spellSlotsMax[2]).toBe(2);

    const enhLv5 = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'shaman', level: 5, specializationId: 'enhancement' }],
        hpRolls: [8, 5, 5, 5, 5],
      })
    );
    expect(enhLv5.spellcasting.spellSlotsMax[1]).toBe(4);
    expect(enhLv5.spellcasting.spellSlotsMax[2]).toBe(2);
    expect(enhLv5.spellcasting.spellSlotsMax[3]).toBe(0);
  });

  it('computes Death Knight Runes, Demon Hunter Fel Points/Chaos Die, Priest Faith Points, and Evoker Essence', () => {
    const dk = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'undead',
        subraceId: 'undead_human',
        classes: [{ classId: 'death_knight', level: 7, specializationId: 'frost_dk' }],
        hpRolls: Array(7).fill(6),
      })
    );
    const runes = dk.resourcePools.find((p) => p.id === 'runes');
    expect(runes?.max).toBe(3);
    expect(runes?.description).toContain('Rune Damage: 2d8');

    const dh = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'night_elf',
        specialHeritageId: 'felsworn',
        classes: [{ classId: 'demon_hunter', level: 9, specializationId: 'havoc' }],
        hpRolls: Array(9).fill(5),
      })
    );
    expect(dh.resourcePools.find((p) => p.id === 'fel_points')).toMatchObject({ max: 6, dieSize: 'd8' });

    const priest = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'priest', level: 4, specializationId: 'discipline' }],
        hpRolls: [6, 4, 4, 4],
      })
    );
    expect(priest.resourcePools.find((p) => p.id === 'faith_points')?.max).toBe(4);

    const evoker = computeCharacterStats(
      makeBaseCharacter({
        raceId: 'dracthyr',
        subraceId: 'obsidian_warders_dracthyr',
        classes: [{ classId: 'evoker', level: 5, specializationId: 'aspectral_sorcery' }],
        hpRolls: [6, 4, 4, 4, 4],
      })
    );
    expect(evoker.resourcePools.find((p) => p.id === 'sorcery_points')?.max).toBe(5);
    expect(evoker.spellcasting.spellSlotsMax[3]).toBe(2);
  });
});
