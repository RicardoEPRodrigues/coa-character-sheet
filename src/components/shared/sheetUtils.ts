import type {
  AbilityKey,
  CharacterState,
  CustomItemEntry,
  DamageType,
  ItemRarity,
  SkillProficiencyLevel,
} from '../../types/index.js';
import { getClassById, getRaceById, getSpecialHeritageById, getSubraceById } from '../../engine/index.js';

export function isHeirloomItem(item?: Pick<CustomItemEntry, 'isHeirloom' | 'rarity' | 'category'> | null): boolean {
  if (!item) return false;
  return Boolean(item.isHeirloom || item.rarity === 'heirloom' || item.category === 'heirloom');
}

export function rarityTextClass(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'text-rarity-uncommon';
    case 'rare':
      return 'text-rarity-rare';
    case 'epic':
      return 'text-rarity-epic';
    case 'legendary':
      return 'text-rarity-legendary';
    case 'artifact':
      return 'text-rarity-artifact';
    case 'heirloom':
      return 'text-rarity-heirloom';
    default:
      return 'text-rarity-common';
  }
}

export function rarityBorderClass(rarity: ItemRarity): string {
  switch (rarity) {
    case 'uncommon':
      return 'border-rarity-uncommon';
    case 'rare':
      return 'border-rarity-rare';
    case 'epic':
      return 'border-rarity-epic';
    case 'legendary':
      return 'border-rarity-legendary';
    case 'artifact':
      return 'border-rarity-artifact';
    case 'heirloom':
      return 'border-rarity-heirloom-border';
    default:
      return 'border-border-strong';
  }
}

export const WARCRAFT_PROFESSIONS = [
  'Alchemy',
  'Blacksmithing',
  'Cooking',
  'Enchanting',
  'Engineering',
  'First Aid',
  'Fishing',
  'Herbalism',
  'Inscription',
  'Jewelcrafting',
  'Leatherworking',
  'Mining',
  'Skinning',
  'Tailoring',
] as const;

export const WOW_DAMAGE_SCHOOLS: {
  id: string;
  label: string;
  mapped5e: DamageType[];
}[] = [
  { id: 'physical', label: 'Physical', mapped5e: ['bludgeoning', 'piercing', 'slashing'] },
  { id: 'arcane', label: 'Arcane', mapped5e: ['force'] },
  { id: 'fire', label: 'Fire', mapped5e: ['fire'] },
  { id: 'frost', label: 'Frost', mapped5e: ['cold'] },
  { id: 'nature', label: 'Nature', mapped5e: ['lightning', 'thunder'] },
  { id: 'shadow', label: 'Shadow', mapped5e: ['necrotic', 'psychic'] },
  { id: 'holy', label: 'Holy', mapped5e: ['radiant'] },
  { id: 'fel', label: 'Fel', mapped5e: ['fire', 'necrotic'] },
  { id: 'poison', label: 'Poison', mapped5e: ['poison', 'acid'] },
];

export const ALIGNMENT_OPTIONS = [
  'Lawful Good',
  'Neutral Good',
  'Chaotic Good',
  'Lawful Neutral',
  'True Neutral',
  'Chaotic Neutral',
  'Lawful Evil',
  'Neutral Evil',
  'Chaotic Evil',
] as const;

