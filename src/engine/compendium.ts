import type { HomebrewLibrary } from '../types/index.js';
import {
  BACKGROUNDS_DATA,
  CLASSES_DATA,
  COMPANIONS_DATA,
  CONDITIONS_DATA,
  getBackgroundById,
  getClassById,
  getCompanionById,
  getConditionById,
  getFeatById,
  getItemById,
  getRaceById,
  getSpellById,
  ITEMS_DATA,
  RACES_DATA,
  SPELLS_DATA,
  TALENTS_DATA,
} from './dataLoader.js';

export type CompendiumCategory =
  | 'spell'
  | 'talent'
  | 'item'
  | 'condition'
  | 'class'
  | 'race'
  | 'companion'
  | 'background'
  | 'trait'
  | 'feature'
  | 'class_option';

export interface CompendiumMetaRow {
  label: string;
  value: string;
}

export interface CompendiumEntry {
  id: string;
  refId: string;
  category: CompendiumCategory;
  name: string;
  subtitle: string;
  summary: string;
  description: string;
  badges: string[];
  metaRows: CompendiumMetaRow[];
  sourceTag?: string;
  extendedOnly: boolean;
  isHomebrew?: boolean;
  searchHaystack: string;
  classId?: string;
  listId?: string;
}

let cachedBaseEntries: CompendiumEntry[] | null = null;
let activeHomebrewLib: HomebrewLibrary | null = null;
let cachedMergedEntries: CompendiumEntry[] | null = null;

export function setCompendiumHomebrew(lib: HomebrewLibrary | null): void {
  activeHomebrewLib = lib;
  cachedMergedEntries = null;
}

function buildHomebrewEntries(lib: HomebrewLibrary): CompendiumEntry[] {
  const out: CompendiumEntry[] = [];
  for (const item of lib.items ?? []) {
    const isHeirloom = Boolean(item.isHeirloom || item.rarity === 'heirloom' || item.category === 'heirloom');
    const spiritSpent = (item.upgrades ?? []).reduce((s, u) => s + Math.max(0, Number(u.spiritCost) || 0), 0);
    out.push({
      id: `hb-item:${item.id}`,
      refId: item.id,
      category: 'item',
      name: item.name,
      subtitle: `Homebrew ${item.rarity} ${item.category}`,
      summary: item.damageDice
        ? `${item.damageDice} ${item.damageType ?? ''} · ${item.rarity}`
        : trunc(item.description || item.loreText || 'Custom item', 120),
      description: [item.description, item.ancestralLore, item.loreText ? `"${item.loreText}"` : ''].filter(Boolean).join('\n\n'),
      badges: [
        'Homebrew',
        ...(isHeirloom ? ['Heirloom'] : []),
        item.rarity,
        item.category,
        ...(item.requiresAttunement ? ['Attunement'] : []),
      ],
      metaRows: [
        { label: 'Rarity', value: item.rarity },
        { label: 'Modifiers', value: `${item.modifiers?.length ?? 0} active rule(s)` },
        ...(isHeirloom
          ? [{ label: 'Spirit Points', value: `${spiritSpent} / ${item.spiritPointsMax ?? spiritSpent} SP` }]
          : []),
      ],
      sourceTag: 'Campaign Homebrew',
      extendedOnly: false,
      isHomebrew: true,
      searchHaystack: `${item.name} ${item.rarity} ${item.category} ${isHeirloom ? 'heirloom' : ''} ${item.description} homebrew`.toLowerCase(),
    });
  }
  for (const sp of lib.spells ?? []) {
    const lvlLabel = sp.level === 0 ? 'Cantrip' : `Level ${sp.level}`;
    out.push({
      id: `hb-spell:${sp.id}`,
      refId: sp.id,
      category: 'spell',
      name: sp.name,
      subtitle: `Homebrew ${lvlLabel} ${sp.school}`,
      summary: `${sp.castingTime} · ${sp.range} · ${trunc(sp.description, 110)}`,
      description: sp.description,
      badges: ['Homebrew', lvlLabel, sp.school],
      metaRows: [
        { label: 'Casting Time', value: sp.castingTime },
        { label: 'Range', value: sp.range },
        { label: 'Duration', value: sp.duration },
      ],
      sourceTag: 'Campaign Homebrew',
      extendedOnly: false,
      isHomebrew: true,
      searchHaystack: `${sp.name} ${sp.school} ${sp.description} homebrew`.toLowerCase(),
    });
  }
  for (const ft of lib.features ?? []) {
    out.push({
      id: `hb-feat:${ft.id}`,
      refId: ft.id,
      category: 'feature',
      name: ft.name,
      subtitle: `Homebrew Feature · ${ft.source}`,
      summary: trunc(ft.description, 130),
      description: ft.description,
      badges: ['Homebrew', ft.actionType ?? 'passive'],
      metaRows: [{ label: 'Source', value: ft.source }],
      sourceTag: 'Campaign Homebrew',
      extendedOnly: false,
      isHomebrew: true,
      searchHaystack: `${ft.name} ${ft.source} ${ft.description} homebrew`.toLowerCase(),
    });
  }
  for (const cond of lib.conditions ?? []) {
    out.push({
      id: `hb-cond:${cond.id}`,
      refId: cond.id,
      category: 'condition',
      name: cond.name,
      subtitle: 'Homebrew Condition',
      summary: cond.reminders?.[0] ?? trunc(cond.description, 120),
      description: cond.description,
      badges: ['Homebrew', 'Condition'],
      metaRows: [],
      sourceTag: 'Campaign Homebrew',
      extendedOnly: false,
      isHomebrew: true,
      searchHaystack: `${cond.name} ${cond.description} homebrew`.toLowerCase(),
    });
  }
  return out;
}

