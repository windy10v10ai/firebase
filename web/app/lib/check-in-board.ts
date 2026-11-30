import type { CheckInBoard, CheckInPrize } from './player-info';

/** 与 api 的 check-in-board.config.ts 的格数一致，只用来判断「已集齐」 */
export const CHECK_IN_BOARD_SIZE = 28;

/** 当前 UTC 月份，与接口的 period 同格式 */
export function currentPeriod(now = new Date()): string {
  return now.toISOString().slice(0, 7);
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

/** 首页本周小卡显示签到板的哪一行（从 0 起），跟着今天要签或刚签的那一格 */
export function currentBoardRow(board: CheckInBoard): number {
  const count = board.flips.length;
  const focus = board.checkedToday || count >= CHECK_IN_BOARD_SIZE ? count : count + 1;
  return Math.min(Math.max(Math.ceil(focus / 7), 1), CHECK_IN_BOARD_SIZE / 7) - 1;
}
