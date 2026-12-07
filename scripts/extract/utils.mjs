import fs from 'node:fs';
import path from 'node:path';

export const ROOT_DIR = path.resolve(import.meta.dirname, '..', '..');
export const EXTRACTED_DIR = path.join(ROOT_DIR, 'extracted');
export const DATA_DIR = path.join(ROOT_DIR, 'src', 'data');

export function ensureDataDir() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export function writeJson(filename, obj) {
  ensureDataDir();
  const outPath = path.join(DATA_DIR, filename);
  fs.writeFileSync(outPath, JSON.stringify(obj, null, 2) + '\n', 'utf8');
  return outPath;
}

const fileCache = new Map();

export function getLines(extractedFilename) {
  if (!fileCache.has(extractedFilename)) {
    const raw = fs.readFileSync(path.join(EXTRACTED_DIR, extractedFilename), 'utf8');
    fileCache.set(extractedFilename, raw.split(/\r?\n/));
  }
  return fileCache.get(extractedFilename);
}

export function readLineRange(extractedFilename, startLine, endLine) {
  const lines = getLines(extractedFilename);
  return lines.slice(Math.max(0, startLine - 1), Math.min(lines.length, endLine));
}

export function slugify(text) {
  return String(text ?? '')
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function cleanProse(text, normalize5e = false) {
  let out = String(text ?? '')
    .replace(/\r/g, '')
    .replace(/✦/g, '')
    .replace(/★/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (normalize5e) {
    out = out
      .replace(/\b(\d+)-foot Emanation\b/gi, '$1-foot radius aura centered on you')
      .replace(/\bEmanation\b/g, 'aura')
      .replace(/\bD20 Tests\b/g, 'attack rolls, ability checks, and saving throws')
      .replace(/\bD20 Test\b/g, 'attack roll, ability check, or saving throw')
      .replace(/\bHeroic Inspiration\b/g, 'Inspiration')
      .replace(/\bMagic action\b/g, 'action')
      .replace(/\bStudy action\b/g, 'action (Investigation/Perception check)')
      .replace(/\bUtilize action\b/g, 'Use an Object action');
  }
  return out;
}

export function stripPageBoilerplate(lines) {
  return lines.filter((line) => {
    const t = line.trim();
    if (!t || t === '---') return false;
    if (/^## Page \d+$/.test(t)) return false;
    if (/^\d{1,3}$/.test(t)) return false;
    return true;
  });
}

export function splitByHeading(lines, headingLevel = 4, baseLineOffset = 1) {
  const prefix = '#'.repeat(headingLevel) + ' ';
  const sections = [];
  let current = null;

  for (let i = 0; i < lines.length; i++) {
    const t = lines[i].trim();
    if (t.startsWith(prefix)) {
      if (current) {
        current.body = stripPageBoilerplate(current.rawLines).join('\n').trim();
        sections.push(current);
      }
      current = {
        title: t.slice(prefix.length).trim(),
        line: baseLineOffset + i,
        rawLines: [],
      };
    } else if (current) {
      current.rawLines.push(lines[i]);
    }
  }
  if (current) {
    current.body = stripPageBoilerplate(current.rawLines).join('\n').trim();
    sections.push(current);
  }
  return sections;
}

/**
 * Extract named trait sentences from a 5e/5.5e block like:
 * "Ability Score Increase. ... Age. ... Alignment. ... Size. ... Speed. ... Darkvision. ..."
 */
export function extractNamedTraitsFromBlock(blockText, excludeNames = [], normalize5e = false) {
  const cleaned = cleanProse(blockText.replace(/\n+/g, ' '), normalize5e);
  // Split at sentence boundaries or start where "Title Case Trait." appears
  const knownStopWords = new Set(['As', 'Your', 'You', 'The', 'In', 'When', 'While', 'If', 'At', 'Once', 'For', 'To', 'Each', 'A', 'An']);
  const traits = [];
  // Match "<TraitName>. " where TraitName is 1-5 capitalized words
  const rx = /(?:^|(?<=[.!?]\s))([A-Z][A-Za-z'’\-]+(?:\s+(?:of|the|and|in|is|to|[A-Z][A-Za-z'’\-]+)){0,4})\.\s+/g;
  const matches = [];
  let m;
  while ((m = rx.exec(cleaned)) !== null) {
    const name = m[1].trim();
    const firstWord = name.split(/\s+/)[0];
    if (knownStopWords.has(firstWord) && name.split(/\s+/).length === 1) continue;
    if (/^(Strength|Dexterity|Constitution|Intelligence|Wisdom|Charisma|Note|See)$/i.test(name)) continue;
    matches.push({ name, index: m.index, textStart: m.index + m[0].length });
  }

  const excludeSet = new Set(excludeNames.map((s) => s.toLowerCase()));
  for (let i = 0; i < matches.length; i++) {
    const cur = matches[i];
    const nextIdx = i + 1 < matches.length ? matches[i + 1].index : cleaned.length;
    const desc = cleaned.slice(cur.textStart, nextIdx).trim();
    if (!desc) continue;
    if (excludeSet.has(cur.name.toLowerCase())) continue;
    traits.push({
      id: slugify(cur.name),
      name: cur.name,
      description: desc,
    });
  }
  return traits;
}
