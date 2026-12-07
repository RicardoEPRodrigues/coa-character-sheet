import {
  cleanProse,
  readLineRange,
  slugify,
  splitByHeading,
  writeJson,
} from './utils.mjs';

const ABILITY_WORD_MAP = {
  strength: 'str',
  dexterity: 'dex',
  constitution: 'con',
  intelligence: 'int',
  wisdom: 'wis',
  charisma: 'cha',
};

function parseAsiFromDescription(desc) {
  const m = desc.match(/Increase your ([^.]+?) score by (\d)/i);
  if (!m) return undefined;
  const amount = Number(m[2]);
  const text = m[1].toLowerCase();
  const from = [];
  if (text.includes('any ability') || text.includes('one ability')) {
    return { amount, from: ['str', 'dex', 'con', 'int', 'wis', 'cha'] };
  }
  for (const [word, key] of Object.entries(ABILITY_WORD_MAP)) {
    if (text.includes(word)) from.push(key);
  }
  return from.length > 0 ? { amount, from } : undefined;
}

function parseFeatSections(file, startLine, endLine, category, edition, extendedOnly = false, normalize5e = false) {
  const lines = readLineRange(file, startLine, endLine);
  const headings = splitByHeading(lines, 4, startLine);
  const results = [];

  for (const h of headings) {
    if (/^(Racial Feats|Profession Feats|Multiclass Feats|General Feats|Origin Feats|Fighting Style Feats|Ricocheting Strikes)$/i.test(h.title)) continue;
    const rawBody = h.body.replace(/\n+/g, ' ').trim();
    if (!rawBody) continue;
    const prereqMatch = rawBody.match(/^Prerequisites?:\s*([^\n.]+)/i);
    const desc = cleanProse(rawBody, normalize5e);
    const asiOptions = parseAsiFromDescription(desc);

    let unarmoredAcFormula;
    const acMatch = desc.match(/Armor Class (?:is|equals) (10 \+ [^.,]+|13 \+ [^.,]+|14 \+ [^.,]+)/i);
    if (acMatch) unarmoredAcFormula = acMatch[1].trim();

    results.push({
      id: slugify(h.title) + (extendedOnly && !category.includes('talent') ? `_${edition.replace('.', '')}` : ''),
      name: h.title,
      category,
      edition,
      ...(extendedOnly ? { extendedOnly: true } : {}),
      ...(prereqMatch ? { prerequisiteText: prereqMatch[1].trim() } : {}),
      ...(asiOptions ? { asiOptions } : {}),
      ...(unarmoredAcFormula ? { unarmoredAcFormula } : {}),
      ...(h.title === 'Quick Draw' ? { initiativeBonus: 2 } : {}),
      ...(h.title === 'Swift' ? { speedBonus: 10 } : {}),
      description: desc,
      source: { book: file, line: h.line, edition },
    });
  }
  return results;
}

