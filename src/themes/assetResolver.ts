import type { FactionId } from '../types/index.js';

export function resolveImageUrl(relPath: string): string {
  const normalized = relPath
    .replace(/^\.?\/?images\//, '')
    .replace(/\\/g, '/');
  const encoded = normalized
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  return `./images/${encoded}`;
}

export const WOW_UI_ASSET_PATHS = {
  bgRock: 'ui/wow-bg-rock.png',
  bgMarble: 'ui/wow-bg-marble.png',
  parchmentGrimBg: 'ui/parchment-grim-bg.jpg',
  stoneDeskBg: 'ui/wow-stone-bg.jpg',
  borderGold9Slice: 'ui/wow-border-gold-9slice.png',
  borderIron9Slice: 'ui/wow-border-iron-9slice.png',
  divider: 'ui/wow-divider.png',
  headerRibbon: 'ui/wow-header-ribbon.png',
  sectionBar: 'ui/wow-section-bar.png',
  portraitRing: 'ui/wow-portrait-ring.png',
  specFiligree: 'ui/wow-spec-filigree.png',
  btnPrimaryUp: 'ui/wow-btn-primary-up.png',
  btnPrimaryDown: 'ui/wow-btn-primary-down.png',
  btnSecondaryUp: 'ui/wow-btn-secondary-up.png',
  btnSecondaryDown: 'ui/wow-btn-secondary-down.png',
  darkGoldBtn: 'ui/wow-dark-gold-btn.png',
  tabActive: 'ui/wow-tab-active.png',
  tabInactive: 'ui/wow-tab-inactive.png',
  moneyFrame: 'ui/wow-money-frame.png',
  slotFrame: 'ui/wow-slot-frame.png',
  slotBg: 'ui/wow-slot-bg.png',
  inputBorder: 'ui/wow-input-border.png',
} as const;

export const FACTION_CREST_PATHS: Record<FactionId, string | undefined> = {
  alliance: 'More icons/165px-Alliance_Crest.png',
  horde: 'More icons/144px-Horde_Crest.png',
  neutral: undefined,
};

export const RACE_CREST_PATHS: Record<string, string> = {
  human: 'More icons/150px-Human_Crest.png',
  dwarf: 'More icons/150px-Dwarf_Crest.png',
  night_elf: 'More icons/167px-Night_Elf_Crest.png',
  gnome: 'More icons/143px-Gnome_Crest.png',
  orc: 'More icons/192px-Orc_Crest.png',
  undead: 'More icons/134px-Forsaken_Crest.png',
  tauren: 'More icons/147px-Tauren_Crest.png',
  troll: 'More icons/180px-Troll_Crest.png',
  worgen: 'More icons/144px-Worgen-Icon.png',
  blood_elf: 'More icons/134px-Icon_of_Blood.png',
  draenei: 'More icons/176px-Draenei_Crest.png',
  pandaren: 'More icons/180px-Pandaren_Crest.png',
  goblin: 'More icons/196px-Goblin-Icon.png',
  dracthyr: 'More icons/158px-Dracthyr_Crest.png',
  haranir: 'More icons/158px-Haranir_Crest.png',
  vulpera: 'More icons/120px-Vulpera_crest.png',
};

export const SUBRACE_CREST_PATHS: Record<string, string> = {
  kul_tiras_human: 'More icons/139px-Kul_Tiran_crest.png',
  dark_iron_dwarf: 'More icons/168px-Dark_Iron_crest.png',
  earthen_dwarf: 'More icons/158px-Earthen_Crest.png',
  mechagnome: 'More icons/148px-Mechagnome_crest.png',
  blackrock_orc: 'More icons/175px-Blackrock_Crest.png',
  bleeding_hollow_orc: 'More icons/175px-Bleeding_hollow_Crest.png',
  frostwolf_orc: 'More icons/120px-Frostwolf_Crest.png',
  shadowmoon_orc: 'More icons/175px-Shadowmoon_Crest.png',
  twilights_hammer_orc: "More icons/130px-Twilight's_Hammer_banner_cleaned_WoD.png",
  shattered_hand_orc: 'More icons/175px-Shattered_Hand_Crest.png',
  thunderlord_orc: 'More icons/175px-Thunderlord_Crest.png',
  warsong_orc: 'More icons/175px-Warsong_Crest.png',
  highmountain_tauren: 'More icons/169px-Highmountain_Tauren_Crest.png',
  zandalari_troll: 'More icons/145px-Zandalari_crest.png',
  nightborne_elf: 'More icons/142px-Nightborne_Crest.png',
  maghar_orc: "More icons/162px-Mag'har_crest.png",
  // Universal special heritages
  felsworn: 'More icons/198px-Legion_Icon.png',
  lightforged: 'More icons/151px-Lightforged_Draenei_Crest.png',
  voidwarped: 'More icons/137px-Void_Elf_Crest.png',
  undead: 'More icons/166px-Scourge_Crest.png',
};

export const CLASS_CREST_PATHS: Record<string, string> = {
  death_knight: 'crests/deathknight.png',
  druid: 'crests/druid.png',
  hunter: 'crests/hunter.png',
  mage: 'crests/mage.png',
  paladin: 'crests/paladin.png',
  priest: 'crests/priest.png',
  rogue: 'crests/rogue.png',
  shaman: 'crests/shaman.png',
  warlock: 'crests/warlock.png',
  warrior: 'crests/warrior.png',
  monk: 'More icons/154px-Monk_Crest.png',
  demon_hunter: 'More icons/164px-Demon_Hunter_Crest.png',
  evoker: 'More icons/158px-Dracthyr_Crest.png',
};

export const CLASS_ICON_64_PATHS: Record<string, string> = {
  death_knight: 'class/64/deathknight.png',
  druid: 'class/64/druid.png',
  hunter: 'class/64/hunter.png',
  mage: 'class/64/mage.png',
  monk: 'class/64/monk.png',
  paladin: 'class/64/paladin.png',
  priest: 'class/64/priest.png',
  rogue: 'class/64/rogue.png',
  shaman: 'class/64/shaman.png',
  warlock: 'class/64/warlock.png',
  warrior: 'class/64/warrior.png',
};

export const SPEC_ICON_PATHS: Record<string, string> = {
  blood: 'spec/deathknight/blood.png',
  frost_dk: 'spec/deathknight/frost.png',
  unholy: 'spec/deathknight/unholy.png',
  balance: 'spec/druid/balance.png',
  feral: 'spec/druid/feral.png',
  restoration_druid: 'spec/druid/restoration.png',
  beast_mastery: 'spec/hunter/beastmastery.png',
  marksmanship: 'spec/hunter/marksman.png',
  marksman: 'spec/hunter/marksman.png',
  survival: 'spec/hunter/survival.png',
  arcane: 'spec/mage/arcane.png',
  arcanist: 'spec/mage/arcane.png',
  fire: 'spec/mage/fire.png',
  frost: 'spec/mage/frost.png',
  brewmaster: 'spec/monk/brewmaster.png',
  mistweaver: 'spec/monk/mistweaver.png',
  windwalker: 'spec/monk/windwalker.png',
  holy_paladin: 'spec/paladin/holy.png',
  protection_paladin: 'spec/paladin/protection.png',
  oath_of_protection: 'spec/paladin/protection.png',
  retribution: 'spec/paladin/retribution.png',
  discipline: 'spec/priest/discipline.png',
  holy_priest: 'spec/priest/holy.png',
  shadow_priest: 'spec/priest/shadow.png',
  assassination: 'spec/rogue/assassination.png',
  outlaw: 'spec/rogue/combat.png',
  subtlety: 'spec/rogue/subtlety.png',
  shadow_rogue: 'spec/rogue/subtlety.png',
  elemental: 'spec/shaman/elemental.png',
  enhancement: 'spec/shaman/enhancement.png',
  circle_of_the_maelstrom: 'spec/shaman/enhancement.png',
  restoration_shaman: 'spec/shaman/restoration.png',
  circle_of_the_ancestors: 'spec/shaman/restoration.png',
  affliction: 'spec/warlock/affliction.png',
  necrolyte: 'spec/warlock/affliction.png',
  demonology: 'spec/warlock/demonology.png',
  destruction: 'spec/warlock/destruction.png',
  arms: 'spec/warrior/arms.png',
  fury: 'spec/warrior/fury.png',
  protection_warrior: 'spec/warrior/protection.png',
  vanguard: 'spec/warrior/protection.png',
};

export function getRaceCrestRelPath(raceId: string, subraceId?: string, specialHeritageId?: string): string | undefined {
  if (specialHeritageId && SUBRACE_CREST_PATHS[specialHeritageId]) {
    return SUBRACE_CREST_PATHS[specialHeritageId];
  }
  if (subraceId && SUBRACE_CREST_PATHS[subraceId]) {
    return SUBRACE_CREST_PATHS[subraceId];
  }
  return RACE_CREST_PATHS[raceId];
}

export function getClassCrestRelPath(classId: string): string | undefined {
  return CLASS_CREST_PATHS[classId];
}

export function getSpecIconRelPath(specId?: string, classId?: string): string | undefined {
  if (specId && SPEC_ICON_PATHS[specId]) {
    return SPEC_ICON_PATHS[specId];
  }
  return classId ? CLASS_ICON_64_PATHS[classId] ?? CLASS_CREST_PATHS[classId] : undefined;
}

export interface AllySymbolItem {
  id: string;
  label: string;
  category: 'Faction & Order' | 'Race & Clan' | 'Class';
  relPath: string;
}

export const ALLY_SYMBOL_GALLERY: AllySymbolItem[] = [
  // Factions, Covenants & Major Orders
  { id: 'alliance', label: 'Alliance', category: 'Faction & Order', relPath: 'More icons/165px-Alliance_Crest.png' },
  { id: 'horde', label: 'Horde', category: 'Faction & Order', relPath: 'More icons/144px-Horde_Crest.png' },
  { id: 'scarlet_crusade', label: 'Scarlet Crusade', category: 'Faction & Order', relPath: 'More icons/107px-Blizzcon_2026_Scarlet_Crusade_Icon.png' },
  { id: 'scourge', label: 'The Scourge', category: 'Faction & Order', relPath: 'More icons/166px-Scourge_Crest.png' },
  { id: 'burning_legion', label: 'Burning Legion', category: 'Faction & Order', relPath: 'More icons/198px-Legion_Icon.png' },
  { id: 'iron_horde', label: 'Iron Horde', category: 'Faction & Order', relPath: 'More icons/156px-Iron_Horde_emblem2.png' },
  { id: 'twilights_hammer', label: "Twilight's Hammer", category: 'Faction & Order', relPath: "More icons/130px-Twilight's_Hammer_banner_cleaned_WoD.png" },
  { id: 'silvermoon_court', label: 'Silvermoon Court', category: 'Faction & Order', relPath: 'More icons/SilvermoonCourt-MajorFactionsIcons.png' },
  { id: 'council_of_dornogal', label: 'Council of Dornogal', category: 'Faction & Order', relPath: 'More icons/180px-CouncilofDornogal-MajorFactionsIcons.png' },
  { id: 'hallowfall_arathi', label: 'Hallowfall Arathi', category: 'Faction & Order', relPath: 'More icons/180px-HallowfallArathi-MajorFactionsIcons.png' },
  { id: 'valdrakken_accord', label: 'Valdrakken Accord', category: 'Faction & Order', relPath: 'More icons/180px-MajorFactionsIcons-ValdrakkenAccord.png' },
  { id: 'dragonscale_expedition', label: 'Dragonscale Expedition', category: 'Faction & Order', relPath: 'More icons/180px-MajorFactionsIcons-DragonscaleExpedition.png' },
  { id: 'dream_wardens', label: 'Dream Wardens', category: 'Faction & Order', relPath: 'More icons/180px-MajorFactionsIcons-DreamWardens.png' },
  { id: 'iskaara_tuskarr', label: 'Iskaara Tuskarr', category: 'Faction & Order', relPath: 'More icons/180px-MajorFactionsIcons-IskaaraTuskarr.png' },
  { id: 'maruuk_centaur', label: 'Maruuk Centaur', category: 'Faction & Order', relPath: 'More icons/180px-MajorFactionsIcons-MaruukCentaur.png' },
  { id: 'cartels_of_undermine', label: 'Cartels of Undermine', category: 'Faction & Order', relPath: 'More icons/180px-CartelsofUndermine-MajorFactionsIcons.png' },
  { id: 'severed_threads', label: 'Severed Threads', category: 'Faction & Order', relPath: 'More icons/180px-SeveredThreads-MajorFactionsIcons.png' },
  { id: 'amani_tribe', label: 'Amani Tribe', category: 'Faction & Order', relPath: 'More icons/AmaniTribe-MajorFactionsIcons.png' },
  { id: 'kyrian', label: 'Kyrian Sigil', category: 'Faction & Order', relPath: 'More icons/Kyrian_sigil.png' },
  { id: 'venthyr', label: 'Venthyr Sigil', category: 'Faction & Order', relPath: 'More icons/Venthyr_sigil.png' },
  { id: 'night_fae', label: 'Night Fae Sigil', category: 'Faction & Order', relPath: 'More icons/Night_Fae_sigil.png' },
  { id: 'necrolord', label: 'Necrolord Sigil', category: 'Faction & Order', relPath: 'More icons/Necrolord_sigil.png' },

  // Races & Clans
  { id: 'human', label: 'Stormwind / Human', category: 'Race & Clan', relPath: 'More icons/150px-Human_Crest.png' },
  { id: 'kul_tiras', label: 'Kul Tiras', category: 'Race & Clan', relPath: 'More icons/139px-Kul_Tiran_crest.png' },
  { id: 'dwarf', label: 'Ironforge / Dwarf', category: 'Race & Clan', relPath: 'More icons/150px-Dwarf_Crest.png' },
  { id: 'dark_iron', label: 'Dark Iron Clan', category: 'Race & Clan', relPath: 'More icons/168px-Dark_Iron_crest.png' },
  { id: 'earthen', label: 'Earthen', category: 'Race & Clan', relPath: 'More icons/158px-Earthen_Crest.png' },
  { id: 'night_elf', label: 'Kaldorei / Night Elf', category: 'Race & Clan', relPath: 'More icons/167px-Night_Elf_Crest.png' },
  { id: 'gnome', label: 'Gnomeregan / Gnome', category: 'Race & Clan', relPath: 'More icons/143px-Gnome_Crest.png' },
  { id: 'mechagnome', label: 'Mechagnome', category: 'Race & Clan', relPath: 'More icons/148px-Mechagnome_crest.png' },
  { id: 'draenei', label: 'Exodar / Draenei', category: 'Race & Clan', relPath: 'More icons/176px-Draenei_Crest.png' },
  { id: 'lightforged', label: 'Lightforged', category: 'Race & Clan', relPath: 'More icons/151px-Lightforged_Draenei_Crest.png' },
  { id: 'worgen', label: 'Gilneas / Worgen', category: 'Race & Clan', relPath: 'More icons/144px-Worgen-Icon.png' },
  { id: 'void_elf', label: 'Void Elf', category: 'Race & Clan', relPath: 'More icons/137px-Void_Elf_Crest.png' },
  { id: 'orc', label: 'Orgrimmar / Orc', category: 'Race & Clan', relPath: 'More icons/192px-Orc_Crest.png' },
  { id: 'frostwolf', label: 'Frostwolf Clan', category: 'Race & Clan', relPath: 'More icons/120px-Frostwolf_Crest.png' },
  { id: 'warsong', label: 'Warsong Clan', category: 'Race & Clan', relPath: 'More icons/175px-Warsong_Crest.png' },
  { id: 'blackrock', label: 'Blackrock Clan', category: 'Race & Clan', relPath: 'More icons/175px-Blackrock_Crest.png' },
  { id: 'maghar', label: "Mag'har Clans", category: 'Race & Clan', relPath: "More icons/162px-Mag'har_crest.png" },
  { id: 'undead', label: 'Forsaken / Undead', category: 'Race & Clan', relPath: 'More icons/134px-Forsaken_Crest.png' },
  { id: 'tauren', label: 'Thunder Bluff / Tauren', category: 'Race & Clan', relPath: 'More icons/147px-Tauren_Crest.png' },
  { id: 'highmountain', label: 'Highmountain', category: 'Race & Clan', relPath: 'More icons/169px-Highmountain_Tauren_Crest.png' },
  { id: 'troll', label: 'Darkspear / Troll', category: 'Race & Clan', relPath: 'More icons/180px-Troll_Crest.png' },
  { id: 'zandalari', label: 'Zandalari Empire', category: 'Race & Clan', relPath: 'More icons/145px-Zandalari_crest.png' },
  { id: 'nightborne', label: 'Nightborne / Suramar', category: 'Race & Clan', relPath: 'More icons/142px-Nightborne_Crest.png' },
  { id: 'blood_elf', label: "Sin'dorei / Blood Elf", category: 'Race & Clan', relPath: 'More icons/134px-Icon_of_Blood.png' },
  { id: 'goblin', label: 'Bilgewater / Goblin', category: 'Race & Clan', relPath: 'More icons/196px-Goblin-Icon.png' },
  { id: 'pandaren', label: 'Pandaren', category: 'Race & Clan', relPath: 'More icons/180px-Pandaren_Crest.png' },
  { id: 'dracthyr', label: 'Dracthyr', category: 'Race & Clan', relPath: 'More icons/158px-Dracthyr_Crest.png' },
  { id: 'haranir', label: 'Haranir', category: 'Race & Clan', relPath: 'More icons/158px-Haranir_Crest.png' },
  { id: 'vulpera', label: 'Vulpera', category: 'Race & Clan', relPath: 'More icons/120px-Vulpera_crest.png' },

  // Classes
  { id: 'cls_warrior', label: 'Warrior', category: 'Class', relPath: 'crests/warrior.png' },
  { id: 'cls_paladin', label: 'Paladin', category: 'Class', relPath: 'crests/paladin.png' },
  { id: 'cls_death_knight', label: 'Death Knight', category: 'Class', relPath: 'crests/deathknight.png' },
  { id: 'cls_hunter', label: 'Hunter', category: 'Class', relPath: 'crests/hunter.png' },
  { id: 'cls_rogue', label: 'Rogue', category: 'Class', relPath: 'crests/rogue.png' },
  { id: 'cls_demon_hunter', label: 'Demon Hunter', category: 'Class', relPath: 'More icons/164px-Demon_Hunter_Crest.png' },
  { id: 'cls_druid', label: 'Druid', category: 'Class', relPath: 'crests/druid.png' },
  { id: 'cls_shaman', label: 'Shaman', category: 'Class', relPath: 'crests/shaman.png' },
  { id: 'cls_monk', label: 'Monk', category: 'Class', relPath: 'More icons/154px-Monk_Crest.png' },
  { id: 'cls_mage', label: 'Mage', category: 'Class', relPath: 'crests/mage.png' },
  { id: 'cls_priest', label: 'Priest', category: 'Class', relPath: 'crests/priest.png' },
  { id: 'cls_warlock', label: 'Warlock', category: 'Class', relPath: 'crests/warlock.png' },
];
