import { ConflictException, ForbiddenException } from '@nestjs/common';
import { logger } from 'firebase-functions';

import {
  ANNIVERSARY_PRIZES,
  DAILY_PRIZES,
  HOLIDAY_GIFTS,
  holidayGiftEnd,
  holidayGiftOn,
  prizesFor,
} from './check-in-board.config';
import { CheckInBoardService, pickFlipCard, toDay, toPeriod } from './check-in-board.service';
import { CheckInBoard, CheckInFlip } from './entities/check-in-board.entity';

describe('pickFlipCard', () => {
  it.each([
    [0, 'season', 50],
    [0.2499, 'season', 50],
    [0.25, 'season', 100],
    [0.5999, 'season', 100],
    [0.6, 'season', 200],
    [0.8499, 'season', 200],
    [0.85, 'season', 300],
    [0.9299, 'season', 300],
    [0.93, 'season', 500],
    [0.9699, 'season', 500],
    [0.97, 'member', 100],
    [0.9999, 'member', 100],
  ])('random %s 抽到 %s %s', (random, type, amount) => {
    const card = pickFlipCard(() => random);
    expect(card.type).toBe(type);
    expect(card.amount).toBe(amount);
  });
});

describe('日期与月份', () => {
  it('按 UTC 取日期和月份，跨 0 点与跨月都切换', () => {
    expect(toDay(new Date('2026-12-31T23:59:59.999Z'))).toBe('2026-12-31');
    expect(toDay(new Date('2027-01-01T00:00:00.000Z'))).toBe('2027-01-01');
    expect(toPeriod(new Date('2026-12-31T23:59:59.999Z'))).toBe('2026-12');
    expect(toPeriod(new Date('2027-01-01T00:00:00.000Z'))).toBe('2027-01');
  });
});

describe('prizesFor', () => {
  it('2026-12 用周年庆大奖表', () => {
    expect(prizesFor('2026-12')).toBe(ANNIVERSARY_PRIZES);
    expect(prizesFor('2026-12').map((prize) => prize.at)).toEqual([4, 12, 20, 28]);
  });

  it('其他月份用常驻大奖表', () => {
    expect(prizesFor('2027-03')).toBe(DAILY_PRIZES);
    expect(prizesFor('2027-12')).toBe(DAILY_PRIZES);
    expect(DAILY_PRIZES).toEqual([
      { at: 12, type: 'memberDays', amount: 1 },
      { at: 24, type: 'resetVoucher', amount: 1 },
    ]);
  });

  it('2027-01 在常驻大奖外加第 1 次 2000 勇士积分大奖', () => {
    expect(prizesFor('2027-01')).toEqual([
      { at: 1, type: 'season', amount: 2000 },
      { at: 12, type: 'memberDays', amount: 1 },
      { at: 24, type: 'resetVoucher', amount: 1 },
    ]);
  });

  it.each(['2027-02', '2027-05', '2027-06', '2027-10'])('%s 只有常驻大奖', (period) => {
    expect(prizesFor(period)).toBe(DAILY_PRIZES);
  });
});

describe('节日礼包配置', () => {
  it('领取期都在单月内，预告期不与上一个节日的领取期重叠', () => {
    HOLIDAY_GIFTS.forEach((gift, index) => {
      expect(holidayGiftEnd(gift).slice(0, 7)).toBe(gift.start.slice(0, 7));
      expect(holidayGiftOn(gift.start)).toBe(gift);
      const previous = HOLIDAY_GIFTS[index - 1];
      if (previous) {
        const previewStart = new Date(`${gift.start}T00:00:00Z`);
        previewStart.setUTCDate(previewStart.getUTCDate() - 5);
        expect(toDay(previewStart) > holidayGiftEnd(previous)).toBe(true);
      }
    });
  });
});

