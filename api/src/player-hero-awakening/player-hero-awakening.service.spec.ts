import { BadRequestException } from '@nestjs/common';
import { FieldValue } from 'firebase-admin/firestore';

import { SERVER_TYPE } from '../util/secret/secret.service';

import { AWAKEN_HERO_NAMES } from './data/awaken-heroes';
import { PlayerHeroAwakeningService } from './player-hero-awakening.service';

describe('PlayerHeroAwakeningService', () => {
  const steamId = 123;
  const validHeroName = 'npc_dota_hero_axe';

  function createService(
    player: Record<string, number | undefined> | null,
    existingAwakenings: { heroName: string }[] = [],
  ) {
    const playerService = {
      findBySteamId: jest.fn().mockResolvedValue(player),
      upsertAddPoint: jest.fn().mockResolvedValue({}),
    };
    const playerHeroAwakeningRepository = {
      findById: jest
        .fn()
        .mockResolvedValue(
          player ? { id: steamId.toString(), steamId, awakenings: existingAwakenings } : null,
        ),
      create: jest.fn().mockImplementation((doc) => Promise.resolve(doc)),
      update: jest.fn().mockImplementation((doc) => Promise.resolve(doc)),
      runTransaction: jest.fn(<T>(work: (transaction: unknown) => Promise<T>): Promise<T> =>
        work(playerHeroAwakeningRepository),
      ),
    };
    const analyticsService = {
      playerUsePoint: jest.fn().mockResolvedValue(undefined),
    };
    const service = new PlayerHeroAwakeningService(
      playerHeroAwakeningRepository as never,
      playerService as never,
      analyticsService as never,
    );
    return { service, playerService, playerHeroAwakeningRepository, analyticsService };
  }

  function createServiceWithRandomCandidates(
    player: Record<string, number | undefined> | null,
    existingCandidates: string[],
    existingAwakenings: { heroName: string }[] = [],
  ) {
    const helpers = createService(player, existingAwakenings);
    helpers.playerHeroAwakeningRepository.findById = jest.fn().mockResolvedValue(
      player
        ? {
            id: steamId.toString(),
            steamId,
            awakenings: existingAwakenings,
            randomCandidates: { candidates: existingCandidates, createdAt: new Date() },
          }
        : null,
    );
    return helpers;
  }

  describe('awaken', () => {
    it('使用赛季可用积分觉醒：扣减 usedSeasonPoint，写入 usedSeasonPoint=8000，不写 usedMemberPoint', async () => {
      const { service, playerService, playerHeroAwakeningRepository, analyticsService } =
        createService({ seasonPointTotal: 10000, usedSeasonPoint: 0 });

      await service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB);

      expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
        steamId,
        {
          usedSeasonPoint: 8000,
        },
        { reason: 'hero_awakening' },
      );
      expect(analyticsService.playerUsePoint).toHaveBeenCalledWith(
        steamId,
        8000,
        false,
        'hero_awakening',
        SERVER_TYPE.WEB,
      );
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.awakenings).toEqual([{ heroName: validHeroName, usedSeasonPoint: 8000 }]);
    });

    it('使用会员可用积分觉醒：扣减 usedMemberPoint=4000，不写 usedSeasonPoint', async () => {
      const { service, playerService, playerHeroAwakeningRepository, analyticsService } =
        createService({ memberPointTotal: 4000, usedMemberPoint: 0 });

      await service.awaken(steamId, validHeroName, true, SERVER_TYPE.WEB);

      expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
        steamId,
        {
          usedMemberPoint: 4000,
        },
        { reason: 'hero_awakening' },
      );
      expect(analyticsService.playerUsePoint).toHaveBeenCalledWith(
        steamId,
        4000,
        true,
        'hero_awakening',
        SERVER_TYPE.WEB,
      );
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.awakenings).toEqual([{ heroName: validHeroName, usedMemberPoint: 4000 }]);
    });

    it('赛季可用积分不足应报错，不扣分不写入', async () => {
      const { service, playerService, playerHeroAwakeningRepository } = createService({
        seasonPointTotal: 10000,
        usedSeasonPoint: 2001,
      });

      await expect(service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB)).rejects.toThrow(
        BadRequestException,
      );
      expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
      expect(playerHeroAwakeningRepository.update).not.toHaveBeenCalled();
    });

    it('会员可用积分不足应报错', async () => {
      const { service, playerService } = createService({
        memberPointTotal: 4000,
        usedMemberPoint: 1,
      });

      await expect(service.awaken(steamId, validHeroName, true, SERVER_TYPE.WEB)).rejects.toThrow(
        BadRequestException,
      );
      expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    });

    it('无效英雄名应报错', async () => {
      const { service, playerService } = createService({ seasonPointTotal: 10000 });

      await expect(
        service.awaken(steamId, 'npc_dota_hero_not_a_real_hero', false, SERVER_TYPE.WEB),
      ).rejects.toThrow(BadRequestException);
      expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
    });

    it('玩家不存在应报错', async () => {
      const { service } = createService(null);

      await expect(service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('重复觉醒同一英雄应 no-op 成功，不扣分、不重复写入', async () => {
      const { service, playerService, playerHeroAwakeningRepository } = createService(
        { seasonPointTotal: 20000, usedSeasonPoint: 0 },
        [{ heroName: validHeroName }],
      );

      await expect(
        service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB),
      ).resolves.toBeUndefined();
      expect(playerService.upsertAddPoint).not.toHaveBeenCalled();
      expect(playerHeroAwakeningRepository.update).not.toHaveBeenCalled();
    });

    it('命中随机候选集 + 赛季积分：扣优惠价 4000，清空 randomCandidates', async () => {
      const candidates = [validHeroName, 'npc_dota_hero_bane', 'npc_dota_hero_lina'];
      const { service, playerService, playerHeroAwakeningRepository, analyticsService } =
        createServiceWithRandomCandidates(
          { seasonPointTotal: 10000, usedSeasonPoint: 0 },
          candidates,
        );

      await service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB);

      expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
        steamId,
        {
          usedSeasonPoint: 4000,
        },
        { reason: 'hero_awakening_random' },
      );
      expect(analyticsService.playerUsePoint).toHaveBeenCalledWith(
        steamId,
        4000,
        false,
        'hero_awakening_random',
        SERVER_TYPE.WEB,
      );
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.awakenings).toEqual([{ heroName: validHeroName, usedSeasonPoint: 4000 }]);
      expect(FieldValue.delete().isEqual(savedDoc.randomCandidates)).toBe(true);
    });

    it('命中随机候选集 + 会员积分：扣半价 2000，清空 randomCandidates', async () => {
      const candidates = [validHeroName, 'npc_dota_hero_bane', 'npc_dota_hero_lina'];
      const { service, playerService, playerHeroAwakeningRepository, analyticsService } =
        createServiceWithRandomCandidates(
          { memberPointTotal: 2000, usedMemberPoint: 0 },
          candidates,
        );

      await service.awaken(steamId, validHeroName, true, SERVER_TYPE.WEB);

      expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
        steamId,
        {
          usedMemberPoint: 2000,
        },
        { reason: 'hero_awakening_random' },
      );
      expect(analyticsService.playerUsePoint).toHaveBeenCalledWith(
        steamId,
        2000,
        true,
        'hero_awakening_random',
        SERVER_TYPE.WEB,
      );
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.awakenings).toEqual([{ heroName: validHeroName, usedMemberPoint: 2000 }]);
      expect(FieldValue.delete().isEqual(savedDoc.randomCandidates)).toBe(true);
    });

    it('未命中候选集：维持赛季全价 8000，候选集保留', async () => {
      const candidates = ['npc_dota_hero_bane', 'npc_dota_hero_lina', 'npc_dota_hero_pudge'];
      const { service, playerService, playerHeroAwakeningRepository, analyticsService } =
        createServiceWithRandomCandidates(
          { seasonPointTotal: 10000, usedSeasonPoint: 0 },
          candidates,
        );

      await service.awaken(steamId, validHeroName, false, SERVER_TYPE.WEB);

      expect(playerService.upsertAddPoint).toHaveBeenCalledWith(
        steamId,
        {
          usedSeasonPoint: 8000,
        },
        { reason: 'hero_awakening' },
      );
      expect(analyticsService.playerUsePoint).toHaveBeenCalledWith(
        steamId,
        8000,
        false,
        'hero_awakening',
        SERVER_TYPE.WEB,
      );
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.randomCandidates.candidates).toEqual(candidates);
    });
  });

  describe('resolveCost', () => {
    it.each([
      [false, false, 8000],
      [false, true, 4000],
      [true, false, 4000],
      [true, true, 2000],
    ])(
      'useMemberPoint=%s, isRandomHit=%s -> %i',
      async (useMemberPoint, isRandomHit, expectedCost) => {
        const { service } = createService({ seasonPointTotal: 0 });

        const cost = (
          service as unknown as { resolveCost: (a: boolean, b: boolean) => number }
        ).resolveCost(useMemberPoint, isRandomHit);

        expect(cost).toEqual(expectedCost);
      },
    );
  });

  describe('ensureRandomCandidates', () => {
    const awakenAllExcept = (remaining: number) =>
      AWAKEN_HERO_NAMES.slice(remaining).map((heroName) => ({ heroName }));

    it('无进行中候选集时，抽 3 个不重复的可觉醒英雄并保存', async () => {
      const { service, playerService, playerHeroAwakeningRepository } = createService({});

      const result = await service.ensureRandomCandidates(steamId);

      expect(new Set(result).size).toBe(3);
      expect(AWAKEN_HERO_NAMES).toEqual(expect.arrayContaining(result));
      const savedDoc = playerHeroAwakeningRepository.update.mock.calls[0][0];
      expect(savedDoc.randomCandidates.candidates).toEqual(result);
      expect(savedDoc.randomCandidates.createdAt).toBeInstanceOf(Date);
      expect(playerHeroAwakeningRepository.findById).toHaveBeenCalledTimes(1);
      expect(playerService.findBySteamId).toHaveBeenCalledTimes(1);
      expect(playerHeroAwakeningRepository.update).toHaveBeenCalledTimes(1);
      expect(playerHeroAwakeningRepository.create).not.toHaveBeenCalled();
    });

    it('觉醒文档不存在时一次写完', async () => {
      const { service, playerHeroAwakeningRepository } = createService({});
      playerHeroAwakeningRepository.findById.mockResolvedValue(null);

      const result = await service.ensureRandomCandidates(steamId);

      expect(playerHeroAwakeningRepository.create).toHaveBeenCalledTimes(1);
      expect(playerHeroAwakeningRepository.create.mock.calls[0][0]).toMatchObject({
        steamId,
        awakenings: [],
        randomCandidates: { candidates: result },
      });
      expect(playerHeroAwakeningRepository.update).not.toHaveBeenCalled();
    });

    it('不抽已觉醒的英雄', async () => {
      const { service } = createService({}, awakenAllExcept(3));

      const result = await service.ensureRandomCandidates(steamId);

      expect([...result].sort()).toEqual(AWAKEN_HERO_NAMES.slice(0, 3).sort());
    });

    it('剩余不足 3 个应报错，不写入', async () => {
      const { service, playerHeroAwakeningRepository } = createService({}, awakenAllExcept(2));

      await expect(service.ensureRandomCandidates(steamId)).rejects.toThrow(BadRequestException);
      expect(playerHeroAwakeningRepository.update).not.toHaveBeenCalled();
    });

    it('已有未消费候选集时，原样返回旧值，只读觉醒文档', async () => {
      const existingCandidates = ['npc_dota_hero_axe', 'npc_dota_hero_bane', 'npc_dota_hero_lina'];
      const { service, playerService, playerHeroAwakeningRepository } =
        createServiceWithRandomCandidates({}, existingCandidates);

      const result = await service.ensureRandomCandidates(steamId);

      expect(result).toEqual(existingCandidates);
      expect(playerHeroAwakeningRepository.findById).toHaveBeenCalledTimes(1);
      expect(playerService.findBySteamId).not.toHaveBeenCalled();
      expect(playerHeroAwakeningRepository.create).not.toHaveBeenCalled();
      expect(playerHeroAwakeningRepository.update).not.toHaveBeenCalled();
    });

    it('玩家不存在应报错', async () => {
      const { service } = createService(null);

      await expect(service.ensureRandomCandidates(steamId)).rejects.toThrow(BadRequestException);
    });
  });
});
