import type {
  CharacterState,
  LevelHistoryEntry,
  LevelUpChoice,
  LevelUpDiff,
} from '../types/index.js';
import { computeCharacterStats } from './computeCharacter.js';
import { getClassById, getProgressionByClassId } from './dataLoader.js';

function cloneState(ch: CharacterState): CharacterState {
  return JSON.parse(JSON.stringify(ch)) as CharacterState;
}

export function applyLevelUpChoiceToState(character: CharacterState, choice: LevelUpChoice): {
  nextState: CharacterState;
  hpGained: number;
  unlockedFeatures: string[];
  grantsAsiOrFeat: boolean;
  requiresSpecializationChoice: boolean;
} {
  const next = cloneState(character);
  const cls = getClassById(choice.classId);
  if (!cls) throw new Error(`Unknown class '${choice.classId}'`);
  const prog = getProgressionByClassId(choice.classId);
  if (!prog) throw new Error(`Missing progression for '${choice.classId}'`);

  let entry = next.classes.find((c) => c.classId === choice.classId);
  const isNewClass = !entry;
  if (!entry) {
    entry = { classId: choice.classId, level: 0 };
    next.classes.push(entry);
  }
  if (entry.level >= 20) throw new Error(`Class '${cls.name}' is already level 20.`);

  entry.level += 1;
  const hadSpecBefore = Boolean(entry.specializationId);
  if (choice.specializationId) {
    entry.specializationId = choice.specializationId;
  }

  const newTotalLevel = next.classes.reduce((s, c) => s + c.level, 0);
  const avgHp = cls.hitDie / 2 + 1;
  const hpDieGain =
    newTotalLevel === 1 && isNewClass
      ? cls.hitDie
      : choice.hpMethod === 'roll' && typeof choice.rolledHp === 'number'
        ? Math.max(1, Math.min(cls.hitDie, choice.rolledHp))
        : avgHp;

  next.hpRolls.push(hpDieGain);

  const row = prog.levels[entry.level - 1];
  const unlockedFeatures = [...(row?.features ?? [])];
  if (entry.specializationId) {
    const spec = cls.specializations.find((s) => s.id === entry.specializationId);
    if (spec) {
      for (const f of spec.features) {
        if (f.level === entry.level) unlockedFeatures.push(`${spec.name}: ${f.name}`);
      }
    }
  }

  const grantsAsiOrFeat = unlockedFeatures.some((f) => /Ability Score Improvement/i.test(f));
  const requiresSpecializationChoice = entry.level === cls.subclassLevel && !hadSpecBefore;

  if (choice.asi) {
    next.asiLevels[newTotalLevel] = choice.asi;
  }
  if (choice.featId) {
    if (!next.featIds.includes(choice.featId)) {
      next.featIds.push(choice.featId);
    }
    if (choice.featAsi) {
      next.featAsiChoices[choice.featId] = choice.featAsi;
    }
  }
  if (choice.newSpellIds) {
    for (const spId of choice.newSpellIds) {
      if (!next.knownSpellIds.includes(spId)) next.knownSpellIds.push(spId);
    }
  }
  if (choice.selectedOptions) {
    entry.selectedOptions = { ...(entry.selectedOptions ?? {}) };
    for (const [listId, items] of Object.entries(choice.selectedOptions)) {
      const merged = new Set([...(entry.selectedOptions[listId] ?? []), ...items]);
      entry.selectedOptions[listId] = Array.from(merged);
    }
  }

  return {
    nextState: next,
    hpGained: hpDieGain,
    unlockedFeatures,
    grantsAsiOrFeat,
    requiresSpecializationChoice,
  };
}

export function previewLevelUp(character: CharacterState, choice: LevelUpChoice): LevelUpDiff {
  const before = computeCharacterStats(character);
  const {
    nextState,
    unlockedFeatures,
    grantsAsiOrFeat,
    requiresSpecializationChoice,
  } = applyLevelUpChoiceToState(character, choice);
  const after = computeCharacterStats(nextState);

  const beforePools = new Map(before.resourcePools.map((p) => [p.id, p]));
  const resourceChanges: { name: string; before: string; after: string }[] = [];
  for (const ap of after.resourcePools) {
    const bp = beforePools.get(ap.id);
    const bLabel = bp ? `${bp.max}${bp.dieSize ?? ''}` : 'None';
    const aLabel = `${ap.max}${ap.dieSize ?? ''}`;
    if (bLabel !== aLabel) {
      resourceChanges.push({ name: ap.name, before: bLabel, after: aLabel });
    }
  }

  const cls = getClassById(choice.classId);
  const unlockedSubclasses =
    requiresSpecializationChoice && cls
      ? cls.specializations.map((s) => s.name)
      : [];

  return {
    previousLevel: before.totalLevel,
    newLevel: after.totalLevel,
    previousProficiencyBonus: before.proficiencyBonus,
    newProficiencyBonus: after.proficiencyBonus,
    previousMaxHp: before.maxHp,
    newMaxHp: after.maxHp,
    hpDelta: after.maxHp - before.maxHp,
    unlockedFeatures,
    unlockedSubclasses,
    grantsAsiOrFeat,
    requiresSpecializationChoice,
    spellSlotsBefore: before.spellcasting.spellSlotsMax,
    spellSlotsAfter: after.spellcasting.spellSlotsMax,
    resourceChanges,
  };
}

export function commitLevelUp(character: CharacterState, choice: LevelUpChoice): CharacterState {
  const before = computeCharacterStats(character);
  const snapshot: LevelHistoryEntry['snapshot'] = {
    classes: JSON.parse(JSON.stringify(character.classes)),
    hpRolls: [...character.hpRolls],
    featIds: [...character.featIds],
    featAsiChoices: JSON.parse(JSON.stringify(character.featAsiChoices)),
    asiLevels: JSON.parse(JSON.stringify(character.asiLevels)),
    knownSpellIds: [...character.knownSpellIds],
  };

  const { nextState, hpGained } = applyLevelUpChoiceToState(character, choice);
  const after = computeCharacterStats(nextState);
  const hpDelta = Math.max(0, after.maxHp - before.maxHp);

  nextState.currentHp = Math.min(after.maxHp, nextState.currentHp + hpDelta);
  nextState.levelHistory.push({
    levelAfter: after.totalLevel,
    classId: choice.classId,
    hpGained,
    hpMethod: choice.hpMethod,
    ...(choice.specializationId ? { specializationPicked: choice.specializationId } : {}),
    ...(choice.asi ? { asiApplied: choice.asi } : {}),
    ...(choice.featId ? { featPicked: choice.featId } : {}),
    ...(choice.newSpellIds ? { spellsAdded: choice.newSpellIds } : {}),
    snapshot,
  });
  nextState.updatedAt = new Date().toISOString();
  return nextState;
}

export function stepDownLevel(character: CharacterState): CharacterState {
  if (character.levelHistory.length === 0) {
    throw new Error('Cannot step down: no level-up history recorded.');
  }
  const next = cloneState(character);
  const last = next.levelHistory.pop()!;
  next.classes = last.snapshot.classes;
  next.hpRolls = last.snapshot.hpRolls;
  next.featIds = last.snapshot.featIds;
  next.featAsiChoices = last.snapshot.featAsiChoices;
  next.asiLevels = last.snapshot.asiLevels;
  next.knownSpellIds = last.snapshot.knownSpellIds;

  const stats = computeCharacterStats(next);
  next.currentHp = Math.min(next.currentHp, stats.maxHp);
  next.updatedAt = new Date().toISOString();
  return next;
}