export function formatSigned(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

export function nextSkillProfLevel(current: SkillProficiencyLevel): SkillProficiencyLevel {
  if (current === 0) return 1;
  if (current === 1) return 2;
  if (current === 2) return 0.5;
  return 0;
}

export function skillProfLabel(level: SkillProficiencyLevel): string {
  if (level === 2) return 'Expertise (2x PB)';
  if (level === 1) return 'Proficient (1x PB)';
  if (level === 0.5) return 'Half Proficient (0.5x PB)';
  return 'Not Proficient';
}

export function rollDie(sides: number): number {
  return Math.floor(Math.random() * sides) + 1;
}

export function rollDiceExpression(count: number, sides: number, bonus = 0): { total: number; detail: string } {
  const rolls = Array.from({ length: count }, () => rollDie(sides));
  const sum = rolls.reduce((a, b) => a + b, 0);
  const total = sum + bonus;
  const bonusStr = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` - ${Math.abs(bonus)}`;
  return {
    total,
    detail: `[${rolls.join(', ')}]${bonusStr} = ${total}`,
  };
}

export type AdvState = 'normal' | 'advantage' | 'disadvantage';

export function resolveAdvState(hasAdvantage: boolean, hasDisadvantage: boolean): AdvState {
  if (hasAdvantage && !hasDisadvantage) return 'advantage';
  if (hasDisadvantage && !hasAdvantage) return 'disadvantage';
  return 'normal';
}

export function rollD20WithState(
  bonus: number,
  advState: AdvState = 'normal'
): { total: number; detail: string; advState: AdvState; natFlag?: 'nat20' | 'nat1' } {
  const bonusStr = bonus === 0 ? '' : bonus > 0 ? ` + ${bonus}` : ` - ${Math.abs(bonus)}`;
  if (advState === 'normal') {
    const r = rollDie(20);
    const total = r + bonus;
    const natFlag = r === 20 ? 'nat20' : r === 1 ? 'nat1' : undefined;
    return { total, detail: `[${r}]${bonusStr} = ${total}`, advState: 'normal', natFlag };
  }
  const r1 = rollDie(20);
  const r2 = rollDie(20);
  const chosen = advState === 'advantage' ? Math.max(r1, r2) : Math.min(r1, r2);
  const total = chosen + bonus;
  const tag = advState === 'advantage' ? 'Adv' : 'Dis';
  const natFlag = chosen === 20 ? 'nat20' : chosen === 1 ? 'nat1' : undefined;
  return {
    total,
    detail: `[${r1}, ${r2}] (${tag}: ${chosen})${bonusStr} = ${total}`,
    advState,
    natFlag,
  };
}

export function rollDamageString(expr: string): { total: number; detail: string } {
  const m = expr.match(/(\d+)d(\d+)(?:\s*([+-])\s*(\d+))?/i);
  if (!m) {
    const r = rollDie(6);
    return { total: r, detail: `[${r}] = ${r}` };
  }
  const count = Math.max(1, Math.min(20, Number(m[1])));
  const sides = Math.max(2, Math.min(100, Number(m[2])));
  const sign = m[3] === '-' ? -1 : 1;
  const mod = m[4] ? sign * Number(m[4]) : 0;
  return rollDiceExpression(count, sides, mod);
}

export function getCharacterSubraceLabel(char: CharacterState): string {
  const race = getRaceById(char.raceId);
  const heritage = getSpecialHeritageById(char.specialHeritageId);
  const sub = heritage ? undefined : getSubraceById(char.raceId, char.subraceId);
  if (heritage) return `${heritage.name} ${race?.name ?? char.raceId}`;
  if (sub) return sub.name;
  return race?.name ?? char.raceId;
}

export function getCharacterClassLabel(char: CharacterState): string {
  return char.classes
    .map((c) => {
      const cls = getClassById(c.classId);
      const spec = cls?.specializations.find((s) => s.id === c.specializationId);
      return `${cls?.name ?? c.classId}${spec ? ` (${spec.name})` : ''} ${c.level}`;
    })
    .join(' / ');
}

export function getMaxCarryCapacityLb(char: CharacterState, strScore: number): number {
  const hasBrawn = char.raceId === 'tauren' || char.featIds.includes('brawn');
  return Math.max(15, strScore * (hasBrawn ? 30 : 15));
}

export function sumAbilityBonuses(
  ...maps: (Partial<Record<AbilityKey, number>> | undefined)[]
): Partial<Record<AbilityKey, number>> {
  const out: Partial<Record<AbilityKey, number>> = {};
  for (const m of maps) {
    if (!m) continue;
    for (const [k, v] of Object.entries(m)) {
      if (typeof v === 'number' && v !== 0) {
        const ab = k as AbilityKey;
        out[ab] = (out[ab] ?? 0) + v;
      }
    }
  }
  return out;
}

/** Standard 5e experience thresholds: XP_THRESHOLDS[level - 1] is the XP needed to reach that level. */
export const XP_THRESHOLDS = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000,
  225000, 265000, 305000, 355000,
] as const;

/** Progress from the current level's threshold towards the next one (ratio is clamped to 0..1). */
export function xpProgress(xp: number, level: number): { next: number | null; ratio: number } {
  const lvl = Math.max(1, Math.min(20, level));
  if (lvl >= 20) return { next: null, ratio: 1 };
  const floor = XP_THRESHOLDS[lvl - 1];
  const next = XP_THRESHOLDS[lvl];
  return { next, ratio: Math.max(0, Math.min(1, (xp - floor) / (next - floor))) };
}
