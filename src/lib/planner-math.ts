import { GAME_CATALOG, type GameKey } from './games';

export interface TrackRequirementInput {
  copiesNeeded: number;
  currentPity: number;
  hardPity: number;
  softPity: number;
  guaranteed: boolean;
  rateUpChance: number;
  maxFails: number;
}

export interface MultiTargetInput {
  gameKey: GameKey;
  targetCharCopies: number;
  targetWeaponCopies: number;
  ownedCharCopies: number;
  ownedWeaponCopies: number;
  charCurrentPity: number;
  charGuaranteed: boolean;
  weaponCurrentPity: number;
  weaponGuaranteed: boolean;
  availablePulls?: number;
}

export interface MultiTargetResult {
  additionalCharCopies: number;
  additionalWeaponCopies: number;
  charExpectedPulls: number;
  charWorstCasePulls: number;
  weaponExpectedPulls: number;
  weaponWorstCasePulls: number;
  expectedPulls: number;
  worstCasePulls: number;
  verdict: 'safe' | 'caution' | 'shortfall';
}

/** Expected pulls to hit a 5-star given starting pity (mirrors backend forecastplan.expectedPullsForOneFiveStar). */
export function expectedPullsForOneFiveStar(
  hardPity: number,
  softPity: number,
  currentPity: number
): number {
  if (hardPity <= 0) return 0;
  const clampedPity = Math.max(0, currentPity);
  if (clampedPity >= hardPity) return 1;

  let baseRate = 0.006;
  if (hardPity <= 70) {
    baseRate = 0.015;
  } else if (hardPity <= 80) {
    baseRate = 0.008;
  }
  const softRampSpan = Math.max(1, hardPity - softPity + 1);
  const step = (1.0 - baseRate) / softRampSpan;

  let survival = 1.0;
  let expected = 0.0;
  const remainingMax = hardPity - clampedPity;
  for (let pull = 1; pull <= remainingMax; pull++) {
    const pity = clampedPity + pull;
    let prob = baseRate;
    if (pity >= hardPity) {
      prob = 1.0;
    } else if (pity >= softPity) {
      prob = Math.min(1.0, baseRate + step * (pity - softPity + 1));
    }
    expected += pull * survival * prob;
    survival *= 1.0 - prob;
  }
  return expected;
}

/** Expected and worst-case pulls for a single banner track (character or weapon). */
export function calculateTrackPulls(input: TrackRequirementInput): {
  expected: number;
  worstCase: number;
} {
  if (input.copiesNeeded <= 0 || input.hardPity <= 0) {
    return { expected: 0, worstCase: 0 };
  }
  const rateUp =
    input.rateUpChance > 0 && input.rateUpChance <= 1 ? input.rateUpChance : 0.5;
  const maxFails = rateUp >= 1.0 ? 0 : Math.max(0, input.maxFails);
  const pity = Math.min(Math.max(0, input.currentPity), input.hardPity - 1);

  const expFromCurrent = expectedPullsForOneFiveStar(input.hardPity, input.softPity, pity);
  const expFromZero = expectedPullsForOneFiveStar(input.hardPity, input.softPity, 0);
  const firstWorst = Math.max(1, input.hardPity - pity);

  let totalExp: number;
  let worstCase: number;
  if (input.guaranteed || maxFails === 0) {
    totalExp = expFromCurrent;
    worstCase = firstWorst;
  } else {
    totalExp = expFromCurrent + (1.0 - rateUp) * expFromZero;
    worstCase = firstWorst + maxFails * input.hardPity;
  }

  if (input.copiesNeeded > 1) {
    const extra = input.copiesNeeded - 1;
    if (maxFails === 0) {
      totalExp += extra * expFromZero;
      worstCase += extra * input.hardPity;
    } else {
      const avgFiveStarsPerCopy = 1.0 + (1.0 - rateUp);
      totalExp += extra * avgFiveStarsPerCopy * expFromZero;
      worstCase += extra * (1 + maxFails) * input.hardPity;
    }
  }

  return { expected: Math.round(totalExp), worstCase };
}

