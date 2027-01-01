import type { CheckInBoard, CheckInGift, CheckInPrize } from './player-info';

/** 与 api 的 check-in-board.config.ts 的格数一致，只用来判断「已集齐」 */
export const CHECK_IN_BOARD_SIZE = 28;

/** 周年庆月份，与 api 的 ANNIVERSARY_PERIOD 一致：这个月的签到板用周年庆头图与文案，其他月份用普通版 */
export const ANNIVERSARY_PERIOD = '2026-12';

/** 当前 UTC 月份，与接口的 period 同格式 */
export function currentPeriod(now = new Date()): string {
  return now.toISOString().slice(0, 7);
}

/** 签到弹层头图按月份选，空类名表示沿用周年庆头图，12 月也用它 */
export function checkInHeroClass(period: string): string {
  switch (period.slice(5, 7)) {
    case '01':
      return 'check-in-hero-winter';
    case '02':
      return 'check-in-hero-spring-festival';
    case '03':
      return 'check-in-hero-spring';
    case '07':
    case '08':
      return 'check-in-hero-summer';
    case '09':
    case '10':
      return 'check-in-hero-autumn';
    case '12':
      return '';
    default:
      return 'check-in-hero-daily';
  }
}

/** 新账号还没有玩家档案时的空签到板，第一次签到后由接口返回真正的签到板 */
export function emptyCheckInBoard(): CheckInBoard {
  return { period: currentPeriod(), checkedToday: false, flips: [], prizes: [] };
}

/** 下一个还没拿到的大奖，和还差几天；大奖都拿完了返回 null。 */
export function nextPrize(board: CheckInBoard): { days: number; prize: CheckInPrize } | null {
  const count = board.flips.length;
  const prize = board.prizes
    .filter((item) => item.at > count)
    .sort((a, b) => a.at - b.at)
    .at(0);
  return prize ? { days: prize.at - count, prize } : null;
}

/** 今天要签的这一格正好是大奖格时返回该大奖，今天签过或已签满返回 null */
export function todayPrize(board: CheckInBoard): CheckInPrize | null {
  const count = board.flips.length;
  if (board.checkedToday || count >= CHECK_IN_BOARD_SIZE) {
    return null;
  }
  return board.prizes.find((item) => item.at === count + 1) ?? null;
}

/**
 * 本次签到刚领到的节日礼包，没领到返回 null。
 * 签到前可以没有 gift：新账号的空签到板不带礼包信息。
 */
export function claimedGift(before: CheckInBoard, after: CheckInBoard): CheckInGift | null {
  return after.gift?.status === 'claimed' && before.gift?.status !== 'claimed' ? after.gift : null;
}
