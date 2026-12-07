import {
  cleanProse,
  readLineRange,
  slugify,
  splitByHeading,
  writeJson,
} from './utils.mjs';

const VALID_CLASSES = new Set([
  'druid', 'hunter', 'mage', 'paladin', 'priest', 'rogue', 'shaman', 'warlock', 'warrior', 'demon_hunter', 'death_knight', 'monk', 'evoker',
]);

function mapClassNamesFromTag(tagText) {
  const lower = tagText.toLowerCase();
  const mapped = new Set();
  if (lower.includes('death knight')) mapped.add('death_knight');
  if (lower.includes('demon hunter')) mapped.add('demon_hunter');
  if (lower.includes('shaman')) mapped.add('shaman');
  if (lower.includes('druid') && !lower.includes('druid [shaman]')) mapped.add('druid');
  if (lower.includes('hunter') && !lower.includes('demon hunter')) mapped.add('hunter');
  if (lower.includes('ranger') && !lower.includes('demon hunter')) mapped.add('hunter');
  if (lower.includes('mage') || lower.includes('wizard')) mapped.add('mage');
  if (lower.includes('paladin') && !lower.includes('paladin [death knight]')) mapped.add('paladin');
  if (lower.includes('priest') || lower.includes('cleric') || lower.includes('bard')) mapped.add('priest');
  if (lower.includes('warlock')) mapped.add('warlock');
  if (lower.includes('evoker') || lower.includes('sorcerer')) mapped.add('evoker');
  if (lower.includes('rogue')) mapped.add('rogue');
  return [...mapped].filter((c) => VALID_CLASSES.has(c));
}

function parseSpellMetadataAndBody(rawLines, normalize5e = false) {
  // Remove Markdown table artifacts from column bleed and page numbers
  const filtered = rawLines
    .filter((l) => {
      const t = l.trim();
      if (!t || t === '---' || /^## Page \d+$/.test(t) || /^\d{1,3}$/.test(t)) return false;
      if (t.startsWith('|') && t.endsWith('|')) return false;
      if (/^(XGtE|TCoE|CoA|CoN|\d+(?:st|nd|rd|th) Level)$/i.test(t)) return false;
      return true;
    })
    .join(' ');

  const joined = cleanProse(filtered, normalize5e);

  let level = 1;
  let school = 'Evocation';
  let ritual = false;
  let classes = [];

  // Match v1.0 style: "Evocation cantrip", "3rd-level evocation (ritual)"
  // Or v1.9/v2.0 style: "Level 2 Evocation (Wizard)", "Evocation Cantrip (Wizard)"
  const v2Header = joined.match(/\bLevel\s+(\d+)\s+([A-Za-z]+)\s*\(([^)]+)\)/i);
  const v2Cantrip = joined.match(/\b([A-Za-z]+)\s+Cantrip\s*\(([^)]+)\)/i);
  const v1Cantrip = joined.match(/\b([A-Za-z]+)\s+cantrip\b/i);
  const v1Level = joined.match(/\b(\d+)(?:st|nd|rd|th)-level\s+([A-Za-z]+)(?:\s*\((ritual)\))?/i);

  if (v2Header) {
    level = Number(v2Header[1]);
    school = v2Header[2];
    classes = mapClassNamesFromTag(v2Header[3]);
  } else if (v2Cantrip) {
    level = 0;
    school = v2Cantrip[1];
    classes = mapClassNamesFromTag(v2Cantrip[2]);
  } else if (v1Level) {
    level = Number(v1Level[1]);
    school = v1Level[2];
    if (v1Level[3]) ritual = true;
  } else if (v1Cantrip) {
    level = 0;
    school = v1Cantrip[1];
  }

  school = school.charAt(0).toUpperCase() + school.slice(1).toLowerCase();

  const ctMatch = joined.match(/Casting Time:\s*(.+?)(?=\s+Range:|$)/i);
  const rgMatch = joined.match(/Range:\s*(.+?)(?=\s+Components:|$)/i);
  const cpMatch = joined.match(/Components:\s*(.+?)(?=\s+Duration:|$)/i);
  const duMatch = joined.match(/Duration:\s*(.+?)(?=\s+(?:You|A|An|The|When|Choose|As|Target|One|Each|Up to|For|Until|Make|Create|Summon|Calling)\b|$)/i);

  const castingTime = ctMatch ? ctMatch[1].trim() : '1 action';
  if (/\britual\b/i.test(castingTime)) ritual = true;
  const range = rgMatch ? rgMatch[1].trim() : 'Self';
  const components = cpMatch ? cpMatch[1].trim() : 'V, S';
  const duration = duMatch ? duMatch[1].trim() : 'Instantaneous';
  const concentration = /concentration/i.test(duration);

  // Extract body after Duration
  let body = joined;
  if (duMatch) {
    const idx = joined.indexOf(duMatch[0]);
    body = joined.slice(idx + duMatch[0].length).trim();
  }
  const higherMatch = body.match(/(?:At Higher Levels|Using a Higher-Level Spell Slot)\.\s*(.+)$/i);
  const higherLevels = higherMatch ? higherMatch[1].trim() : undefined;
  const description = (higherMatch ? body.slice(0, higherMatch.index).trim() : body) || joined;

  return {
    level,
    school,
    classes,
    castingTime,
    range,
    components,
    duration,
    concentration,
    ritual,
    description,
    ...(higherLevels ? { higherLevels } : {}),
  };
}

