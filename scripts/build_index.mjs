import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const EXTRACTED_DIR = path.join(ROOT_DIR, 'extracted');
const IMAGES_DIR = path.join(ROOT_DIR, 'images');
const OUT_FILE = path.join(ROOT_DIR, 'HANDBOOK_INDEX.md');

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function walkFiles(dir) {
  const results = [];
  if (!fs.existsSync(dir)) return results;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) results.push(...walkFiles(full));
    else if (entry.isFile()) results.push(full);
  }
  return results;
}

function detectEdition(filename, headerText) {
  if (filename === '5E_CharacterSheet_Fillable.md') return '5e Blank PDF Reference';
  if (filename === 'Sample Warcraft Campaigns.md') return 'Campaign Outlines (5e/5.5e)';
  if (filename === 'WIP Champions of Azeroth_ Delves.md') return 'Supplemental WIP (Delves)';
  if (headerText.includes('v1.9 (5.5e)')) return 'v1.9 (5.5e)';
  if (headerText.includes('v2.0 (5.5e)')) return 'v2.0 (5.5e)';
  if (headerText.includes('v1.0 (5e)') || filename === 'Champions of the Clans.md') return 'v1.0 (5e)';
  return 'Unknown';
}

function parseMarkdownFile(filePath) {
  const raw = fs.readFileSync(filePath, 'utf8');
  const lines = raw.split(/\r?\n/);
  const filename = path.basename(filePath);
  const stat = fs.statSync(filePath);
  const headerSlice = lines.slice(0, 15).join('\n');

  const meta = {
    filename,
    relPath: `extracted/${filename}`,
    size: formatBytes(stat.size),
    totalLines: lines.length,
    edition: detectEdition(filename, headerSlice),
    pages: '-',
    tables: '-',
    fields: '-',
    lines,
  };

  for (const line of lines.slice(0, 15)) {
    const pMatch = line.match(/^- \*\*Pages:\*\*\s*(\d+)/);
    if (pMatch) meta.pages = pMatch[1];
    const tMatch = line.match(/^- \*\*Extracted Tables:\*\*\s*(\d+)/);
    if (tMatch) meta.tables = tMatch[1];
    const fMatch = line.match(/^- \*\*Interactive Form Fields:\*\*\s*(\d+)/);
    if (fMatch) meta.fields = fMatch[1];
  }
  return meta;
}

function findHeadingLine(lines, regex, startLine = 1) {
  for (let i = startLine - 1; i < lines.length; i++) {
    if (regex.test(lines[i].trim())) return i + 1;
  }
  return null;
}

function findPatternLine(lines, regex, startLine = 1, endLine = lines.length) {
  const max = Math.min(lines.length, endLine);
  for (let i = Math.max(0, startLine - 1); i < max; i++) {
    if (regex.test(lines[i])) return i + 1;
  }
  return null;
}

