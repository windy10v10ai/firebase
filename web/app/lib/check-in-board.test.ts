import { describe, expect, it } from 'vitest';

import { checkInHeroClass, claimedGift, nextPrize, todayPrize } from './check-in-board';

import type { CheckInBoard, CheckInGift } from './player-info';

const PRIZES = [
  { at: 4, type: 'memberDays' as const, amount: 3 },
  { at: 12, type: 'resetVoucher' as const, amount: 1 },
];

const HOLIDAY_PRIZES = [{ at: 1, type: 'season' as const, amount: 2000 }, ...PRIZES];

function boardWith(count: number): CheckInBoard {
  return {
    period: '2026-12',
    checkedToday: false,
    flips: Array.from({ length: count }, (_, i) => ({
      day: `2026-12-${String(i + 1).padStart(2, '0')}`,
      type: 'season' as const,
      amount: 50,
    })),
    prizes: PRIZES,
  };
}

describe('checkInHeroClass', () => {
  it.each([
    ['2026-01', 'check-in-hero-winter'],
    ['2026-02', 'check-in-hero-spring-festival'],
    ['2026-03', 'check-in-hero-spring'],
    ['2026-04', 'check-in-hero-daily'],
    ['2026-05', 'check-in-hero-daily'],
    ['2026-06', 'check-in-hero-daily'],
    ['2026-07', 'check-in-hero-summer'],
    ['2026-08', 'check-in-hero-summer'],
    ['2026-09', 'check-in-hero-autumn'],
    ['2026-10', 'check-in-hero-autumn'],
    ['2026-11', 'check-in-hero-daily'],
    ['2026-12', ''],
  ])('按月份选头图 %s', (period, className) => {
    expect(checkInHeroClass(period)).toBe(className);
  });
});

describe('nextPrize', () => {
  it('还没签：下一个大奖是第一格大奖', () => {
    expect(nextPrize(boardWith(0))).toEqual({ days: 4, prize: PRIZES[0] });
  });

  it('刚好签满一个大奖：看下一个', () => {
    expect(nextPrize(boardWith(4))).toEqual({ days: 8, prize: PRIZES[1] });
  });

  it('大奖都拿完了：没有下一个', () => {
    expect(nextPrize(boardWith(12))).toBeNull();
  });

  it('节日大奖是下一个大奖', () => {
    const board = { ...boardWith(0), period: '2027-01', prizes: HOLIDAY_PRIZES };
    expect(nextPrize(board)).toEqual({ days: 1, prize: HOLIDAY_PRIZES[0] });
  });
});

describe('todayPrize', () => {
  it('今天要签的是大奖格：返回该大奖', () => {
    expect(todayPrize(boardWith(3))).toEqual(PRIZES[0]);
  });

  it('今天要签的不是大奖格：null', () => {
    expect(todayPrize(boardWith(2))).toBeNull();
  });

  it('今天已签：null', () => {
    expect(todayPrize({ ...boardWith(4), checkedToday: true })).toBeNull();
  });

  it('今天要签的是节日大奖格：返回该大奖', () => {
    const board = { ...boardWith(0), period: '2027-01', prizes: HOLIDAY_PRIZES };
    expect(todayPrize(board)).toEqual(HOLIDAY_PRIZES[0]);
  });
});

describe('claimedGift', () => {
  const gift: CheckInGift = {
    id: 'springFestival',
    start: '2027-02-06',
    end: '2027-02-12',
    rewards: [{ type: 'season', amount: 5000 }],
    status: 'claimable',
  };
  const claimable = { ...boardWith(0), gift };
  const claimed = { ...boardWith(1), gift: { ...gift, status: 'claimed' as const } };

  it('本次签到领到：返回礼包', () => {
    expect(claimedGift(claimable, claimed)).toEqual(claimed.gift);
  });

  it('签到前的空签到板没有礼包信息：返回礼包', () => {
    expect(claimedGift(boardWith(0), claimed)).toEqual(claimed.gift);
  });

  it('之前已领过：null', () => {
    expect(claimedGift(claimed, claimed)).toBeNull();
  });

  it('没有节日礼包：null', () => {
    expect(claimedGift(boardWith(0), boardWith(1))).toBeNull();
  });
});