function trunc(text: string, maxLen = 150): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export function getAllCompendiumEntries(): CompendiumEntry[] {
  if (!cachedBaseEntries) {
    cachedBaseEntries = buildBaseCompendiumEntries();
  }
  if (!cachedMergedEntries) {
    const hb = activeHomebrewLib ? buildHomebrewEntries(activeHomebrewLib) : [];
    cachedMergedEntries = [...hb, ...cachedBaseEntries];
  }
  return cachedMergedEntries;
}

function buildBaseCompendiumEntries(): CompendiumEntry[] {

  const entries: CompendiumEntry[] = [];

  for (const sp of SPELLS_DATA) {
    const lvlLabel = sp.level === 0 ? 'Cantrip' : `Level ${sp.level}`;
    const badges = [lvlLabel, sp.school];
    if (sp.concentration) badges.push('Concentration');
    if (sp.ritual) badges.push('Ritual');
    if (sp.isStub) badges.push('Reference Stub');
    const metaRows: CompendiumMetaRow[] = [
      { label: 'Casting Time', value: sp.castingTime },
      { label: 'Range', value: sp.range },
      { label: 'Components', value: sp.components },
      { label: 'Duration', value: sp.duration },
      { label: 'Classes', value: sp.classes.map((c) => c.replace(/_/g, ' ')).join(', ') },
    ];
    if (sp.higherLevels) {
      metaRows.push({ label: 'At Higher Levels', value: sp.higherLevels });
    }
    entries.push({
      id: `spell:${sp.id}`,
      refId: sp.id,
      category: 'spell',
      name: sp.name,
      subtitle: `${lvlLabel} ${sp.school}`,
      summary: `${sp.castingTime} · ${sp.range} · ${trunc(sp.description, 110)}`,
      description: sp.description,
      badges,
      metaRows,
      sourceTag: sp.sourceTag ?? sp.source.book,
      extendedOnly: Boolean(sp.extendedOnly),
      searchHaystack: `${sp.name} ${sp.school} ${sp.classes.join(' ')} ${sp.description}`.toLowerCase(),
    });
  }

  for (const f of TALENTS_DATA) {
    const catLabel = f.category.replace(/_/g, ' ');
    const badges = [catLabel, f.edition];
    if (f.prerequisiteText) badges.push(`Prereq: ${f.prerequisiteText}`);
    const metaRows: CompendiumMetaRow[] = [{ label: 'Category', value: catLabel }];
    if (f.prerequisiteText) metaRows.push({ label: 'Prerequisite', value: f.prerequisiteText });
    if (f.asiOptions) {
      metaRows.push({
        label: 'ASI Bonus',
        value: `+${f.asiOptions.amount} (${f.asiOptions.from.map((a) => a.toUpperCase()).join('/')})`,
      });
    }
    entries.push({
      id: `talent:${f.id}`,
      refId: f.id,
      category: 'talent',
      name: f.name,
      subtitle: `Feat · ${catLabel}`,
      summary: trunc(f.description, 140),
      description: f.description,
      badges,
      metaRows,
      sourceTag: f.source.book,
      extendedOnly: Boolean(f.extendedOnly),
      searchHaystack: `${f.name} ${catLabel} ${f.prerequisiteText ?? ''} ${f.description}`.toLowerCase(),
    });
  }

  for (const item of ITEMS_DATA) {
    const badges: string[] = [item.category];
    if (item.subcategory) badges.push(item.subcategory);
    if (item.isFirearm) badges.push('Firearm');
    if (item.returning) badges.push('Returning');

    const metaRows: CompendiumMetaRow[] = [
      { label: 'Cost', value: `${item.costGp} gp` },
      { label: 'Weight', value: `${item.weightLb} lb` },
    ];
    if (item.damageDice) {
      metaRows.push({
        label: 'Damage',
        value: `${item.damageDice} ${item.damageType ?? ''}`.trim(),
      });
    }
    if (item.properties?.length) {
      metaRows.push({ label: 'Properties', value: item.properties.join(', ') });
    }
    if (typeof item.baseAc === 'number') {
      metaRows.push({ label: 'Base AC', value: String(item.baseAc) });
    }
    if (item.masteryProperty) {
      metaRows.push({ label: 'Mastery (Optional)', value: item.masteryProperty });
    }

    const summary = item.damageDice
      ? `${item.damageDice} ${item.damageType ?? ''} · ${item.properties?.join(', ') || item.category}`
      : item.baseAc
        ? `AC ${item.baseAc} (${item.armorType ?? item.category}) · ${item.weightLb} lb`
        : trunc(item.description, 120);

    entries.push({
      id: `item:${item.id}`,
      refId: item.id,
      category: 'item',
      name: item.name,
      subtitle: item.subcategory ?? item.category,
      summary,
      description: item.description,
      badges,
      metaRows,
      sourceTag: item.source.book,
      extendedOnly: Boolean(item.extendedOnly),
      searchHaystack: `${item.name} ${item.category} ${item.subcategory ?? ''} ${(item.properties ?? []).join(' ')} ${item.description}`.toLowerCase(),
    });
  }

  for (const cond of CONDITIONS_DATA) {
    const catLabel = cond.category.replace(/_/g, ' ');
    const metaRows: CompendiumMetaRow[] = [
      { label: 'Type', value: catLabel },
      ...(cond.reminders.length > 0
        ? [{ label: 'Mechanical Effects', value: cond.reminders.join(' • ') }]
        : []),
    ];
    entries.push({
      id: `condition:${cond.id}`,
      refId: cond.id,
      category: 'condition',
      name: cond.name,
      subtitle: `Condition / Form · ${catLabel}`,
      summary: cond.reminders[0] ?? trunc(cond.description, 130),
      description: cond.description,
      badges: [catLabel, cond.edition],
      metaRows,
      sourceTag: cond.source.book,
      extendedOnly: false,
      searchHaystack: `${cond.name} ${catLabel} ${cond.reminders.join(' ')} ${cond.description}`.toLowerCase(),
    });
  }

  for (const cls of CLASSES_DATA) {
    const metaRows: CompendiumMetaRow[] = [
      { label: 'Hit Die', value: `d${cls.hitDie}` },
      { label: 'Saving Throws', value: cls.savingThrows.map((s) => s.toUpperCase()).join(', ') },
      { label: 'Armor', value: cls.armorProficiencies.join(', ') || 'None' },
      { label: 'Weapons', value: cls.weaponProficiencies.join(', ') || 'None' },
      { label: 'Specializations', value: cls.specializations.map((s) => s.name).join(', ') },
    ];
    entries.push({
      id: `class:${cls.id}`,
      refId: cls.id,
      category: 'class',
      name: cls.name,
      subtitle: `Playable Class · d${cls.hitDie}`,
      summary: `Saves: ${cls.savingThrows.map((s) => s.toUpperCase()).join('/')} · Specs: ${cls.specializations.slice(0, 3).map((s) => s.name).join(', ')}`,
      description:
        cls.chassisNote ??
        `Features (${cls.features.length}) across Levels 1–20, with ${cls.specializations.length} specializations: ${cls.specializations.map((s) => s.name).join(', ')}.`,
      badges: [`d${cls.hitDie}`, cls.spellcasting.type === 'none' ? 'Martial' : `${cls.spellcasting.type} Caster`],
      metaRows,
      sourceTag: cls.source.book,
      extendedOnly: Boolean(cls.extendedOnly),
      searchHaystack: `${cls.name} ${cls.specializations.map((s) => s.name).join(' ')} ${cls.features.map((f) => f.name).join(' ')}`.toLowerCase(),
    });
  }

  for (const race of RACES_DATA.races) {
    const traitNames = race.traits.map((t) => t.name).join(', ');
    const metaRows: CompendiumMetaRow[] = [
      { label: 'Default Faction', value: race.defaultFaction },
      { label: 'Size & Speed', value: `${race.size}, ${race.baseSpeed} ft.` },
      { label: 'Languages', value: race.languages.join(', ') },
      { label: 'Subraces', value: race.subraces.map((s) => s.name).join(', ') || 'None' },
      { label: 'Core Traits', value: traitNames },
    ];
    entries.push({
      id: `race:${race.id}`,
      refId: race.id,
      category: 'race',
      name: race.name,
      subtitle: `Playable Race · ${race.defaultFaction}`,
      summary: `${race.size}, ${race.baseSpeed} ft. · Traits: ${traitNames}`,
      description: race.traits.map((t) => `${t.name}: ${t.description}`).join('\n\n'),
      badges: [race.defaultFaction, `${race.baseSpeed} ft.`, race.edition],
      metaRows,
      sourceTag: race.source.book,
      extendedOnly: Boolean(race.extendedOnly),
      searchHaystack: `${race.name} ${race.defaultFaction} ${traitNames} ${race.subraces.map((s) => s.name).join(' ')}`.toLowerCase(),
    });
  }

  for (const h of RACES_DATA.specialHeritages) {
    entries.push({
      id: `heritage:${h.id}`,
      refId: h.id,
      category: 'race',
      name: `${h.name} (Special Heritage)`,
      subtitle: `Universal Heritage · Replaces Subrace`,
      summary: `Traits: ${h.traits.map((t) => t.name).join(', ')}`,
      description: h.traits.map((t) => `${t.name}: ${t.description}`).join('\n\n'),
      badges: ['Special Heritage', h.edition],
      metaRows: [
        { label: 'Resistances', value: h.resistances?.join(', ') || 'See traits' },
        { label: 'Traits', value: h.traits.map((t) => t.name).join(', ') },
      ],
      sourceTag: h.source.book,
      extendedOnly: Boolean(h.extendedOnly),
      searchHaystack: `${h.name} special heritage ${h.traits.map((t) => t.name).join(' ')}`.toLowerCase(),
    });
  }

  for (const comp of COMPANIONS_DATA) {
    const actionsText = comp.actions.map((a) => `${a.name}: ${a.description}`).join('\n');
    const traitsText = comp.traits.map((t) => `${t.name}: ${t.description}`).join('\n');
    entries.push({
      id: `companion:${comp.id}`,
      refId: comp.id,
      category: 'companion',
      name: comp.name,
      subtitle: `${comp.size} ${comp.creatureType}`,
      summary: `AC ${comp.acFormula} · HP ${comp.hpFormula} · ${comp.speedText}`,
      description: [traitsText, actionsText].filter(Boolean).join('\n\n'),
      badges: [comp.category.replace(/_/g, ' '), comp.size],
      metaRows: [
        { label: 'Armor Class', value: comp.acFormula },
        { label: 'Hit Points', value: comp.hpFormula },
        { label: 'Speed', value: comp.speedText },
      ],
      sourceTag: comp.source.book,
      extendedOnly: Boolean(comp.extendedOnly),
      searchHaystack: `${comp.name} ${comp.category} ${comp.creatureType} ${traitsText} ${actionsText}`.toLowerCase(),
    });
  }

  for (const bg of BACKGROUNDS_DATA) {
    entries.push({
      id: `background:${bg.id}`,
      refId: bg.id,
      category: 'background',
      name: bg.name,
      subtitle: `Background · ${bg.skillProficiencies.join(', ')}`,
      summary: trunc(bg.description, 130),
      description: bg.featureDescription ? `${bg.description}\n\nFeature (${bg.featureName}): ${bg.featureDescription}` : bg.description,
      badges: [bg.edition, ...bg.skillProficiencies],
      metaRows: [
        { label: 'Skills', value: bg.skillProficiencies.join(', ') || 'None' },
        { label: 'Tools', value: bg.toolProficiencies.join(', ') || 'None' },
        { label: 'Equipment', value: bg.equipmentText },
      ],
      sourceTag: bg.source.book,
      extendedOnly: Boolean(bg.extendedOnly),
      searchHaystack: `${bg.name} ${bg.skillProficiencies.join(' ')} ${bg.featureName ?? ''} ${bg.description}`.toLowerCase(),
    });
  }

  return entries;
}

