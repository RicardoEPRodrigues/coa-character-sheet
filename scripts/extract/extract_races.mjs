import {
  cleanProse,
  extractNamedTraitsFromBlock,
  readLineRange,
  slugify,
  splitByHeading,
  writeJson,
} from './utils.mjs';

const STANDARD_TRAIT_EXCLUSIONS = [
  'Ability Score Increase',
  'Age',
  'Alignment',
  'Size',
  'Speed',
  'Languages',
  'Subrace',
  'Darkvision',
  'Human Traits',
  'Dwarf Traits',
  'Elf Traits',
  'Gnome Traits',
  'Goblin Traits',
  'Haranir Traits',
  'Orc Traits',
  'Pandaren Traits',
  'Tauren Traits',
  'Troll Traits',
  'Vulpera Traits',
  'Dracthyr Traits',
  'Draenei Traits',
  'Heritage Traits',
];

function extractTraitsFromFile(file, startLine, endLine, exclude = STANDARD_TRAIT_EXCLUSIONS, normalize5e = false) {
  const lines = readLineRange(file, startLine, endLine);
  const text = lines
    .filter((l) => !/^## Page \d+$/.test(l.trim()) && l.trim() !== '---' && !/^\d+$/.test(l.trim()) && !/^#+\s/.test(l.trim()))
    .join(' ');
  return extractNamedTraitsFromBlock(text, exclude, normalize5e);
}

export function runExtractLanguages() {
  const languages = [
    // CoA Common Languages (extracted/Champions of Azeroth.md:3600)
    { id: 'common', name: 'Common', category: 'common', typicalSpeakers: 'Humans, Alliance races', source: { book: 'Champions of Azeroth.md', line: 3600, edition: 'v1.0' } },
    { id: 'darnassian', name: 'Darnassian', category: 'common', typicalSpeakers: 'Night elves', source: { book: 'Champions of Azeroth.md', line: 3605, edition: 'v1.0' } },
    { id: 'dwarvish', name: 'Dwarvish', category: 'common', typicalSpeakers: 'Dwarves (also called Dwarven)', source: { book: 'Champions of Azeroth.md', line: 3606, edition: 'v1.0' } },
    { id: 'gnomish', name: 'Gnomish', category: 'common', typicalSpeakers: 'Gnomes', source: { book: 'Champions of Azeroth.md', line: 3607, edition: 'v1.0' } },
    { id: 'gutterspeak', name: 'Gutterspeak', category: 'common', typicalSpeakers: 'Forsaken undead', source: { book: 'Champions of Azeroth.md', line: 3608, edition: 'v1.0' } },
    { id: 'orcish', name: 'Orcish', category: 'common', typicalSpeakers: 'Orcs, Horde races', source: { book: 'Champions of Azeroth.md', line: 3626, edition: 'v1.0' } },
    { id: 'taur_ahe', name: 'Taur-ahe', category: 'common', typicalSpeakers: 'Tauren', source: { book: 'Champions of Azeroth.md', line: 3628, edition: 'v1.0' } },
    { id: 'zandali', name: 'Zandali', category: 'common', typicalSpeakers: 'Trolls', source: { book: 'Champions of Azeroth.md', line: 3632, edition: 'v1.0' } },
    // CoA Rare Languages (extracted/Champions of Azeroth.md:3634)
    { id: 'draconic', name: 'Draconic', category: 'rare', typicalSpeakers: 'Dragons, Dracthyr', source: { book: 'Champions of Azeroth.md', line: 3642, edition: 'v1.0' } },
    { id: 'eredun', name: 'Eredun', category: 'rare', typicalSpeakers: 'Demons, Felsworn, Warlocks', source: { book: 'Champions of Azeroth.md', line: 3644, edition: 'v1.0' } },
    { id: 'kalimag', name: 'Kalimag', category: 'rare', typicalSpeakers: 'Elementals, Shamans', source: { book: 'Champions of Azeroth.md', line: 3646, edition: 'v1.0' } },
    { id: 'nerglish', name: 'Nerglish', category: 'rare', typicalSpeakers: 'Murlocs', source: { book: 'Champions of Azeroth.md', line: 3648, edition: 'v1.0' } },
    { id: 'ogre', name: 'Ogre', category: 'rare', typicalSpeakers: 'Ogres', source: { book: 'Champions of Azeroth.md', line: 3649, edition: 'v1.0' } },
    { id: 'titan', name: 'Titan', category: 'rare', typicalSpeakers: 'Titans, Titan-forged', source: { book: 'Champions of Azeroth.md', line: 3653, edition: 'v1.0' } },
    // Class Secret Languages
    { id: 'druidic', name: 'Druidic', category: 'secret', typicalSpeakers: 'Druids', source: { book: 'Champions of Azeroth.md', line: 409, edition: 'v1.0' } },
    { id: 'thieves_cant', name: "Thieves' Cant", category: 'secret', typicalSpeakers: 'Rogues', source: { book: 'Champions of Azeroth.md', line: 2291, edition: 'v1.0' } },
    // Expansion Languages: Outland, Northrend, Pandaria
    { id: 'draenei', name: 'Draenei', category: 'expansion', typicalSpeakers: 'Draenei', source: { book: 'Champions of Outland.md', line: 456, edition: 'v1.0' } },
    { id: 'nazja', name: 'Nazja', category: 'expansion', typicalSpeakers: 'Naga', source: { book: 'Champions of Outland.md', line: 457, edition: 'v1.0' } },
    { id: 'ravenspeech', name: 'Ravenspeech', category: 'expansion', typicalSpeakers: 'Arakkoa', source: { book: 'Champions of Outland.md', line: 473, edition: 'v1.0' } },
    { id: 'thalassian', name: 'Thalassian', category: 'expansion', typicalSpeakers: 'Blood elves, High elves, Void elves', source: { book: 'Champions of Outland.md', line: 475, edition: 'v1.0' } },
    { id: 'nerubian', name: 'Nerubian', category: 'expansion', typicalSpeakers: 'Nerubians', source: { book: 'Champions of Northrend.md', line: 562, edition: 'v1.0' } },
    { id: 'tuskarr', name: 'Tuskarr', category: 'expansion', typicalSpeakers: 'Tuskarrs', source: { book: 'Champions of Northrend.md', line: 563, edition: 'v1.0' } },
    { id: 'vrykul', name: 'Vrykul', category: 'expansion', typicalSpeakers: 'Vrykuls', source: { book: 'Champions of Northrend.md', line: 564, edition: 'v1.0' } },
    { id: 'hozen', name: 'Hozen', category: 'expansion', typicalSpeakers: 'Hozen', source: { book: 'Champions of Pandaria.md', line: 446, edition: 'v1.0' } },
    { id: 'mantid', name: 'Mantid', category: 'expansion', typicalSpeakers: 'Mantid', source: { book: 'Champions of Pandaria.md', line: 447, edition: 'v1.0' } },
    { id: 'mogu', name: 'Mogu', category: 'expansion', typicalSpeakers: 'Mogu, Pandarian natives', source: { book: 'Champions of Pandaria.md', line: 454, edition: 'v1.0' } },
    { id: 'pandaren', name: 'Pandaren', category: 'expansion', typicalSpeakers: 'Pandaren, Pandarian natives', source: { book: 'Champions of Pandaria.md', line: 455, edition: 'v1.0' } },
    { id: 'goblin', name: 'Goblin', category: 'expansion', typicalSpeakers: 'Goblins', source: { book: 'Champions of Pandaria.md', line: 108, edition: 'v1.0' } },
  ];

  writeJson('languages.json', languages);
  return languages;
}

export function runExtractRaces() {
  // Helper to get traits from Adventurer's Guide (v1.9) sections by line range
  const agTraits = (s, e, extraExcl = []) =>
    extractTraitsFromFile('Champions of Azeroth - Adventurer_s Guide.md', s, e, [...STANDARD_TRAIT_EXCLUSIONS, ...extraExcl], true);

  // Parse Draenor Orc Clans from Champions of the Clans.md (58..165)
  const clansLines = readLineRange('Champions of the Clans.md', 58, 165);
  const clanHeadings = splitByHeading(clansLines, 4, 58);
  const clanBodyMap = new Map(clanHeadings.map((h) => [h.title, h]));

  const orcClanMeta = [
    { id: 'blackrock_orc', name: 'Blackrock Orc', heading: 'Blackrock Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true }, res: [] },
    { id: 'bleeding_hollow_orc', name: 'Bleeding Hollow Orc', heading: 'Bleeding Hollow Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'cha'] }], supportsTashaCustom: true }, res: [] },
    { id: 'bonechewer_orc', name: 'Bonechewer Orc', heading: 'Variant: Bonechewer Orc', asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'cha'] }], supportsTashaCustom: true }, res: [] },
    { id: 'burning_blade_orc', name: 'Burning Blade Orc', heading: 'Burning Blade Traits', asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true }, res: ['fire'] },
    { id: 'dragonmaw_orc', name: 'Dragonmaw Orc', heading: 'Dragonmaw Orc Traits', asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } }, res: [] },
    { id: 'frostwolf_orc', name: 'Frostwolf Orc', heading: 'Frostwolf Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true }, res: [] },
    { id: 'laughing_skull_orc', name: 'Laughing Skull Orc', heading: 'Laughing Skull Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'wis'] }], supportsTashaCustom: true }, res: [] },
    { id: 'shadowmoon_orc', name: 'Shadowmoon Orc', heading: 'Shadowmoon Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['wis', 'cha'] }], supportsTashaCustom: true }, res: ['necrotic'] },
    { id: 'twilights_hammer_orc', name: "Twilight's Hammer Orc", heading: "Variant: Twilight's Hammer Orc", asi: { choices: [{ count: 1, amount: 1, from: ['wis', 'cha'] }], supportsTashaCustom: true }, res: ['psychic'] },
    { id: 'shattered_hand_orc', name: 'Shattered Hand Orc', heading: 'Shattered Hand Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'con'] }], supportsTashaCustom: true }, res: ['poison'] },
    { id: 'thunderlord_orc', name: 'Thunderlord Orc', heading: 'Thunderlord Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true }, res: [] },
    { id: 'warsong_orc', name: 'Warsong Orc', heading: 'Warsong Orc Traits', asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'con'] }], supportsTashaCustom: true }, speedBonus: 5, res: [] },
  ];

  const orcClanSubraces = orcClanMeta.map((c) => {
    const h = clanBodyMap.get(c.heading);
    let traits = h ? extractNamedTraitsFromBlock(h.body, STANDARD_TRAIT_EXCLUSIONS, false) : [];
    if (c.id === 'bonechewer_orc') {
      const parent = clanBodyMap.get('Bleeding Hollow Orc Traits');
      const parentTraits = parent ? extractNamedTraitsFromBlock(parent.body, [...STANDARD_TRAIT_EXCLUSIONS, 'Fatalistic'], false) : [];
      traits = [...parentTraits, ...traits];
    } else if (c.id === 'twilights_hammer_orc') {
      const parent = clanBodyMap.get('Shadowmoon Orc Traits');
      const parentTraits = parent ? extractNamedTraitsFromBlock(parent.body, [...STANDARD_TRAIT_EXCLUSIONS, 'Shadowmoon Training'], false) : [];
      traits = [
        ...parentTraits,
        {
          id: 'psychic_resistance',
          name: 'Psychic Resistance',
          description: cleanProse(h ? h.body : 'You have resistance to psychic damage.', false),
        },
      ];
    }
    return {
      id: c.id,
      name: c.name,
      edition: 'v1.0',
      factions: ['horde'],
      asi: c.asi,
      speedBonus: c.speedBonus || 0,
      resistances: c.res,
      traits,
      source: { book: 'Champions of the Clans.md', line: h ? h.line : 54, edition: 'v1.0' },
    };
  });

  // v1.9 Human Kingdoms (v1.9/v2.0 extended imports)
  const humanKingdomSpecs = [
    { id: 'alterac_human', name: 'Alterac Human', line: 817, end: 822, factions: ['alliance', 'neutral'] },
    { id: 'gilneas_human', name: 'Gilneas Human', line: 835, end: 840, factions: ['alliance'] },
    { id: 'kul_tiras_human', name: 'Kul Tiras Human', line: 841, end: 848, factions: ['alliance'] },
    { id: 'lordaeron_human', name: 'Lordaeron Human', line: 849, end: 854, factions: ['alliance'] },
    { id: 'stromgarde_human', name: 'Stromgarde Human', line: 861, end: 870, factions: ['alliance'] },
  ];
  const v19HumanSubraces = humanKingdomSpecs.map((k) => ({
    id: k.id,
    name: k.name,
    edition: 'v1.9',
    extendedOnly: true,
    factions: k.factions,
    asi: {
      choices: [{ count: 1, amount: 1, distinct: true }],
      supportsTashaCustom: true,
      tashaDefaultSuggested: { cha: 1 },
    },
    traits: agTraits(k.line, k.end),
    source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: k.line, edition: 'v1.9' },
  }));

  // Arathi Empire Human (v2.0 Medivh's Codex)
  v19HumanSubraces.push({
    id: 'arathi_human',
    name: 'Arathi Empire Human',
    edition: 'v2.0',
    extendedOnly: true,
    factions: ['alliance', 'neutral'],
    asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } },
    traits: [
      {
        id: 'arathi_heritage',
        name: 'Arathi Heritage',
        description: cleanProse(readLineRange('CoA_ Medivh_s Codex of Champions.md', 1234, 1263).join(' '), true),
      },
    ],
    source: { book: 'CoA_ Medivh_s Codex of Champions.md', line: 1230, edition: 'v2.0' },
  });

  const races = [
    // 1. Human (CoA p.4)
    {
      id: 'human',
      name: 'Human',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['common'],
      extraLanguageChoices: 1,
      asi: { choices: [{ count: 3, amount: 1, distinct: true }], supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 130, 133),
      subraces: [
        {
          id: 'stormwind_human',
          name: 'Stormwind Human',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { fixed: { cha: 1 }, supportsTashaCustom: true },
          extraLanguageChoices: 1,
          traits: extractTraitsFromFile('Champions of Azeroth.md', 134, 138),
          source: { book: 'Champions of Azeroth.md', line: 134, edition: 'v1.0' },
        },
        {
          id: 'dalaran_human',
          name: 'Dalaran Human',
          edition: 'v1.0',
          factions: ['alliance', 'neutral'],
          asi: { fixed: { int: 1 }, supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Northrend.md', 92, 111),
          source: { book: 'Champions of Northrend.md', line: 92, edition: 'v1.0' },
        },
        ...v19HumanSubraces,
      ],
      source: { book: 'Champions of Azeroth.md', line: 130, edition: 'v1.0' },
    },

    // 2. Dwarf (CoA p.5)
    {
      id: 'dwarf',
      name: 'Dwarf',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance', 'horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 25,
      heavyArmorSpeedPenaltyImmune: true,
      darkvision: 60,
      languages: ['common', 'dwarvish'],
      asi: { fixed: { con: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 144, 147),
      subraces: [
        {
          id: 'bronzebeard_dwarf',
          name: 'Bronzebeard Dwarf',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis'] }], supportsTashaCustom: true },
          resistances: ['cold'],
          traits: extractTraitsFromFile('Champions of Azeroth.md', 148, 157),
          source: { book: 'Champions of Azeroth.md', line: 148, edition: 'v1.0' },
        },
        {
          id: 'dark_iron_dwarf',
          name: 'Dark Iron Dwarf',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'int'] }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } },
          resistances: ['fire'],
          traits: agTraits(665, 670),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 665, edition: 'v1.9' },
        },
        {
          id: 'earthen_dwarf',
          name: 'Earthen Dwarf',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['alliance', 'horde', 'neutral'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis'] }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } },
          traits: agTraits(671, 676),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 671, edition: 'v1.9' },
        },
        {
          id: 'wildhammer_dwarf',
          name: 'Wildhammer Dwarf',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis'] }], supportsTashaCustom: true, tashaDefaultSuggested: { wis: 1 } },
          traits: agTraits(677, 684),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 677, edition: 'v1.9' },
        },
        {
          id: 'frostborn_clan_dwarf',
          name: 'Frostborn Clan Dwarf',
          edition: 'v2.0',
          extendedOnly: true,
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'con'] }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } },
          resistances: ['cold'],
          traits: [
            {
              id: 'rime_armor',
              name: 'Frostborn Clan (Rime Armor)',
              description: cleanProse(readLineRange('CoA_ Medivh_s Codex of Champions.md', 1178, 1218).join(' '), true),
            },
          ],
          source: { book: 'CoA_ Medivh_s Codex of Champions.md', line: 1174, edition: 'v2.0' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 144, edition: 'v1.0' },
    },

    // 3. Night Elf (CoA p.6)
    {
      id: 'night_elf',
      name: 'Night Elf',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      darkvision: 60,
      ultravision: 60,
      languages: ['common', 'darnassian'],
      asi: { fixed: { dex: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 158, 161),
      subraces: [
        {
          id: 'darnassus_night_elf',
          name: 'Darnassus Night Elf',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['wis', 'cha'] }], supportsTashaCustom: true },
          speedBonus: 5,
          resistances: ['poison'],
          traits: extractTraitsFromFile('Champions of Azeroth.md', 162, 171),
          source: { book: 'Champions of Azeroth.md', line: 162, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 158, edition: 'v1.0' },
    },

    // 4. Gnome (CoA p.7)
    {
      id: 'gnome',
      name: 'Gnome',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance'],
      creatureTypes: ['Humanoid'],
      size: 'Small',
      baseSpeed: 25,
      languages: ['common', 'gnomish'],
      asi: { fixed: { int: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 172, 175),
      subraces: [
        {
          id: 'gnomeregan_gnome',
          name: 'Gnomeregan Gnome',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'cha'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Azeroth.md', 176, 185),
          source: { book: 'Champions of Azeroth.md', line: 176, edition: 'v1.0' },
        },
        {
          id: 'mechagnome',
          name: 'Mechagnome',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'con'] }], supportsTashaCustom: true, tashaDefaultSuggested: { con: 1 } },
          resistances: ['poison'],
          traits: agTraits(747, 752),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 747, edition: 'v1.9' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 172, edition: 'v1.0' },
    },

    // 5. Orc (CoA p.8 + Champions of the Clans)
    {
      id: 'orc',
      name: 'Orc',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['orcish'],
      extraLanguageChoices: 1,
      asi: { fixed: { str: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 190, 193),
      subraces: [
        {
          id: 'durotar_orc',
          name: 'Durotar Orc',
          edition: 'v1.0',
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Azeroth.md', 194, 203),
          source: { book: 'Champions of Azeroth.md', line: 194, edition: 'v1.0' },
        },
        ...orcClanSubraces,
      ],
      source: { book: 'Champions of Azeroth.md', line: 190, edition: 'v1.0' },
    },

    // 6. Undead (Forsaken) (CoA p.9)
    {
      id: 'undead',
      name: 'Undead (Forsaken)',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde', 'neutral'],
      creatureTypes: ['Humanoid', 'Undead'],
      size: 'Medium',
      baseSpeed: 30,
      darkvision: 60,
      languages: ['orcish', 'gutterspeak'],
      asi: { fixed: { con: 1 }, supportsTashaCustom: true },
      resistances: ['poison'],
      traits: extractTraitsFromFile('Champions of Azeroth.md', 204, 211),
      subraces: [
        {
          id: 'undead_human',
          name: 'Undead Human',
          edition: 'v1.0',
          factions: ['horde', 'neutral'],
          asi: { choices: [{ count: 3, amount: 1, distinct: true }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Azeroth.md', 212, 221),
          source: { book: 'Champions of Azeroth.md', line: 212, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 204, edition: 'v1.0' },
    },

    // 7. Tauren (CoA p.10)
    {
      id: 'tauren',
      name: 'Tauren',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['orcish', 'taur_ahe'],
      asi: { fixed: { con: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 222, 225),
      subraces: [
        {
          id: 'mulgore_tauren',
          name: 'Mulgore Tauren',
          edition: 'v1.0',
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis'] }], supportsTashaCustom: true },
          hpPerLevelBonus: 1,
          traits: extractTraitsFromFile('Champions of Azeroth.md', 226, 235),
          source: { book: 'Champions of Azeroth.md', line: 226, edition: 'v1.0' },
        },
        {
          id: 'highmountain_tauren',
          name: 'Highmountain Tauren',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis'] }], supportsTashaCustom: true, tashaDefaultSuggested: { str: 1 } },
          climbSpeed: 'equal_to_walk',
          traits: agTraits(1023, 1030),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1023, edition: 'v1.9' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 222, edition: 'v1.0' },
    },

    // 8. Troll (CoA p.11)
    {
      id: 'troll',
      name: 'Troll',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      darkvision: 60,
      languages: ['orcish', 'zandali'],
      asi: { fixed: { dex: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Azeroth.md', 236, 239),
      subraces: [
        {
          id: 'jungle_troll',
          name: 'Jungle Troll',
          edition: 'v1.0',
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['wis', 'cha'] }], supportsTashaCustom: true },
          speedBonus: 5,
          traits: extractTraitsFromFile('Champions of Azeroth.md', 240, 249),
          source: { book: 'Champions of Azeroth.md', line: 240, edition: 'v1.0' },
        },
        {
          id: 'zandalari_troll',
          name: 'Zandalari Troll',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'wis', 'cha'] }], supportsTashaCustom: true, tashaDefaultSuggested: { wis: 1 } },
          traits: agTraits(1057, 1068),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1057, edition: 'v1.9' },
        },
      ],
      source: { book: 'Champions of Azeroth.md', line: 236, edition: 'v1.0' },
    },

    // 9. Worgen (CoN p.4)
    {
      id: 'worgen',
      name: 'Worgen',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['common'],
      asi: { choices: [{ count: 1, amount: 2, from: ['str', 'dex'] }], supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Northrend.md', 112, 121),
      subraces: [
        {
          id: 'human_worgen',
          name: 'Human Worgen',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, maxTotalRacial: 2 }], supportsTashaCustom: true },
          extraLanguageChoices: 1,
          resistances: ['necrotic'],
          traits: extractTraitsFromFile('Champions of Northrend.md', 122, 127),
          source: { book: 'Champions of Northrend.md', line: 122, edition: 'v1.0' },
        },
        {
          id: 'night_elf_worgen',
          name: 'Night Elf Worgen',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['wis', 'cha'] }], supportsTashaCustom: true },
          speedBonus: 5,
          ultravision: 60,
          languages: ['darnassian'],
          traits: extractTraitsFromFile('Champions of Northrend.md', 124, 127),
          source: { book: 'Champions of Northrend.md', line: 124, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Northrend.md', line: 112, edition: 'v1.0' },
    },

    // 10. Blood Elf (CoO p.3) + Nightborne heritage (v1.9)
    {
      id: 'blood_elf',
      name: 'Blood Elf',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde', 'alliance', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      darkvision: 60,
      languages: ['orcish', 'thalassian'],
      asi: { fixed: { dex: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Outland.md', 86, 91),
      subraces: [
        {
          id: 'silvermoon_blood_elf',
          name: 'Silvermoon Blood Elf',
          edition: 'v1.0',
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['int', 'cha'] }], supportsTashaCustom: true },
          resistances: ['force'],
          traits: extractTraitsFromFile('Champions of Outland.md', 92, 95),
          source: { book: 'Champions of Outland.md', line: 92, edition: 'v1.0' },
        },
        {
          id: 'wretched_blood_elf',
          name: 'Wretched Blood Elf',
          edition: 'v1.0',
          factions: ['horde', 'neutral'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'con'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Outland.md', 104, 107),
          source: { book: 'Champions of Outland.md', line: 104, edition: 'v1.0' },
        },
        {
          id: 'nightborne_elf',
          name: 'Nightborne',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['int', 'cha'] }], supportsTashaCustom: true, tashaDefaultSuggested: { int: 1 } },
          resistances: ['force'],
          traits: agTraits(717, 728),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 717, edition: 'v1.9' },
        },
      ],
      source: { book: 'Champions of Outland.md', line: 86, edition: 'v1.0' },
    },

    // 11. Draenei (CoO p.4)
    {
      id: 'draenei',
      name: 'Draenei',
      edition: 'v1.0',
      defaultFaction: 'alliance',
      availableFactions: ['alliance'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['common', 'draenei'],
      asi: { fixed: { cha: 2 }, supportsTashaCustom: true },
      resistances: ['necrotic'],
      traits: extractTraitsFromFile('Champions of Outland.md', 110, 111),
      subraces: [
        {
          id: 'exodar_draenei',
          name: 'Exodar Draenei',
          edition: 'v1.0',
          factions: ['alliance'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'int'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Outland.md', 112, 115),
          source: { book: 'Champions of Outland.md', line: 112, edition: 'v1.0' },
        },
        {
          id: 'broken_draenei',
          name: 'Broken Draenei',
          edition: 'v1.0',
          factions: ['alliance', 'neutral'],
          asi: { choices: [{ count: 1, amount: 1, from: ['con', 'wis'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Outland.md', 120, 123),
          source: { book: 'Champions of Outland.md', line: 120, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Outland.md', line: 102, edition: 'v1.0' },
    },

    // 12. Pandaren (CoP p.3)
    {
      id: 'pandaren',
      name: 'Pandaren',
      edition: 'v1.0',
      defaultFaction: 'neutral',
      availableFactions: ['alliance', 'horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      languages: ['pandaren'],
      extraLanguageChoices: 1,
      asi: { fixed: { wis: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Pandaria.md', 84, 89),
      subraces: [
        {
          id: 'wandering_isle_pandaren',
          name: 'Wandering Isle Pandaren',
          edition: 'v1.0',
          factions: ['alliance', 'horde', 'neutral'],
          asi: { choices: [{ count: 1, amount: 1, from: ['dex', 'cha'] }], supportsTashaCustom: true },
          extraLanguageChoices: 1,
          traits: extractTraitsFromFile('Champions of Pandaria.md', 90, 97),
          source: { book: 'Champions of Pandaria.md', line: 90, edition: 'v1.0' },
        },
        {
          id: 'imperial_pandaren',
          name: 'Imperial Pandaren',
          edition: 'v1.0',
          factions: ['neutral', 'alliance', 'horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'int'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Pandaria.md', 98, 103),
          source: { book: 'Champions of Pandaria.md', line: 98, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Pandaria.md', line: 84, edition: 'v1.0' },
    },

    // 13. Goblin (CoP p.4)
    {
      id: 'goblin',
      name: 'Goblin',
      edition: 'v1.0',
      defaultFaction: 'horde',
      availableFactions: ['horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Small',
      baseSpeed: 25,
      languages: ['orcish', 'goblin'],
      asi: { fixed: { dex: 2 }, supportsTashaCustom: true },
      traits: extractTraitsFromFile('Champions of Pandaria.md', 104, 109),
      subraces: [
        {
          id: 'bilgewater_goblin',
          name: 'Bilgewater Cartel Goblin',
          edition: 'v1.0',
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, from: ['int', 'cha'] }], supportsTashaCustom: true },
          traits: extractTraitsFromFile('Champions of Pandaria.md', 110, 113),
          source: { book: 'Champions of Pandaria.md', line: 110, edition: 'v1.0' },
        },
        {
          id: 'hobgoblin',
          name: 'Hobgoblin',
          edition: 'v1.0',
          factions: ['horde', 'neutral'],
          sizeOverride: 'Medium',
          asi: { choices: [{ count: 1, amount: 1, from: ['str', 'con'] }], supportsTashaCustom: true },
          resistances: ['acid', 'poison'],
          traits: extractTraitsFromFile('Champions of Pandaria.md', 114, 121),
          source: { book: 'Champions of Pandaria.md', line: 114, edition: 'v1.0' },
        },
      ],
      source: { book: 'Champions of Pandaria.md', line: 104, edition: 'v1.0' },
    },

    // 14. Dracthyr (v1.9 Import, adapted to 5e flexible ASI)
    {
      id: 'dracthyr',
      name: 'Dracthyr',
      edition: 'v1.9',
      extendedOnly: true,
      defaultFaction: 'neutral',
      availableFactions: ['alliance', 'horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      darkvision: 60,
      languages: ['common', 'draconic'],
      asi: {
        choices: [{ count: 1, amount: 2, distinct: true }],
        supportsTashaCustom: true,
        tashaDefaultSuggested: { cha: 2 },
      },
      traits: agTraits(563, 572),
      subraces: [
        { id: 'adamant_vigil_dracthyr', name: 'Adamant Vigil Dracthyr', edition: 'v1.9', extendedOnly: true, factions: ['neutral', 'alliance', 'horde'], asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { con: 1 } }, traits: agTraits(573, 578), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 573, edition: 'v1.9' } },
        { id: 'dark_talons_dracthyr', name: 'Dark Talons Dracthyr', edition: 'v1.9', extendedOnly: true, factions: ['horde'], asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { dex: 1 } }, traits: agTraits(579, 590), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 579, edition: 'v1.9' } },
        { id: 'ebon_scales_dracthyr', name: 'Ebon Scales Dracthyr', edition: 'v1.9', extendedOnly: true, factions: ['neutral'], asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { int: 1 } }, traits: agTraits(591, 598), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 591, edition: 'v1.9' } },
        { id: 'healing_wings_dracthyr', name: 'Healing Wings Dracthyr', edition: 'v1.9', extendedOnly: true, factions: ['neutral', 'alliance', 'horde'], asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { wis: 1 } }, traits: agTraits(599, 604), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 599, edition: 'v1.9' } },
        { id: 'obsidian_warders_dracthyr', name: 'Obsidian Warders Dracthyr', edition: 'v1.9', extendedOnly: true, factions: ['alliance'], asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { con: 1 } }, traits: agTraits(605, 614), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 605, edition: 'v1.9' } },
      ],
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 559, edition: 'v1.9' },
    },

    // 15. Haranir (v1.9 Import, adapted to 5e flexible ASI)
    {
      id: 'haranir',
      name: 'Haranir',
      edition: 'v1.9',
      extendedOnly: true,
      defaultFaction: 'neutral',
      availableFactions: ['neutral', 'alliance', 'horde'],
      creatureTypes: ['Humanoid'],
      size: 'Medium',
      baseSpeed: 30,
      climbSpeed: 30,
      darkvision: 60,
      languages: ['common'],
      extraLanguageChoices: 1,
      asi: {
        choices: [{ count: 1, amount: 2, distinct: true }],
        supportsTashaCustom: true,
        tashaDefaultSuggested: { wis: 2 },
      },
      traits: agTraits(783, 788),
      subraces: [
        { id: 'harati_haranir', name: "Hara'ti Haranir", edition: 'v1.9', extendedOnly: true, asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { con: 1 } }, traits: agTraits(789, 796), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 789, edition: 'v1.9' } },
        { id: 'shulka_haranir', name: "Shul'ka Haranir", edition: 'v1.9', extendedOnly: true, asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { dex: 1 } }, traits: agTraits(797, 806), source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 797, edition: 'v1.9' } },
      ],
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 779, edition: 'v1.9' },
    },

    // 16. Vulpera (v1.9 Import, adapted to 5e flexible ASI)
    {
      id: 'vulpera',
      name: 'Vulpera',
      edition: 'v1.9',
      extendedOnly: true,
      defaultFaction: 'horde',
      availableFactions: ['horde', 'neutral'],
      creatureTypes: ['Humanoid'],
      size: 'Small',
      baseSpeed: 30,
      languages: ['orcish'],
      extraLanguageChoices: 1,
      asi: {
        choices: [{ count: 1, amount: 2, distinct: true }],
        supportsTashaCustom: true,
        tashaDefaultSuggested: { dex: 2 },
      },
      traits: agTraits(1073, 1078),
      subraces: [
        {
          id: 'voldunai_vulpera',
          name: 'Voldunai Vulpera',
          edition: 'v1.9',
          extendedOnly: true,
          factions: ['horde'],
          asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { cha: 1 } },
          resistances: ['fire'],
          traits: agTraits(1079, 1090),
          source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1079, edition: 'v1.9' },
        },
      ],
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1069, edition: 'v1.9' },
    },
  ];

  // Universal Special Heritages (v1.0 Frostborn, Undead, Felsworn + v1.9 Lightforged, Voidwarped)
  const specialHeritages = [
    {
      id: 'frostborn',
      name: 'Frostborn',
      edition: 'v1.0',
      replacesSubrace: true,
      asi: { fixed: { con: 1 }, supportsTashaCustom: true },
      resistances: ['cold'],
      traits: extractTraitsFromFile('Champions of Northrend.md', 102, 111),
      source: { book: 'Champions of Northrend.md', line: 102, edition: 'v1.0' },
    },
    {
      id: 'undead',
      name: 'Undead',
      edition: 'v1.0',
      replacesSubrace: true,
      excludedBaseRaces: ['undead'],
      creatureTypesAdded: ['Undead'],
      asi: { fixed: { con: 1 }, supportsTashaCustom: true },
      darkvision: 60,
      darkvisionBonus: 30,
      resistances: ['poison'],
      traits: extractTraitsFromFile('Champions of Northrend.md', 136, 157),
      source: { book: 'Champions of Northrend.md', line: 136, edition: 'v1.0' },
    },
    {
      id: 'felsworn',
      name: 'Felsworn',
      edition: 'v1.0',
      replacesSubrace: true,
      excludedBaseRaces: ['undead'],
      creatureTypesAdded: ['Fiend'],
      asi: { choices: [{ count: 1, amount: 1, maxTotalRacial: 2 }], supportsTashaCustom: true },
      languages: ['eredun'],
      resistanceChoices: { count: 1, from: ['fire', 'necrotic'] },
      traits: extractTraitsFromFile('Champions of Outland.md', 124, 157),
      source: { book: 'Champions of Outland.md', line: 124, edition: 'v1.0' },
    },
    {
      id: 'lightforged',
      name: 'Lightforged',
      edition: 'v1.9',
      extendedOnly: true,
      replacesSubrace: true,
      asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { cha: 1 } },
      resistances: ['radiant'],
      traits: agTraits(1113, 1118),
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1113, edition: 'v1.9' },
    },
    {
      id: 'voidwarped',
      name: 'Voidwarped',
      edition: 'v1.9',
      extendedOnly: true,
      replacesSubrace: true,
      asi: { choices: [{ count: 1, amount: 1, distinct: true }], supportsTashaCustom: true, tashaDefaultSuggested: { int: 1 } },
      darkvision: 60,
      darkvisionBonus: 30,
      resistances: ['psychic'],
      traits: agTraits(1133, 1138),
      source: { book: 'Champions of Azeroth - Adventurer_s Guide.md', line: 1133, edition: 'v1.9' },
    },
  ];

  const dataset = { races, specialHeritages };
  writeJson('races.json', dataset);
  return dataset;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('extract_races.mjs')) {
  const langs = runExtractLanguages();
  const ds = runExtractRaces();
  const subCount = ds.races.reduce((acc, r) => acc + r.subraces.length, 0);
  console.log(`Extracted ${langs.length} languages, ${ds.races.length} races (${subCount} subraces/heritages), ${ds.specialHeritages.length} special heritages.`);
}
