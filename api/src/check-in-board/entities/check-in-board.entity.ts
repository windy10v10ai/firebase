import { Collection } from 'fireorm';

import { CheckInFlipType, CheckInPrizeType } from '../check-in-board.config';

export interface CheckInFlip {
  /** UTC 日期，YYYY-MM-DD */
  day: string;
  type: CheckInFlipType;
  amount: number;
  /** 这次刚好是大奖格才有，记下当时实际发放的内容 */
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
}
