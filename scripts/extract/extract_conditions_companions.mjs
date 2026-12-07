import {
  cleanProse,
  readLineRange,
  slugify,
  writeJson,
} from './utils.mjs';

export function runExtractConditions() {
  const bloodPlagueDesc = cleanProse(readLineRange('Champions of Northrend.md', 494, 495).join(' '));
  const cryptBlightDesc = cleanProse(readLineRange('Champions of Northrend.md', 496, 497).join(' '));
  const frostFeverDesc = cleanProse(readLineRange('Champions of Northrend.md', 498, 499).join(' '));
  const burningDesc = cleanProse(readLineRange('CoA_ Medivh_s Codex of Champions.md', 1687, 1687).join(' '), true);

  const conditions = [
    // Standard 5e Conditions
    {
      id: 'blinded',
      name: 'Blinded',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Cannot see and automatically fails any ability check requiring sight. Attack rolls against the creature have advantage, and its attack rolls have disadvantage.',
      reminders: ['Fails sight checks', 'Attacks against you have Advantage', 'Your attacks have Disadvantage'],
      modifiers: [
        { target: 'attack_disadvantage' },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'charmed',
      name: 'Charmed',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Cannot attack the charmer or target it with harmful abilities/effects. Charmer has advantage on social ability checks against the creature.',
      reminders: ['Cannot attack charmer', 'Charmer has Advantage on social checks'],
      modifiers: [],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'deafened',
      name: 'Deafened',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Cannot hear and automatically fails any ability check requiring hearing.',
      reminders: ['Fails hearing checks'],
      modifiers: [],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'frightened',
      name: 'Frightened',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Disadvantage on ability checks and attack rolls while source of fear is within line of sight; cannot willingly move closer to the source.',
      reminders: ['Disadvantage on attacks & checks while source visible', 'Cannot move closer to source'],
      modifiers: [
        { target: 'attack_disadvantage', note: 'While source of fear is in line of sight' },
        { target: 'ability_check_disadvantage', note: 'While source of fear is in line of sight' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'grappled',
      name: 'Grappled',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Speed becomes 0, and cannot benefit from any bonus to speed.',
      reminders: ['Speed = 0'],
      modifiers: [{ target: 'speed_override', value: 0 }],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'incapacitated',
      name: 'Incapacitated',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Cannot take actions or reactions.',
      reminders: ['No actions or reactions'],
      modifiers: [{ target: 'no_reactions' }],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'invisible',
      name: 'Invisible',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Impossible to see without magic or special sense; heavily obscured for hiding. Attack rolls against have disadvantage; own attack rolls have advantage.',
      reminders: ['Your attacks have Advantage', 'Attacks against you have Disadvantage'],
      modifiers: [
        { target: 'attack_advantage' },
        { target: 'attacks_against_disadvantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'paralyzed',
      name: 'Paralyzed',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Incapacitated, cannot move or speak. Fails STR/DEX saves; attacks against have advantage and hits within 5 ft. are critical hits.',
      reminders: ['Incapacitated', 'Speed = 0', 'Auto-fail STR/DEX saves', 'Melee hits within 5 ft. auto-crit'],
      modifiers: [
        { target: 'speed_override', value: 0 },
        { target: 'no_reactions' },
        { target: 'save_auto_fail', value: ['str', 'dex'] },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'petrified',
      name: 'Petrified',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Transformed into inanimate stone. Incapacitated, weight x10, resistant to all damage, immune to poison/disease, fails STR/DEX saves.',
      reminders: ['Incapacitated', 'Speed = 0', 'Resistance to all damage', 'Auto-fail STR/DEX saves'],
      modifiers: [
        { target: 'speed_override', value: 0 },
        { target: 'no_reactions' },
        { target: 'save_auto_fail', value: ['str', 'dex'] },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'poisoned',
      name: 'Poisoned',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Disadvantage on attack rolls and ability checks.',
      reminders: ['Disadvantage on attacks and ability checks'],
      modifiers: [
        { target: 'attack_disadvantage' },
        { target: 'ability_check_disadvantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'prone',
      name: 'Prone',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Disadvantage on attack rolls. Attacks within 5 ft. against you have advantage; ranged attacks >5 ft. have disadvantage.',
      reminders: ['Disadvantage on your attacks', 'Melee attacks within 5 ft. against you have Advantage'],
      modifiers: [{ target: 'attack_disadvantage' }],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'restrained',
      name: 'Restrained',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Speed becomes 0. Attack rolls against have advantage; own attacks and DEX saves have disadvantage.',
      reminders: ['Speed = 0', 'Disadvantage on attacks & DEX saves', 'Attacks against you have Advantage'],
      modifiers: [
        { target: 'speed_override', value: 0 },
        { target: 'attack_disadvantage' },
        { target: 'save_disadvantage', value: ['dex'] },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'stunned',
      name: 'Stunned',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Incapacitated, cannot move, can speak only falteringly. Auto-fails STR/DEX saves; attacks against have advantage.',
      reminders: ['Incapacitated', 'Speed = 0', 'Auto-fail STR/DEX saves', 'Attacks against you have Advantage'],
      modifiers: [
        { target: 'speed_override', value: 0 },
        { target: 'no_reactions' },
        { target: 'save_auto_fail', value: ['str', 'dex'] },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },
    {
      id: 'unconscious',
      name: 'Unconscious',
      category: 'standard_5e',
      edition: 'srd5e',
      description: 'Incapacitated, drops held items, falls prone. Auto-fails STR/DEX saves; attacks against have advantage and hits within 5 ft. are crits.',
      reminders: ['Incapacitated & Prone', 'Speed = 0', 'Auto-fail STR/DEX saves', 'Melee hits within 5 ft. auto-crit'],
      modifiers: [
        { target: 'speed_override', value: 0 },
        { target: 'no_reactions' },
        { target: 'save_auto_fail', value: ['str', 'dex'] },
        { target: 'attacks_against_advantage' },
      ],
      source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
    },

    // Warcraft / Northrend Unholy Diseases
    {
      id: 'blood_plague',
      name: 'Blood Plague',
      category: 'unholy_disease',
      edition: 'v1.0',
      description: bloodPlagueDesc,
      reminders: ['Cannot regain HP', 'Weapon attacks deal half damage'],
      modifiers: [
        { target: 'prevent_healing' },
        { target: 'weapon_damage_multiplier', value: 0.5 },
      ],
      source: { book: 'Champions of Northrend.md', line: 494, edition: 'v1.0' },
    },
    {
      id: 'crypt_blight',
      name: 'Crypt Blight',
      category: 'unholy_disease',
      edition: 'v1.0',
      description: cryptBlightDesc,
      reminders: ['Can use only Action OR Bonus Action on turn', 'Max 1 attack per turn'],
      modifiers: [{ target: 'action_or_bonus_only' }],
      source: { book: 'Champions of Northrend.md', line: 496, edition: 'v1.0' },
    },
    {
      id: 'frost_fever',
      name: 'Frost Fever',
      category: 'unholy_disease',
      edition: 'v1.0',
      description: frostFeverDesc,
      reminders: ['Speed halved', 'Cannot take reactions'],
      modifiers: [
        { target: 'speed_multiplier', value: 0.5 },
        { target: 'no_reactions' },
      ],
      source: { book: 'Champions of Northrend.md', line: 498, edition: 'v1.0' },
    },

    // Hazards & State Flags
    {
      id: 'burning',
      name: 'Burning',
      category: 'hazard',
      edition: 'v1.9',
      description: burningDesc,
      reminders: ['Takes 1d4 Fire (or spell-altered) damage at start of turn', 'Action + Prone to extinguish'],
      modifiers: [],
      source: { book: 'CoA_ Medivh_s Codex of Champions.md', line: 1687, edition: 'v2.0' },
    },
    {
      id: 'bloodied',
      name: 'Bloodied',
      category: 'state',
      edition: 'v1.9',
      description: 'Auto-triggered or manually toggled when current Hit Points are half of Hit Point Maximum or fewer.',
      reminders: ['At or below 50% Max HP'],
      modifiers: [],
      source: { book: 'CoA_ Medivh_s Codex of Champions.md', line: 1100, edition: 'v2.0' },
    },

    // Class & Racial Transformation Forms
    {
      id: 'worgen_form',
      name: 'Worgen Form',
      category: 'form',
      edition: 'v1.0',
      description: 'Shifted via Two Forms: grants Darkvision 60 ft. (120 ft. Ultravision for Night Elf Worgen), 20 ft. climb speed, and 1d4+STR/DEX natural claws/bite.',
      reminders: ['Climb speed 20 ft.', 'Darkvision 60 ft.', 'Natural Weapons (1d4 + STR/DEX)'],
      modifiers: [
        { target: 'climb_speed_equal', value: 20 },
        { target: 'darkvision', value: 60 },
      ],
      source: { book: 'Champions of Northrend.md', line: 116, edition: 'v1.0' },
    },
    {
      id: 'shadowform',
      name: 'Shadowform',
      category: 'form',
      edition: 'v1.0',
      description: 'Shadow Priest form: resistance to nonmagical bludgeoning, piercing, and slashing damage, bonus psychic damage on Shadow spells.',
      reminders: ['Resistance to nonmagical B/P/S damage'],
      modifiers: [],
      source: { book: 'Champions of Azeroth.md', line: 2170, edition: 'v1.0' },
    },
    {
      id: 'metamorphosis',
      name: 'Metamorphosis',
      category: 'form',
      edition: 'v1.0',
      description: 'Demon Hunter demonic transformation: gains temporary HP, flying speed, and empowers melee/fel strikes for 1 minute.',
      reminders: ['Demonic wings & enhanced fel strikes active (1 minute)'],
      modifiers: [],
      source: { book: 'Champions of Outland.md', line: 325, edition: 'v1.0' },
    },
    {
      id: 'spirit_shape',
      name: 'Spirit Shape',
      category: 'form',
      edition: 'v1.0',
      description: 'Druid Spirit Shape form (Claw, Fang, Waves, Talon, Stars, or Life) retaining your own HP while adopting the Spirit form AC/attacks.',
      reminders: ['Retains your HP; uses Spirit form stats & natural attacks'],
      modifiers: [],
      source: { book: 'Champions of Azeroth.md', line: 447, edition: 'v1.0' },
    },
  ];

  writeJson('conditions.json', conditions);
  return conditions;
}

function parseAbilityTuple(str) {
  const nums = [...String(str).matchAll(/(\d+)\s*\([+-–-]?\d+\)/g)].map((m) => Number(m[1]));
  if (nums.length >= 6) {
    return { str: nums[0], dex: nums[1], con: nums[2], int: nums[3], wis: nums[4], cha: nums[5] };
  }
  return { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 };
}

export function runExtractCompanions() {
  const parseBlock = (file, s, e, category, edition, extendedOnly = false) => {
    const raw = readLineRange(file, s, e)
      .filter((l) => !/^## Page \d+$/.test(l.trim()) && l.trim() !== '---' && !/^\d+$/.test(l.trim()))
      .join('\n');
    const titleMatch = raw.match(/^#{3,4}\s+([^\n]+)/);
    const name = titleMatch ? titleMatch[1].replace(/\s+STR\s+DEX.*$/i, '').trim() : 'Companion';
    const flat = cleanProse(raw.replace(/\n+/g, ' ').replace(/\|/g, ' '), extendedOnly);
    const typeMatch = flat.match(/\b(Tiny|Small|Medium|Large|Huge)\s+([a-z]+(?:\s+of\s+[a-z]+)?)(?:,\s*([^A-Z]+?))?(?=\s+Armor Class|\s+AC\b)/i);
    const acMatch = flat.match(/(?:Armor Class|AC)\s+([^\n]+?)(?=\s+(?:Hit Points|HP)\b)/i);
    const hpMatch = flat.match(/(?:Hit Points|HP)\s+([^\n]+?)(?=\s+Speed\b)/i);
    const spMatch = flat.match(/Speed\s+([^\n]+?)(?=\s+(?:STR|MOD|Saving|Damage|Skills)\b)/i);
    const abilities = parseAbilityTuple(flat);

    return {
      id: slugify(name),
      name,
      category,
      edition,
      ...(extendedOnly ? { extendedOnly: true } : {}),
      size: typeMatch ? typeMatch[1].charAt(0).toUpperCase() + typeMatch[1].slice(1).toLowerCase() : 'Medium',
      creatureType: typeMatch ? typeMatch[2].trim() : 'beast',
      acFormula: acMatch ? acMatch[1].trim() : '13',
      hpFormula: hpMatch ? hpMatch[1].trim() : '5 + 5 x level',
      speedText: spMatch ? spMatch[1].trim() : '30 ft.',
      abilities,
      traits: [{ name: 'Stat Block Overview', description: flat }],
      actions: [],
      source: { book: file, line: s, edition },
    };
  };

  const companions = [
    // v1.0 Appendix A: Druid Spirit Shapes (Champions of Azeroth.md:5592..5747)
    parseBlock('Champions of Azeroth.md', 5592, 5597, 'druid_form', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5598, 5641, 'druid_form', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5642, 5659, 'druid_form', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5660, 5697, 'druid_form', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5698, 5703, 'druid_form', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5704, 5747, 'druid_form', 'v1.0'),
    // v1.0 Appendix B: Hunter Companions
    parseBlock('Champions of Azeroth.md', 5750, 5755, 'hunter_companion', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5756, 5787, 'hunter_companion', 'v1.0'),
    // v1.0 Appendix C: Warlock Minions
    parseBlock('Champions of Azeroth.md', 5794, 5825, 'warlock_minion', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5826, 5831, 'warlock_minion', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5832, 5883, 'warlock_minion', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5884, 5891, 'warlock_minion', 'v1.0'),
    parseBlock('Champions of Azeroth.md', 5892, 5943, 'warlock_minion', 'v1.0'),
    // v1.0 Frostwolf Companion, DK Undead Minion & Army of the Dead
    parseBlock('Champions of the Clans.md', 94, 123, 'orc_companion', 'v1.0'),
    parseBlock('Champions of Northrend.md', 508, 545, 'death_knight_minion', 'v1.0'),
    parseBlock('Champions of Northrend.md', 727, 748, 'death_knight_minion', 'v1.0'),
    // v1.9 Primal Companions (Beast of the Coil & Hide) & v2.0 Treant Spirit
    parseBlock('Champions of Azeroth - Adventurer_s Guide.md', 2731, 2753, 'hunter_companion', 'v1.9', true),
    parseBlock('Champions of Azeroth - Adventurer_s Guide.md', 2754, 2797, 'hunter_companion', 'v1.9', true),
    parseBlock('CoA_ Medivh_s Codex of Champions.md', 1605, 1630, 'summon', 'v2.0', true),
  ];

  // Deduplicate IDs cleanly if needed
  const seen = new Set();
  for (const c of companions) {
    if (seen.has(c.id)) {
      c.id = `${c.id}_${c.edition.replace('.', '')}`;
    }
    seen.add(c.id);
  }

  writeJson('companions.json', companions);
  return companions;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('extract_conditions_companions.mjs')) {
  const cond = runExtractConditions();
  const comp = runExtractCompanions();
  console.log(`Extracted ${cond.length} conditions and ${comp.length} companion/form stat blocks.`);
}
