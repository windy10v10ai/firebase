export const CHECK_IN_BOARD_START = new Date('2026-12-01T00:00:00.000Z');
/** 周年庆月份的大奖表与其他月份不同 */
export const ANNIVERSARY_PERIOD = '2026-12';
export const BOARD_SIZE = 28;

export type CheckInFlipType = 'season' | 'member';
export type CheckInPrizeType = 'memberDays' | 'resetVoucher' | 'season';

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

export const ANNIVERSARY_PRIZES: readonly CheckInPrize[] = [
  { at: 4, type: 'memberDays', amount: 3 },
  { at: 12, type: 'resetVoucher', amount: 1 },
  { at: 20, type: 'memberDays', amount: 1 },
  { at: 28, type: 'memberDays', amount: 3 },
];

/** 节日大奖按 UTC 月份配置；农历节日每年日期不同，需要每年更新 */
export const HOLIDAY_PRIZES: Readonly<Record<string, readonly CheckInPrize[]>> = {
  '2027-01': [{ at: 1, type: 'season', amount: 2000 }],
  '2027-02': [{ at: 6, type: 'season', amount: 2000 }],
  '2027-05': [{ at: 1, type: 'season', amount: 2000 }],
  '2027-06': [{ at: 9, type: 'season', amount: 2000 }],
  '2027-10': [{ at: 1, type: 'season', amount: 2000 }],
};

export const DAILY_PRIZES: readonly CheckInPrize[] = [
  { at: 12, type: 'memberDays', amount: 1 },
  { at: 24, type: 'resetVoucher', amount: 1 },
];

export function prizesFor(period: string): readonly CheckInPrize[] {
  if (period === ANNIVERSARY_PERIOD) {
    return ANNIVERSARY_PRIZES;
  }
  const holidayPrizes = HOLIDAY_PRIZES[period];
  if (!holidayPrizes) {
    return DAILY_PRIZES;
  }
  return [...holidayPrizes, ...DAILY_PRIZES].sort((a, b) => a.at - b.at);
}