export function runExtractTalents() {
  const talents = [];
  const seenIds = new Set();
  const pushUnique = (item) => {
    let id = item.id;
    let suffix = 2;
    while (seenIds.has(id)) {
      id = `${item.id}_${suffix++}`;
    }
    seenIds.add(id);
    talents.push({ ...item, id });
  };

  // 1. v1.0 Champions of Azeroth Feats (51 feats across General, Racial, Profession, Multiclass)
  const coaGeneral = parseFeatSections('Champions of Azeroth.md', 3703, 3810, 'general', 'v1.0', false, false);
  const coaRacial = parseFeatSections('Champions of Azeroth.md', 3811, 3942, 'racial', 'v1.0', false, false);
  const coaProf = parseFeatSections('Champions of Azeroth.md', 3943, 4000, 'profession', 'v1.0', false, false);
  const coaMulti = parseFeatSections('Champions of Azeroth.md', 4001, 4184, 'multiclass', 'v1.0', false, false);
  [...coaGeneral, ...coaRacial, ...coaProf, ...coaMulti].forEach(pushUnique);

  // 2. v1.0 Expansion Feats (Northrend, Outland, Pandaria)
  const conFeats = parseFeatSections('Champions of Northrend.md', 566, 603, 'general', 'v1.0', false, false).map((f) => ({
    ...f,
    category: f.name === 'Scribe' ? 'profession' : f.name === 'Lifelike' ? 'racial' : 'multiclass',
  }));
  const cooFeats = parseFeatSections('Champions of Outland.md', 495, 596, 'general', 'v1.0', false, false).map((f) => ({
    ...f,
    category:
      f.name === 'Jewelcrafter'
        ? 'profession'
        : /Demon Hunter/.test(f.name)
          ? 'multiclass'
          : /Glaive|Twinblade/.test(f.name)
            ? 'general'
            : 'racial',
  }));
  const copFeats = parseFeatSections('Champions of Pandaria.md', 445, 513, 'general', 'v1.0', false, false).map((f) => ({
    ...f,
    category: /Monk/.test(f.name) ? 'multiclass' : /Built to Blast|Goblins/.test(f.name) ? 'general' : 'racial',
  })).filter((f) => !['Feats', 'Thanks For Reading'].includes(f.name));

  [...conFeats, ...cooFeats, ...copFeats].forEach(pushUnique);

  // 3. v1.9 Adventurer's Guide Class Feats (Lv1) & Origin/General/Fighting Style Feats
  const agFile = 'Champions of Azeroth - Adventurer_s Guide.md';
  const agClassSection = readLineRange(agFile, 193, 500);
  const agSubHeadings = splitByHeading(agClassSection, 4, 193);
  for (const h of agSubHeadings) {
    if (!h.body || /Class Feat/i.test(h.title) === false && !/Rebirth|Initiation|Awakening|Legacy|Instincts|Brilliance|Serenity|Righteousness|Zeal|Cunning|Calling|Ambition|Rage/i.test(h.title)) {
      if (!h.body.includes('Class Feat')) continue;
    }
    if (/^(Table:|Warcraft)/i.test(h.title) || !h.body.includes('Class Feat')) continue;
    pushUnique({
      id: `${slugify(h.title)}_v19`,
      name: `${h.title} (v1.9 Class Feat)`,
      category: 'class_feat',
      edition: 'v1.9',
      extendedOnly: true,
      description: cleanProse(h.body.replace(/\n+/g, ' '), true),
      source: { book: agFile, line: h.line, edition: 'v1.9' },
    });
  }
  parseFeatSections(agFile, 1155, 1198, 'origin', 'v1.9', true, true).forEach(pushUnique);
  parseFeatSections(agFile, 1199, 1214, 'general', 'v1.9', true, true).forEach(pushUnique);
  parseFeatSections(agFile, 1215, 1235, 'fighting_style', 'v1.9', true, true).forEach(pushUnique);

  // 4. v2.0 Medivh's Codex Origin/General/Fighting Style Feats & Class Talents
  const mcFile = 'CoA_ Medivh_s Codex of Champions.md';
  parseFeatSections(mcFile, 1313, 1358, 'origin', 'v2.0', true, true).forEach(pushUnique);
  parseFeatSections(mcFile, 1359, 1380, 'general', 'v2.0', true, true).forEach(pushUnique);
  parseFeatSections(mcFile, 1381, 1399, 'fighting_style', 'v2.0', true, true).forEach(pushUnique);

  // 5. v2.0 Thrall's Tome of Talents (Preview - 40+ Talent Feats across Hunter, Mage, Rogue, Warrior)
  const ttFile = 'Preview - CoA_ Thrall_s Tome of Talents.md';
  const ttLines = readLineRange(ttFile, 56, 421);
  let curClass = '';
  let curLevel = 2;
  let curTalent = null;
  const flushTalent = () => {
    if (curTalent && curTalent.rawLines.length > 0) {
      const desc = cleanProse(curTalent.rawLines.join(' '), true);
      if (desc && !/^Table:/i.test(curTalent.name)) {
        pushUnique({
          id: `${slugify(curTalent.name)}_tt`,
          name: curTalent.name,
          category: 'talent_feat',
          edition: 'v2.0',
          extendedOnly: true,
          prerequisiteClassId: curClass,
          prerequisiteLevel: curLevel,
          prerequisiteText: `Level ${curLevel}+ ${curClass.charAt(0).toUpperCase() + curClass.slice(1)}`,
          description: desc,
          source: { book: ttFile, line: curTalent.line, edition: 'v2.0' },
        });
      }
    }
    curTalent = null;
  };

  for (let i = 0; i < ttLines.length; i++) {
    const t = ttLines[i].trim();
    const ln = 56 + i;
    if (t.startsWith('### ')) {
      flushTalent();
      const clsMatch = t.match(/^###\s+(Hunter|Mage|Rogue|Warrior)\s+Talents/i);
      if (clsMatch) curClass = clsMatch[1].toLowerCase();
      continue;
    }
    if (t.startsWith('#### ')) {
      const h4 = t.slice(5).trim();
      const lvlMatch = h4.match(/^Level\s+(\d+)/i);
      if (lvlMatch) {
        flushTalent();
        curLevel = Number(lvlMatch[1]);
      } else {
        flushTalent();
        curTalent = { name: h4, line: ln, rawLines: [] };
      }
      continue;
    }
    if (curTalent && !/^## Page \d+$/.test(t) && t !== '---' && !/^\d+$/.test(t) && !/^##### /.test(t)) {
      curTalent.rawLines.push(t);
    }
  }
  flushTalent();

  // Standard 5e Tough feat (explicitly referenced for HP calculations)
  pushUnique({
    id: 'tough',
    name: 'Tough (5e Core)',
    category: 'general',
    edition: 'srd5e',
    hpPerLevelBonus: 2,
    description: 'Your hit point maximum increases by an amount equal to twice your level when you gain this feat, and by an additional 2 hit points every time you gain a level thereafter.',
    source: { book: '5e Core', line: 1, edition: 'srd5e' },
  });

  writeJson('talents.json', talents);
  return talents;
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, '/')}` || process.argv[1]?.endsWith('extract_talents.mjs')) {
  const t = runExtractTalents();
  const byCat = {};
  for (const x of t) byCat[x.category] = (byCat[x.category] || 0) + 1;
  console.log(`Extracted ${t.length} feats/talents:`, byCat);
}
