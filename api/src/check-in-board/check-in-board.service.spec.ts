import { ConflictException, ForbiddenException } from '@nestjs/common';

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
  const seed = (count: number, lastDay: string) => {
    const flips = Array.from({ length: count - 1 }, (_, i) =>
      flipOf(`2026-12-${String(i + 1).padStart(2, '0')}`),
    );
    flips.push(flipOf(lastDay));
    stored = { id: '1_2026-12', steamId: 1, period: '2026-12', flips };
  };

  beforeEach(() => {
    stored = null;
    repository = {
      findById: jest.fn(async () => stored),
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

  it('结束后：403，看不到签到板', async () => {
    const end = new Date('2027-01-01T00:00:00Z');
    await expect(service.checkIn(1, end)).rejects.toThrow(ForbiddenException);
    expect(repository.create).not.toHaveBeenCalled();
    await expect(service.getBoard(1, end)).resolves.toBeUndefined();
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
});