function scoreEntry(entry: CompendiumEntry, qLower: string, tokens: string[]): number {
  if (!qLower) return 1;
  const nameLower = entry.name.toLowerCase();
  if (nameLower === qLower) return 1000;
  if (nameLower.startsWith(qLower)) return 850;
  if (nameLower.includes(qLower)) return 700;

  let score = 0;
  let allTokensMatch = true;
  for (const tok of tokens) {
    if (nameLower.includes(tok)) {
      score += 180;
    } else if (entry.searchHaystack.includes(tok)) {
      score += 75;
    } else {
      allTokensMatch = false;
    }
  }
  if (allTokensMatch && score > 0) return score + 120;
  if (score > 0) return score;

  // Lightweight subsequence match against entry name
  let qi = 0;
  for (let i = 0; i < nameLower.length && qi < qLower.length; i++) {
    if (nameLower[i] === qLower[qi]) qi++;
  }
  if (qi === qLower.length) return 40;
  return 0;
}

export function searchCompendium(
  query: string,
  opts?: {
    category?: CompendiumCategory | 'all';
    includeExtended?: boolean;
    homebrewOnly?: boolean;
    limit?: number;
  }
): CompendiumEntry[] {
  const all = getAllCompendiumEntries();
  const category = opts?.category ?? 'all';
  const includeExtended = opts?.includeExtended ?? true;
  const homebrewOnly = opts?.homebrewOnly ?? false;
  const limit = opts?.limit ?? 60;
  const qLower = query.trim().toLowerCase();
  const tokens = qLower ? qLower.split(/\s+/).filter(Boolean) : [];

  const scored: { entry: CompendiumEntry; score: number }[] = [];
  for (const entry of all) {
    if (!includeExtended && entry.extendedOnly) continue;
    if (homebrewOnly && !entry.isHomebrew) continue;
    if (category !== 'all' && entry.category !== category) continue;

    const s = scoreEntry(entry, qLower, tokens);
    if (s > 0) scored.push({ entry, score: s });
  }

  scored.sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name));
  return scored.slice(0, limit).map((x) => x.entry);
}

