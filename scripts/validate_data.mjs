import fs from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.resolve(import.meta.dirname, '..', 'src', 'data');

function loadJson(filename) {
  const full = path.join(DATA_DIR, filename);
  if (!fs.existsSync(full)) {
    throw new Error(`Missing dataset file: ${full}`);
  }
  return JSON.parse(fs.readFileSync(full, 'utf8'));
}

const errors = [];
function assert(cond, msg) {
  if (!cond) errors.push(msg);
}

function checkUniqueIds(arr, label) {
  const seen = new Set();
  for (const item of arr) {
    assert(typeof item.id === 'string' && item.id.length > 0, `${label}: item missing id`);
    assert(typeof item.name === 'string' && item.name.length > 0, `${label}/${item.id}: missing name`);
    if (seen.has(item.id)) {
      errors.push(`${label}: duplicate id '${item.id}'`);
    }
    seen.add(item.id);
  }
  return seen;
}

function main() {
  const languages = loadJson('languages.json');
  const racesData = loadJson('races.json');
  const classes = loadJson('classes.json');
  const progression = loadJson('progression.json');
  const talents = loadJson('talents.json');
  const spells = loadJson('spells.json');
  const items = loadJson('items.json');
  const backgrounds = loadJson('backgrounds.json');
  const conditions = loadJson('conditions.json');
  const companions = loadJson('companions.json');

  const langIds = checkUniqueIds(languages, 'languages');
  const raceIds = checkUniqueIds(racesData.races, 'races');
  const shIds = checkUniqueIds(racesData.specialHeritages, 'specialHeritages');
  const classIds = checkUniqueIds(classes, 'classes');
  checkUniqueIds(talents, 'talents');
  checkUniqueIds(spells, 'spells');
  checkUniqueIds(items, 'items');
  checkUniqueIds(backgrounds, 'backgrounds');
  checkUniqueIds(conditions, 'conditions');
  checkUniqueIds(companions, 'companions');

  // Verify races -> languages & traits
  for (const race of racesData.races) {
    assert(race.traits.length > 0, `race '${race.id}' has 0 traits`);
    assert(race.subraces.length > 0, `race '${race.id}' has 0 subraces`);
    for (const lid of race.languages) {
      assert(langIds.has(lid), `race '${race.id}' references unknown language '${lid}'`);
    }
    checkUniqueIds(race.subraces, `races/${race.id}/subraces`);
    for (const sub of race.subraces) {
      assert(sub.traits.length > 0, `subrace '${sub.id}' has 0 traits`);
      for (const lid of sub.languages || []) {
        assert(langIds.has(lid), `subrace '${sub.id}' references unknown language '${lid}'`);
      }
    }
  }
  for (const sh of racesData.specialHeritages) {
    assert(sh.traits.length > 0, `specialHeritage '${sh.id}' has 0 traits`);
    for (const lid of sh.languages || []) {
      assert(langIds.has(lid), `specialHeritage '${sh.id}' references unknown language '${lid}'`);
    }
  }

  // Verify classes -> specialHeritages & 20-level progression
  const progByClass = new Map(progression.map((p) => [p.classId, p]));
  for (const cls of classes) {
    if (cls.prerequisiteSubrace) {
      assert(shIds.has(cls.prerequisiteSubrace), `class '${cls.id}' prereq '${cls.prerequisiteSubrace}' missing in specialHeritages`);
    }
    assert(cls.specializations.length > 0, `class '${cls.id}' has 0 specializations`);
    checkUniqueIds(cls.specializations, `classes/${cls.id}/specializations`);
    for (const spec of cls.specializations) {
      assert(spec.features.length > 0, `spec '${cls.id}/${spec.id}' has 0 features`);
    }
    const prog = progByClass.get(cls.id);
    assert(Boolean(prog), `class '${cls.id}' missing in progression.json`);
    if (prog) {
      assert(prog.levels.length === 20, `progression '${cls.id}' has ${prog.levels.length} levels (expected 20)`);
      for (let i = 0; i < prog.levels.length; i++) {
        assert(prog.levels[i].level === i + 1, `progression '${cls.id}' level index mismatch at ${i}`);
      }
    }
  }

  // Approved rule check: Hunter Focus Die d6 (Lv2) -> d8 (Lv5) -> d10 (Lv9) -> d12 (Lv17)
  const hunterProg = progByClass.get('hunter');
  assert(hunterProg?.levels[1]?.focusDieSize === 'd6', 'Hunter Lv2 Focus Die must be d6');
  assert(hunterProg?.levels[4]?.focusDieSize === 'd8', 'Hunter Lv5 Focus Die must be d8');
  assert(hunterProg?.levels[8]?.focusDieSize === 'd10', 'Hunter Lv9 Focus Die must be d10');
  assert(hunterProg?.levels[16]?.focusDieSize === 'd12', 'Hunter Lv17 Focus Die must be d12');

  // Approved rule check: Firearm weapons do NOT add ability modifier to damage
  for (const firearmId of ['blunderbuss', 'pistol', 'rifle']) {
    const fw = items.find((i) => i.id === firearmId);
    assert(Boolean(fw), `Missing firearm '${firearmId}'`);
    if (fw) {
      assert(fw.isFirearm === true, `Firearm '${firearmId}' must have isFirearm=true`);
      assert(fw.addsAbilityModToDamage === false, `Firearm '${firearmId}' must have addsAbilityModToDamage=false`);
    }
  }

  // Verify spells -> valid classIds & non-empty descriptions
  for (const sp of spells) {
    assert(sp.classes.length > 0, `spell '${sp.id}' has 0 classes`);
    for (const cid of sp.classes) {
      assert(classIds.has(cid), `spell '${sp.id}' references unknown class '${cid}'`);
    }
    assert(typeof sp.description === 'string' && sp.description.length > 10, `spell '${sp.id}' missing description`);
  }

  // Verify companions -> valid abilities & formulas
  for (const comp of companions) {
    assert(typeof comp.acFormula === 'string' && comp.acFormula.length > 0, `companion '${comp.id}' missing acFormula`);
    assert(typeof comp.hpFormula === 'string' && comp.hpFormula.length > 0, `companion '${comp.id}' missing hpFormula`);
    for (const k of ['str', 'dex', 'con', 'int', 'wis', 'cha']) {
      assert(typeof comp.abilities?.[k] === 'number', `companion '${comp.id}' missing ability '${k}'`);
    }
  }

  // Verify conditions -> valid modifier targets
  const validTargets = new Set([
    'speed_multiplier', 'speed_override', 'max_hp_multiplier', 'attack_advantage', 'attack_disadvantage',
    'attacks_against_advantage', 'attacks_against_disadvantage', 'ability_check_disadvantage',
    'save_disadvantage', 'save_auto_fail', 'weapon_damage_multiplier', 'prevent_healing',
    'no_reactions', 'action_or_bonus_only', 'ac_bonus', 'speed_bonus', 'climb_speed_equal', 'darkvision',
  ]);
  for (const cond of conditions) {
    for (const mod of cond.modifiers) {
      assert(validTargets.has(mod.target), `condition '${cond.id}' has invalid modifier target '${mod.target}'`);
    }
  }

  if (errors.length > 0) {
    console.error(`VALIDATION FAILED (${errors.length} errors):`);
    for (const e of errors) console.error('  -', e);
    process.exit(1);
  }

  console.log('VALIDATION PASSED: 0 errors across all 10 datasets!', {
    languages: langIds.size,
    races: raceIds.size,
    specialHeritages: shIds.size,
    classes: classIds.size,
    progressionTables: progression.length,
    talents: talents.length,
    spells: spells.length,
    items: items.length,
    backgrounds: backgrounds.length,
    conditions: conditions.length,
    companions: companions.length,
  });
}

main();