function extractSpellBlocks(file, startLine, endLine, edition, sourceTag, extendedOnly, normalize5e) {
  const lines = readLineRange(file, startLine, endLine);
  const blocks = splitByHeading(lines, 4, startLine);
  const out = [];
  let currentClassHint = [];

  for (const b of blocks) {
    const t = b.title;
    if (/^(Table:|5th Level|4th Level|3rd Level|2nd Level|1st Level|Cantrips|Actions|Reactions|Treant Spirit|Voidspawn|Primal Companion|Imp|Felhunter|Voidwalker|Sayaad|Lesser|Greater)/i.test(t)) {
      continue;
    }
    // Check if preceding lines had a `### <Class> Spells` heading
    if (/Spellcasting|Overview|Ability Checks/i.test(t) || t.length > 48) continue;

    // Infer class hint from file lines right above b.line
    const contextLines = readLineRange(file, Math.max(1, b.line - 45), b.line);
    for (let k = contextLines.length - 1; k >= 0; k--) {
      const m = contextLines[k].match(/^###\s+([A-Za-z ]+?)\s+Spells/i);
      if (m) {
        currentClassHint = mapClassNamesFromTag(m[1]);
        break;
      }
    }

    const parsed = parseSpellMetadataAndBody(b.rawLines, normalize5e);
    if (!parsed.description || parsed.description.length < 20) continue;
    // Skip creature stat blocks accidentally at #### level
    if (/^(Medium|Small|Large|Huge)\s+(beast|plant|fiend|undead|elemental)/i.test(parsed.description)) continue;

    const classes = parsed.classes.length > 0 ? parsed.classes : currentClassHint;
    if (file === 'Champions of Northrend.md' && classes.length === 0) {
      classes.push('death_knight');
    }

    out.push({
      id: slugify(t),
      name: t,
      level: parsed.level,
      school: parsed.school,
      classes,
      castingTime: parsed.castingTime,
      range: parsed.range,
      components: parsed.components,
      duration: parsed.duration,
      concentration: parsed.concentration,
      ritual: parsed.ritual,
      edition,
      ...(extendedOnly ? { extendedOnly: true } : {}),
      isStub: false,
      sourceTag,
      description: parsed.description,
      ...(parsed.higherLevels ? { higherLevels: parsed.higherLevels } : {}),
      source: { book: file, line: b.line, edition },
    });
  }
  return out;
}

// Known CoA v1.0 class-list assignments for custom CoA spells
const COA_SPELL_CLASS_OVERRIDES = {
  acid_bite_blade: ['shaman'],
  ancestral_vision: ['shaman'],
  arcane_barrage: ['mage'],
  arcane_blast: ['mage'],
  arcane_missiles: ['mage'],
  avengers_shield: ['paladin'],
  avenging_wrath: ['paladin'],
  barkskin: ['druid'],
  beacon_of_light: ['paladin'],
  black_arrow: ['hunter'],
  blast_wave: ['mage'],
  blazing_blade: ['mage', 'shaman'],
  bloodlust: ['shaman'],
  cataclysm: ['warlock'],
  chain_heal: ['shaman'],
  chain_lightning: ['shaman'],
  channel_demonfire: ['warlock'],
  chaos_bolt: ['warlock'],
  chilling_blade: ['mage', 'death_knight'],
  conflagrate: ['warlock'],
  consecration: ['paladin'],
  crash_lightning: ['shaman'],
  crusader_aura: ['paladin'],
  curse_of_agony: ['warlock'],
  curse_of_exhaustion: ['warlock'],
  curse_of_tongues: ['warlock'],
  curse_of_weakness: ['warlock'],
  divine_star: ['priest'],
  earth_shock: ['shaman'],
  earth_shield: ['shaman'],
  ebon_bolt: ['mage'],
  elemental_blast: ['shaman'],
  endless_quiver: ['hunter'],
  entangling_roots: ['druid'],
  explosive_shot: ['hunter'],
  eyes_of_the_eagle: ['druid', 'hunter'],
  faerie_swarm: ['druid'],
  flame_shock: ['shaman'],
  flare: ['hunter'],
  frost_nova: ['mage'],
  frost_shock: ['shaman'],
  frostbrand_weapon: ['shaman'],
  frostfire_bolt: ['mage'],
  glacial_spike: ['mage'],
  guardian_of_ancient_kings: ['paladin'],
  hand_of_guldan: ['warlock'],
  hand_of_protection: ['paladin'],
  healing_rain: ['shaman'],
  healing_stream: ['shaman'],
  healing_wave: ['shaman'],
  holy_fire: ['priest'],
  holy_nova: ['priest'],
  ice_block: ['mage'],
  ice_lance: ['mage', 'death_knight'],
  immolate: ['warlock'],
  lava_burst: ['shaman'],
  lava_lash: ['shaman'],
  light_of_dawn: ['paladin'],
  lightning_shield: ['shaman'],
  lightning_strike: ['shaman'],
  living_bomb: ['mage'],
  lunar_fury: ['druid'],
  magic_orb: ['mage'],
  mind_blast: ['priest'],
  mind_flay: ['priest'],
  mind_sear: ['priest'],
  moonfire: ['druid'],
  moonfire_sunfire: ['druid'],
  nourish: ['druid'],
  penance: ['priest'],
  phantom_singularity: ['warlock'],
  power_word_fortitude: ['priest'],
  prayer_of_healing: ['priest'],
  prayer_of_mending: ['priest'],
  primordial_strike: ['shaman'],
  pyroblast: ['mage'],
  rain_of_fire: ['warlock'],
  regrowth: ['druid'],
  rejuvenation: ['druid'],
  riptide: ['shaman'],
  rockbiter_weapon: ['shaman'],
  shadow_bolt: ['warlock'],
  shadow_fury: ['warlock'],
  shadow_word_death: ['priest'],
  shadow_word_pain: ['priest'],
  shadowbolt: ['warlock'],
  soul_fire: ['warlock'],
  spirit_beast: ['hunter'],
  starfall: ['druid'],
  starfire: ['druid'],
  starsurge: ['druid'],
  stormstrike: ['shaman'],
  sunfire: ['druid'],
  templar_verdict: ['paladin'],
  thermal_void: ['mage'],
  tranquil_rain: ['druid'],
  tranquility: ['druid'],
  unstable_affliction: ['warlock'],
  ursols_vortex: ['druid'],
  vampiric_touch: ['priest'],
  wellspring: ['shaman'],
  wild_growth: ['druid'],
  windfury_weapon: ['shaman'],
  wrath: ['druid'],
};

const CORE_SRD_SPELLS = [
  { name: 'Acid Splash', level: 0, school: 'Conjuration', classes: ['mage', 'evoker'], ct: '1 action', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Hurl a bubble of acid; up to two adjacent creatures within 5 feet must succeed on a Dexterity save or take 1d6 acid damage (scales at 5/11/17).' },
  { name: 'Blade Ward', level: 0, school: 'Abjuration', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: 'Self', comp: 'V, S', dur: '1 round', desc: 'You gain resistance against bludgeoning, piercing, and slashing damage dealt by weapon attacks until the end of your next turn.' },
  { name: 'Chill Touch', level: 0, school: 'Necromancy', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Ranged spell attack dealing 1d8 necrotic damage and preventing hit point recovery until the start of your next turn.' },
  { name: 'Druidcraft', level: 0, school: 'Transmutation', classes: ['druid'], ct: '1 action', range: '30 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Create minor harmless sensory or botanical effects, or predict weather for the next 24 hours.' },
  { name: 'Fire Bolt', level: 0, school: 'Evocation', classes: ['mage', 'evoker'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Ranged spell attack dealing 1d10 fire damage (scales at 5/11/17).' },
  { name: 'Guidance', level: 0, school: 'Divination', classes: ['druid', 'priest', 'shaman'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Concentration, up to 1 minute', desc: 'Touch one willing creature; once before the spell ends, it can roll a d4 and add it to one ability check.' },
  { name: 'Light', level: 0, school: 'Evocation', classes: ['mage', 'priest', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, M', dur: '1 hour', desc: 'An object sheds bright light in a 20-foot radius and dim light for an additional 20 feet.' },
  { name: 'Mage Hand', level: 0, school: 'Conjuration', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: '30 feet', comp: 'V, S', dur: '1 minute', desc: 'Create a spectral floating hand that can manipulate objects up to 10 pounds.' },
  { name: 'Mending', level: 0, school: 'Transmutation', classes: ['druid', 'mage', 'priest', 'shaman'], ct: '1 minute', range: 'Touch', comp: 'V, S, M', dur: 'Instantaneous', desc: 'Repairs a single break or tear in an object you touch.' },
  { name: 'Minor Illusion', level: 0, school: 'Illusion', classes: ['mage', 'warlock', 'rogue', 'evoker'], ct: '1 action', range: '30 feet', comp: 'S, M', dur: '1 minute', desc: 'Create a sound or an image of an object within range.' },
  { name: 'Prestidigitation', level: 0, school: 'Transmutation', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: '10 feet', comp: 'V, S', dur: 'Up to 1 hour', desc: 'Perform minor magical tricks, clean/soil objects, or warm/chill food.' },
  { name: 'Produce Flame', level: 0, school: 'Conjuration', classes: ['druid', 'shaman'], ct: '1 action', range: 'Self', comp: 'V, S', dur: '10 minutes', desc: 'Flickering flame in your hand sheds light and can be hurled as a ranged spell attack (30 ft., 1d8 fire).' },
  { name: 'Ray of Frost', level: 0, school: 'Evocation', classes: ['mage', 'evoker'], ct: '1 action', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Ranged spell attack dealing 1d8 cold damage and reducing speed by 10 feet until your next turn.' },
  { name: 'Resistance', level: 0, school: 'Abjuration', classes: ['druid', 'priest', 'shaman'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Touch one willing creature; once before the spell ends, it can roll a d4 and add it to one saving throw.' },
  { name: 'Sacred Flame', level: 0, school: 'Evocation', classes: ['priest'], ct: '1 action', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Target makes a Dexterity save (no cover benefit) or takes 1d8 radiant damage.' },
  { name: 'Shocking Grasp', level: 0, school: 'Evocation', classes: ['mage', 'shaman', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Instantaneous', desc: 'Melee spell attack dealing 1d8 lightning damage and preventing reactions until its next turn.' },
  { name: 'Spare the Dying', level: 0, school: 'Necromancy', classes: ['priest', 'druid'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Instantaneous', desc: 'Stabilize a living creature that has 0 hit points.' },
  { name: 'Thaumaturgy', level: 0, school: 'Transmutation', classes: ['priest'], ct: '1 action', range: '30 feet', comp: 'V', dur: 'Up to 1 minute', desc: 'Manifest a minor wonder or booming voice.' },
  { name: 'Bane', level: 1, school: 'Enchantment', classes: ['priest', 'death_knight'], ct: '1 action', range: '30 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Up to three creatures make Charisma saves or subtract 1d4 from attack rolls and saving throws.' },
  { name: 'Bless', level: 1, school: 'Enchantment', classes: ['paladin', 'priest'], ct: '1 action', range: '30 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Up to three creatures add 1d4 to attack rolls and saving throws.' },
  { name: 'Burning Hands', level: 1, school: 'Evocation', classes: ['mage', 'evoker'], ct: '1 action', range: 'Self (15-foot cone)', comp: 'V, S', dur: 'Instantaneous', desc: '15-foot cone; Dexterity save for 3d6 fire damage (half on success).' },
  { name: 'Command', level: 1, school: 'Enchantment', classes: ['paladin', 'priest', 'death_knight'], ct: '1 action', range: '60 feet', comp: 'V', dur: '1 round', desc: 'Speak a one-word command; Wisdom save or target obeys on its next turn.' },
  { name: 'Cure Wounds', level: 1, school: 'Evocation', classes: ['druid', 'paladin', 'priest', 'shaman'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Instantaneous', desc: 'Creature regains 1d8 + spellcasting ability modifier hit points.' },
  { name: 'Detect Evil and Good', level: 1, school: 'Divination', classes: ['paladin', 'priest', 'death_knight', 'demon_hunter'], ct: '1 action', range: 'Self', comp: 'V, S', dur: 'Concentration, up to 10 minutes', desc: 'Know if there is an aberration, celestial, elemental, fey, fiend, or undead within 30 feet.' },
  { name: 'Detect Magic', level: 1, school: 'Divination', classes: ['druid', 'mage', 'paladin', 'priest', 'shaman', 'death_knight', 'evoker'], ct: '1 action', range: 'Self', comp: 'V, S', dur: 'Concentration, up to 10 minutes', ritual: true, desc: 'Sense the presence of magic within 30 feet.' },
  { name: 'Entangle', level: 1, school: 'Conjuration', classes: ['druid', 'shaman'], ct: '1 action', range: '90 feet', comp: 'V, S', dur: 'Concentration, up to 1 minute', desc: '20-foot square becomes difficult terrain; Strength save or Restrained.' },
  { name: 'Faerie Fire', level: 1, school: 'Evocation', classes: ['druid'], ct: '1 action', range: '60 feet', comp: 'V', dur: 'Concentration, up to 1 minute', desc: 'Outline creatures in 20-foot cube; Dexterity save or attacks against them have advantage and they cannot benefit from invisibility.' },
  { name: 'Find Familiar', level: 1, school: 'Conjuration', classes: ['mage', 'warlock'], ct: '1 hour', range: '10 feet', comp: 'V, S, M', dur: 'Instantaneous', ritual: true, desc: 'Gain the service of a spirit familiar.' },
  { name: 'Fog Cloud', level: 1, school: 'Conjuration', classes: ['druid', 'hunter', 'mage', 'shaman', 'rogue', 'death_knight'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Concentration, up to 1 hour', desc: 'Create a 20-foot-radius sphere of heavily obscured fog.' },
  { name: 'Guiding Bolt', level: 1, school: 'Evocation', classes: ['priest'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: '1 round', desc: 'Ranged spell attack dealing 4d6 radiant damage; next attack against target has advantage.' },
  { name: 'Healing Word', level: 1, school: 'Evocation', classes: ['druid', 'priest', 'shaman'], ct: '1 bonus action', range: '60 feet', comp: 'V', dur: 'Instantaneous', desc: 'Creature regains 1d4 + spellcasting ability modifier hit points.' },
  { name: 'Hellish Rebuke', level: 1, school: 'Evocation', classes: ['warlock', 'mage'], ct: '1 reaction', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Reaction when damaged; Dexterity save or 2d10 fire damage.' },
  { name: 'Heroism', level: 1, school: 'Enchantment', classes: ['paladin', 'death_knight'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Concentration, up to 1 minute', desc: 'Target is immune to frightened and gains temp HP equal to spellcasting mod each turn.' },
  { name: "Hunter's Mark", level: 1, school: 'Divination', classes: ['hunter'], ct: '1 bonus action', range: '90 feet', comp: 'V', dur: 'Concentration, up to 1 hour', desc: 'Mark a creature to deal an extra 1d6 weapon damage and gain advantage on Perception/Survival to find it.' },
  { name: 'Identify', level: 1, school: 'Divination', classes: ['mage'], ct: '1 minute', range: 'Touch', comp: 'V, S, M', dur: 'Instantaneous', ritual: true, desc: 'Learn the properties and attunement of a magic item or active spells on a creature.' },
  { name: 'Inflict Wounds', level: 1, school: 'Necromancy', classes: ['priest', 'death_knight'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Instantaneous', desc: 'Melee spell attack dealing 3d10 necrotic damage.' },
  { name: 'Mage Armor', level: 1, school: 'Abjuration', classes: ['mage', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: '8 hours', desc: 'Unarmored target AC becomes 13 + Dexterity modifier.' },
  { name: 'Magic Missile', level: 1, school: 'Evocation', classes: ['mage', 'evoker'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Create three glowing darts that automatically hit for 1d4+1 force damage each.' },
  { name: 'Protection from Evil and Good', level: 1, school: 'Abjuration', classes: ['paladin', 'priest', 'warlock', 'death_knight'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Concentration, up to 10 minutes', desc: 'Aberrations, celestials, elementals, fey, fiends, and undead have disadvantage on attacks against target.' },
  { name: 'Shield', level: 1, school: 'Abjuration', classes: ['mage', 'evoker'], ct: '1 reaction', range: 'Self', comp: 'V, S', dur: '1 round', desc: 'Reaction when hit: +5 bonus to AC until start of next turn and immunity to Magic Missile.' },
  { name: 'Shield of Faith', level: 1, school: 'Abjuration', classes: ['paladin', 'priest'], ct: '1 bonus action', range: '60 feet', comp: 'V, S, M', dur: 'Concentration, up to 10 minutes', desc: 'Grant a creature a +2 bonus to AC.' },
  { name: 'Speak with Animals', level: 1, school: 'Divination', classes: ['druid', 'hunter', 'shaman'], ct: '1 action', range: 'Self', comp: 'V, S', dur: '10 minutes', ritual: true, desc: 'Comprehend and verbally communicate with beasts.' },
  { name: 'Thunderwave', level: 1, school: 'Evocation', classes: ['druid', 'mage', 'shaman'], ct: '1 action', range: 'Self (15-foot cube)', comp: 'V, S', dur: 'Instantaneous', desc: '15-foot cube; Constitution save or 2d8 thunder damage and pushed 10 feet.' },
  { name: 'Aid', level: 2, school: 'Abjuration', classes: ['paladin', 'priest'], ct: '1 action', range: '30 feet', comp: 'V, S, M', dur: '8 hours', desc: 'Up to three creatures increase max and current HP by 5.' },
  { name: 'Augury', level: 2, school: 'Divination', classes: ['priest', 'shaman', 'death_knight'], ct: '1 minute', range: 'Self', comp: 'V, S, M', dur: 'Instantaneous', ritual: true, desc: 'Receive an omen (weal/woe) about a specific course of action within 30 minutes.' },
  { name: 'Blur', level: 2, school: 'Illusion', classes: ['mage', 'evoker'], ct: '1 action', range: 'Self', comp: 'V', dur: 'Concentration, up to 1 minute', desc: 'Attack rolls against you have disadvantage unless attacker relies on non-visual senses or truesight.' },
  { name: 'Darkness', level: 2, school: 'Evocation', classes: ['warlock', 'death_knight'], ct: '1 action', range: '60 feet', comp: 'V, M', dur: 'Concentration, up to 10 minutes', desc: '15-foot-radius sphere of magical darkness.' },
  { name: 'Hold Person', level: 2, school: 'Enchantment', classes: ['druid', 'mage', 'priest', 'shaman', 'warlock', 'death_knight'], ct: '1 action', range: '60 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Humanoid must succeed on a Wisdom save or be Paralyzed.' },
  { name: 'Invisibility', level: 2, school: 'Illusion', classes: ['mage', 'warlock', 'rogue', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Concentration, up to 1 hour', desc: 'Target becomes Invisible until it attacks or casts a spell.' },
  { name: 'Lesser Restoration', level: 2, school: 'Abjuration', classes: ['druid', 'paladin', 'priest', 'shaman'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Instantaneous', desc: 'End one disease or blinded, deafened, paralyzed, or poisoned condition.' },
  { name: 'Mirror Image', level: 2, school: 'Illusion', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: 'Self', comp: 'V, S', dur: '1 minute', desc: 'Create three illusory duplicates of yourself that can intercept attacks.' },
  { name: 'Misty Step', level: 2, school: 'Conjuration', classes: ['mage', 'warlock', 'rogue', 'evoker'], ct: '1 bonus action', range: 'Self', comp: 'V', dur: 'Instantaneous', desc: 'Teleport up to 30 feet to an unoccupied space you can see.' },
  { name: 'Pass without Trace', level: 2, school: 'Abjuration', classes: ['druid', 'hunter'], ct: '1 action', range: 'Self', comp: 'V, S, M', dur: 'Concentration, up to 1 hour', desc: 'You and companions within 30 feet gain +10 to Dexterity (Stealth) checks and leave no tracks.' },
  { name: 'Scorching Ray', level: 2, school: 'Evocation', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Hurl three rays of fire (ranged spell attacks, 2d6 fire each).' },
  { name: 'See Invisibility', level: 2, school: 'Divination', classes: ['mage', 'demon_hunter', 'evoker'], ct: '1 action', range: 'Self', comp: 'V, S, M', dur: '1 hour', desc: 'See invisible creatures and objects and into the Ethereal Plane.' },
  { name: 'Call Lightning', level: 3, school: 'Conjuration', classes: ['druid', 'shaman'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Concentration, up to 10 minutes', desc: 'Call down lightning bolts each turn in a 5-foot radius (Dexterity save for 3d10 lightning).' },
  { name: 'Counterspell', level: 3, school: 'Abjuration', classes: ['mage', 'warlock', 'death_knight', 'evoker'], ct: '1 reaction', range: '60 feet', comp: 'S', dur: 'Instantaneous', desc: 'Interrupt a creature in the process of casting a spell.' },
  { name: 'Dispel Magic', level: 3, school: 'Abjuration', classes: ['druid', 'mage', 'paladin', 'priest', 'shaman', 'warlock', 'death_knight', 'evoker'], ct: '1 action', range: '120 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'End spells of 3rd level or lower on a target (or roll spellcasting ability check for higher levels).' },
  { name: 'Fireball', level: 3, school: 'Evocation', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: '150 feet', comp: 'V, S, M', dur: 'Instantaneous', desc: '20-foot-radius sphere; Dexterity save for 8d6 fire damage (half on success).' },
  { name: 'Fly', level: 3, school: 'Transmutation', classes: ['mage', 'warlock', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Concentration, up to 10 minutes', desc: 'Target gains a flying speed of 60 feet.' },
  { name: 'Haste', level: 3, school: 'Transmutation', classes: ['mage', 'death_knight', 'evoker'], ct: '1 action', range: '30 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Target speed doubles, +2 AC, advantage on Dexterity saves, and one additional action.' },
  { name: 'Lightning Bolt', level: 3, school: 'Evocation', classes: ['mage', 'shaman', 'evoker'], ct: '1 action', range: 'Self (100-foot line)', comp: 'V, S, M', dur: 'Instantaneous', desc: '100-foot-long, 5-foot-wide line; Dexterity save for 8d6 lightning damage.' },
  { name: 'Revivify', level: 3, school: 'Necromancy', classes: ['druid', 'paladin', 'priest', 'shaman', 'death_knight', 'monk'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Instantaneous', desc: 'Return a creature that died within the last minute to life with 1 hit point.' },
  { name: 'Spirit Guardians', level: 3, school: 'Conjuration', classes: ['priest', 'paladin'], ct: '1 action', range: 'Self (15-foot radius)', comp: 'V, S, M', dur: 'Concentration, up to 10 minutes', desc: 'Spirits halve enemy speed and force Wisdom saves for 3d8 radiant/necrotic damage.' },
  { name: 'Banishment', level: 4, school: 'Abjuration', classes: ['mage', 'paladin', 'priest', 'warlock', 'death_knight', 'evoker'], ct: '1 action', range: '60 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 minute', desc: 'Charisma save or target is banished to a harmless demiplane or home plane.' },
  { name: 'Death Ward', level: 4, school: 'Abjuration', classes: ['paladin', 'priest', 'death_knight', 'monk'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: '8 hours', desc: 'First time target would drop to 0 HP, it drops to 1 HP instead.' },
  { name: 'Dimension Door', level: 4, school: 'Conjuration', classes: ['mage', 'warlock', 'rogue', 'evoker'], ct: '1 action', range: '500 feet', comp: 'V', dur: 'Instantaneous', desc: 'Teleport yourself and up to one willing creature up to 500 feet.' },
  { name: 'Greater Invisibility', level: 4, school: 'Illusion', classes: ['mage', 'rogue', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S', dur: 'Concentration, up to 1 minute', desc: 'Target stays Invisible even while attacking or casting spells.' },
  { name: 'Polymorph', level: 4, school: 'Transmutation', classes: ['druid', 'mage', 'evoker'], ct: '1 action', range: '60 feet', comp: 'V, S, M', dur: 'Concentration, up to 1 hour', desc: 'Transform a creature into a new beast form.' },
  { name: 'Cone of Cold', level: 5, school: 'Evocation', classes: ['mage', 'shaman', 'death_knight', 'evoker'], ct: '1 action', range: 'Self (60-foot cone)', comp: 'V, S, M', dur: 'Instantaneous', desc: '60-foot cone; Constitution save for 8d8 cold damage.' },
  { name: 'Greater Restoration', level: 5, school: 'Abjuration', classes: ['druid', 'priest', 'shaman', 'monk'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: 'Instantaneous', desc: 'End exhaustion reduction, charm, petrification, curse, or ability/HP max reduction.' },
  { name: 'Mass Cure Wounds', level: 5, school: 'Evocation', classes: ['druid', 'priest', 'shaman'], ct: '1 action', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Up to six creatures in 30-foot sphere regain 3d8 + spellcasting mod HP.' },
  { name: 'Heal', level: 6, school: 'Evocation', classes: ['druid', 'priest', 'shaman'], ct: '1 action', range: '60 feet', comp: 'V, S', dur: 'Instantaneous', desc: 'Target regains 70 hit points and ends blindness, deafness, and diseases.' },
  { name: 'True Seeing', level: 6, school: 'Divination', classes: ['mage', 'priest', 'warlock', 'demon_hunter', 'evoker'], ct: '1 action', range: 'Touch', comp: 'V, S, M', dur: '1 hour', desc: 'Gain truesight out to 120 feet.' },
  { name: 'Resurrection', level: 7, school: 'Necromancy', classes: ['druid', 'priest'], ct: '1 hour', range: 'Touch', comp: 'V, S, M', dur: 'Instantaneous', desc: 'Restore a creature dead no longer than a century to life with full HP.' },
  { name: 'Foresight', level: 9, school: 'Divination', classes: ['druid', 'mage', 'warlock'], ct: '1 minute', range: 'Touch', comp: 'V, S, M', dur: '8 hours', desc: 'Target cannot be surprised and has advantage on attacks, checks, and saves.' },
];

export function runExtractSpells() {
  const spellMap = new Map();

  // 1. Primary v1.0 CoA + CoN custom spells
  const v1Spells = [
    ...extractSpellBlocks('Champions of Azeroth.md', 4796, 5589, 'v1.0', 'CoA', false, false),
    ...extractSpellBlocks('Champions of Northrend.md', 654, 826, 'v1.0', 'CoN', false, false),
  ];

  for (const sp of v1Spells) {
    if (COA_SPELL_CLASS_OVERRIDES[sp.id]) {
      sp.classes = COA_SPELL_CLASS_OVERRIDES[sp.id];
    }
    spellMap.set(sp.id, sp);
  }

  // 2. Imported v1.9 & v2.0 custom spells (only add if not already in v1.0, or merge extra classes like Evoker)
  const extSpells = [
    ...extractSpellBlocks('Champions of Azeroth - Adventurer_s Guide.md', 1289, 2312, 'v1.9', 'AG', true, true),
    ...extractSpellBlocks('CoA_ Medivh_s Codex of Champions.md', 1451, 2999, 'v2.0', 'MC', true, true),
  ];

  for (const sp of extSpells) {
    if (spellMap.has(sp.id)) {
      const existing = spellMap.get(sp.id);
      existing.classes = [...new Set([...existing.classes, ...sp.classes])];
    } else {
      // Keep Evoker spells available even without extended toggle if Evoker is chosen
      const keepCore = sp.classes.includes('evoker') ? { ...sp, extendedOnly: false } : sp;
      spellMap.set(sp.id, keepCore);
    }
  }

  // 3. Core 5e SRD spells
  for (const s of CORE_SRD_SPELLS) {
    const id = slugify(s.name);
    if (spellMap.has(id)) {
      const existing = spellMap.get(id);
      existing.classes = [...new Set([...existing.classes, ...s.classes])];
    } else {
      spellMap.set(id, {
        id,
        name: s.name,
        level: s.level,
        school: s.school,
        classes: s.classes,
        castingTime: s.ct,
        range: s.range,
        components: s.comp,
        duration: s.dur,
        concentration: /concentration/i.test(s.dur),
        ritual: Boolean(s.ritual),
        edition: 'srd5e',
        isStub: false,
        sourceTag: 'SRD',
        description: s.desc,
        source: { book: '5e SRD 5.1', line: 1, edition: 'srd5e' },
      });
    }
  }

  // 4. Add clean source-tagged stubs for referenced XGtE/TCoE spells mentioned in CoA/CoN spell lists
  const NON_SRD_STUBS = [
    { name: 'Absorb Elements', level: 1, school: 'Abjuration', classes: ['druid', 'mage', 'shaman', 'death_knight'], sourceTag: 'XGtE' },
    { name: 'Chaos Bolt', level: 1, school: 'Evocation', classes: ['warlock', 'evoker'], sourceTag: 'XGtE' },
    { name: 'Ice Knife', level: 1, school: 'Conjuration', classes: ['druid', 'mage', 'death_knight'], sourceTag: 'XGtE' },
    { name: 'Earth Tremor', level: 1, school: 'Evocation', classes: ['druid', 'shaman', 'death_knight'], sourceTag: 'XGtE' },
    { name: 'Cause Fear', level: 1, school: 'Necromancy', classes: ['warlock', 'death_knight'], sourceTag: 'XGtE' },
    { name: 'Snare', level: 1, school: 'Abjuration', classes: ['druid', 'hunter'], sourceTag: 'XGtE' },
    { name: 'Dragon\'s Breath', level: 2, school: 'Transmutation', classes: ['mage', 'evoker'], sourceTag: 'XGtE' },
    { name: 'Earthbind', level: 2, school: 'Transmutation', classes: ['druid', 'mage', 'shaman', 'warlock'], sourceTag: 'XGtE' },
    { name: 'Mind Spike', level: 2, school: 'Divination', classes: ['warlock', 'priest'], sourceTag: 'XGtE' },
    { name: 'Shadow Blade', level: 2, school: 'Illusion', classes: ['warlock', 'mage'], sourceTag: 'XGtE' },
    { name: 'Summon Beast', level: 2, school: 'Conjuration', classes: ['druid', 'hunter'], sourceTag: 'TCoE' },
    { name: 'Summon Undead', level: 3, school: 'Necromancy', classes: ['warlock', 'death_knight'], sourceTag: 'TCoE' },
    { name: 'Intellect Fortress', level: 3, school: 'Abjuration', classes: ['mage', 'warlock', 'death_knight'], sourceTag: 'TCoE' },
    { name: 'Life Transference', level: 3, school: 'Necromancy', classes: ['priest', 'death_knight'], sourceTag: 'XGtE' },
    { name: 'Elemental Bane', level: 4, school: 'Transmutation', classes: ['druid', 'mage', 'shaman', 'warlock'], sourceTag: 'XGtE' },
    { name: 'Shadow of Moil', level: 4, school: 'Necromancy', classes: ['warlock'], sourceTag: 'XGtE' },
    { name: 'Synaptic Static', level: 5, school: 'Enchantment', classes: ['warlock', 'priest', 'evoker'], sourceTag: 'XGtE' },
    { name: 'Danse Macabre', level: 5, school: 'Necromancy', classes: ['warlock', 'death_knight'], sourceTag: 'XGtE' },
  ];

  for (const st of NON_SRD_STUBS) {
    const id = slugify(st.name);
    if (!spellMap.has(id)) {
      spellMap.set(id, {
        id,
        name: st.name,
        level: st.level,
        school: st.school,
        classes: st.classes,
        castingTime: 'See sourcebook',
        range: 'See sourcebook',
        components: 'See sourcebook',
        duration: 'See sourcebook',
        concentration: false,
        ritual: false,
        edition: 'srd5e',
        isStub: true,
        sourceTag: st.sourceTag,
        description: `Indexed reference from ${st.sourceTag} (listed in Champions of Azeroth class spell tables). Consult ${st.sourceTag} for full official spell text.`,
        source: { book: st.sourceTag, line: 1, edition: 'srd5e' },
      });
    }
  }

  const spells = [...spellMap.values()].sort((a, b) => a.level - b.level || a.name.localeCompare(b.name));
  writeJson('spells.json', spells);
  return spells;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('extract_spells.mjs')) {
  const sp = runExtractSpells();
  const byTag = {};
  for (const s of sp) byTag[s.sourceTag || 'other'] = (byTag[s.sourceTag || 'other'] || 0) + 1;
  console.log(`Extracted ${sp.length} spells:`, byTag);
}
