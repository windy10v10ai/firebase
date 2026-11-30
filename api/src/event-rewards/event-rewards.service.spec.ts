import { ConflictException, ForbiddenException } from '@nestjs/common';
import { BaseFirestoreRepository } from 'fireorm';

import { MembersService } from '../members/members.service';
import { PlayerService } from '../player/player.service';

import { EventReward } from './entities/event-reward.entity';
import { EventRewardsService } from './event-rewards.service';

describe('EventRewardsService event gift', () => {
  const inWindow = new Date('2026-12-15T00:00:00Z');
  let repository: jest.Mocked<BaseFirestoreRepository<EventReward>>;
  let playerService: jest.Mocked<PlayerService>;
  let membersService: jest.Mocked<MembersService>;
  let service: EventRewardsService;

  beforeEach(() => {
    repository = {
      findById: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    } as unknown as jest.Mocked<BaseFirestoreRepository<EventReward>>;
    playerService = {
      getOrNewPlayerBySteamId: jest.fn(),
      upsertAddPoint: jest.fn(),
    } as unknown as jest.Mocked<PlayerService>;
    membersService = { addGiftDays: jest.fn() } as unknown as jest.Mocked<MembersService>;
    service = new EventRewardsService(repository, playerService, membersService);
  });

  it('没有领取记录：送 7 天会员、不加积分并新建记录', async () => {
    repository.findById.mockResolvedValue(null);

    await service.claimEventGift(1, inWindow);

    expect(membersService.addGiftDays).toHaveBeenCalledWith(1, 7, { reason: 'event_reward' });
    expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    expect(repository.create).toHaveBeenCalledWith({ id: '1', steamId: 1, anniversary6: true });
  });

  it('已有其他活动记录：在原记录上标记，不丢旧字段', async () => {
    repository.findById.mockResolvedValue({ id: '2', steamId: 2, newYear2026: true });

    await service.claimEventGift(2, inWindow);

    expect(membersService.addGiftDays).toHaveBeenCalledTimes(1);
    expect(repository.update).toHaveBeenCalledWith({
      id: '2',
      steamId: 2,
      newYear2026: true,
      anniversary6: true,
    });
  });

  it('已领过：拒绝且不送会员', async () => {
    repository.findById.mockResolvedValue({ id: '3', steamId: 3, anniversary6: true });

    await expect(service.claimEventGift(3, inWindow)).rejects.toThrow(ConflictException);
    expect(membersService.addGiftDays).not.toHaveBeenCalled();
  });

  it.each([
    ['开始前', '2026-11-30T23:59:59Z'],
    ['结束后', '2027-01-01T00:00:00Z'],
  ])('%s：拒绝领取，状态不返回', async (_label, time) => {
    const now = new Date(time);

    await expect(service.claimEventGift(4, now)).rejects.toThrow(ForbiddenException);
    await expect(service.getEventGift(4, now)).resolves.toBeUndefined();
    expect(membersService.addGiftDays).not.toHaveBeenCalled();
    expect(repository.findById).not.toHaveBeenCalled();
  });

  it.each(['2026-12-01T00:00:00Z', '2026-12-31T23:59:59Z'])('%s：在领取期内', async (time) => {
    repository.findById.mockResolvedValue(null);

    await expect(service.getEventGift(6, new Date(time))).resolves.toEqual({
      claimed: false,
      memberDays: 7,
    });
  });

  it('领取期内：返回是否已领与会员天数', async () => {
    repository.findById.mockResolvedValueOnce(null);
    await expect(service.getEventGift(5, inWindow)).resolves.toEqual({
      claimed: false,
      memberDays: 7,
    });

    repository.findById.mockResolvedValueOnce({ id: '5', steamId: 5, anniversary6: true });
    await expect(service.getEventGift(5, inWindow)).resolves.toEqual({
      claimed: true,
      memberDays: 7,
    });
  });
});
