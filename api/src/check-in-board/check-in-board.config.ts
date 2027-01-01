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

/** 按 UTC 月份附加的大奖格，已有玩家领取的月份不能删 */
export const HOLIDAY_PRIZES: Readonly<Record<string, readonly CheckInPrize[]>> = {
  '2027-01': [{ at: 1, type: 'season', amount: 2000 }],
};

export const HOLIDAY_GIFT_IDS = [
  'springFestival',
  'springBonus',
  'aprilFools',
  'labourDay',
  'dragonBoat',
  'summerBonus',
  'qixi',
  'midAutumn',
  'nationalDay',
  'autumnBonus',
  'anniversary',
  'christmas',
] as const;
export type HolidayGiftId = (typeof HOLIDAY_GIFT_IDS)[number];

export interface HolidayGiftReward {
  type: 'season' | 'memberDays';
  amount: number;
}

export interface HolidayGift {
  id: HolidayGiftId;
  /** 节日开始日，UTC 日期 */
  start: string;
  rewards: readonly HolidayGiftReward[];
}

export const HOLIDAY_GIFT_CLAIM_DAYS = 7;
export const HOLIDAY_GIFT_PREVIEW_DAYS = 5;

/**
 * 节日礼包逐年配置：春节、端午、七夕、中秋是农历节日，公历日期每年不同，每年要补下一年的整张表。
 * 领取记录跟着当月签到板，领取期不能跨月；相邻节日的预告期与领取期不能重叠。
 */
export const HOLIDAY_GIFTS: readonly HolidayGift[] = [
  { id: 'springFestival', start: '2027-02-06', rewards: [{ type: 'season', amount: 5000 }] },
  { id: 'springBonus', start: '2027-03-01', rewards: [{ type: 'season', amount: 2000 }] },
  { id: 'aprilFools', start: '2027-04-01', rewards: [{ type: 'season', amount: 1000 }] },
  { id: 'labourDay', start: '2027-05-01', rewards: [{ type: 'season', amount: 5000 }] },
  { id: 'dragonBoat', start: '2027-06-09', rewards: [{ type: 'season', amount: 2000 }] },
  { id: 'summerBonus', start: '2027-07-01', rewards: [{ type: 'season', amount: 2000 }] },
  { id: 'qixi', start: '2027-08-08', rewards: [{ type: 'season', amount: 2000 }] },
  { id: 'midAutumn', start: '2027-09-15', rewards: [{ type: 'season', amount: 2000 }] },
  { id: 'nationalDay', start: '2027-10-01', rewards: [{ type: 'season', amount: 5000 }] },
  { id: 'autumnBonus', start: '2027-11-11', rewards: [{ type: 'season', amount: 2000 }] },
  {
    id: 'anniversary',
    start: '2027-12-04',
    rewards: [
      { type: 'memberDays', amount: 3 },
      { type: 'season', amount: 2000 },
    ],
  },
  { id: 'christmas', start: '2027-12-25', rewards: [{ type: 'season', amount: 3000 }] },
];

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

function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

/** 领取期最后一天，UTC 日期 */
export function holidayGiftEnd(gift: HolidayGift): string {
  return addDays(gift.start, HOLIDAY_GIFT_CLAIM_DAYS - 1);
}

/** 当天处于预告期或领取期的节日礼包，day 为 UTC 日期 */
export function holidayGiftOn(day: string): HolidayGift | undefined {
  return HOLIDAY_GIFTS.find(
    (gift) => day >= addDays(gift.start, -HOLIDAY_GIFT_PREVIEW_DAYS) && day <= holidayGiftEnd(gift),
  );
}
