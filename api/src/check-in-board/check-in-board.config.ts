export const CHECK_IN_BOARD_START = new Date('2026-12-01T00:00:00.000Z');
export const BOARD_SIZE = 28;

export type CheckInFlipType = 'season' | 'member';
export type CheckInPrizeType = 'memberDays' | 'resetVoucher';

export interface FlipCard {
  type: CheckInFlipType;
  amount: number;
  weight: number;
}

export interface CheckInPrize {
  at: number;
  type: CheckInPrizeType;
  amount: number;
}

export const FLIP_POOL: readonly FlipCard[] = [
  { type: 'season', amount: 50, weight: 25 },
  { type: 'season', amount: 100, weight: 35 },
  { type: 'season', amount: 200, weight: 25 },
  { type: 'season', amount: 300, weight: 8 },
  { type: 'season', amount: 500, weight: 4 },
  { type: 'member', amount: 100, weight: 3 },
];

export const PRIZES_BY_PERIOD: Record<string, readonly CheckInPrize[]> = {
  '2026-12': [
    { at: 4, type: 'memberDays', amount: 3 },
    { at: 12, type: 'resetVoucher', amount: 1 },
    { at: 20, type: 'memberDays', amount: 1 },
    { at: 28, type: 'memberDays', amount: 3 },
  ],
};

// 次月起的大奖尚未定稿，先保持同样的格子位置
export const DEFAULT_PRIZES: readonly CheckInPrize[] = [
  { at: 4, type: 'memberDays', amount: 2 },
  { at: 12, type: 'resetVoucher', amount: 1 },
  { at: 20, type: 'memberDays', amount: 1 },
  { at: 28, type: 'memberDays', amount: 2 },
];
