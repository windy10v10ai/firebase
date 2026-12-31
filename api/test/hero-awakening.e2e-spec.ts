import { INestApplication } from '@nestjs/common';

import { AWAKEN_HERO_NAMES } from '../src/player-hero-awakening/data/awaken-heroes';

import { initTest, webPut } from './util/util-http';
import { awakenHero, createPlayer, ensureRandomHeroAwakeningCandidates } from './util/util-player';

describe('HeroAwakeningController (e2e)', () => {
  const playerUrl = '/api/player';
  let app: INestApplication;

  beforeAll(async () => {
    app = await initTest();
  });

  afterAll(async () => {
    await app.close();
  });

  describe(`${playerUrl}/:steamId/hero-awakening/random (Put)`, () => {
    it('后端抽 3 个未觉醒的英雄，重复请求结果不变', async () => {
      const testPlayer = 300500001;
      await createPlayer(app, { steamId: testPlayer, seasonPointTotal: 100000 });
      await awakenHero(app, testPlayer, AWAKEN_HERO_NAMES[0], false);

      const first = await ensureRandomHeroAwakeningCandidates(app, testPlayer);
      const second = await ensureRandomHeroAwakeningCandidates(app, testPlayer);

      expect(first.status).toEqual(200);
      const { candidates } = first.body;
      expect(new Set(candidates).size).toEqual(3);
      expect(AWAKEN_HERO_NAMES).toEqual(expect.arrayContaining(candidates));
      expect(candidates).not.toContain(AWAKEN_HERO_NAMES[0]);
      expect(second.body).toEqual(first.body);
    });

    it('并发的首次请求返回同一份已保存的候选', async () => {
      const testPlayer = 300500003;
      await createPlayer(app, { steamId: testPlayer, seasonPointTotal: 100000 });

      const responses = await Promise.all(
        Array.from({ length: 5 }, () => ensureRandomHeroAwakeningCandidates(app, testPlayer)),
      );
      const saved = await ensureRandomHeroAwakeningCandidates(app, testPlayer);

      for (const response of responses) {
        expect(response.status).toEqual(200);
        expect(response.body).toEqual(saved.body);
      }
    });

    it('上传的内容被忽略', async () => {
      const testPlayer = 300500002;
      await createPlayer(app, { steamId: testPlayer, seasonPointTotal: 100000 });

      const response = await webPut(
        app,
        testPlayer,
        `${playerUrl}/${testPlayer}/hero-awakening/random`,
        {
          candidates: ['npc_dota_hero_not_a_real_hero'],
        },
      );

      expect(response.status).toEqual(200);
      expect(response.body.candidates).toHaveLength(3);
      expect(AWAKEN_HERO_NAMES).toEqual(expect.arrayContaining(response.body.candidates));
    });
  });

  describe(`${playerUrl}/:steamId/hero-awakening (Put) - 重复认领`, () => {
    it('已觉醒英雄重复认领应 no-op 成功，不二次扣分', async () => {
      const testPlayer = 300500010;
      await createPlayer(app, { steamId: testPlayer, seasonPointTotal: 100000 });
      const heroName = 'npc_dota_hero_axe';

      const first = await awakenHero(app, testPlayer, heroName, false);
      expect(first.status).toEqual(200);
      const usedSeasonPointAfterFirst = first.body.usedSeasonPoint;

      const second = await awakenHero(app, testPlayer, heroName, false);

      expect(second.status).toEqual(200);
      expect(second.body.usedSeasonPoint).toEqual(usedSeasonPointAfterFirst);
      expect(second.body.awakenedHeroes.filter((name: string) => name === heroName)).toHaveLength(
        1,
      );
    });
  });

  describe(`${playerUrl}/:steamId/hero-awakening (Put) - 随机候选集半价认领`, () => {
    async function createPlayerWithCandidates(
      steamId: number,
      points: { seasonPointTotal?: number; memberPointTotal?: number },
    ): Promise<string[]> {
      await createPlayer(app, { steamId, ...points });
      const response = await ensureRandomHeroAwakeningCandidates(app, steamId);
      return response.body.candidates;
    }

    it('命中候选集：扣赛季优惠价 4000，候选集被清空', async () => {
      const testPlayer = 300500020;
      const candidates = await createPlayerWithCandidates(testPlayer, { seasonPointTotal: 100000 });

      const response = await awakenHero(app, testPlayer, candidates[0], false);

      expect(response.status).toEqual(200);
      expect(response.body.usedSeasonPoint).toEqual(4000);
      expect(response.body.awakenedHeroes).toContain(candidates[0]);

      // 重新抽出的候选集不含刚认领的英雄，说明旧候选集已清空
      const next = await ensureRandomHeroAwakeningCandidates(app, testPlayer);
      expect(next.body.candidates).not.toContain(candidates[0]);
    });

    it('未命中候选集：维持全价 8000，候选集不受影响', async () => {
      const testPlayer = 300500021;
      const candidates = await createPlayerWithCandidates(testPlayer, { seasonPointTotal: 100000 });
      const other = AWAKEN_HERO_NAMES.find((name) => !candidates.includes(name));

      const response = await awakenHero(app, testPlayer, other, false);

      expect(response.status).toEqual(200);
      expect(response.body.usedSeasonPoint).toEqual(8000);

      const next = await ensureRandomHeroAwakeningCandidates(app, testPlayer);
      expect(next.body).toEqual({ candidates });
    });

    it('候选英雄已被并发重复认领：第二次 no-op 成功、不二次扣分', async () => {
      const testPlayer = 300500022;
      const candidates = await createPlayerWithCandidates(testPlayer, { seasonPointTotal: 100000 });

      const first = await awakenHero(app, testPlayer, candidates[0], false);
      expect(first.status).toEqual(200);
      expect(first.body.usedSeasonPoint).toEqual(4000);

      // 并发场景下第二次认领同一英雄应 no-op 成功，不二次扣分
      const response = await awakenHero(app, testPlayer, candidates[0], false);

      expect(response.status).toEqual(200);
      expect(response.body.usedSeasonPoint).toEqual(4000);
      expect(
        response.body.awakenedHeroes.filter((name: string) => name === candidates[0]),
      ).toHaveLength(1);
    });

    it('会员积分命中候选集：扣半价 2000', async () => {
      const testPlayer = 300500023;
      const candidates = await createPlayerWithCandidates(testPlayer, { memberPointTotal: 100000 });

      const response = await awakenHero(app, testPlayer, candidates[0], true);

      expect(response.status).toEqual(200);
      expect(response.body.usedMemberPoint).toEqual(2000);
    });

    it('余额不足返回 4xx', async () => {
      const testPlayer = 300500024;
      const candidates = await createPlayerWithCandidates(testPlayer, { seasonPointTotal: 1000 });

      const response = await awakenHero(app, testPlayer, candidates[0], false);

      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
    });
  });
});
