import {
  cleanProse,
  readLineRange,
  slugify,
  splitByHeading,
  stripPageBoilerplate,
  writeJson,
} from './utils.mjs';

const PB_BY_LEVEL = Array.from({ length: 20 }, (_, i) => Math.ceil((i + 1) / 4) + 1);

const FULL_CASTER_SLOTS = [
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 0, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 0, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 0],
  [4, 3, 3, 3, 2, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 1, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 2, 1, 1],
];

const HALF_CASTER_SLOTS = [
  [0, 0, 0, 0, 0, 0, 0, 0, 0],
  [2, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [3, 0, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 2, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 0, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 2, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 0, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 1, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 2, 0, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 1, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
  [4, 3, 3, 3, 2, 0, 0, 0, 0],
];

// Feral Druid & Enhancement Shaman start as Full at Lv1-2, then switch to Half-Caster from Lv3 onward
const HYBRID_SWITCH_HALF_SLOTS = FULL_CASTER_SLOTS.map((row, idx) => (idx < 2 ? row : HALF_CASTER_SLOTS[idx]));

function parseHeadingsInRange(file, startLine, endLine, normalize5e = false) {
  const lines = readLineRange(file, startLine, endLine);
  const headings = splitByHeading(lines, 4, startLine);
  return headings
    .filter((h) => h.body && !/^Table:|^\s*\|/.test(h.body))
    .map((h) => ({
      id: slugify(h.title),
      name: h.title,
      line: h.line,
      description: cleanProse(h.body.replace(/\n+/g, ' '), normalize5e),
    }));
}

function buildFeatureObjects(file, startLine, endLine, levelHints, excludeNames = [], normalize5e = false) {
  const rawList = parseHeadingsInRange(file, startLine, endLine, normalize5e);
  const excl = new Set(excludeNames.map((n) => n.toLowerCase()));
  const out = [];
  for (const item of rawList) {
    if (excl.has(item.name.toLowerCase())) continue;
    if (/^(Hit Points|Proficiencies|Equipment)$/i.test(item.name)) continue;
    if (/Specialization Spells/i.test(item.name)) continue;
    let level = levelHints[item.name.toLowerCase()] ?? null;
    if (level === null) {
      const m = item.description.match(/\b(?:at|reaching|starting at|beginning at|when you reach)\s+(\d+)(?:st|nd|rd|th)\s+level\b/i)
        || item.name.match(/^Level\s+(\d+):/i);
      level = m ? Number(m[1]) : 1;
    }
    const cleanName = item.name.replace(/^Level\s+\d+:\s*/i, '');
    out.push({
      id: slugify(cleanName),
      name: cleanName,
      level,
      description: item.description,
    });
  }
  return out;
}

function buildNamedOptionsList(file, startLine, endLine, id, name) {
  const items = parseHeadingsInRange(file, startLine, endLine, false).map((it) => {
    const prereqMatch = it.description.match(/Prerequisite:\s*([^.]+(?:\.[^.]+)?)/i);
    return {
      id: it.id,
      name: it.name,
      ...(prereqMatch ? { prerequisite: prereqMatch[1].trim() } : {}),
      description: it.description,
    };
  });
  return { id, name, items };
}

function buildSubclassesFromMedivh(entries) {
  return entries.map((e) => {
    const lines = readLineRange('CoA_ Medivh_s Codex of Champions.md', e.start, e.end);
    const headings = splitByHeading(lines, 4, e.start);
    const features = [];
    for (const h of headings) {
      const m = h.title.match(/^Level\s+(\d+):\s*(.+)$/i);
      if (!m) continue;
      features.push({
        id: slugify(m[2]),
        name: m[2].trim(),
        level: Number(m[1]),
        description: cleanProse(h.body.replace(/\n+/g, ' '), true),
      });
    }
    return {
      id: e.id,
      name: e.name,
      edition: 'v2.0',
      ...(e.extendedOnly !== false ? { extendedOnly: true } : {}),
      shortSummary: e.shortSummary,
      features,
      source: { book: 'CoA_ Medivh_s Codex of Champions.md', line: e.start, edition: 'v2.0' },
    };
  });
}

export function runExtractClasses() {
  // Parse Medivh's Codex v2.0 Subclasses (incl. Aspectral Sorcery for Evoker)
  const v2Subclasses = buildSubclassesFromMedivh([
    { id: 'aspectral_sorcery', name: 'Aspectral Sorcery', extendedOnly: false, start: 334, end: 410, shortSummary: 'Channel the magic of two attuned Dragonflights through breath and empowered arcana.' },
    { id: 'circle_of_growth', name: 'Circle of Growth (v2.0)', start: 267, end: 331, shortSummary: 'Restoration druid subclass taking Verdant Form to amplify healing over time.' },
    { id: 'marksman', name: 'Marksman (v2.0)', start: 423, end: 501, shortSummary: 'Deadeye hunter subclass utilizing Take Aim, Lock and Load, and Trick Shots.' },
    { id: 'arcanist', name: 'Arcanist (v2.0)', start: 530, end: 571, shortSummary: 'Arcane mage subclass generating Arcane Charges for Arcane Barrage.' },
    { id: 'oath_of_protection', name: 'Oath of Protection (v2.0)', start: 606, end: 659, shortSummary: 'Bulwark paladin wielding Holy Shield and Divine Sacrifice.' },
    { id: 'shadow_rogue', name: 'Shadow (v2.0)', start: 698, end: 746, shortSummary: 'Subtlety rogue channeling Shadow Points and Shadow Dance.' },
    { id: 'circle_of_the_ancestors', name: 'Circle of the Ancestors (v2.0)', start: 848, end: 892, shortSummary: 'Restoration shaman variant guiding allies with Ancestral Dice.' },
    { id: 'circle_of_the_maelstrom', name: 'Circle of the Maelstrom (v2.0)', start: 893, end: 963, shortSummary: 'Enhancement shaman variant imbuing elemental weapons and Extra Attack.' },
    { id: 'necrolyte', name: 'Necrolyte (v2.0)', start: 1009, end: 1057, shortSummary: 'Affliction warlock subclass spreading Corruption Dice and Dark Harvest.' },
    { id: 'vanguard', name: 'Vanguard (v2.0)', start: 1072, end: 1110, shortSummary: 'Protection warrior subclass using Shield Slam, Ignore Pain, and Shield Wall.' },
  ]);
  const v2ById = new Map(v2Subclasses.map((s) => [s.id, s]));

  // Extra Lists (Wild Gifts, Focus Techniques, Words of Power, Rage Maneuvers, Fel Mutations, Runeforging)
  const wildGiftsList = buildNamedOptionsList('Champions of Azeroth.md', 674, 813, 'wild_gifts', 'Wild Gifts');
  const focusTechList = buildNamedOptionsList('Champions of Azeroth.md', 1206, 1311, 'focus_techniques', 'Focus Techniques');
  const wordsOfPowerList = buildNamedOptionsList('Champions of Azeroth.md', 2032, 2071, 'words_of_power', 'Words of Power');
  const rageManeuversList = buildNamedOptionsList('Champions of Azeroth.md', 3393, 3462, 'rage_maneuvers', 'Rage Maneuvers');
  const felMutationsList = buildNamedOptionsList('Champions of Outland.md', 400, 443, 'fel_mutations', 'Fel Mutations');
  const runeforgingList = buildNamedOptionsList('Champions of Northrend.md', 325, 372, 'runeforging', 'Runeforging');

  // Helper to build v1.0 classes concisely while keeping 100% accurate mechanics + parsed prose
  const classes = [
    // 1. DRUID
    {
      id: 'druid',
      name: 'Druid',
      edition: 'v1.0',
      hitDie: 8,
      primaryAbilities: ['wis'],
      savingThrows: ['int', 'wis'],
      armorProficiencies: ['Light armor (nonmetal)'],
      weaponProficiencies: ['Simple weapons'],
      toolProficiencies: ['Herbalism kit'],
      skillChoices: { count: 2, from: ['arcana', 'animalHandling', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival'] },
      startingWealthFormula: '3d4 x 10 gp',
      startingWealthAverageGp: 75,
      startingEquipmentText: ['A wooden shield or any simple weapon', 'A scimitar or any simple melee weapon', 'Leather armor, an explorer\'s pack, and a druidic focus'],
      multiclassRequirement: { abilities: [{ ability: 'wis', min: 13 }], mode: 'and', proficienciesGained: ['Light armor'] },
      spellcasting: {
        type: 'full',
        ability: 'wis',
        preparationMode: 'prepared',
        ritualCasting: true,
        subclassOverrides: { feral: { type: 'half', ability: 'wis', preparationMode: 'prepared' } },
      },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 409, 496, {
        druidic: 1, spellcasting: 1, 'spirit shape': 1, 'wild gifts': 2, 'druid specialization': 3, 'ability score improvement': 4, 'timeless body': 18, 'soul of the forest': 18, incarnation: 20,
      }),
      specializations: [
        {
          id: 'balance',
          name: 'Balance',
          edition: 'v1.0',
          shortSummary: 'Lunar and solar spellcaster harnessing Spirit of the Stars and Natural Recovery.',
          features: buildFeatureObjects('Champions of Azeroth.md', 525, 593, { 'bonus cantrip': 3, 'natural recovery': 3, 'spirit of the stars': 6, 'lunar affinity': 10, 'celestial blessing': 14 }),
          source: { book: 'Champions of Azeroth.md', line: 505, edition: 'v1.0' },
        },
        {
          id: 'feral',
          name: 'Feral',
          edition: 'v1.0',
          shortSummary: 'Shapeshifting melee predator trading full spell slots at Lv3 for enhanced Spirit Shapes and Wild Gifts.',
          features: buildFeatureObjects('Champions of Azeroth.md', 535, 615, { 'shapeshifting focus': 3, 'feral spellcasting': 3, 'favored form': 6, 'bonus gifts': 3, 'strength of the wild': 10, 'heart of the wild': 14 }),
          source: { book: 'Champions of Azeroth.md', line: 511, edition: 'v1.0' },
        },
        {
          id: 'restoration_druid',
          name: 'Restoration',
          edition: 'v1.0',
          shortSummary: 'Nature healer channeling Lifebloom d6 dice, Spirit of Life, and Innervate.',
          features: buildFeatureObjects('Champions of Azeroth.md', 638, 673, { 'omen of clarity': 3, "nature's cure": 3, lifebloom: 3, 'spirit of life': 6, innervate: 10, overgrowth: 14 }),
          source: { book: 'Champions of Azeroth.md', line: 616, edition: 'v1.0' },
        },
        v2ById.get('circle_of_growth'),
      ],
      resourcePools: [
        { id: 'spirit_shape', name: 'Spirit Shape', kind: 'uses', recharge: 'short_or_long', maxByLevel: Array(20).fill(2), description: '2 uses per Short or Long Rest to assume a Spirit Shape (Appendix A).' },
        { id: 'lifebloom', name: 'Lifebloom Dice', kind: 'dice', recharge: 'long', maxFormula: 'level', dieSize: 'd6', subclassOnly: ['restoration_druid'], description: 'Pool of d6s equal to Druid level; expend up to half level as a bonus action to heal.' },
        { id: 'innervate', name: 'Innervate', kind: 'uses', recharge: 'long', maxFormula: 'pb', subclassOnly: ['restoration_druid'], description: 'PB uses per Long Rest to grant Bless-like focus or restore a 1d4-level spell slot.' },
      ],
      extraLists: [wildGiftsList],
      source: { book: 'Champions of Azeroth.md', line: 350, edition: 'v1.0' },
    },

    // 2. HUNTER (Approved: Focus Die d6 -> d8 -> d10 -> d12!)
    {
      id: 'hunter',
      name: 'Hunter',
      edition: 'v1.0',
      hitDie: 10,
      primaryAbilities: ['dex', 'wis'],
      savingThrows: ['str', 'dex'],
      armorProficiencies: ['Light armor', 'Medium armor', 'Shields'],
      weaponProficiencies: ['Simple weapons', 'Martial weapons'],
      toolProficiencies: [],
      skillChoices: { count: 3, from: ['animalHandling', 'athletics', 'insight', 'investigation', 'nature', 'perception', 'stealth', 'survival'] },
      startingWealthFormula: '5d4 x 10 gp',
      startingWealthAverageGp: 125,
      startingEquipmentText: ['Scale mail or leather armor', 'Two shortswords or two simple melee weapons', 'A dungeoneer\'s pack or explorer\'s pack', 'A longbow and a quiver of 20 arrows'],
      multiclassRequirement: { abilities: [{ ability: 'dex', min: 13 }, { ability: 'wis', min: 13 }], mode: 'and', proficienciesGained: ['Light armor', 'Medium armor', 'Shields', 'Simple weapons', 'Martial weapons', '1 Hunter skill'] },
      spellcasting: { type: 'custom_wild_lore', ability: 'wis', preparationMode: 'custom' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 874, 1055, {
        trailblazer: 1, 'hunting tactics': 1, 'fighting style': 2, 'focus dice': 2, 'hunter specialization': 3, 'wild lore': 3, 'ability score improvement': 4, 'extra attack': 5, 'keen senses': 9, 'trueshot aura': 11, readiness: 13, 'feral senses': 18, 'master hunter': 20,
      }),
      specializations: [
        {
          id: 'beast_mastery',
          name: 'Beast Mastery',
          edition: 'v1.0',
          shortSummary: 'Bonds deeply with a Beast of the Land or Sky, unlocking Pet Talents and coordinated strikes.',
          features: buildFeatureObjects('Champions of Azeroth.md', 1060, 1100, { 'pet talents': 3, 'bestial wrath': 7, 'aspect of the beast': 11, 'kill command': 15 }),
          source: { book: 'Champions of Azeroth.md', line: 1060, edition: 'v1.0' },
        },
        {
          id: 'marksmanship',
          name: 'Marksmanship',
          edition: 'v1.0',
          shortSummary: 'Long-range sharpshooter with Trick Shots, Sniper Shot, and Endless Quiver.',
          features: buildFeatureObjects('Champions of Azeroth.md', 1101, 1148, { 'endless quiver': 3, 'aimed shot': 7, 'sniper training': 11, 'rapid fire': 15 }),
          source: { book: 'Champions of Azeroth.md', line: 1101, edition: 'v1.0' },
        },
        {
          id: 'survival',
          name: 'Survival',
          edition: 'v1.0',
          shortSummary: 'Skirmisher and trapper deploying Survival Gear bombs and traps alongside melee/ranged strikes.',
          features: buildFeatureObjects('Champions of Azeroth.md', 1149, 1205, { 'survival gear': 3, 'trap mastery': 7, 'mongoose bite': 11, 'predator': 15 }),
          source: { book: 'Champions of Azeroth.md', line: 1149, edition: 'v1.0' },
        },
        v2ById.get('marksman'),
      ],
      resourcePools: [
        {
          id: 'focus_dice',
          name: 'Focus Dice',
          kind: 'dice',
          recharge: 'short_or_long',
          maxByLevel: [0, 2, 3, 3, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6, 7, 7, 7, 7, 8, 8],
          dieByLevel: ['d6', 'd6', 'd6', 'd6', 'd8', 'd8', 'd8', 'd8', 'd10', 'd10', 'd10', 'd10', 'd10', 'd10', 'd10', 'd10', 'd12', 'd12', 'd12', 'd12'],
          description: 'Starts at Lv2 with 2d6; scales to d8 (Lv5), d10 (Lv9), d12 (Lv17). Recovers on Short or Long Rest. Lone Wolf adds +1 die at Lv6 and Lv14.',
        },
        {
          id: 'wild_lore',
          name: 'Wild Lore Uses',
          kind: 'uses',
          recharge: 'long',
          maxFormula: 'wisMod',
          minMax: 1,
          description: 'Cast Wild Lore / Specialization spells WIS mod times per Long Rest (or spend Focus Dice = spell level).',
        },
      ],
      extraLists: [focusTechList],
      source: { book: 'Champions of Azeroth.md', line: 814, edition: 'v1.0' },
    },

    // 3. MAGE
    {
      id: 'mage',
      name: 'Mage',
      edition: 'v1.0',
      hitDie: 6,
      primaryAbilities: ['int'],
      savingThrows: ['int', 'wis'],
      armorProficiencies: [],
      weaponProficiencies: ['Daggers', 'Darts', 'Slings', 'Quarterstaffs', 'Light crossbows'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'religion'] },
      startingWealthFormula: '4d4 x 10 gp',
      startingWealthAverageGp: 100,
      startingEquipmentText: ['A quarterstaff or dagger', 'A component pouch or arcane focus', 'A scholar\'s pack or explorer\'s pack', 'A spellbook'],
      multiclassRequirement: { abilities: [{ ability: 'int', min: 13 }], mode: 'and', proficienciesGained: [] },
      spellcasting: { type: 'full', ability: 'int', preparationMode: 'spellbook', ritualCasting: true },
      subclassLevel: 2,
      features: buildFeatureObjects('Champions of Azeroth.md', 1365, 1451, {
        spellcasting: 1, evocation: 1, 'mage specialization': 2, 'arcane brilliance': 3, 'ability score improvement': 4, 'spell mastery': 18, 'signature spells': 20,
      }),
      specializations: [
        { id: 'arcane', name: 'Arcane', edition: 'v1.0', shortSummary: 'Builds Arcane Charges on spellcasts to maximize damage dice and bolster saving throws.', features: buildFeatureObjects('Champions of Azeroth.md', 1456, 1479, { 'arcane power': 2, savant: 6, 'prismatic barrier': 10, 'overload': 14 }), source: { book: 'Champions of Azeroth.md', line: 1456, edition: 'v1.0' } },
        { id: 'fire', name: 'Fire', edition: 'v1.0', shortSummary: 'Pyromancer igniting foes with Ignite, Hot Streak, and Cauterize.', features: buildFeatureObjects('Champions of Azeroth.md', 1480, 1511, { ignite: 2, 'hot streak': 6, cauterize: 10, combustion: 14 }), source: { book: 'Champions of Azeroth.md', line: 1480, edition: 'v1.0' } },
        { id: 'frost', name: 'Frost', edition: 'v1.0', shortSummary: 'Cryomancer shielding with Ice Barrier or commanding a Water Elemental.', features: buildFeatureObjects('Champions of Azeroth.md', 1512, 1545, { 'frost mastery': 2, 'fingers of frost': 6, 'cold snap': 10, 'glacial spike': 14 }), source: { book: 'Champions of Azeroth.md', line: 1512, edition: 'v1.0' } },
        v2ById.get('arcanist'),
      ],
      resourcePools: [
        { id: 'evocation_recovery', name: 'Evocation (SR Recovery)', kind: 'uses', recharge: 'long', maxByLevel: Array(20).fill(1), description: '1/Long Rest on Short Rest: recover spell slots up to ceil(level/2) total levels (max 5th).' },
        { id: 'arcane_brilliance', name: 'Arcane Brilliance', kind: 'uses', recharge: 'long', maxFormula: 'intMod', minMax: 1, shortRestRecovery: 1, description: 'INT mod uses/LR (regain 1 on SR at Lv11+) to cast unprepared spells, fast rituals, or reroll INT checks.' },
        { id: 'arcane_charges', name: 'Arcane Charges', kind: 'points', recharge: 'short_or_long', maxByLevel: [0, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5, 5], subclassOnly: ['arcane'], description: 'Gain ceil(slot/2) charges on slotted cast (max 5). Clears on Short or Long Rest.' },
      ],
      source: { book: 'Champions of Azeroth.md', line: 1312, edition: 'v1.0' },
    },

    // 4. PALADIN
    {
      id: 'paladin',
      name: 'Paladin',
      edition: 'v1.0',
      hitDie: 10,
      primaryAbilities: ['str', 'cha'],
      savingThrows: ['wis', 'cha'],
      armorProficiencies: ['All armor', 'Shields'],
      weaponProficiencies: ['Simple weapons', 'Martial weapons'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['athletics', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] },
      startingWealthFormula: '8d4 x 10 gp',
      startingWealthAverageGp: 200,
      startingEquipmentText: ['A martial weapon and a shield or two martial weapons', 'Five javelins or any simple melee weapon', 'A priest\'s pack or explorer\'s pack', 'Chain mail and a holy symbol'],
      multiclassRequirement: { abilities: [{ ability: 'str', min: 13 }, { ability: 'cha', min: 13 }], mode: 'and', proficienciesGained: ['Light armor', 'Medium armor', 'Shields', 'Simple weapons', 'Martial weapons'] },
      spellcasting: { type: 'half', ability: 'cha', preparationMode: 'prepared' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 1625, 1752, {
        'divine sense': 1, 'lay on hands': 1, 'fighting style': 2, spellcasting: 2, 'crusader strike': 2, 'divine health': 3, 'paladin specialization': 3, 'ability score improvement': 4, 'extra attack': 5, 'aura of protection': 6, 'aura of courage': 10, 'improved crusader strike': 11, 'cleansing touch': 14,
      }),
      specializations: [
        { id: 'holy_paladin', name: 'Holy', edition: 'v1.0', shortSummary: 'Light-infused healer doubling Lay on Hands efficiency and warding allies.', features: buildFeatureObjects('Champions of Azeroth.md', 1757, 1778, { 'beacon of light': 3, 'holy shock': 3, 'lightbringer': 7, 'aura of devotion': 15, 'avenging crusader': 20 }), source: { book: 'Champions of Azeroth.md', line: 1757, edition: 'v1.0' } },
        { id: 'protection_paladin', name: 'Protection', edition: 'v1.0', shortSummary: 'Shield-bearing defender projecting Aura of the Bulwark and Guardian of Ancient Kings.', features: buildFeatureObjects('Champions of Azeroth.md', 1779, 1843, {}), source: { book: 'Champions of Azeroth.md', line: 1779, edition: 'v1.0' } },
        { id: 'retribution', name: 'Retribution', edition: 'v1.0', shortSummary: 'Vengeful crusader unleashing Wake of Ashes, Divine Storm, and Avenging Wrath.', features: buildFeatureObjects('Champions of Azeroth.md', 1844, 1890, {}), source: { book: 'Champions of Azeroth.md', line: 1844, edition: 'v1.0' } },
        v2ById.get('oath_of_protection'),
      ],
      resourcePools: [
        { id: 'lay_on_hands', name: 'Lay on Hands Pool', kind: 'pool_hp', recharge: 'long', maxFormula: 'level*5', description: 'Healing pool equal to Paladin level × 5 HP per Long Rest.' },
        { id: 'divine_sense', name: 'Divine Sense', kind: 'uses', recharge: 'long', maxFormula: '1+chaMod', minMax: 1, description: '1 + CHA mod uses per Long Rest.' },
        { id: 'channel_divinity', name: 'Channel Divinity', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], description: '1 use per Short or Long Rest (unlocked at Lv3).' },
        { id: 'cleansing_touch', name: 'Cleansing Touch', kind: 'uses', recharge: 'long', maxFormula: 'chaMod', minMax: 1, description: 'CHA mod uses per Long Rest (unlocked at Lv14).' },
      ],
      source: { book: 'Champions of Azeroth.md', line: 1572, edition: 'v1.0' },
    },

    // 5. PRIEST
    {
      id: 'priest',
      name: 'Priest',
      edition: 'v1.0',
      hitDie: 6,
      primaryAbilities: ['cha'],
      savingThrows: ['wis', 'cha'],
      armorProficiencies: [],
      weaponProficiencies: ['Simple weapons'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['history', 'insight', 'intimidation', 'medicine', 'persuasion', 'religion'] },
      startingWealthFormula: '2d4 x 10 gp',
      startingWealthAverageGp: 50,
      startingEquipmentText: ['A mace or quarterstaff', 'A priest\'s pack or scholar\'s pack', 'Two daggers and a holy symbol'],
      multiclassRequirement: { abilities: [{ ability: 'cha', min: 13 }], mode: 'and', proficienciesGained: [] },
      spellcasting: { type: 'full', ability: 'cha', preparationMode: 'prepared', ritualCasting: true },
      subclassLevel: 2,
      features: buildFeatureObjects('Champions of Azeroth.md', 1945, 2031, {
        spellcasting: 1, 'light and shadow': 1, enlightenment: 2, 'priest specialization': 2, 'words of power': 3, 'ability score improvement': 4, 'divine restoration': 20,
      }),
      specializations: [
        { id: 'discipline', name: 'Discipline', edition: 'v1.0', shortSummary: 'Balances Light and Void with Atonement shields and Rapture.', features: buildFeatureObjects('Champions of Azeroth.md', 2076, 2126, {}), source: { book: 'Champions of Azeroth.md', line: 2076, edition: 'v1.0' } },
        { id: 'holy_priest', name: 'Holy', edition: 'v1.0', shortSummary: 'Pure conduit of Holy Light empowering healing and Guardian Spirit.', features: buildFeatureObjects('Champions of Azeroth.md', 2127, 2165, {}), source: { book: 'Champions of Azeroth.md', line: 2127, edition: 'v1.0' } },
        { id: 'shadow_priest', name: 'Shadow', edition: 'v1.0', shortSummary: 'Void channeler entering Shadowform and unleashing Psychic Horror and Vampiric Embrace.', features: buildFeatureObjects('Champions of Azeroth.md', 2166, 2215, {}), source: { book: 'Champions of Azeroth.md', line: 2166, edition: 'v1.0' } },
      ],
      resourcePools: [
        { id: 'faith_points', name: 'Faith Points', kind: 'points', recharge: 'long', maxByLevel: Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i + 1)), description: 'Pool equal to Priest level (Lv2+). Regains all on LR (+4 on SR at Lv20). Fuels Flexible Casting & Words of Power.' },
        { id: 'light_and_shadow', name: 'Light and Shadow', kind: 'uses', recharge: 'short_or_long', maxByLevel: Array(20).fill(1), description: 'Cast Bless or Bane without slot or concentration 1/SR or LR.' },
      ],
      extraLists: [wordsOfPowerList],
      source: { book: 'Champions of Azeroth.md', line: 1891, edition: 'v1.0' },
    },

    // 6. ROGUE
    {
      id: 'rogue',
      name: 'Rogue',
      edition: 'v1.0',
      hitDie: 8,
      primaryAbilities: ['dex'],
      savingThrows: ['dex', 'int'],
      savingThrowsAtLevel: { 15: ['dex', 'int', 'wis'] },
      armorProficiencies: ['Light armor'],
      weaponProficiencies: ['Simple weapons', 'Hand crossbows', 'Longswords', 'Rapiers', 'Shortswords'],
      toolProficiencies: ["Thieves' tools"],
      skillChoices: { count: 4, from: ['acrobatics', 'athletics', 'deception', 'insight', 'intimidation', 'investigation', 'perception', 'performance', 'persuasion', 'sleightOfHand', 'stealth'] },
      startingWealthFormula: '3d4 x 10 gp',
      startingWealthAverageGp: 75,
      startingEquipmentText: ['A rapier or shortsword', 'A shortbow and quiver of 20 arrows, or a shortsword', 'A burglar\'s, dungeoneer\'s, or explorer\'s pack', 'Leather armor, two daggers, and thieves\' tools'],
      multiclassRequirement: { abilities: [{ ability: 'dex', min: 13 }], mode: 'and', proficienciesGained: ['Light armor', '1 Rogue skill', "Thieves' tools"] },
      spellcasting: {
        type: 'none',
        ability: 'int',
        preparationMode: 'known',
        subclassOverrides: { subtle: { type: 'third_custom', ability: 'int', preparationMode: 'known' }, shadow_rogue: { type: 'third_custom', ability: 'int', preparationMode: 'known' } },
      },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 2266, 2357, {
        expertise: 1, 'sneak attack': 1, "thieves' cant": 1, 'cunning action': 2, 'rogue specialization': 3, 'ability score improvement': 4, 'uncanny dodge': 5, 'dirty tricks': 6, evasion: 7, vigor: 10, 'reliable talent': 11, blindsense: 14, 'slippery mind': 15, elusive: 18, 'stroke of luck': 20,
      }),
      specializations: [
        { id: 'assassination', name: 'Assassination', edition: 'v1.0', shortSummary: 'Deadly poisoner dealing lethal opening strikes with Agonizing, Crippling, and Wound poisons.', features: buildFeatureObjects('Champions of Azeroth.md', 2362, 2405, {}), source: { book: 'Champions of Azeroth.md', line: 2362, edition: 'v1.0' } },
        { id: 'outlaw', name: 'Outlaw', edition: 'v1.0', shortSummary: 'Swashbuckling duelist skilled with firearms, Parry & Riposte, and Blade Flurry.', features: buildFeatureObjects('Champions of Azeroth.md', 2406, 2439, {}), source: { book: 'Champions of Azeroth.md', line: 2406, edition: 'v1.0' } },
        { id: 'subtlety', name: 'Subtlety', edition: 'v1.0', shortSummary: 'Shadow-magic assassin spending Shadow Points to weave illusion and stealth spells.', features: buildFeatureObjects('Champions of Azeroth.md', 2440, 2477, {}), source: { book: 'Champions of Azeroth.md', line: 2440, edition: 'v1.0' } },
        v2ById.get('shadow_rogue'),
      ],
      resourcePools: [
        { id: 'dirty_tricks', name: 'Dirty Tricks', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3], description: '1/2/3 uses (Lv6/10/14) per Short or Long Rest on Sneak Attack.' },
        { id: 'shadow_points', name: 'Shadow Points', kind: 'points', recharge: 'short_or_long', maxByLevel: Array.from({ length: 20 }, (_, i) => (i + 1 < 3 ? 0 : Math.ceil((i + 1) / 3))), subclassOnly: ['subtlety'], description: 'Pool = ceil(level/3), recovers on Short or Long Rest (Subtlety v1.0).' },
      ],
      source: { book: 'Champions of Azeroth.md', line: 2216, edition: 'v1.0' },
    },

    // 7. SHAMAN
    {
      id: 'shaman',
      name: 'Shaman',
      edition: 'v1.0',
      hitDie: 8,
      primaryAbilities: ['wis'],
      savingThrows: ['wis', 'cha'],
      armorProficiencies: ['Light armor', 'Medium armor', 'Shields'],
      weaponProficiencies: ['Simple weapons'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['arcana', 'history', 'insight', 'medicine', 'nature', 'persuasion', 'religion', 'survival'] },
      startingWealthFormula: '5d4 x 10 gp',
      startingWealthAverageGp: 125,
      startingEquipmentText: ['Any simple weapon and a shield, or two simple weapons', 'Scale mail or leather armor', 'An explorer\'s pack and a shamanic totem'],
      multiclassRequirement: { abilities: [{ ability: 'wis', min: 13 }], mode: 'and', proficienciesGained: ['Light armor', 'Medium armor', 'Shields', 'Simple weapons'] },
      spellcasting: {
        type: 'full',
        ability: 'wis',
        preparationMode: 'known',
        ritualCasting: true,
        subclassOverrides: { enhancement: { type: 'half', ability: 'wis', preparationMode: 'known' } },
      },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 2528, 2616, {
        kalimag: 1, 'elemental attunement': 1, spellcasting: 1, totemist: 2, 'shaman specialization': 3, 'ability score improvement': 4, 'spiritual awakening': 20,
      }),
      specializations: [
        { id: 'elemental', name: 'Elemental', edition: 'v1.0', shortSummary: 'Storm and magma caster with Primal Recovery and Elemental Overload.', features: buildFeatureObjects('Champions of Azeroth.md', 2621, 2688, {}), source: { book: 'Champions of Azeroth.md', line: 2621, edition: 'v1.0' } },
        { id: 'enhancement', name: 'Enhancement', edition: 'v1.0', shortSummary: 'Elemental weapon warrior switching to half-caster slots at Lv3 with WIS-based defense and blade cantrips.', features: buildFeatureObjects('Champions of Azeroth.md', 2689, 2791, {}), source: { book: 'Champions of Azeroth.md', line: 2689, edition: 'v1.0' } },
        { id: 'restoration_shaman', name: 'Restoration', edition: 'v1.0', shortSummary: 'Tidal healer guarding allies with Elemental Aegis and Spirit Tide.', features: buildFeatureObjects('Champions of Azeroth.md', 2792, 2838, {}), source: { book: 'Champions of Azeroth.md', line: 2792, edition: 'v1.0' } },
        v2ById.get('circle_of_the_ancestors'),
        v2ById.get('circle_of_the_maelstrom'),
      ],
      resourcePools: [
        { id: 'totemist', name: 'Elemental Totems', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3], description: '1/2/3 uses (Lv2/7/15) per Short or Long Rest.' },
        { id: 'elemental_aegis', name: 'Elemental Aegis', kind: 'uses', recharge: 'long', maxFormula: 'wisMod', minMax: 1, subclassOnly: ['restoration_shaman'], description: 'WIS mod uses per Long Rest to shield allies and reduce damage.' },
      ],
      source: { book: 'Champions of Azeroth.md', line: 2478, edition: 'v1.0' },
    },

    // 8. WARLOCK
    {
      id: 'warlock',
      name: 'Warlock',
      edition: 'v1.0',
      hitDie: 6,
      primaryAbilities: ['int'],
      savingThrows: ['int', 'wis'],
      armorProficiencies: [],
      weaponProficiencies: ['Daggers', 'Darts', 'Slings', 'Quarterstaffs', 'Light crossbows'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['arcana', 'deception', 'history', 'intimidation', 'investigation', 'nature', 'religion'] },
      startingWealthFormula: '2d4 x 10 gp',
      startingWealthAverageGp: 50,
      startingEquipmentText: ['A light crossbow and 20 bolts or any simple weapon', 'A component pouch or arcane focus', 'A scholar\'s pack or dungeoneer\'s pack', 'Any simple weapon and two daggers'],
      multiclassRequirement: { abilities: [{ ability: 'int', min: 13 }], mode: 'and', proficienciesGained: [] },
      spellcasting: { type: 'pact', ability: 'int', preparationMode: 'known', ritualCasting: true },
      subclassLevel: 2,
      features: buildFeatureObjects('Champions of Azeroth.md', 2888, 3007, {
        eredun: 1, 'pact magic': 1, 'demon summoning': 1, 'warlock specialization': 2, 'ability score improvement': 4, 'soul shards': 5, 'fel arcanum': 11, 'dark soul': 20,
      }),
      specializations: [
        { id: 'affliction', name: 'Affliction', edition: 'v1.0', shortSummary: 'Curse and shadow-DOT master rolling Corruption Dice and draining life.', features: buildFeatureObjects('Champions of Azeroth.md', 3024, 3091, {}), source: { book: 'Champions of Azeroth.md', line: 3024, edition: 'v1.0' } },
        { id: 'demonology', name: 'Demonology', edition: 'v1.0', shortSummary: 'Master summoner commanding a Felguard Minion and greater demons.', features: buildFeatureObjects('Champions of Azeroth.md', 3020, 3023, {}), source: { book: 'Champions of Azeroth.md', line: 3020, edition: 'v1.0' } },
        { id: 'destruction', name: 'Destruction', edition: 'v1.0', shortSummary: 'Fel pyromancer blasting foes with Havoc twinned spells and Chaos Bolt.', features: buildFeatureObjects('Champions of Azeroth.md', 3092, 3136, {}), source: { book: 'Champions of Azeroth.md', line: 3092, edition: 'v1.0' } },
        v2ById.get('necrolyte'),
      ],
      resourcePools: [
        { id: 'soul_shards', name: 'Soul Shards', kind: 'points', recharge: 'long', maxByLevel: [0, 0, 0, 0, 3, 3, 3, 3, 4, 4, 4, 4, 4, 4, 5, 5, 5, 5, 5, 5], description: '3/4/5 shards (Lv5/9/15) per Long Rest + regain 1 via Reaction when a living CR 1/4+ creature within 60 ft. dies.' },
        { id: 'corruption_dice', name: 'Corruption Dice', kind: 'dice', recharge: 'short_or_long', maxFormula: 'intMod', minMax: 1, dieByLevel: ['d6', 'd6', 'd6', 'd6', 'd6', 'd8', 'd8', 'd8', 'd8', 'd10', 'd10', 'd10', 'd10', 'd12', 'd12', 'd12', 'd12', 'd12', 'd12', 'd12'], subclassOnly: ['affliction'], description: 'INT mod Corruption Dice (d6 -> d8 Lv6 -> d10 Lv10 -> d12 Lv14) per Short or Long Rest.' },
      ],
      source: { book: 'Champions of Azeroth.md', line: 2839, edition: 'v1.0' },
    },

    // 9. WARRIOR
    {
      id: 'warrior',
      name: 'Warrior',
      edition: 'v1.0',
      hitDie: 10,
      primaryAbilities: ['str', 'dex'],
      savingThrows: ['str', 'con'],
      armorProficiencies: ['All armor', 'Shields'],
      weaponProficiencies: ['Simple weapons', 'Martial weapons'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['acrobatics', 'animalHandling', 'athletics', 'history', 'insight', 'intimidation', 'perception', 'survival'] },
      startingWealthFormula: '8d4 x 10 gp',
      startingWealthAverageGp: 200,
      startingEquipmentText: ['Chain mail or leather armor, longbow, and 20 arrows', 'A martial weapon and shield, or two martial weapons', 'A light crossbow and 20 bolts or two handaxes', 'A dungeoneer\'s pack or explorer\'s pack'],
      multiclassRequirement: { abilities: [{ ability: 'str', min: 13 }, { ability: 'dex', min: 13 }], mode: 'or', proficienciesGained: ['Light armor', 'Medium armor', 'Shields', 'Simple weapons', 'Martial weapons'] },
      spellcasting: { type: 'none', ability: 'str', preparationMode: 'known' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Azeroth.md', 3186, 3286, {
        'fighting style': 1, 'second wind': 1, 'action surge': 2, 'rage points': 2, 'warrior specialization': 3, 'ability score improvement': 4, 'extra attack': 5, indomitable: 9,
      }),
      specializations: [
        { id: 'arms', name: 'Arms', edition: 'v1.0', shortSummary: 'Tactical weapon master using Colossus Smash, Overpower, and reduced-cost maneuvers.', features: buildFeatureObjects('Champions of Azeroth.md', 3291, 3314, {}), source: { book: 'Champions of Azeroth.md', line: 3291, edition: 'v1.0' } },
        { id: 'fury', name: 'Fury', edition: 'v1.0', shortSummary: 'Dual-wielding berserker wielding two-handed weapons via Titan\'s Grip and Bloodthirst.', features: buildFeatureObjects('Champions of Azeroth.md', 3315, 3360, {}), source: { book: 'Champions of Azeroth.md', line: 3315, edition: 'v1.0' } },
        { id: 'protection_warrior', name: 'Protection', edition: 'v1.0', shortSummary: 'Armored vanguard defending allies with Vigilant, Intercept, and Sword and Board.', features: buildFeatureObjects('Champions of Azeroth.md', 3361, 3392, {}), source: { book: 'Champions of Azeroth.md', line: 3361, edition: 'v1.0' } },
        v2ById.get('vanguard'),
      ],
      resourcePools: [
        { id: 'rage_points', name: 'Rage Points', kind: 'points', recharge: 'combat_end', maxByLevel: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10], clearsOutOfCombat: true, description: 'Starts combat at 0; generates +1/turn (+2 at Lv6, +3 at Lv14). Dissipates 1 minute after combat ends.' },
        { id: 'second_wind', name: 'Second Wind', kind: 'uses', recharge: 'short_or_long', maxByLevel: Array(20).fill(1), description: '1 use per Short or Long Rest.' },
        { id: 'action_surge', name: 'Action Surge', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 2], description: '1 use (2 at Lv17+) per Short or Long Rest.' },
        { id: 'indomitable', name: 'Indomitable', kind: 'uses', recharge: 'long', maxByLevel: [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3], description: '1/2/3 uses (Lv9/13/17) per Long Rest.' },
        { id: 'arms_techniques', name: 'Arms Techniques', kind: 'uses', recharge: 'long', maxByLevel: [0, 0, 0, 0, 0, 0, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4, 5, 5, 5], subclassOnly: ['arms'], description: '2/3/4/5 uses (Lv7/10/15/18) per Long Rest.' },
      ],
      extraLists: [rageManeuversList],
      source: { book: 'Champions of Azeroth.md', line: 3137, edition: 'v1.0' },
    },

    // 10. DEMON HUNTER (Outland)
    {
      id: 'demon_hunter',
      name: 'Demon Hunter',
      edition: 'v1.0',
      prerequisiteSubrace: 'felsworn',
      hitDie: 8,
      primaryAbilities: ['dex', 'con'],
      savingThrows: ['str', 'dex'],
      armorProficiencies: ['Light armor'],
      weaponProficiencies: ['Simple weapons', 'Martial weapons'],
      toolProficiencies: [],
      skillChoices: { count: 3, from: ['athletics', 'acrobatics', 'arcana', 'history', 'insight', 'intimidation', 'investigation', 'perception', 'stealth', 'survival'] },
      startingWealthFormula: 'Fixed equipment',
      startingWealthAverageGp: 100,
      startingEquipmentText: ['Two warglaives or any two martial weapons', 'Leather armor', 'An explorer\'s pack or dungeoneer\'s pack'],
      multiclassRequirement: { abilities: [{ ability: 'dex', min: 13 }], mode: 'and', proficienciesGained: ['Light armor', 'Simple weapons', 'Martial weapons', '1 Demon Hunter skill'] },
      spellcasting: { type: 'none', ability: 'con', preparationMode: 'known' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Outland.md', 214, 347, {
        'spectral sight': 1, 'unarmored defense': 1, 'fel points': 2, 'chaos die': 2, 'fighting style': 2, 'demon hunter path': 2, 'fel mutations': 3, 'demon hunter specialization': 3, 'ability score improvement': 4, 'extra attack': 5, metamorphosis: 7, 'demon soul': 20,
      }),
      specializations: [
        { id: 'havoc', name: 'Havoc', edition: 'v1.0', shortSummary: 'Hyper-mobile fel striker unleashing Blade Dance, Blur, and Eye Beam.', features: buildFeatureObjects('Champions of Outland.md', 352, 375, {}), source: { book: 'Champions of Outland.md', line: 352, edition: 'v1.0' } },
        { id: 'vengeance', name: 'Vengeance', edition: 'v1.0', shortSummary: 'Fel-armored tank enduring with Infernal Strike, Demon Spikes, and Fel Devastation.', features: buildFeatureObjects('Champions of Outland.md', 376, 399, {}), source: { book: 'Champions of Outland.md', line: 376, edition: 'v1.0' } },
      ],
      resourcePools: [
        { id: 'fel_points', name: 'Fel Points', kind: 'points', recharge: 'short_or_long', maxByLevel: [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 9, 10, 10, 10], dieByLevel: ['d4', 'd4', 'd4', 'd4', 'd6', 'd6', 'd6', 'd6', 'd8', 'd8', 'd8', 'd8', 'd10', 'd10', 'd10', 'd10', 'd12', 'd12', 'd12', 'd12'], description: '2..10 Fel Points + Chaos Die (d4 -> d12), recovers on Short or Long Rest.' },
        { id: 'spectral_sight', name: 'Spectral Sight', kind: 'uses', recharge: 'long', maxFormula: '1+conMod', minMax: 1, description: '1 + CON mod uses per Long Rest.' },
        { id: 'metamorphosis', name: 'Metamorphosis', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], description: '1/LR at Lv7, upgrades to 1/SR or LR at Lv14.' },
      ],
      extraLists: [felMutationsList],
      source: { book: 'Champions of Outland.md', line: 158, edition: 'v1.0' },
    },

    // 11. DEATH KNIGHT (Northrend)
    {
      id: 'death_knight',
      name: 'Death Knight',
      edition: 'v1.0',
      prerequisiteSubrace: 'undead',
      hitDie: 10,
      primaryAbilities: ['str', 'cha'],
      savingThrows: ['con', 'cha'],
      armorProficiencies: ['All armor (no shields)'],
      weaponProficiencies: ['Simple weapons', 'Martial weapons'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['athletics', 'deception', 'insight', 'intimidation', 'medicine', 'religion'] },
      startingWealthFormula: 'Fixed equipment',
      startingWealthAverageGp: 150,
      startingEquipmentText: ['Chain mail', 'A martial weapon and a simple weapon, or two martial weapons', 'An explorer\'s pack or dungeoneer\'s pack', 'A trinket reminding you of your past life'],
      multiclassRequirement: { abilities: [{ ability: 'str', min: 13 }, { ability: 'cha', min: 13 }], mode: 'and', proficienciesGained: ['All armor', 'Simple weapons', 'Martial weapons'] },
      spellcasting: { type: 'half', ability: 'cha', preparationMode: 'known' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Northrend.md', 214, 398, {
        'rune weapons': 1, 'runic power': 1, 'fighting style': 2, spellcasting: 2, 'death knight specialization': 3, 'malefic rites': 3, 'ability score improvement': 4, 'extra attack': 5, runeforging: 6, 'aura of undeath': 10, 'greater runeforging': 11, 'dark resilience': 14, 'superior runeforging': 18,
      }),
      specializations: [
        { id: 'blood', name: 'Blood', edition: 'v1.0', shortSummary: 'Vampiric juggernaut generating Blood Shields and summoning Bloodworms.', features: buildFeatureObjects('Champions of Northrend.md', 403, 432, {}), source: { book: 'Champions of Northrend.md', line: 403, edition: 'v1.0' } },
        { id: 'frost_dk', name: 'Frost', edition: 'v1.0', shortSummary: 'Runeblade striker expanding crit range with Killing Machine and Empower Rune Weapon.', features: buildFeatureObjects('Champions of Northrend.md', 433, 475, {}), source: { book: 'Champions of Northrend.md', line: 433, edition: 'v1.0' } },
        { id: 'unholy', name: 'Unholy', edition: 'v1.0', shortSummary: 'Plague-bearing necromancer spreading Unholy Diseases and raising an Undead Minion.', features: buildFeatureObjects('Champions of Northrend.md', 476, 547, {}), source: { book: 'Champions of Northrend.md', line: 476, edition: 'v1.0' } },
      ],
      resourcePools: [
        { id: 'runes', name: 'Runes', kind: 'uses', recharge: 'short_or_long', shortRestRecovery: 'one', maxByLevel: [1, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 6, 6, 6, 6], dieByLevel: [...Array(6).fill('d8'), ...Array(8).fill('d8'), ...Array(6).fill('d8')], description: '1–6 Runes (Rune Damage 1d8 Lv1, 2d8 Lv7, 3d8 Lv15). Recovers ALL on Long Rest and 1 on Short Rest.' },
        { id: 'malefic_rites', name: 'Malefic Rites', kind: 'uses', recharge: 'short_or_long', maxByLevel: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], description: '1 use per Short or Long Rest.' },
      ],
      extraLists: [runeforgingList],
      source: { book: 'Champions of Northrend.md', line: 158, edition: 'v1.0' },
    },

    // 12. MONK (Pandaria)
    {
      id: 'monk',
      name: 'Monk',
      edition: 'v1.0',
      hitDie: 8,
      primaryAbilities: ['dex', 'wis'],
      savingThrows: ['str', 'dex'],
      savingThrowsAtLevel: { 14: ['str', 'dex', 'con', 'int', 'wis', 'cha'] },
      armorProficiencies: [],
      weaponProficiencies: ['Simple weapons', 'Shortswords'],
      toolProficiencies: ["One artisan's tool or musical instrument"],
      skillChoices: { count: 2, from: ['acrobatics', 'athletics', 'history', 'insight', 'religion', 'stealth'] },
      startingWealthFormula: '1d4 x 10 gp',
      startingWealthAverageGp: 25,
      startingEquipmentText: ['A shortsword or any simple weapon', 'A dungeoneer\'s pack or explorer\'s pack', '10 darts'],
      multiclassRequirement: { abilities: [{ ability: 'dex', min: 13 }, { ability: 'wis', min: 13 }], mode: 'and', proficienciesGained: ['Simple weapons', 'Shortswords'] },
      spellcasting: { type: 'none', ability: 'wis', preparationMode: 'known' },
      subclassLevel: 3,
      features: buildFeatureObjects('Champions of Pandaria.md', 178, 313, {
        'unarmored defense': 1, 'martial arts': 1, chi: 2, 'unarmored movement': 2, 'monk specialization': 3, 'deflect missiles': 3, 'ability score improvement': 4, 'slow fall': 4, 'extra attack': 5, 'stunning strike': 5, 'chi-empowered strikes': 6, evasion: 7, 'stillness of mind': 7, 'purity of body': 10, 'tongue of the sun and moon': 13, 'diamond soul': 14, 'timeless body': 15, 'empty body': 18, 'perfect self': 20,
      }),
      specializations: [
        { id: 'brewmaster', name: 'Brewmaster', edition: 'v1.0', shortSummary: 'Staggering brawler quaffing Fortifying, Nimble, and Purifying Brews.', features: buildFeatureObjects('Champions of Pandaria.md', 318, 363, {}), source: { book: 'Champions of Pandaria.md', line: 318, edition: 'v1.0' } },
        { id: 'mistweaver', name: 'Mistweaver', edition: 'v1.0', shortSummary: 'Chi-powered healer channeling Soothing Mists and Renewing Mist.', features: buildFeatureObjects('Champions of Pandaria.md', 364, 387, {}), source: { book: 'Champions of Pandaria.md', line: 364, edition: 'v1.0' } },
        { id: 'windwalker', name: 'Windwalker', edition: 'v1.0', shortSummary: 'Martial combo master striking with Fists of Fury and Touch of Death.', features: buildFeatureObjects('Champions of Pandaria.md', 388, 429, {}), source: { book: 'Champions of Pandaria.md', line: 388, edition: 'v1.0' } },
      ],
      resourcePools: [
        { id: 'chi_points', name: 'Chi Points', kind: 'points', recharge: 'short_or_long', maxByLevel: Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i + 1)), description: 'Pool equal to Monk level (Lv2+), recovers on Short or Long Rest.' },
        { id: 'potent_brews', name: 'Potent Brews', kind: 'uses', recharge: 'long', maxFormula: 'pb', subclassOnly: ['brewmaster'], description: 'PB uses per Long Rest.' },
      ],
      source: { book: 'Champions of Pandaria.md', line: 122, edition: 'v1.0' },
    },

    // 13. EVOKER (Adapted from v1.9/v2.0 onto 5e Sorcerer progression chassis)
    {
      id: 'evoker',
      name: 'Evoker',
      edition: 'v1.9',
      chassisNote: 'Adapted onto a 5e Sorcerer progression chassis (Full Spellcasting, CHA, CON/CHA saves, Font of Magic Sorcery Points) with Evoker\'s Legacy & Aspectral Sorcery.',
      hitDie: 6,
      primaryAbilities: ['cha'],
      savingThrows: ['con', 'cha'],
      armorProficiencies: ['Light armor', 'Medium armor (via Evoker\'s Legacy)'],
      weaponProficiencies: ['Daggers', 'Darts', 'Slings', 'Quarterstaffs', 'Light crossbows'],
      toolProficiencies: [],
      skillChoices: { count: 2, from: ['arcana', 'deception', 'insight', 'intimidation', 'persuasion', 'religion'] },
      startingWealthFormula: '3d4 x 10 gp',
      startingWealthAverageGp: 75,
      startingEquipmentText: ['A light crossbow and 20 bolts or any simple weapon', 'A component pouch or arcane focus', 'A dungeoneer\'s pack or explorer\'s pack', 'Two daggers'],
      multiclassRequirement: { abilities: [{ ability: 'cha', min: 13 }], mode: 'and', proficienciesGained: [] },
      spellcasting: { type: 'full', ability: 'cha', preparationMode: 'known' },
      subclassLevel: 3,
      features: [
        { id: 'evoker_spellcasting', name: 'Spellcasting (Draconic Essence)', level: 1, description: 'Cast Sorcerer and Evoker spells using Charisma (5e Sorcerer spellcasting progression).' },
        { id: 'evokers_legacy', name: "Evoker's Legacy", level: 1, description: cleanProse(readLineRange('Champions of Azeroth - Adventurer_s Guide.md', 275, 290).join(' '), true) },
        { id: 'font_of_magic', name: 'Font of Magic & Metamagic', level: 2, description: 'Tap into Sorcery Points (equal to Evoker level starting at Lv2) to create spell slots or empower spells with Metamagic.' },
        { id: 'aspectral_specialization', name: 'Evoker Specialization', level: 3, description: 'Choose Aspectral Sorcery to attune to two of the five Dragonflights.' },
        { id: 'ability_score_improvement', name: 'Ability Score Improvement', level: 4, description: 'Increase ability scores or take a feat at levels 4, 8, 12, 16, and 19.' },
      ],
      specializations: [v2ById.get('aspectral_sorcery')],
      resourcePools: [
        { id: 'sorcery_points', name: 'Essence (Sorcery Points)', kind: 'points', recharge: 'long', maxByLevel: Array.from({ length: 20 }, (_, i) => (i === 0 ? 0 : i + 1)), description: 'Pool equal to Evoker level (Lv2+), recovers on Long Rest.' },
      ],
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 271, edition: 'v1.9' },
    },
  ];

  // Build exact 20-level progression tables
  const progression = [
    {
      classId: 'druid',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Druidic', 'Spellcasting', 'Spirit Shape'] : idx === 1 ? ['Wild Gifts'] : idx === 2 ? ['Druid Specialization'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : idx === 5 || idx === 9 || idx === 13 ? ['Specialization Feature'] : idx === 17 ? ['Timeless Body', 'Soul of the Forest'] : idx === 19 ? ['Incarnation'] : [],
        cantripsKnown: idx < 3 ? 2 : idx < 9 ? 3 : 4,
        spellSlots: FULL_CASTER_SLOTS[idx],
      })),
      subclassSlotOverrides: { feral: { spellSlotsByLevel: HYBRID_SWITCH_HALF_SLOTS } },
    },
    {
      classId: 'hunter',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        const focusCount = lvl < 2 ? 0 : lvl === 2 ? 2 : lvl <= 4 ? 3 : lvl <= 6 ? 4 : lvl <= 10 ? 5 : lvl <= 14 ? 6 : lvl <= 18 ? 7 : 8;
        const focusDieSize = lvl < 2 ? undefined : lvl <= 4 ? 'd6' : lvl <= 8 ? 'd8' : lvl <= 16 ? 'd10' : 'd12';
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Trailblazer', 'Hunting Tactics'] : lvl === 2 ? ['Fighting Style', 'Focus'] : lvl === 3 ? ['Hunter Specialization', 'Wild Lore'] : lvl === 5 ? ['Extra Attack'] : lvl === 4 || lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : lvl === 7 || lvl === 11 || lvl === 15 ? ['Specialization Feature'] : lvl === 9 ? ['Keen Senses'] : lvl === 13 ? ['Readiness'] : lvl === 18 ? ['Feral Senses'] : lvl === 20 ? ['Master Hunter'] : [],
          focusDiceCount: focusCount,
          ...(focusDieSize ? { focusDieSize } : {}),
        };
      }),
    },
    {
      classId: 'mage',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Spellcasting', 'Evocation'] : idx === 1 ? ['Mage Specialization'] : idx === 2 ? ['Arcane Brilliance'] : idx === 5 || idx === 9 || idx === 13 ? ['Specialization Feature'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : idx === 17 ? ['Spell Mastery'] : idx === 19 ? ['Signature Spells'] : [],
        cantripsKnown: idx < 3 ? 3 : idx < 9 ? 4 : 5,
        spellSlots: FULL_CASTER_SLOTS[idx],
      })),
    },
    {
      classId: 'paladin',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Divine Sense', 'Lay on Hands'] : idx === 1 ? ['Fighting Style', 'Spellcasting', 'Crusader Strike'] : idx === 2 ? ['Divine Health', 'Paladin Specialization'] : idx === 4 ? ['Extra Attack'] : idx === 5 ? ['Aura of Protection'] : idx === 9 ? ['Aura of Courage'] : idx === 10 ? ['Improved Crusader Strike'] : idx === 13 ? ['Cleansing Touch'] : idx === 6 || idx === 14 || idx === 19 ? ['Specialization Feature'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : [],
        spellSlots: HALF_CASTER_SLOTS[idx],
      })),
    },
    {
      classId: 'priest',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Spellcasting', 'Light and Shadow'] : idx === 1 ? ['Enlightenment', 'Priest Specialization'] : idx === 2 ? ['Words of Power'] : idx === 5 || idx === 13 || idx === 17 ? ['Specialization Feature'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : idx === 19 ? ['Divine Restoration'] : [],
        cantripsKnown: idx < 3 ? 3 : idx < 9 ? 4 : 5,
        faithPoints: idx === 0 ? 0 : idx + 1,
        spellSlots: FULL_CASTER_SLOTS[idx],
      })),
    },
    {
      classId: 'rogue',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Expertise', 'Sneak Attack', "Thieves' Cant"] : idx === 1 ? ['Cunning Action'] : idx === 2 ? ['Rogue Specialization'] : idx === 4 ? ['Uncanny Dodge'] : idx === 5 ? ['Dirty Tricks', 'Expertise'] : idx === 6 ? ['Evasion'] : idx === 9 ? ['Vigor'] : idx === 10 ? ['Reliable Talent'] : idx === 13 ? ['Blindsense'] : idx === 14 ? ['Slippery Mind'] : idx === 17 ? ['Elusive'] : idx === 19 ? ['Stroke of Luck'] : idx === 8 || idx === 12 || idx === 16 ? ['Specialization Feature'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : [],
        sneakAttackDice: Math.ceil((idx + 1) / 2),
      })),
    },
    {
      classId: 'shaman',
      levels: PB_BY_LEVEL.map((pb, idx) => ({
        level: idx + 1,
        proficiencyBonus: pb,
        features: idx === 0 ? ['Kalimag', 'Elemental Attunement', 'Spellcasting'] : idx === 1 ? ['Totemist'] : idx === 2 ? ['Shaman Specialization'] : idx === 5 || idx === 9 || idx === 13 || idx === 17 ? ['Specialization Feature'] : idx === 3 || idx === 7 || idx === 11 || idx === 15 || idx === 18 ? ['Ability Score Improvement'] : idx === 19 ? ['Spiritual Awakening'] : [],
        cantripsKnown: idx < 3 ? 2 : idx < 9 ? 3 : 4,
        spellsKnown: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15][idx],
        spellSlots: FULL_CASTER_SLOTS[idx],
      })),
      subclassSlotOverrides: { enhancement: { spellSlotsByLevel: HYBRID_SWITCH_HALF_SLOTS } },
    },
    {
      classId: 'warlock',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Eredun', 'Pact Magic', 'Demon Summoning'] : lvl === 2 ? ['Warlock Specialization'] : lvl === 5 ? ['Soul Shards'] : lvl === 11 || lvl === 13 || lvl === 15 || lvl === 17 ? ['Fel Arcanum'] : lvl === 20 ? ['Dark Soul'] : lvl === 6 || lvl === 10 || lvl === 14 ? ['Specialization Feature'] : lvl === 4 || lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : [],
          cantripsKnown: lvl < 4 ? 2 : lvl < 10 ? 3 : 4,
          spellsKnown: [2, 3, 4, 5, 6, 7, 8, 9, 10, 10, 11, 11, 12, 12, 13, 13, 14, 14, 15, 15][idx],
          pactSlots: lvl === 1 ? 1 : lvl <= 10 ? 2 : lvl <= 16 ? 3 : 4,
          pactSlotLevel: Math.min(5, Math.ceil(lvl / 2)),
          soulShards: lvl < 5 ? 0 : lvl <= 8 ? 3 : lvl <= 14 ? 4 : 5,
        };
      }),
    },
    {
      classId: 'warrior',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Fighting Style', 'Second Wind'] : lvl === 2 ? ['Action Surge', 'Rage Points'] : lvl === 3 ? ['Warrior Specialization'] : lvl === 5 ? ['Extra Attack'] : lvl === 9 ? ['Indomitable'] : lvl === 11 ? ['Extra Attack (2)'] : lvl === 20 ? ['Extra Attack (3)'] : lvl === 7 || lvl === 10 || lvl === 15 || lvl === 18 ? ['Specialization Feature'] : lvl === 4 || lvl === 6 || lvl === 8 || lvl === 12 || lvl === 14 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : [],
          rageMax: lvl < 2 ? 0 : [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 8, 9, 9, 9, 10, 10][idx],
          ragePerTurn: lvl < 2 ? 0 : lvl < 6 ? 1 : lvl < 14 ? 2 : 3,
        };
      }),
    },
    {
      classId: 'demon_hunter',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Spectral Sight', 'Unarmored Defense'] : lvl === 2 ? ['Fighting Style', 'Fel Points', 'Chaos Die', 'Demon Hunter Path'] : lvl === 3 ? ['Fel Mutations', 'Demon Hunter Specialization'] : lvl === 5 ? ['Extra Attack'] : lvl === 7 ? ['Metamorphosis'] : lvl === 14 ? ['Metamorphosis Improvement'] : lvl === 20 ? ['Demon Soul', 'Unbound Chaos'] : lvl === 6 || lvl === 10 || lvl === 15 ? ['Specialization Feature'] : lvl === 4 || lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : [],
          felPoints: lvl < 2 ? 0 : [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 9, 10, 10, 10][idx],
          chaosDie: lvl < 2 ? undefined : lvl <= 4 ? 'd4' : lvl <= 8 ? 'd6' : lvl <= 12 ? 'd8' : lvl <= 16 ? 'd10' : 'd12',
        };
      }),
    },
    {
      classId: 'death_knight',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Rune Weapons', 'Runic Power'] : lvl === 2 ? ['Fighting Style', 'Spellcasting'] : lvl === 3 ? ['Death Knight Specialization', 'Malefic Rites'] : lvl === 5 ? ['Extra Attack'] : lvl === 6 ? ['Runeforging'] : lvl === 10 ? ['Aura of Undeath'] : lvl === 11 ? ['Greater Runeforging'] : lvl === 14 ? ['Dark Resilience'] : lvl === 18 ? ['Superior Runeforging'] : lvl === 7 || lvl === 15 || lvl === 20 ? ['Specialization Feature'] : lvl === 4 || lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : [],
          runesCount: lvl === 1 ? 1 : lvl <= 4 ? 2 : lvl <= 8 ? 3 : lvl <= 12 ? 4 : lvl <= 16 ? 5 : 6,
          runeDamageDice: lvl < 7 ? 1 : lvl < 15 ? 2 : 3,
          spellsKnown: lvl < 2 ? 0 : [0, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11][idx],
          spellSlots: HALF_CASTER_SLOTS[idx],
        };
      }),
    },
    {
      classId: 'monk',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Unarmored Defense', 'Martial Arts'] : lvl === 2 ? ['Chi', 'Unarmored Movement'] : lvl === 3 ? ['Monk Specialization', 'Deflect Missiles'] : lvl === 4 ? ['Ability Score Improvement', 'Slow Fall'] : lvl === 5 ? ['Extra Attack', 'Stunning Strike'] : lvl === 6 ? ['Chi-Empowered Strikes', 'Specialization Feature'] : lvl === 7 ? ['Evasion', 'Stillness of Mind'] : lvl === 10 ? ['Purity of Body'] : lvl === 13 ? ['Tongue of the Sun and Moon'] : lvl === 14 ? ['Diamond Soul'] : lvl === 15 ? ['Timeless Body'] : lvl === 18 ? ['Empty Body'] : lvl === 20 ? ['Perfect Self'] : lvl === 11 || lvl === 17 ? ['Specialization Feature'] : lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : [],
          chiPoints: lvl < 2 ? 0 : lvl,
          martialArtsDie: lvl <= 4 ? 'd4' : lvl <= 10 ? 'd6' : lvl <= 16 ? 'd8' : 'd10',
          unarmoredMovementFt: lvl < 2 ? 0 : lvl <= 5 ? 10 : lvl <= 9 ? 15 : lvl <= 13 ? 20 : lvl <= 17 ? 25 : 30,
        };
      }),
    },
    {
      classId: 'evoker',
      levels: PB_BY_LEVEL.map((pb, idx) => {
        const lvl = idx + 1;
        return {
          level: lvl,
          proficiencyBonus: pb,
          features: lvl === 1 ? ['Spellcasting', "Evoker's Legacy"] : lvl === 2 ? ['Font of Magic'] : lvl === 3 ? ['Evoker Specialization', 'Metamagic'] : lvl === 6 || lvl === 14 || lvl === 18 ? ['Specialization Feature'] : lvl === 4 || lvl === 8 || lvl === 12 || lvl === 16 || lvl === 19 ? ['Ability Score Improvement'] : lvl === 20 ? ['Sorcerous Restoration'] : [],
          cantripsKnown: lvl < 4 ? 4 : lvl < 10 ? 5 : 6,
          spellsKnown: [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 12, 13, 13, 14, 14, 15, 15, 15, 15][idx],
          sorceryPoints: lvl < 2 ? 0 : lvl,
          spellSlots: FULL_CASTER_SLOTS[idx],
        };
      }),
    },
  ];

  writeJson('classes.json', classes);
  writeJson('progression.json', progression);
  return { classes, progression };
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('extract_classes.mjs')) {
  const { classes, progression } = runExtractClasses();
  const specCount = classes.reduce((a, c) => a + c.specializations.length, 0);
  console.log(`Extracted ${classes.length} classes (${specCount} specializations) and ${progression.length} 20-level progression tables.`);
}
