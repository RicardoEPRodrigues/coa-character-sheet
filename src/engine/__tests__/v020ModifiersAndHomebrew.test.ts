import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  importHomebrewPackJson,
  loadHomebrewLibrary,
  saveHomebrewLibrary,
} from '../../services/homebrewStorage.js';
import { clearMemoryFallbackStorage } from '../../services/localStorageUtils.js';
import type {
  CustomConditionEntry,
  CustomFeatureEntry,
  CustomItemEntry,
  CustomSpellEntry,
  HomebrewLibrary,
} from '../../types/index.js';
import {
  applyDawnRecharge,
  applyLongRest,
  applyShortRest,
  collectGrantedSpells,
  computeCharacterStats,
  searchCompendium,
  setCompendiumHomebrew,
} from '../index.js';
import { makeBaseCharacter } from './testHelpers.js';

afterEach(() => {
  setCompendiumHomebrew(null);
  vi.unstubAllGlobals();
  clearMemoryFallbackStorage();
});

describe('v0.2.0 Flexible Modifiers, Artifacts, Homebrew & Theme Gallery Isolation', () => {
  it('evaluates add, set, min, advantage, disadvantage, and grant CustomModifiers with Override Pin precedence', () => {
    const baseline = computeCharacterStats(
      makeBaseCharacter({
        classes: [{ classId: 'mage', level: 5 }],
        baseAbilities: { str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 },
        hpRolls: [6, 4, 4, 4, 4],
      })
    );

    const enhancedChar = makeBaseCharacter({
      classes: [{ classId: 'mage', level: 5 }],
      baseAbilities: { str: 8, dex: 14, con: 12, int: 16, wis: 10, cha: 10 },
      hpRolls: [6, 4, 4, 4, 4],
      customFeatures: [
        {
          id: 'mod_suite',
          name: 'Blessing of the Kirin Tor',
          source: 'Campaign Blessing',
          actionType: 'passive',
          active: true,
          description: 'Broad stat test blessing',
          modifiers: [
            { id: 'm1', target: 'ability:str', mode: 'min', value: 19, activeWhen: 'always', sourceLabel: 'Gauntlets' },
            { id: 'm2', target: 'ability:con', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Amulet' },
            { id: 'm3', target: 'ac', mode: 'add', value: 3, activeWhen: 'always', sourceLabel: 'Ward' },
            { id: 'm4', target: 'maxHp', mode: 'add', value: 10, activeWhen: 'always', sourceLabel: 'Vitality' },
            { id: 'm5', target: 'speed', mode: 'add', value: 10, activeWhen: 'always', sourceLabel: 'Stride' },
            { id: 'm6', target: 'initiative', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Alertness' },
            { id: 'm7', target: 'proficiencyBonus', mode: 'add', value: 1, activeWhen: 'always', sourceLabel: 'Ioun Stone' },
            { id: 'm8', target: 'save:wis', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Cloak' },
            { id: 'm9', target: 'skill:perception', mode: 'add', value: 4, activeWhen: 'always', sourceLabel: 'Sentinel Eyes' },
            { id: 'm10', target: 'passivePerception', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Watchful' },
            { id: 'm11', target: 'spellSaveDc', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Arcane Rod' },
            { id: 'm12', target: 'spellAttackBonus', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Arcane Rod' },
            { id: 'm13', target: 'attackBonus', mode: 'advantage', value: 'Attacks', activeWhen: 'always', sourceLabel: 'Foresight' },
            { id: 'm14', target: 'save:wis', mode: 'advantage', value: 'WIS Saves', activeWhen: 'always', sourceLabel: 'Mind Ward' },
            { id: 'm15', target: 'save:dex', mode: 'disadvantage', value: 'DEX Saves', activeWhen: 'always', sourceLabel: 'Heavy Shackle' },
            { id: 'm16', target: 'damageResistance', mode: 'grant', value: 'Fire', activeWhen: 'always', sourceLabel: 'Fire Ward' },
            { id: 'm17', target: 'damageImmunity', mode: 'grant', value: 'Poison', activeWhen: 'always', sourceLabel: 'Periapt' },
            { id: 'm18', target: 'damageVulnerability', mode: 'grant', value: 'Necrotic', activeWhen: 'always', sourceLabel: 'Curse' },
            { id: 'm19', target: 'extraDamageDice', mode: 'grant', value: '1d6 Radiant', activeWhen: 'always', sourceLabel: 'Sunfire' },
            { id: 'm20', target: 'customNote', mode: 'grant', value: 'Ignore difficult terrain in Dalaran.', activeWhen: 'always', sourceLabel: 'Badge' },
          ],
        },
      ],
    });

    const stats = computeCharacterStats(enhancedChar);
    expect(stats.abilities.str).toBe(19);
    expect(stats.abilities.con).toBe(baseline.abilities.con + 2);
    expect(stats.proficiencyBonus).toBe(baseline.proficiencyBonus + 1);
    expect(stats.armorClass).toBe(baseline.armorClass + 3);
    // Max HP gets +10 direct modifier + 5 HP from CON mod increasing by +1 at Lv 5
    expect(stats.maxHp).toBe(baseline.maxHp + 15);
    expect(stats.speeds.walk).toBe(baseline.speeds.walk + 10);
    expect(stats.initiative).toBe(baseline.initiative + 2);
    expect(stats.savingThrows.wis.bonus).toBe(baseline.savingThrows.wis.bonus + 3); // +2 direct +1 PB
    expect(stats.skills.perception.bonus).toBe(baseline.skills.perception.bonus + 5); // +4 direct +1 PB
    expect(stats.passivePerception).toBe(10 + stats.skills.perception.bonus + 2);
    expect(stats.spellcasting.spellSaveDc).toBe((baseline.spellcasting.spellSaveDc ?? 0) + 3); // +2 DC +1 PB
    expect(stats.spellcasting.spellAttackBonus).toBe((baseline.spellcasting.spellAttackBonus ?? 0) + 3); // +2 atk +1 PB
    expect(stats.rollModifiers.attackAdvantage).toBe(true);
    expect(stats.rollModifiers.saveAdvantage).toContain('wis');
    expect(stats.rollModifiers.saveDisadvantage).toContain('dex');
    expect(stats.resistances).toContain('fire');
    expect(stats.immunities).toContain('poison');
    expect(stats.vulnerabilities).toContain('necrotic');
    expect(stats.extraDamageDice).toEqual([{ formula: '1d6 Radiant', sourceLabel: 'Sunfire' }]);
    expect(stats.customModifierNotes).toEqual([
      { note: 'Ignore difficult terrain in Dalaran.', sourceLabel: 'Badge' },
    ]);

    // Set modifier mode overrides lower computed values
    const withSetAc = computeCharacterStats({
      ...enhancedChar,
      customFeatures: [
        {
          id: 'mod_set',
          name: 'Ironbark Skin',
          source: 'Spell',
          active: true,
          description: 'Sets base AC to 22',
          modifiers: [{ id: 's1', target: 'ac', mode: 'set', value: 22, activeWhen: 'always', sourceLabel: 'Ironbark' }],
        },
      ],
    });
    expect(withSetAc.armorClass).toBe(22);

    // Manual Override Pin always wins over CustomModifiers
    const withPin = computeCharacterStats({
      ...enhancedChar,
      manualOverrides: { ac: 25 },
    });
    expect(withPin.armorClass).toBe(25);
    expect(withPin.activeOverrides).toContain('ac');
  });

  it('enforces Artifact attunement gating, unlocked artifactTraits, charges, dawn recharge & granted spells', () => {
    const ashbringer: CustomItemEntry = {
      id: 'artifact_ashbringer',
      name: 'Ashbringer',
      category: 'artifact',
      rarity: 'artifact',
      quantity: 1,
      weightLb: 6,
      equipped: true,
      requiresAttunement: true,
      attuned: false,
      damageDice: '2d6',
      damageType: 'Slashing',
      charges: { current: 1, max: 5, rechargeRule: 'dawn', rechargeFormula: '1d4+1' },
      modifiers: [
        { id: 'a_atk', target: 'attackBonus', mode: 'add', value: 3, activeWhen: 'attuned', sourceLabel: 'Ashbringer +3' },
        { id: 'a_dmg', target: 'damageBonus', mode: 'add', value: 3, activeWhen: 'attuned', sourceLabel: 'Ashbringer +3' },
        { id: 'a_rad', target: 'extraDamageDice', mode: 'grant', value: '2d6 Radiant', activeWhen: 'attuned', sourceLabel: 'Ashbringer' },
      ],
      artifactTraits: [
        {
          id: 'trait_unlocked',
          name: 'Purge of the Scarlet',
          description: 'Unlocked blessing',
          unlocked: true,
          modifiers: [{ id: 't1', target: 'ac', mode: 'add', value: 2, activeWhen: 'attuned', sourceLabel: 'Purge Ward' }],
        },
        {
          id: 'trait_locked',
          name: 'Awakened Light',
          description: 'Locked trait should stay inactive',
          unlocked: false,
          modifiers: [{ id: 't2', target: 'ac', mode: 'add', value: 10, activeWhen: 'attuned', sourceLabel: 'Locked' }],
        },
      ],
      grantedSpells: [
        { id: 'gs_srd', spellId: 'fire_bolt', chargeCost: 1, usesMax: 3, usesRemaining: 1, recharge: 'dawn' },
        {
          id: 'gs_custom',
          chargeCost: 2,
          usesMax: 1,
          usesRemaining: 0,
          recharge: 'short',
          customSpell: {
            id: 'wake_of_ashes',
            name: 'Wake of Ashes',
            level: 3,
            school: 'Evocation',
            castingTime: '1 action',
            range: 'Self (30-foot cone)',
            components: 'V',
            duration: 'Instantaneous',
            concentration: false,
            ritual: false,
            damageFormula: '4d8',
            damageType: 'Radiant',
            description: 'Unleash purifying light in a 30-foot cone.',
          },
        },
      ],
      description: 'Blade of the Silver Hand.',
    };

    const unattunedChar = makeBaseCharacter({
      customItems: [ashbringer],
      customResources: [
        { id: 'cr_short', name: 'Arcane Surge', max: 2, current: 0, recharge: 'short' },
        { id: 'cr_long', name: 'Holy Nova', max: 1, current: 0, recharge: 'long' },
      ],
    });

    const unattunedStats = computeCharacterStats(unattunedChar);
    expect(unattunedStats.attunedCount).toBe(0);
    expect(unattunedStats.extraDamageDice).toHaveLength(0);
    expect(unattunedStats.grantedSpells).toHaveLength(0);
    expect(collectGrantedSpells(unattunedChar)).toHaveLength(0);

    // Weapon shows in attacks list when equipped, but attuned +3 bonuses only kick in after attuning
    const unattunedWeapon = unattunedStats.weaponAttacks.find((w) => w.itemId === 'artifact_ashbringer');
    expect(unattunedWeapon).toBeDefined();

    const attunedChar = {
      ...unattunedChar,
      customItems: [{ ...ashbringer, attuned: true }],
    };
    const attunedStats = computeCharacterStats(attunedChar);
    expect(attunedStats.attunedCount).toBe(1);
    expect(attunedStats.armorClass).toBe(unattunedStats.armorClass + 2); // +2 from unlocked trait ONLY (not +10 locked)
    expect(attunedStats.extraDamageDice).toEqual([{ formula: '2d6 Radiant', sourceLabel: 'Ashbringer' }]);
    expect(attunedStats.grantedSpells).toHaveLength(2);
    expect(attunedStats.grantedSpells.map((g) => g.spellName)).toEqual(['Fire Bolt', 'Wake of Ashes']);
    const attunedWeapon = attunedStats.weaponAttacks.find((w) => w.itemId === 'artifact_ashbringer')!;
    expect(attunedWeapon.attackBonus).toBe(unattunedWeapon!.attackBonus + 3);
    expect(attunedWeapon.damageExpression).toContain('+ 5'); // STR mod (+2) + Artifact +3
    expect(attunedWeapon.damageExpression).toContain('2d6 Radiant');
    expect(attunedWeapon.charges?.current).toBe(1);
    expect(attunedWeapon.charges?.max).toBe(5);

    // Short rest recovers short-recharge customResource and short-recharge grantedSpell, NOT dawn charges
    const afterShort = applyShortRest(attunedChar, attunedStats.resourcePools, {}, 0, attunedStats.maxHp);
    expect(afterShort.customResources!.find((r) => r.id === 'cr_short')!.current).toBe(2);
    expect(afterShort.customResources!.find((r) => r.id === 'cr_long')!.current).toBe(0);
    expect(afterShort.customItems![0].charges!.current).toBe(1);
    expect(afterShort.customItems![0].grantedSpells![1].usesRemaining).toBe(1);

    // Dawn recharge restores dawn charges and dawn granted spells
    const afterDawn = applyDawnRecharge(afterShort);
    expect(afterDawn.customItems![0].charges!.current).toBe(5);
    expect(afterDawn.customItems![0].grantedSpells![0].usesRemaining).toBe(3);

    // Long rest restores long customResource as well
    const afterLong = applyLongRest(afterDawn, attunedStats.resourcePools, attunedStats.maxHp, {
      d4: 0,
      d6: 0,
      d8: 0,
      d10: 1,
      d12: 0,
    });
    expect(afterLong.customResources!.find((r) => r.id === 'cr_long')!.current).toBe(1);
  });

  it('supports backward-compatible v0.1.0 profiles and inactive vs active custom features/conditions', () => {
    const v010Char = makeBaseCharacter();
    const v010Stats = computeCharacterStats(v010Char);
    expect(v010Stats.attunedCount).toBe(0);
    expect(v010Stats.attunedMax).toBe(3);
    expect(v010Stats.grantedSpells).toEqual([]);
    expect(v010Stats.immunities).toEqual([]);
    expect(v010Stats.vulnerabilities).toEqual([]);

    const toggledChar = makeBaseCharacter({
      customFeatures: [
        {
          id: 'cf_off',
          name: 'Dormant Aura',
          source: 'Test',
          active: false,
          description: 'Should not apply when inactive',
          modifiers: [{ id: 'f1', target: 'ac', mode: 'add', value: 5, activeWhen: 'toggle', sourceLabel: 'Dormant' }],
        },
      ],
      customConditions: [
        {
          id: 'cc_on',
          name: 'Heroism Banner',
          active: true,
          description: '+2 initiative',
          modifiers: [{ id: 'c1', target: 'initiative', mode: 'add', value: 2, activeWhen: 'always', sourceLabel: 'Banner' }],
        },
        {
          id: 'cc_off',
          name: 'Cleared Curse',
          active: false,
          description: 'Inactive curse',
          modifiers: [{ id: 'c2', target: 'ac', mode: 'add', value: -4, activeWhen: 'always', sourceLabel: 'Curse' }],
        },
      ],
    });
    const toggledStats = computeCharacterStats(toggledChar);
    expect(toggledStats.armorClass).toBe(v010Stats.armorClass);
    expect(toggledStats.initiative).toBe(v010Stats.initiative + 2);
  });

  it('persists, merges/imports homebrew library via homebrewStorage and indexes into Ctrl+K Compendium search', async () => {
    const mem = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => mem.get(k) ?? null,
      setItem: (k: string, v: string) => {
        mem.set(k, String(v));
      },
      removeItem: (k: string) => {
        mem.delete(k);
      },
    });

    const initial = await loadHomebrewLibrary();
    expect(initial.items).toEqual([]);
    expect(initial.spells).toEqual([]);

    const hbItem: CustomItemEntry = {
      id: 'hb_gorehowl',
      name: 'Gorehowl Reforged',
      category: 'weapon',
      rarity: 'legendary',
      quantity: 1,
      weightLb: 8,
      equipped: false,
      requiresAttunement: true,
      attuned: false,
      damageDice: '1d12',
      damageType: 'Slashing',
      modifiers: [],
      description: 'Screaming greataxe of the Warsong.',
    };
    const hbSpell: CustomSpellEntry = {
      id: 'hb_pyroblast',
      name: 'Greater Pyroblast',
      level: 5,
      school: 'Evocation',
      castingTime: '1 action',
      range: '120 feet',
      components: 'V, S',
      duration: 'Instantaneous',
      concentration: false,
      ritual: false,
      damageFormula: '8d8',
      damageType: 'Fire',
      description: 'Hurl a colossal sphere of molten fire.',
    };
    const hbFeature: CustomFeatureEntry = {
      id: 'hb_warchief_roar',
      name: 'Warchief Rally',
      source: 'Campaign Boon',
      actionType: 'bonus_action',
      active: true,
      description: 'Allies gain temporary hit points.',
    };
    const hbCond: CustomConditionEntry = {
      id: 'hb_fel_taint',
      name: 'Fel Saturation',
      active: false,
      description: 'Suffused with chaotic fel energy.',
      reminders: ['+1d4 Fire damage on melee hits'],
    };

    const saved = await saveHomebrewLibrary({
      items: [hbItem],
      spells: [hbSpell],
      features: [hbFeature],
      conditions: [hbCond],
      updatedAt: '',
    });
    expect(mem.size).toBeGreaterThanOrEqual(1);
    expect(saved.items).toHaveLength(1);

    // Import/merge adds a second item without clobbering existing entries
    const importPack: Partial<HomebrewLibrary> = {
      items: [
        {
          ...hbItem,
          id: 'hb_doomhammer',
          name: 'Doomhammer Prototype',
        },
      ],
    };
    const mockFile = { text: async () => JSON.stringify(importPack) } as File;
    const mergedRes = await importHomebrewPackJson(mockFile);
    expect(mergedRes.canceled).toBe(false);
    const merged = mergedRes.library!;
    expect(merged.items).toHaveLength(2);
    expect(merged.spells).toHaveLength(1);
    expect(merged.features).toHaveLength(1);
    expect(merged.conditions).toHaveLength(1);

    // Reload from localStorage verifies persistence
    const reloaded = await loadHomebrewLibrary();
    expect(reloaded.items.map((i) => i.name)).toContain('Doomhammer Prototype');

    // Sync into Compendium search
    setCompendiumHomebrew(reloaded);
    const itemHits = searchCompendium('Gorehowl Reforged', { homebrewOnly: true });
    expect(itemHits.length).toBeGreaterThanOrEqual(1);
    expect(itemHits[0].isHomebrew).toBe(true);
    expect(itemHits[0].category).toBe('item');

    const spellHits = searchCompendium('Greater Pyroblast', { homebrewOnly: true });
    expect(spellHits.some((e) => e.category === 'spell' && e.isHomebrew)).toBe(true);

    const featHits = searchCompendium('Warchief Rally', { homebrewOnly: true });
    expect(featHits.some((e) => e.category === 'feature' && e.isHomebrew)).toBe(true);

    const condHits = searchCompendium('Fel Saturation', { homebrewOnly: true });
    expect(condHits.some((e) => e.category === 'condition' && e.isHomebrew)).toBe(true);
  });

  it('scopes ThemeGallery preview cards independently via data-theme and @theme inline', () => {
    const indexCss = fs.readFileSync(path.resolve(process.cwd(), 'src/styles/theme-map.css'), 'utf8');
    const gallerySrc = fs.readFileSync(
      path.resolve(process.cwd(), 'src/pages/ThemeGalleryPage.tsx'),
      'utf8'
    );

    expect(indexCss).toContain('@theme inline {');
    expect(gallerySrc).toContain('data-theme={theme.id}');
    expect(gallerySrc).toContain('data-class-accent={previewClassId}');
    expect(gallerySrc).toContain('bg-banner');
    expect(gallerySrc).toContain('bg-accent');
    expect(gallerySrc).toContain('bg-ornament');
    expect(gallerySrc).toContain('bg-jewel');
    expect(gallerySrc).toContain('bg-canvas');
    expect(gallerySrc).toContain('bg-desk');
    expect(gallerySrc).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
  });
});