export type RuleLookupKind =
  | 'spell'
  | 'talent'
  | 'item'
  | 'condition'
  | 'race_trait'
  | 'class_feature'
  | 'spec_feature'
  | 'class_option'
  | 'companion'
  | 'background'
  | 'custom';

export function lookupRuleEntry(
  kind: RuleLookupKind,
  refId: string,
  extra?: {
    title?: string;
    subtitle?: string;
    description?: string;
    classId?: string;
    specId?: string;
    listId?: string;
    raceId?: string;
    subraceId?: string;
    heritageId?: string;
  }
): CompendiumEntry | null {
  const all = getAllCompendiumEntries();
  if (kind === 'spell') return all.find((e) => e.category === 'spell' && e.refId === refId) ?? null;
  if (kind === 'talent') return all.find((e) => e.category === 'talent' && e.refId === refId) ?? null;
  if (kind === 'item') {
    const found = all.find((e) => e.category === 'item' && e.refId === refId);
    if (found) return found;
    const item = getItemById(refId);
    if (!item) return null;
  }
  if (kind === 'condition') return all.find((e) => e.category === 'condition' && e.refId === refId) ?? null;
  if (kind === 'companion') return all.find((e) => e.category === 'companion' && e.refId === refId) ?? null;
  if (kind === 'background') return all.find((e) => e.category === 'background' && e.refId === refId) ?? null;

  if (kind === 'class_feature' && extra?.classId) {
    const cls = getClassById(extra.classId);
    const feat = cls?.features.find((f) => f.id === refId);
    if (cls && feat) {
      return {
        id: `feature:${cls.id}:${feat.id}`,
        refId: feat.id,
        category: 'feature',
        name: feat.name,
        subtitle: `${cls.name} Class Feature (Lv.${feat.level})`,
        summary: trunc(feat.description, 140),
        description: feat.description,
        badges: [cls.name, `Level ${feat.level}`],
        metaRows: [{ label: 'Class', value: cls.name }, { label: 'Unlock Level', value: String(feat.level) }],
        sourceTag: cls.source.book,
        extendedOnly: Boolean(cls.extendedOnly),
        searchHaystack: `${feat.name} ${feat.description}`.toLowerCase(),
      };
    }
  }

  if (kind === 'spec_feature' && extra?.classId && extra?.specId) {
    const cls = getClassById(extra.classId);
    const spec = cls?.specializations.find((s) => s.id === extra.specId);
    const feat = spec?.features.find((f) => f.id === refId);
    if (cls && spec && feat) {
      return {
        id: `specfeature:${spec.id}:${feat.id}`,
        refId: feat.id,
        category: 'feature',
        name: feat.name,
        subtitle: `${spec.name} Specialization (Lv.${feat.level})`,
        summary: trunc(feat.description, 140),
        description: feat.description,
        badges: [cls.name, spec.name, `Level ${feat.level}`],
        metaRows: [
          { label: 'Specialization', value: spec.name },
          { label: 'Unlock Level', value: String(feat.level) },
        ],
        sourceTag: spec.source.book,
        extendedOnly: Boolean(spec.extendedOnly),
        searchHaystack: `${feat.name} ${feat.description}`.toLowerCase(),
      };
    }
  }

  if (kind === 'class_option' && extra?.classId && extra?.listId) {
    const cls = getClassById(extra.classId);
    const list = cls?.extraLists?.find((l) => l.id === extra.listId);
    const opt = list?.items.find((i) => i.id === refId);
    if (cls && list && opt) {
      const metaRows: CompendiumMetaRow[] = [
        { label: 'Class', value: cls.name },
        { label: 'Option List', value: list.name },
      ];
      if (opt.prerequisite) metaRows.push({ label: 'Prerequisite', value: opt.prerequisite });
      if (opt.cost) metaRows.push({ label: 'Cost', value: opt.cost });
      return {
        id: `opt:${cls.id}:${list.id}:${opt.id}`,
        refId: opt.id,
        category: 'class_option',
        classId: cls.id,
        listId: list.id,
        name: opt.name,
        subtitle: `${cls.name} · ${list.name}`,
        summary: trunc(opt.description, 140),
        description: opt.description,
        badges: [cls.name, list.name],
        metaRows,
        sourceTag: cls.source.book,
        extendedOnly: Boolean(cls.extendedOnly),
        searchHaystack: `${opt.name} ${opt.description}`.toLowerCase(),
      };
    }
  }

  if (kind === 'race_trait' && extra?.raceId) {
    const race = getRaceById(extra.raceId);
    const heritage = RACES_DATA.specialHeritages.find((h) => h.id === extra.heritageId);
    const sub = race?.subraces.find((s) => s.id === extra.subraceId);
    const trait =
      race?.traits.find((t) => t.id === refId) ??
      heritage?.traits.find((t) => t.id === refId) ??
      sub?.traits.find((t) => t.id === refId);
    if (trait) {
      const originName = heritage?.name ?? sub?.name ?? race?.name ?? 'Racial Trait';
      return {
        id: `trait:${refId}`,
        refId,
        category: 'trait',
        name: trait.name,
        subtitle: `${originName} Trait`,
        summary: trunc(trait.description, 140),
        description: trait.description,
        badges: [originName, ...(trait.actionType ? [trait.actionType] : [])],
        metaRows: trait.recharge ? [{ label: 'Recharge', value: trait.recharge }] : [],
        sourceTag: race?.source.book,
        extendedOnly: Boolean(race?.extendedOnly),
        searchHaystack: `${trait.name} ${trait.description}`.toLowerCase(),
      };
    }
  }

  if (extra?.title) {
    return {
      id: `custom:${refId}`,
      refId,
      category: 'trait',
      name: extra.title,
      subtitle: extra.subtitle ?? 'Hero Feature / Note',
      summary: trunc(extra.description ?? '', 140),
      description: extra.description ?? '',
      badges: extra.subtitle ? [extra.subtitle] : ['Custom'],
      metaRows: [],
      extendedOnly: false,
      searchHaystack: `${extra.title} ${extra.description ?? ''}`.toLowerCase(),
    };
  }

  // Fallback direct singletons if cache lookup bypassed
  const sp = getSpellById(refId);
  if (sp) return lookupRuleEntry('spell', sp.id);
  const f = getFeatById(refId);
  if (f) return lookupRuleEntry('talent', f.id);
  const c = getConditionById(refId);
  if (c) return lookupRuleEntry('condition', c.id);
  const comp = getCompanionById(refId);
  if (comp) return lookupRuleEntry('companion', comp.id);
  const bg = getBackgroundById(refId);
  if (bg) return lookupRuleEntry('background', bg.id);

  return null;
}