describe('CheckInBoardService', () => {
  const now = new Date('2026-12-04T08:00:00Z');
  let stored: CheckInBoard | null;
  let repository: { findById: jest.Mock; create: jest.Mock; update: jest.Mock };
  let playerService: {
    getOrNewPlayerBySteamId: jest.Mock;
    upsertAddPoint: jest.Mock;
    addResetVoucher: jest.Mock;
  };
  let membersService: { addGiftDays: jest.Mock };
  let service: CheckInBoardService;

  const flipOf = (day: string): CheckInFlip => ({ day, type: 'season', amount: 50 });
  const seed = (count: number, lastDay: string, period = '2026-12') => {
    const flips = Array.from({ length: count - 1 }, (_, i) =>
      flipOf(`${period}-${String(i + 1).padStart(2, '0')}`),
    );
    flips.push(flipOf(lastDay));
    stored = { id: `1_${period}`, steamId: 1, period, flips };
  };

  beforeEach(() => {
    stored = null;
    repository = {
      findById: jest.fn(async (id: string) => (stored?.id === id ? stored : null)),
      create: jest.fn(),
      update: jest.fn(),
    };
    playerService = {
      getOrNewPlayerBySteamId: jest.fn(),
      upsertAddPoint: jest.fn(),
      addResetVoucher: jest.fn(),
    };
    membersService = { addGiftDays: jest.fn() };
    service = new CheckInBoardService(
      repository as never,
      playerService as never,
      membersService as never,
    );
  });

  it('开放前：403，不写任何东西', async () => {
    await expect(service.checkIn(1, new Date('2026-11-30T23:59:59Z'))).rejects.toThrow(
      ForbiddenException,
    );
    expect(repository.create).not.toHaveBeenCalled();
    await expect(service.getBoard(1, new Date('2026-11-30T23:59:59Z'))).resolves.toBeUndefined();
  });

  it('2027 年 1 月起仍开放：建新月份的板，12 月的板不带过来', async () => {
    seed(28, '2026-12-30');
    const first = new Date('2027-01-01T00:00:00Z');

    const board = await service.getBoard(1, first);
    expect(board).toMatchObject({ period: '2027-01', checkedToday: false, flips: [] });
    expect(board?.prizes.map((prize) => prize.at)).toEqual([1, 12, 24]);

    const result = await service.checkIn(1, first, () => 0);
    expect(result.period).toBe('2027-01');
    expect(repository.findById).toHaveBeenCalledWith('1_2027-01');
    expect(repository.create).toHaveBeenCalledWith({
      id: '1_2027-01',
      steamId: 1,
      period: '2027-01',
      flips: [{ day: '2027-01-01', prize: { type: 'season', amount: 2000 } }],
    });
    expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
      1,
      { seasonPointTotal: 2000 },
      { reason: 'check_in_board' },
    );
  });

  it('12 月 31 日 23:59 UTC 仍可签', async () => {
    const board = await service.checkIn(1, new Date('2026-12-31T23:59:00Z'), () => 0);
    expect(board.flips[0].day).toBe('2026-12-31');
  });

  it('首签：建板、发勇士积分，不是大奖格不发别的', async () => {
    const board = await service.checkIn(1, new Date('2026-12-01T00:00:00Z'), () => 0);

    expect(board).toMatchObject({ period: '2026-12', checkedToday: true });
    expect(board.flips).toHaveLength(1);
    expect(repository.create).toHaveBeenCalledWith({
      id: '1_2026-12',
      steamId: 1,
      period: '2026-12',
      flips: [{ day: '2026-12-01', type: 'season', amount: 50 }],
    });
    expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
      1,
      { seasonPointTotal: 50 },
      { reason: 'check_in_board' },
    );
    expect(membersService.addGiftDays).not.toHaveBeenCalled();
  });

  it('翻到会员积分牌：加会员积分', async () => {
    await service.checkIn(1, now, () => 0.99);

    expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
      1,
      { memberPointTotal: 100 },
      { reason: 'check_in_board' },
    );
  });

  it('第 4 次签到：只发 3 天会员，不抽积分牌，记录里只有大奖', async () => {
    seed(3, '2026-12-03');
    const random = jest.fn(() => 0);

    await service.checkIn(1, now, random);

    expect(membersService.addGiftDays).toHaveBeenCalledWith(1, 3, { reason: 'check_in_board' });
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    expect(random).not.toHaveBeenCalled();
    const flips = repository.update.mock.calls[0][0].flips as CheckInFlip[];
    expect(flips).toHaveLength(4);
    expect(flips[3]).toEqual({ day: '2026-12-04', prize: { type: 'memberDays', amount: 3 } });
  });

  it('第 12 次签到：只发洗点券，不发积分', async () => {
    seed(11, '2026-12-11');

    await service.checkIn(1, new Date('2026-12-12T08:00:00Z'), () => 0);

    expect(playerService.addResetVoucher).toHaveBeenCalledWith(1, 1);
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    expect(membersService.addGiftDays).not.toHaveBeenCalled();
  });

  it('1 月第 12 次签到：只发 1 天会员', async () => {
    seed(11, '2027-01-11', '2027-01');

    const board = await service.checkIn(1, new Date('2027-01-12T08:00:00Z'), () => 0);

    expect(membersService.addGiftDays).toHaveBeenCalledWith(1, 1, { reason: 'check_in_board' });
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    expect(playerService.addResetVoucher).not.toHaveBeenCalled();
    expect(board.flips[11]).toEqual({
      day: '2027-01-12',
      prize: { type: 'memberDays', amount: 1 },
    });
  });

  it('1 月第 24 次签到：只发 1 张洗点券', async () => {
    seed(23, '2027-01-23', '2027-01');

    await service.checkIn(1, new Date('2027-01-24T08:00:00Z'), () => 0);

    expect(playerService.addResetVoucher).toHaveBeenCalledWith(1, 1);
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    expect(membersService.addGiftDays).not.toHaveBeenCalled();
  });

  it('1 月的第 4 次签到不是大奖格，照常抽积分牌', async () => {
    seed(3, '2027-01-03', '2027-01');

    await service.checkIn(1, new Date('2027-01-04T08:00:00Z'), () => 0);

    expect(membersService.addGiftDays).not.toHaveBeenCalled();
    expect(playerService.upsertAddPoint).toHaveBeenCalled();
  });

  it('今天已签：409，不重复发奖', async () => {
    seed(2, '2026-12-04');

    await expect(service.checkIn(1, now)).rejects.toThrow(ConflictException);
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
  });

  it('28 格已满：409', async () => {
    seed(28, '2026-12-30');

    await expect(service.checkIn(1, new Date('2026-12-31T08:00:00Z'))).rejects.toThrow(
      ConflictException,
    );
  });

  it('发奖出错：签到板已写入，错误继续抛出', async () => {
    playerService.upsertAddPoint.mockRejectedValue(new Error('boom'));

    await expect(service.checkIn(1, now, () => 0)).rejects.toThrow('boom');
    expect(repository.create).toHaveBeenCalled();
  });

  it('getBoard：返回今天是否已签与本月大奖表', async () => {
    seed(2, '2026-12-04');

    const board = await service.getBoard(1, now);

    expect(board?.checkedToday).toBe(true);
    expect(board?.period).toBe('2026-12');
    expect(board?.prizes.map((prize) => prize.at)).toEqual([4, 12, 20, 28]);
    expect((await service.getBoard(1, new Date('2026-12-05T00:00:00Z')))?.checkedToday).toBe(false);
  });

  describe('节日礼包', () => {
    const at = (day: string) => new Date(`${day}T08:00:00Z`);
    const giftStatus = async (day: string) => (await service.getBoard(1, at(day)))?.gift?.status;

    it('提前 5 天预告，可跨月；领取期首尾日都可领，之后不返回', async () => {
      expect(await giftStatus('2027-04-25')).toBeUndefined();
      expect((await service.getBoard(1, at('2027-04-26')))?.gift).toEqual({
        id: 'labourDay',
        start: '2027-05-01',
        end: '2027-05-07',
        rewards: [{ type: 'season', amount: 5000 }],
        status: 'upcoming',
      });
      expect(await giftStatus('2027-04-30')).toBe('upcoming');
      expect(await giftStatus('2027-05-01')).toBe('claimable');
      expect(await giftStatus('2027-05-07')).toBe('claimable');
      const after = await service.getBoard(1, at('2027-05-08'));
      expect(after).not.toHaveProperty('gift');
    });

    it.each(['2027-05-01T00:00:00.000Z', '2027-05-07T23:59:59.999Z'])(
      '%s 签到：翻牌照常，礼包与翻牌同一次写入并到账',
      async (time) => {
        const board = await service.checkIn(1, new Date(time), () => 0);

        const flips = [{ day: time.slice(0, 10), type: 'season', amount: 50 }];
        expect(board.flips).toEqual(flips);
        expect(board.gift?.status).toBe('claimed');
        expect(repository.create).toHaveBeenCalledTimes(1);
        expect(repository.create).toHaveBeenCalledWith({
          id: '1_2027-05',
          steamId: 1,
          period: '2027-05',
          flips,
          claimedGifts: ['labourDay'],
        });
        expect(repository.update).not.toHaveBeenCalled();
        expect(playerService.upsertAddPoint.mock.calls.map((call) => call[1])).toEqual([
          { seasonPointTotal: 50 },
          { seasonPointTotal: 5000 },
        ]);
      },
    );

    it.each([
      ['2027-04-30', 'upcoming'],
      ['2027-05-08', undefined],
    ])('领取期外 %s 签到：只发翻牌，不记领取', async (day, status) => {
      const board = await service.checkIn(1, at(day), () => 0);

      expect(board.gift?.status).toBe(status);
      expect(repository.create.mock.calls[0][0]).not.toHaveProperty('claimedGifts');
      expect(playerService.upsertAddPoint).toHaveBeenCalledTimes(1);
    });

    it('领取后再签到不重复发，领取期内一直返回已领取', async () => {
      seed(1, '2027-05-01', '2027-05');
      stored!.claimedGifts = ['labourDay'];
      expect(await giftStatus('2027-05-07')).toBe('claimed');

      const board = await service.checkIn(1, at('2027-05-02'), () => 0);

      expect(board.gift?.status).toBe('claimed');
      expect(repository.update.mock.calls[0][0].claimedGifts).toEqual(['labourDay']);
      expect(playerService.upsertAddPoint).toHaveBeenCalledTimes(1);
      expect(await giftStatus('2027-05-08')).toBeUndefined();
    });

    it('没有领取记录字段的已有签到板：领取期内首次签到照常领礼包', async () => {
      seed(5, '2027-02-05', '2027-02');

      const board = await service.checkIn(1, at('2027-02-06'), () => 0);

      expect(board.flips[5]).toEqual({ day: '2027-02-06', type: 'season', amount: 50 });
      expect(board.gift).toMatchObject({ id: 'springFestival', status: 'claimed' });
      expect(repository.update.mock.calls[0][0]).toMatchObject({
        flips: expect.arrayContaining(board.flips),
        claimedGifts: ['springFestival'],
      });
      expect(playerService.upsertAddPoint).toHaveBeenLastCalledWith(
        1,
        { seasonPointTotal: 5000 },
        { reason: 'check_in_board' },
      );
    });

    it('与第 12 次大奖同一天：两份都发', async () => {
      seed(11, '2027-11-11', '2027-11');

      const board = await service.checkIn(1, at('2027-11-12'), () => 0);

      expect(board.flips[11].prize).toEqual({ type: 'memberDays', amount: 1 });
      expect(membersService.addGiftDays).toHaveBeenCalledWith(1, 1, { reason: 'check_in_board' });
      expect(playerService.upsertAddPoint.mock.calls.map((call) => call[1])).toEqual([
        { seasonPointTotal: 2000 },
      ]);
    });

    it('周年庆：3 天会员和 2000 勇士积分都到账；同月的圣诞另领一次', async () => {
      await service.checkIn(1, at('2027-12-04'), () => 0);

      expect(membersService.addGiftDays).toHaveBeenCalledWith(1, 3, { reason: 'check_in_board' });
      expect(playerService.upsertAddPoint).toHaveBeenLastCalledWith(
        1,
        { seasonPointTotal: 2000 },
        { reason: 'check_in_board' },
      );

      seed(1, '2027-12-04', '2027-12');
      stored!.claimedGifts = ['anniversary'];
      await service.checkIn(1, at('2027-12-25'), () => 0);

      expect(repository.update.mock.calls[0][0].claimedGifts).toEqual(['anniversary', 'christmas']);
      expect(playerService.upsertAddPoint).toHaveBeenLastCalledWith(
        1,
        { seasonPointTotal: 3000 },
        { reason: 'check_in_board' },
      );
    });

    it('礼包发到一半出错：领取记录已写入，日志只列没到账的部分，错误继续抛出', async () => {
      const errorLog = jest.spyOn(logger, 'error').mockImplementation();
      playerService.upsertAddPoint
        .mockResolvedValueOnce(undefined)
        .mockRejectedValueOnce(new Error('boom'));

      await expect(service.checkIn(1, at('2027-12-04'), () => 0)).rejects.toThrow('boom');

      expect(repository.create.mock.calls[0][0].claimedGifts).toEqual(['anniversary']);
      expect(membersService.addGiftDays).toHaveBeenCalledTimes(1);
      expect(errorLog).toHaveBeenCalledWith(
        '[Check In Board] grant failed, needs manual compensation',
        expect.objectContaining({
          steamId: 1,
          giftId: 'anniversary',
          ungranted: [{ day: '2027-12-04', prize: { type: 'season', amount: 2000 } }],
        }),
      );
      errorLog.mockRestore();
    });
  });
});