export function computeVerdictFromTargets(
  availablePulls: number,
  expectedPulls: number,
  worstCasePulls: number
): 'safe' | 'caution' | 'shortfall' {
  if (availablePulls >= worstCasePulls) return 'safe';
  if (expectedPulls > 0 && availablePulls >= expectedPulls) return 'caution';
  if (worstCasePulls > 0 && availablePulls >= Math.floor(worstCasePulls * 0.75)) return 'caution';
  return 'shortfall';
}

export function calculateMultiTargetPulls(input: MultiTargetInput): MultiTargetResult {
  const game = GAME_CATALOG[input.gameKey] || GAME_CATALOG.hsr;
  const addChar = Math.max(0, input.targetCharCopies - input.ownedCharCopies);
  const addWeapon = Math.max(0, input.targetWeaponCopies - input.ownedWeaponCopies);

  const charRes = calculateTrackPulls({
    copiesNeeded: addChar,
    currentPity: input.charCurrentPity,
    hardPity: game.hardPity,
    softPity: game.softPityStart,
    guaranteed: input.charGuaranteed,
    rateUpChance: game.charRateUpChance,
    maxFails: game.charMaxFails,
  });

  const weaponRes = calculateTrackPulls({
    copiesNeeded: addWeapon,
    currentPity: input.weaponCurrentPity,
    hardPity: game.weaponHardPity,
    softPity: game.weaponSoftPityStart,
    guaranteed: input.weaponGuaranteed,
    rateUpChance: game.weaponRateUpChance,
    maxFails: game.weaponMaxFails,
  });

  const expectedPulls = charRes.expected + weaponRes.expected;
  const worstCasePulls = charRes.worstCase + weaponRes.worstCase;
  const verdict = computeVerdictFromTargets(
    input.availablePulls ?? 0,
    expectedPulls,
    worstCasePulls
  );

  return {
    additionalCharCopies: addChar,
    additionalWeaponCopies: addWeapon,
    charExpectedPulls: charRes.expected,
    charWorstCasePulls: charRes.worstCase,
    weaponExpectedPulls: weaponRes.expected,
    weaponWorstCasePulls: weaponRes.worstCase,
    expectedPulls,
    worstCasePulls,
    verdict,
  };
}

export function formatCharRank(gameKey: GameKey, copies: number): string {
  if (copies <= 0) return 'Skip';
  const prefix = (GAME_CATALOG[gameKey] || GAME_CATALOG.hsr).charRankPrefix;
  return `${prefix}${copies - 1}`;
}

export function formatWeaponRank(gameKey: GameKey, copies: number): string {
  if (copies <= 0) return 'None';
  const prefix = (GAME_CATALOG[gameKey] || GAME_CATALOG.hsr).weaponRankPrefix;
  return `${prefix}${copies}`;
}

export function formatGoalCode(
  gameKey: GameKey,
  targetCharCopies: number,
  targetWeaponCopies: number
): string {
  const charPart = targetCharCopies > 0 ? formatCharRank(gameKey, targetCharCopies) : '';
  const weapPart = targetWeaponCopies > 0 ? formatWeaponRank(gameKey, targetWeaponCopies) : '';
  if (charPart && weapPart) return `${charPart}${weapPart}`;
  if (charPart) return charPart;
  if (weapPart) return `${weapPart} Only`;
  return 'No Target';
}

export interface TargetPreset {
  key: string;
  targetCharCopies: number;
  targetWeaponCopies: number;
  getLabel: (gameKey: GameKey) => string;
}

export const TARGET_PRESETS: TargetPreset[] = [
  {
    key: 'e0',
    targetCharCopies: 1,
    targetWeaponCopies: 0,
    getLabel: (gk) => formatGoalCode(gk, 1, 0),
  },
  {
    key: 'e0s1',
    targetCharCopies: 1,
    targetWeaponCopies: 1,
    getLabel: (gk) => formatGoalCode(gk, 1, 1),
  },
  {
    key: 'e1s1',
    targetCharCopies: 2,
    targetWeaponCopies: 1,
    getLabel: (gk) => formatGoalCode(gk, 2, 1),
  },
  {
    key: 'e2s1',
    targetCharCopies: 3,
    targetWeaponCopies: 1,
    getLabel: (gk) => formatGoalCode(gk, 3, 1),
  },
  {
    key: 's1only',
    targetCharCopies: 0,
    targetWeaponCopies: 1,
    getLabel: (gk) => formatGoalCode(gk, 0, 1),
  },
];
