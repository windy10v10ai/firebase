import { Collection } from 'fireorm';

import { CheckInFlipType, CheckInPrizeType, HolidayGiftId } from '../check-in-board.config';

export interface CheckInFlip {
  /** UTC 日期，YYYY-MM-DD */
  day: string;
  /** 大奖格那次只发大奖、不翻积分牌，所以没有积分 */
  type?: CheckInFlipType;
  amount?: number;
  /** 这次刚好是大奖格才有，保留当月奖项，改表后历史仍可读 */
  prize?: { type: CheckInPrizeType; amount: number };
}

/** 每人每月一份，文档 id 为 `${steamId}_${period}` */
@Collection()
export class CheckInBoard {
  id!: string;
  steamId!: number;
  /** UTC 月份，YYYY-MM */
  period!: string;
  flips!: CheckInFlip[];
  /** 当月已领取的节日礼包 */
  claimedGifts?: HolidayGiftId[];
}