function buildTocForFile(fileMeta) {
  const { filename, relPath, lines } = fileMeta;
  const out = [];
  let currentPage = 1;
  let currentChapter = '';
  let currentSubSection = '';
  let skippedH4Count = 0;

  const raceSectionRx = /^(Chapter 1: Races|Alliance Races|Horde Races|Races|The Orc Clans|Orc Clan Subraces|Chapter 3: Origins|Azerothian Species|Species Options|Special Heritages)$/i;
  const specOrKeyH4Rx = /^(Druid|Hunter|Mage|Paladin|Priest|Rogue|Shaman|Warlock|Warrior|Death Knight|Demon Hunter|Monk|Evoker|(Balance|Feral|Restoration|Beast Mastery|Marksmanship|Survival|Arcane|Fire|Frost|Holy|Protection|Retribution|Discipline|Shadow|Assassination|Outlaw|Subtlety|Elemental|Enhancement|Affliction|Demonology|Destruction|Arms|Fury|Havoc|Vengeance|Blood|Unholy|Brewmaster|Mistweaver|Windwalker)(\s+(Druid|Hunter|Mage|Paladin|Priest|Rogue|Shaman|Warlock|Warrior|Demon Hunter|Death Knight|Monk))?|Circle of Growth|Aspectral Sorcery|Marksman|Arcanist|Oath of Protection|Circle of the Ancestors|Circle of the Maelstrom|Necrolyte|Vanguard|Starting Wealth By Class|New Weapons|New Weapon Properties|Adventuring Gear|Twinblade|Warglaive|Blunderbuss|Pistol|Rifle|Throwing Glaive|Warclaw|Variant Rules|Customizing Your Origin|Multiclassing Prerequisites|Druid Forms|Animal Companions|Warlock Minions|Spirit of the .*|Beast of the .*|Feral Aspects|Guardian Aspects|Primal Companions|Adept|Crusader|Cultist|Explorer|Special Heritages|Felsworn|Frostborn|Lightforged|Undead|Voidwarped|Worgen)$/i;

  for (let i = 0; i < lines.length; i++) {
    const lineNum = i + 1;
    const trimmed = lines[i].trim();

    const pageMatch = trimmed.match(/^## Page (\d+)$/);
    if (pageMatch) {
      currentPage = Number(pageMatch[1]);
      continue;
    }

    if (trimmed.startsWith('## ') && !pageMatch) {
      const title = trimmed.replace(/^##\s+/, '');
      currentChapter = title;
      currentSubSection = title;
      out.push(`- **${title}** (\`${relPath}:${lineNum}\`, p. ${currentPage})`);
      continue;
    }

    if (trimmed.startsWith('### ')) {
      const title = trimmed.replace(/^###\s+/, '');
      // Skip decorative drop-cap or duplicated cover title fragments
      if (/^[A-Z]\s+[a-z]/.test(title) || /(GUIDEADVENTURER|CHAMPIONSCODEX|MEDIVH'SMEDIVH)/.test(title) || title.length > 75) {
        continue;
      }
      if (/^(Chapter \d|Appendix|Equipment|Character Options|Feats|Spells|Wellsprings|Races|The Orc Clans)/i.test(title)) {
        currentChapter = title;
      }
      currentSubSection = title;
      out.push(`- **${title}** (\`${relPath}:${lineNum}\`, p. ${currentPage})`);
      continue;
    }

    if (trimmed.startsWith('#### ')) {
      const title = trimmed.replace(/^####\s+/, '');
      const inRaces = (raceSectionRx.test(currentChapter) || raceSectionRx.test(currentSubSection)) &&
        !/^(Table:|Credits|Legal|Disclaimer|Art Credits|Acknowledgements|Contact|Thanks For Reading|The .+ Curse|Becoming |Special Heritages)/i.test(title);
      if ((inRaces || specOrKeyH4Rx.test(title)) && title.length <= 65 && !/^\d+/.test(title)) {
        out.push(`  - ${title} (\`${relPath}:${lineNum}\`, p. ${currentPage})`);
      } else {
        skippedH4Count++;
      }
    }
  }
  if (skippedH4Count > 0) {
    out.push(`  - *(${skippedH4Count} \`####\` feature/spell/feat entries omitted for compactness)*`);
  }
  return out;
}

function main() {
  const mdFiles = fs
    .readdirSync(EXTRACTED_DIR)
    .filter((f) => f.endsWith('.md'))
    .sort((a, b) => a.localeCompare(b));

  const parsedMap = new Map();
  for (const f of mdFiles) {
    parsedMap.set(f, parseMarkdownFile(path.join(EXTRACTED_DIR, f)));
  }

  const out = [];
  out.push('# Handbook & Asset Master Index (`HANDBOOK_INDEX.md`)');
  out.push('');
  out.push('Auto-generated by `scripts/build_index.mjs` from `/extracted/*.md` and `/images/**/*`.');
  out.push('Primary mechanical foundation: **D&D 5e (`Champions of Azeroth v1.0 (5e)`)**, supplemented by `v1.9 (5.5e)`, `v2.0 (5.5e)`, `Delves`, and `Sample Warcraft Campaigns` where needed.');
  out.push('');

  // 1. Extracted Files Overview
  out.push('## 1. Extracted Files Overview');
  out.push('');
  out.push('| File | Ruleset / Role | Pages | Tables | Form Fields | Lines | Size |');
  out.push('| --- | --- | ---: | ---: | ---: | ---: | ---: |');
  for (const f of mdFiles) {
    const m = parsedMap.get(f);
    const note = f === 'Champions of Azeroth_compressed.md' ? ' *(identical text to Champions of Azeroth.md)*' : '';
    out.push(`| \`${m.relPath}\`${note} | ${m.edition} | ${m.pages} | ${m.tables} | ${m.fields} | ${m.totalLines} | ${m.size} |`);
  }
  out.push('');

  // Concise summary of 5E_CharacterSheet_Fillable.md
  const sheetMeta = parsedMap.get('5E_CharacterSheet_Fillable.md');
  if (sheetMeta) {
    const p1 = findHeadingLine(sheetMeta.lines, /^## Page 1$/);
    const p2 = findHeadingLine(sheetMeta.lines, /^## Page 2$/);
    const p3 = findHeadingLine(sheetMeta.lines, /^## Page 3$/);
    out.push('### Blank Character Sheet PDF Summary (`5E_CharacterSheet_Fillable.md`)');
    out.push(`- **Total Form Fields:** 336 (Text: 198, Multiline Text: 12, Checkbox: 122, Button: 4)`);
    out.push(`- **Page 1 (Core Stats, Combat, Skills, Attacks, Equipment, Traits):** 106 fields (\`${sheetMeta.relPath}:${p1}\`)`);
    out.push(`- **Page 2 (Appearance, Backstory, Allies/Faction, Additional Features, Treasure):** 16 fields (\`${sheetMeta.relPath}:${p2}\`)`);
    out.push(`- **Page 3 (Spellcasting Header, Slots & Prepared/Known Spells Lv 0–9):** 214 fields (\`${sheetMeta.relPath}:${p3}\`)`);
    out.push('');
  }

  // 2. Playable Factions, Languages, Races & Subraces/Heritages Index
  out.push('## 2. Playable Factions, Languages, Races & Subraces Index');
  out.push('');
  const get = (f) => parsedMap.get(f);
  const loc = (f, regex, start = 1) => {
    const m = get(f);
    if (!m) return `${f}:?`;
    const ln = findPatternLine(m.lines, regex, start);
    return ln ? `\`${m.relPath}:${ln}\`` : `\`${m.relPath}:?\``;
  };

  out.push('### Factions & Languages');
  out.push(`- **Alliance & Horde Split (\`v1.0 5e\`):** ${loc('Champions of Azeroth.md', /^### Alliance Races/)} (Alliance: Common + racial), ${loc('Champions of Azeroth.md', /^### Horde Races/)} (Horde: Orcish + racial)`);
  out.push(`- **Core & Rare Languages (\`v1.0 5e\`):** ${loc('Champions of Azeroth.md', /^### Languages/)} (Common, Darnassian, Dwarven/Dwarvish, Gnomish, Gutterspeak, Orcish, Taur-ahe, Zandali; Rare: Draconic, Eredun, Kalimag, Nerglish, Ogre, Titan; Secret: Druidic, Thieves' Cant)`);
  out.push(`- **Expansion Languages (\`v1.0 5e\`):** Outland ${loc('Champions of Outland.md', /^### Languages/)} (Draenei, Nazja, Ravenspeech, Thalassian) | Northrend ${loc('Champions of Northrend.md', /^### Languages/)} (Nerubian, Tuskarr, Vrykul) | Pandaria ${loc('Champions of Pandaria.md', /^### Languages/)} (Hozen, Mantid, Mogu, Pandaren, Goblin)`);
  out.push('');

  out.push('### Playable Races & Subraces / Heritages');
  out.push('| Race | Subraces / Heritages | Faction | Primary Source (`file:line`) | Extended / Alt Variants (`v1.9` / `v2.0`) |');
  out.push('| --- | --- | --- | --- | --- |');

  const raceRows = [
    ['Human', 'Stormwind, Dalaran; (+ Alterac, Gilneas, Kul Tiras, Lordaeron, Stromgarde, Arathi)', 'Alliance (Alterac Neutral)', `${loc('Champions of Azeroth.md', /^#### Human$/)}, ${loc('Champions of Northrend.md', /^#### Dalaran Human$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Human$/)} (v1.9), ${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Human$/)} (v2.0)`],
    ['Dwarf', 'Bronzebeard; (+ Dark Iron, Earthen, Wildhammer, Frostborn Clan)', 'Alliance (Earthen All/Neutral)', `${loc('Champions of Azeroth.md', /^#### Dwarf$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Dwarf$/)} (v1.9), ${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Dwarf$/)} (v2.0)`],
    ['Night Elf (Elf)', 'Darnassus Night Elf', 'Alliance', `${loc('Champions of Azeroth.md', /^#### Night Elf$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Night Elf$/)} (v1.9)`],
    ['Gnome', 'Gnomeregan; (+ Mechagnome)', 'Alliance', `${loc('Champions of Azeroth.md', /^#### Gnome$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Gnome$/)} (v1.9)`],
    ['Orc', 'Durotar + 10 Draenor Clans (Blackrock, Bleeding Hollow, Burning Blade, Dragonmaw, Frostwolf, Laughing Skull, Shadowmoon, Shattered Hand, Thunderlord, Warsong) + Bonechewer & Twilight\'s Hammer', 'Horde', `${loc('Champions of Azeroth.md', /^#### Orc$/)}, ${loc('Champions of the Clans.md', /^### The Orc Clans$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Orc$/)} (v1.9), ${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Orc$/)} (v2.0)`],
    ['Undead (Forsaken)', 'Undead Human (v1.0 base) + Universal Undead subrace/heritage', 'Horde / Independent', `${loc('Champions of Azeroth.md', /^#### Undead$/)}, ${loc('Champions of Northrend.md', /^#### Undead$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Undead$/)}, ${loc('CoA_ Medivh_s Codex of Champions.md', /Undead Characters/)}`],
    ['Tauren', 'Mulgore; (+ Highmountain)', 'Horde', `${loc('Champions of Azeroth.md', /^#### Tauren$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Tauren$/)} (v1.9)`],
    ['Troll', 'Jungle (Darkspear); (+ Zandalari)', 'Horde', `${loc('Champions of Azeroth.md', /^#### Troll$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Troll$/)} (v1.9)`],
    ['Worgen', 'Human Worgen, Night Elf Worgen', 'Alliance / Independent', `${loc('Champions of Northrend.md', /^#### Worgen$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Worgen$/)}, ${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Worgen$/)}`],
    ['Blood Elf (Elf)', 'Silvermoon, Wretched; (+ Nightborne Elf heritage)', 'Horde', `${loc('Champions of Outland.md', /^#### Blood Elf$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Blood Elf$/)} (v1.9), Nightborne ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Nightborne$/)}`],
    ['Draenei', 'Exodar, Broken', 'Alliance', `${loc('Champions of Outland.md', /^#### Draenei$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Draenei$/)} (v1.9)`],
    ['Pandaren', 'Wandering Isle, Imperial', 'Alliance / Horde / Neutral', `${loc('Champions of Pandaria.md', /^#### Pandaren$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Pandaren$/)} (v1.9)`],
    ['Goblin', 'Bilgewater Cartel, Hobgoblin; (+ Cartel Goblin)', 'Horde / Neutral', `${loc('Champions of Pandaria.md', /^#### Goblins$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Goblin$/)}, ${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Goblin$/)}`],
    ['Dracthyr *(v1.9/v2.0)*', 'Adamant Vigil, Dark Talons, Ebon Scales, Healing Wings, Obsidian Warders', 'Alliance / Horde / Neutral', `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Dracthyr$/)}`, `${loc('CoA_ Medivh_s Codex of Champions.md', /^#### Dracthyr$/)} (v2.0)`],
    ['Haranir *(v1.9)*', 'Hara\'ti, Shul\'ka', 'Neutral / Independent', `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Haranir$/)}`, '—'],
    ['Vulpera *(v1.9)*', 'Voldunai', 'Horde', `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Vulpera$/)}`, '—'],
    ['Universal Special Heritages', 'Frostborn (`v1.0 5e`), Undead (`v1.0 5e`), Felsworn (`v1.0 5e`), Lightforged (`v1.9`), Voidwarped (`v1.9`)', 'Cross-Faction', `${loc('Champions of Northrend.md', /^#### Frostborn$/)}, ${loc('Champions of Outland.md', /^#### Felsworn$/)}`, `${loc('Champions of Azeroth - Adventurer_s Guide.md', /^#### Special Heritages$/)}`],
  ];
  for (const r of raceRows) {
    out.push(`| ${r[0]} | ${r[1]} | ${r[2]} | ${r[3]} | ${r[4]} |`);
  }
  out.push('');

  // 3. Playable Classes, Specializations & Talent/Class Feats Index
  out.push('## 3. Playable Classes, Specializations & Talent Feats Index');
  out.push('');
  out.push('| Class | Edition | Source (`file:line`) | Specializations / Subclasses | v1.9 Class Feat / v2.0 Subclasses & Talents |');
  out.push('| --- | --- | --- | --- | --- |');

  const classSpecs = [
    ['Druid', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Druid$/), 'Balance, Feral, Restoration', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Druid$/)}; v2.0 Circle of Growth: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Druid$/)}`],
    ['Hunter', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Hunter$/), 'Beast Mastery, Marksmanship, Survival', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Hunter$/)}; v2.0 Marksman: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Hunter$/)}; Thrall's Tome: ${loc('Preview - CoA_ Thrall_s Tome of Talents.md', /^### Hunter Talents$/)}`],
    ['Mage', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Mage$/), 'Arcane, Fire, Frost', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Mage$/)}; v2.0 Arcanist: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Mage$/)}; Thrall's Tome: ${loc('Preview - CoA_ Thrall_s Tome of Talents.md', /^### Mage Talents$/)}`],
    ['Paladin', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Paladin$/), 'Holy, Protection, Retribution', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Paladin$/)}; v2.0 Oath of Protection: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Paladin$/)}`],
    ['Priest', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Priest$/), 'Discipline, Holy, Shadow', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Priest$/)}; v2.0 Shadow (Rogue) / Priest's Zeal: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Priest$/)}`],
    ['Rogue', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Rogue$/), 'Assassination, Outlaw, Subtlety', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Rogue$/)}; v2.0 Shadow: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Rogue$/)}; Thrall's Tome: ${loc('Preview - CoA_ Thrall_s Tome of Talents.md', /^### Rogue Talents$/)}`],
    ['Shaman', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Shaman$/), 'Elemental, Enhancement, Restoration', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Shaman$/)}; v2.0 Ancestors & Maelstrom: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Shaman$/)}`],
    ['Warlock', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Warlock$/), 'Affliction, Demonology, Destruction', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Warlock$/)}; v2.0 Necrolyte: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Warlock$/)}`],
    ['Warrior', 'v1.0 (5e)', loc('Champions of Azeroth.md', /^#### Warrior$/), 'Arms, Fury, Protection', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Warrior$/)}; v2.0 Vanguard: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Warrior$/)}; Thrall's Tome: ${loc('Preview - CoA_ Thrall_s Tome of Talents.md', /^### Warrior Talents$/)}`],
    ['Demon Hunter', 'v1.0 (5e)', loc('Champions of Outland.md', /^### New Class: Demon Hunter$/), 'Havoc, Vengeance *(req. Felsworn)*', `v1.9 (Barbarian): ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Demon Hunter$/)}; v2.0 (Ranger): ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Demon Hunter$/)}`],
    ['Death Knight', 'v1.0 (5e)', loc('Champions of Northrend.md', /^### Death Knight$/), 'Blood, Frost, Unholy *(req. Undead)*', `v1.9 (Paladin): ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Death Knight$/)}; v2.0: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Death Knight$/)}`],
    ['Monk', 'v1.0 (5e)', loc('Champions of Pandaria.md', /^### Monk$/), 'Brewmaster, Mistweaver, Windwalker', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Monk$/)}; v2.0: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Monk$/)}`],
    ['Evoker', 'v1.9/v2.0 Import', loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Evoker$/), 'Aspectral Sorcery (5 Dragonflights, Sorcerer chassis)', `v1.9: ${loc('Champions of Azeroth - Adventurer_s Guide.md', /^### Evoker$/)}; v2.0 Aspectral Sorcery: ${loc('CoA_ Medivh_s Codex of Champions.md', /^### Evoker$/)}`],
  ];
  for (const c of classSpecs) {
    out.push(`| **${c[0]}** | ${c[1]} | ${c[2]} | ${c[3]} | ${c[4]} |`);
  }
  out.push('');

  // 4. Core Custom Mechanics & Resource Pools Index
  out.push('## 4. Core Custom Mechanics, Equipment & Resource Pools Index');
  out.push('');
  const mechanics = [
    ['Druid — Spirit Shape & Wild Gifts', 'Champions of Azeroth.md', /^#### Spirit Shape$/],
    ['Druid — Lifebloom & Innervate', 'Champions of Azeroth.md', /^#### Lifebloom$/],
    ['Hunter — Focus Dice & Wild Lore', 'Champions of Azeroth.md', /^#### Focus Dice$/],
    ['Hunter — Animal Companion & Lone Wolf', 'Champions of Azeroth.md', /^#### Hunting Tactics$/],
    ['Mage — Evocation, Arcane Brilliance & Arcane Charges', 'Champions of Azeroth.md', /^#### Arcane Power$/],
    ['Paladin — Lay on Hands & Crusader Strike', 'Champions of Azeroth.md', /^#### Lay on Hands$/],
    ['Priest — Faith Points & Words of Power', 'Champions of Azeroth.md', /^#### Faith Points$/],
    ['Rogue — Vigor, Dirty Tricks & Shadow Points', 'Champions of Azeroth.md', /^#### Shadow Magic$/],
    ['Shaman — Elemental Attunement & Totemist', 'Champions of Azeroth.md', /^#### Totemist$/],
    ['Warlock — Pact Magic, Demon Summoning, Soul Shards & Corruption Dice', 'Champions of Azeroth.md', /^#### Soul Shards$/],
    ['Warrior — Rage Points & Rage Maneuvers', 'Champions of Azeroth.md', /^#### Rage Points$/],
    ['Demon Hunter — Fel Points, Chaos Die, Fel Mutations & Metamorphosis', 'Champions of Outland.md', /^#### Chaos Die$/],
    ['Death Knight — Runes (Runic Power), Malefic Rites, Runeforging & Unholy Diseases', 'Champions of Northrend.md', /^#### Runic Power$/],
    ['Death Knight — Unholy Diseases (Blood Plague, Crypt Blight, Frost Fever)', 'Champions of Northrend.md', /^#### Unholy Diseases$/],
    ['Monk — Chi Points, Potent Brews & Soothing Mists', 'Champions of Pandaria.md', /^#### Chi$/],
    ['Evoker / v2.0 — Burning Hazard & Aspectral Sorcery', 'CoA_ Medivh_s Codex of Champions.md', /^#### Aspectral Sorcery$/],
    ['Equipment — Starting Wealth, Firearms, Returning, Warclaw & New Weapons (v1.0)', 'Champions of Azeroth.md', /^### Chapter 3: Equipment$/],
    ['Equipment — Twinblade & Warglaive (v1.0 Outland)', 'Champions of Outland.md', /^### Equipment$/],
    ['Equipment — Hand Blade, Crescent Blade & Free-Handed/Paired (v2.0)', 'CoA_ Medivh_s Codex of Champions.md', /^##### New Weapons$/],
    ['Customization — Customizing Your Origin, Multiclassing & Feats (v1.0)', 'Champions of Azeroth.md', /^### Chapter 4: Customization Options$/],
    ['Backgrounds (v2.0: Adept, Crusader, Cultist, Explorer)', 'CoA_ Medivh_s Codex of Champions.md', /^### Backgrounds$/],
    ['Stat Blocks — Druid Forms, Hunter Companions & Warlock Minions (v1.0)', 'Champions of Azeroth.md', /^### Appendix A: Druid Forms$/],
    ['Stat Blocks — Feral/Guardian Aspects, Primal Companions & Minions (v1.9)', 'Champions of Azeroth - Adventurer_s Guide.md', /^#### Feral Aspects$/],
  ];
  for (const [label, fname, rx] of mechanics) {
    out.push(`- **${label}:** ${loc(fname, rx)}`);
  }
  out.push('');

  // 5. Table of Contents per File (Compact)
  out.push('## 5. Compact Table of Contents per Handbook');
  out.push('');
  const tocOrder = [
    'Champions of Azeroth.md',
    'Champions of Northrend.md',
    'Champions of Outland.md',
    'Champions of Pandaria.md',
    'Champions of the Clans.md',
    'Champions of Azeroth - Adventurer_s Guide.md',
    'CoA_ Medivh_s Codex of Champions.md',
    'Preview - CoA_ Thrall_s Tome of Talents.md',
    'WIP Champions of Azeroth_ Delves.md',
    'Sample Warcraft Campaigns.md',
  ];
  for (const fname of tocOrder) {
    const m = parsedMap.get(fname);
    if (!m) continue;
    out.push(`### \`${m.relPath}\` (${m.edition}, ${m.pages} pp.)`);
    out.push(...buildTocForFile(m));
    out.push('');
  }

  // 6. Local /images Asset Catalog
  out.push('## 6. Local `/images` Asset Catalog (For Theme Engine & Sheet UI)');
  out.push('');
  const allImgs = walkFiles(IMAGES_DIR)
    .map((p) => path.relative(ROOT_DIR, p).replace(/\\/g, '/'))
    .sort((a, b) => a.localeCompare(b));

  const class18 = allImgs.filter((p) => p.startsWith('images/class/18/'));
  const class64 = allImgs.filter((p) => p.startsWith('images/class/64/'));
  const crests = allImgs.filter((p) => p.startsWith('images/crests/'));
  const specs = allImgs.filter((p) => p.startsWith('images/spec/'));
  const more = allImgs.filter((p) => p.startsWith('images/More icons/'));

  const factionAssets = more.filter((p) =>
    /Alliance|Horde|MajorFactions|sigil|Scarlet_Crusade|Twilight|Scourge|Legion/i.test(path.basename(p))
  );
  const classExtraAssets = more.filter((p) => /_Crest\.png$/i.test(path.basename(p)) && /Demon_Hunter|Monk|Death_Knight|Druid|Hunter|Mage|Paladin|Priest|Rogue|Shaman|Warlock|Warrior/i.test(path.basename(p)));
  const raceClanAssets = more.filter(
    (p) =>
      !factionAssets.includes(p) &&
      !classExtraAssets.includes(p) &&
      !/^(\d+px-)?(Ui_rankedpvp|PvPTier|Ranked-wc3r|Icon_of_)/i.test(path.basename(p))
  );
  const rankBadgeCount = more.length - factionAssets.length - classExtraAssets.length - raceClanAssets.length;

  out.push(`- **Total Local Image Assets Found:** ${allImgs.length} files`);
  out.push('');
  out.push('### Faction & Covenant Crests');
  for (const p of factionAssets) out.push(`- \`${p}\``);
  out.push('');

  out.push('### Playable Race, Subrace & Clan Crests/Icons');
  for (const p of raceClanAssets) out.push(`- \`${p}\``);
  out.push('- **Missing Race Assets Requiring Minimal Fallback SVG/Crest:** `Blood Elf` (no dedicated Blood Elf/Sin\'dorei crest in `/images`), `Wretched`, `Broken Draenei`, `Human Kingdoms` (Alterac, Dalaran, Gilneas, Kul Tiras has `139px-Kul_Tiran_crest.png`, Lordaeron, Stormwind, Stromgarde, Arathi), `Laughing Skull` / `Thunderlord` / `Twilight\'s Hammer` / `Bonechewer` orc sub-variants (can map to Orc crest or minimal SVG), `Wildhammer Dwarf` (can map to Dwarf crest or minimal SVG).');
  out.push('');

  out.push('### Class Icons & Class Crests');
  out.push(`- **18px Class Icons (${class18.length}):** ${class18.map((p) => `\`${path.basename(p)}\``).join(', ')} (under \`images/class/18/\`)`);
  out.push(`- **64px Class Icons (${class64.length}):** ${class64.map((p) => `\`${path.basename(p)}\``).join(', ')} (under \`images/class/64/\`)`);
  out.push(`- **Class Crests (${crests.length}):** ${crests.map((p) => `\`${p}\``).join(', ')}`);
  out.push(`- **Additional Class Crests in \`More icons/\`:** ${classExtraAssets.map((p) => `\`${p}\``).join(', ')}`);
  out.push('- **Missing Class Assets:** `Demon Hunter` and `Monk` lack `images/class/18|64/` icons (though both have crests in `images/More icons/`), and `Evoker` lacks a class icon/crest (can reuse `158px-Dracthyr_Crest.png` + minimal fallback SVG).');
  out.push('');

  out.push('### Specialization Icons (`images/spec/<class>/*.png`)');
  const specByClass = {};
  for (const p of specs) {
    const parts = p.split('/');
    const cls = parts[2];
    if (!specByClass[cls]) specByClass[cls] = [];
    specByClass[cls].push(path.basename(p));
  }
  for (const [cls, files] of Object.entries(specByClass)) {
    out.push(`- **${cls}** (${files.length}): ${files.map((f) => `\`images/spec/${cls}/${f}\``).join(', ')}`);
  }
  out.push(`- **Missing Spec Icons:** \`Demon Hunter\` (Havoc, Vengeance), \`Evoker\` (Aspectral Sorcery), and \`v2.0\` subclasses (e.g. Necrolyte, Vanguard) — use parent class crest or minimal SVG emblem fallback.`);
  out.push(`- **PvP / Rank Badges:** ${rankBadgeCount} rank/tier badges also available in \`images/More icons/\`.`);
  out.push('');

  fs.writeFileSync(OUT_FILE, out.join('\n'), 'utf8');
  console.log(`Wrote ${OUT_FILE} (${out.length} lines)`);
}

main();
