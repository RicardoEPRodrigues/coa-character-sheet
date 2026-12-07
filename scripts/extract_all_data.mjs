import { runExtractLanguages, runExtractRaces } from './extract/extract_races.mjs';
import { runExtractClasses } from './extract/extract_classes.mjs';
import { runExtractTalents } from './extract/extract_talents.mjs';
import { runExtractSpells } from './extract/extract_spells.mjs';
import { runExtractBackgrounds, runExtractItems } from './extract/extract_items.mjs';
import { runExtractCompanions, runExtractConditions } from './extract/extract_conditions_companions.mjs';

const langs = runExtractLanguages();
const races = runExtractRaces();
const { classes, progression } = runExtractClasses();
const talents = runExtractTalents();
const spells = runExtractSpells();
const items = runExtractItems();
const backgrounds = runExtractBackgrounds();
const conditions = runExtractConditions();
const companions = runExtractCompanions();

console.log('=== ALL DATASETS EXTRACTED ===');
console.log({
  languages: langs.length,
  races: races.races.length,
  subraces: races.races.reduce((a, r) => a + r.subraces.length, 0),
  specialHeritages: races.specialHeritages.length,
  classes: classes.length,
  specializations: classes.reduce((a, c) => a + c.specializations.length, 0),
  progressionTables: progression.length,
  talents: talents.length,
  spells: spells.length,
  items: items.length,
  backgrounds: backgrounds.length,
  conditions: conditions.length,
  companions: companions.length,
});
