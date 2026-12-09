import type { components } from './api-types';

export type GameKey = components['schemas']['GameCatalogItem']['gameKey'];
export type BannerType = components['schemas']['PityState']['bannerType'];

export interface GameMeta {
  gameKey: GameKey;
  name: string;
  shortName: string;
  currencyName: string;
  ticketName: string;
  exchangeName: string;
  pullCost: number;
  hardPity: number;
  softPityStart: number;
  charBannerName: string;
  charRateUpChance: number;
  charMaxFails: number;
  charRankPrefix: string;
  charMaxCopies: number;
  weaponBannerName: string;
  weaponTerm: string;
  weaponHardPity: number;
  weaponSoftPityStart: number;
  weaponRateUpChance: number;
  weaponMaxFails: number;
  weaponRankPrefix: string;
  weaponMaxCopies: number;
  regions: string[];
  accentLight: string;
  accentDark: string;
}

export const GAME_CATALOG: Record<GameKey, GameMeta> = {
  wuwa: {
    gameKey: 'wuwa',
    name: 'Wuthering Waves',
    shortName: 'WuWa',
    currencyName: 'Astrite',
    ticketName: 'Radiant Tide',
    exchangeName: 'Afterglow Coral',
    pullCost: 160,
    hardPity: 80,
    softPityStart: 65,
    charBannerName: 'Featured Resonator',
    charRateUpChance: 0.5,
    charMaxFails: 1,
    charRankPrefix: 'S',
    charMaxCopies: 7,
    weaponBannerName: 'Featured Weapon',
    weaponTerm: 'Weapon',
    weaponHardPity: 80,
    weaponSoftPityStart: 65,
    weaponRateUpChance: 1.0,
    weaponMaxFails: 0,
    weaponRankPrefix: 'R',
    weaponMaxCopies: 5,
    regions: ['SEA', 'Asia', 'America', 'Europe', 'HMT'],
    accentLight: '#0369A1',
    accentDark: '#38BDF8',
  },
  hsr: {
    gameKey: 'hsr',
    name: 'Honkai: Star Rail',
    shortName: 'HSR',
    currencyName: 'Stellar Jade',
    ticketName: 'Star Rail Special Pass',
    exchangeName: 'Undying Starlight',
    pullCost: 160,
    hardPity: 90,
    softPityStart: 74,
    charBannerName: 'Character Event Warp',
    charRateUpChance: 0.5,
    charMaxFails: 1,
    charRankPrefix: 'E',
    charMaxCopies: 7,
    weaponBannerName: 'Light Cone Event Warp',
    weaponTerm: 'Light Cone',
    weaponHardPity: 80,
    weaponSoftPityStart: 65,
    weaponRateUpChance: 0.75,
    weaponMaxFails: 1,
    weaponRankPrefix: 'S',
    weaponMaxCopies: 5,
    regions: ['Asia', 'America', 'Europe', 'TW/HK/MO'],
    accentLight: '#4338CA',
    accentDark: '#818CF8',
  },
  genshin: {
    gameKey: 'genshin',
    name: 'Genshin Impact',
    shortName: 'Genshin',
    currencyName: 'Primogem',
    ticketName: 'Intertwined Fate',
    exchangeName: 'Masterless Starglitter',
    pullCost: 160,
    hardPity: 90,
    softPityStart: 74,
    charBannerName: 'Character Event Wish',
    charRateUpChance: 0.5,
    charMaxFails: 1,
    charRankPrefix: 'C',
    charMaxCopies: 7,
    weaponBannerName: 'Epitome Invocation',
    weaponTerm: 'Weapon',
    weaponHardPity: 80,
    weaponSoftPityStart: 63,
    weaponRateUpChance: 0.375,
    weaponMaxFails: 1,
    weaponRankPrefix: 'R',
    weaponMaxCopies: 5,
    regions: ['Asia', 'America', 'Europe', 'TW/HK/MO'],
    accentLight: '#0F766E',
    accentDark: '#2DD4BF',
  },
  zzz: {
    gameKey: 'zzz',
    name: 'Zenless Zone Zero',
    shortName: 'ZZZ',
    currencyName: 'Polychrome',
    ticketName: 'Encrypted Master Tape',
    exchangeName: 'Residual Signal',
    pullCost: 160,
    hardPity: 90,
    softPityStart: 74,
    charBannerName: 'Exclusive Channel',
    charRateUpChance: 0.5,
    charMaxFails: 1,
    charRankPrefix: 'M',
    charMaxCopies: 7,
    weaponBannerName: 'W-Engine Channel',
    weaponTerm: 'W-Engine',
    weaponHardPity: 80,
    weaponSoftPityStart: 65,
    weaponRateUpChance: 0.75,
    weaponMaxFails: 1,
    weaponRankPrefix: 'P',
    weaponMaxCopies: 5,
    regions: ['Asia', 'America', 'Europe', 'TW/HK/MO'],
    accentLight: '#B45309',
    accentDark: '#F59E0B',
  },
  r1999: {
    gameKey: 'r1999',
    name: 'Reverse: 1999',
    shortName: 'R1999',
    currencyName: 'Clear Drop',
    ticketName: 'Unilog',
    exchangeName: 'Album of the Lost',
    pullCost: 180,
    hardPity: 70,
    softPityStart: 60,
    charBannerName: 'Pick Up Summon',
    charRateUpChance: 0.5,
    charMaxFails: 1,
    charRankPrefix: 'P',
    charMaxCopies: 6,
    weaponBannerName: 'Psychube Resonance',
    weaponTerm: 'Psychube',
    weaponHardPity: 70,
    weaponSoftPityStart: 60,
    weaponRateUpChance: 1.0,
    weaponMaxFails: 0,
    weaponRankPrefix: 'A',
    weaponMaxCopies: 5,
    regions: ['Global', 'JP', 'KR', 'TW'],
    accentLight: '#BE123C',
    accentDark: '#FB7185',
  },
};

export const GAME_LIST: GameMeta[] = Object.values(GAME_CATALOG);

const BANNER_TYPE_LABELS: Record<string, string> = {
  featured_character: 'Featured Character',
  featured_weapon: 'Featured Weapon',
  standard: 'Standard',
};

export function formatBannerType(bannerType: string, gameKey?: GameKey): string {
  if (gameKey && GAME_CATALOG[gameKey]) {
    if (bannerType === 'featured_character') return GAME_CATALOG[gameKey].charBannerName;
    if (bannerType === 'featured_weapon') return GAME_CATALOG[gameKey].weaponBannerName;
  }
  return BANNER_TYPE_LABELS[bannerType] || bannerType.replace(/_/g, ' ');
}

export function getPityZone(
  pity: number,
  softPityStart: number,
  hardPity: number
): { label: string; tone: 'early' | 'soft' | 'late' } {
  if (pity >= Math.max(softPityStart + 8, hardPity - 5)) {
    return { label: 'Near Hard Pity', tone: 'late' };
  }
  if (pity >= softPityStart) {
    return { label: 'Soft Pity Zone', tone: 'soft' };
  }
  return { label: 'Early Pity', tone: 'early' };
}
