import { INestApplication } from '@nestjs/common';
import request from 'supertest';

import { getTestFirestore } from './util/util-firestore';
import { getLocalApiKey, initTest } from './util/util-http';
import { createPlayer, getPlayer, getPlayerStatsLifetime } from './util/util-player';

const NEW_PLAYER_STEAM_ID = 310030001;

function decodeProxyTitle(html: string): { requestId: string; data: string } {
  const match = html.match(/<title>(.*)\|(.*)<\/title>/);
  if (!match) throw new Error(`unexpected proxy html: ${html}`);
  return { requestId: match[1], data: match[2] };
}

describe('ProxyController (e2e)', () => {
  let app: INestApplication;
  const localKey = getLocalApiKey();

  beforeAll(async () => {
    app = await initTest();
  });

  afterAll(async () => {
    await app.close();
  });

  it('player-info 查无此人时按成功处理，不返回 ERR:not_found', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/proxy/player-info')
      .query({ requestId: 'p_1_1', steamId: NEW_PLAYER_STEAM_ID, apiKey: localKey });

    expect(res.status).toBe(200);
    const { data } = decodeProxyTitle(res.text);
    expect(data).not.toContain('ERR:');
    expect(JSON.parse(data)).toEqual({});
  });

  it('requestId 非法字符时返回 ERR:bad_request', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/proxy/player-info')
      .query({ requestId: 'bad|id', steamId: NEW_PLAYER_STEAM_ID, apiKey: localKey });

    expect(res.status).toBe(200);
    expect(res.text).toContain('ERR:bad_request');
  });

  describe('daily-task', () => {
    const steamId = 310030003;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

    it('daily-task 只回 history；daily-task-refresh-post 解出 body 并走原校验', async () => {
      const history = await request(app.getHttpServer())
        .get('/api/proxy/daily-task')
        .query({ requestId: 'p_3_1', steamId, apiKey: localKey });
      expect(JSON.parse(decodeProxyTitle(history.text).data)).toEqual({ steamId, history: [] });

      const dayId = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const refreshed = await request(app.getHttpServer())
        .get('/api/proxy/daily-task-refresh-post')
        .query({ requestId: 'p_3_2', body: encode({ steamId, dayId }), apiKey: localKey });
      const snapshot = JSON.parse(decodeProxyTitle(refreshed.text).data);
      expect(snapshot).toMatchObject({ steamId, dayId, refreshRemaining: 0 });
      expect(snapshot).not.toHaveProperty('history');

      const invalid = await request(app.getHttpServer())
        .get('/api/proxy/daily-task-refresh-post')
        .query({ requestId: 'p_3_3', body: encode({ steamId, dayId: 'bad' }), apiKey: localKey });
      expect(invalid.text).toContain('ERR:bad_request');
    });
  });

  describe('feedback-post', () => {
    const steamId = 310030006;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const send = (requestId: string, body: object) =>
      request(app.getHttpServer())
        .get('/api/proxy/feedback-post')
        .query({ requestId, body: encode(body), apiKey: localKey });

    it('游戏来源的反馈入库；提建议缺描述返回 ERR:bad_request', async () => {
      const base = { source: 'game', type: 'problem', topics: ['game'], steamId };
      const ok = await send('p_5_1', base);
      expect(JSON.parse(decodeProxyTitle(ok.text).data)).toEqual({});
      const saved = await getTestFirestore()
        .collection('FeedbackReports')
        .where('steamId', '==', steamId)
        .get();
      expect(saved.docs.map((doc) => doc.get('source'))).toEqual(['game']);

      const missing = await send('p_5_2', { ...base, type: 'suggestion' });
      expect(missing.text).toContain('ERR:bad_request');
    });
  });

  it('accepts hero usage through POST and proxy, and validates nested items', async () => {
    const usage = {
      customMatchId: 'e2e-hero-usage',
      version: 'test',
      difficulty: 5,
      dotaTimeMsec: 60000,
      playerCount: 1,
      playerId: 10,
      steamId: 0,
      heroName: 'npc_dota_hero_axe',
      teamId: 3,
      isWin: false,
      items: [{ itemName: 'item_blink', durationSec: 120, lateDurationSec: 30 }],
    };
    const direct = await request(app.getHttpServer())
      .post('/api/game/hero-item-usage')
      .set('x-api-key', localKey)
      .send(usage);
    expect(direct.status).toBe(201);
    expect(direct.text).toBe('OK');
    const proxy = await request(app.getHttpServer())
      .get('/api/proxy/game-hero-item-usage-post')
      .query({
        requestId: 'usage_1',
        apiKey: localKey,
        body: Buffer.from(JSON.stringify({ ...usage, items: [] })).toString('base64url'),
      });
    expect(proxy.status).toBe(200);
    expect(JSON.parse(decodeProxyTitle(proxy.text).data)).toEqual({});
    const invalid = {
      ...usage,
      items: [{ itemName: 'item_blink', durationSec: 120, lateDurationSec: -1 }],
    };
    await request(app.getHttpServer())
      .post('/api/game/hero-item-usage')
      .set('x-api-key', localKey)
      .send(invalid)
      .expect(400);
    const invalidProxy = await request(app.getHttpServer())
      .get('/api/proxy/game-hero-item-usage-post')
      .query({
        requestId: 'usage_2',
        apiKey: localKey,
        body: Buffer.from(JSON.stringify(invalid)).toString('base64url'),
      });
    expect(invalidProxy.text).toContain('ERR:bad_request');
  });

  it('accepts lottery rounds through POST and proxy, and validates rounds', async () => {
    const lottery = {
      customMatchId: 'e2e-lottery-rounds',
      version: 'test',
      difficulty: 5,
      playerCount: 1,
      dotaTimeMsec: 60000,
      steamId: 123,
      heroName: 'npc_dota_hero_axe',
      teamId: 2,
      isWin: true,
      rounds: [
        {
          lotteryType: 'item',
          dotaTimeSec: 300,
          pool: 'treasured',
          candidates: [{ name: 'item_blink', level: 3 }],
          picked: 'item_blink',
        },
        {
          lotteryType: 'item',
          dotaTimeSec: 600,
          pool: 'default',
          candidates: [{ name: 'item_blink', level: 3 }],
        },
      ],
    };
    const direct = await request(app.getHttpServer())
      .post('/api/game/lottery-rounds')
      .set('x-api-key', localKey)
      .send(lottery);
    expect(direct.status).toBe(201);
    expect(direct.text).toBe('OK');
    const proxy = await request(app.getHttpServer())
      .get('/api/proxy/game-lottery-rounds-post')
      .query({
        requestId: 'lottery_1',
        apiKey: localKey,
        body: Buffer.from(JSON.stringify(lottery)).toString('base64url'),
      });
    expect(proxy.status).toBe(200);
    expect(JSON.parse(decodeProxyTitle(proxy.text).data)).toEqual({});
    const invalid = { ...lottery, rounds: [] };
    await request(app.getHttpServer())
      .post('/api/game/lottery-rounds')
      .set('x-api-key', localKey)
      .send({ ...lottery, rounds: [{ ...lottery.rounds[0], lotteryType: 'unknown' }] })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/game/lottery-rounds')
      .set('x-api-key', localKey)
      .send(invalid)
      .expect(400);
    const invalidProxy = await request(app.getHttpServer())
      .get('/api/proxy/game-lottery-rounds-post')
      .query({
        requestId: 'lottery_2',
        apiKey: localKey,
        body: Buffer.from(JSON.stringify(invalid)).toString('base64url'),
      });
    expect(invalidProxy.text).toContain('ERR:bad_request');
  });

  describe('game-end-local-post', () => {
    const steamId = 310030002;
    const payload = {
      matchId: '9200000001',
      version: 'v4.05',
      difficulty: 5,
      winnerTeamId: 2,
      gameTimeMsec: 900000,
      playerCount: 1,
      gameOptions: {
        multiplierRadiant: 1,
        multiplierDire: 1,
        playerNumberRadiant: 1,
        playerNumberDire: 1,
        towerPowerPct: 100,
      },
      players: [
        {
          heroName: 'npc_dota_hero_medusa',
          steamId,
          teamId: 2,
          isDisconnected: false,
          level: 20,
          totalGoldEarned: 10000,
          kills: 5,
          deaths: 3,
          assists: 2,
          score: 10,
          battlePoints: 200,
          lastHits: 50,
          heroDamage: 5000,
          damageTaken: 1000,
          healing: 0,
          towerKills: 1,
        },
      ],
    };
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');

    it('单玩家结算：积分与生涯统计入账，标题里带 recorded', async () => {
      await createPlayer(app, { steamId, matchCount: 20 });

      const res = await request(app.getHttpServer())
        .get('/api/proxy/game-end-local-post')
        .query({ requestId: 'p_2_1', body: encode(payload), apiKey: localKey });

      expect(res.status).toBe(200);
      const { requestId, data } = decodeProxyTitle(res.text);
      expect(requestId).toBe('p_2_1');
      expect(JSON.parse(data)).toEqual({ recorded: true });
      const player = await getPlayer(app, steamId);
      expect(player.seasonPointTotal).toBe(200);
      expect((await getPlayerStatsLifetime(app, steamId))?.kills).toBe(5);
    });

    it('报文里不是恰好一个玩家时返回 ERR:bad_request', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/proxy/game-end-local-post')
        .query({
          requestId: 'p_2_2',
          body: encode({ ...payload, players: [...payload.players, ...payload.players] }),
          apiKey: localKey,
        });

      expect(res.status).toBe(200);
      expect(res.text).toContain('ERR:bad_request');
    });

    it('每日任务分值超额时代发返回 ERR:unauthorized，不写任何数据', async () => {
      const invalidSteamId = 310030007;
      await createPlayer(app, { steamId: invalidSteamId, matchCount: 20 });
      const res = await request(app.getHttpServer())
        .get('/api/proxy/game-end-local-post')
        .query({
          requestId: 'p_2_3',
          body: encode({
            ...payload,
            matchId: '9200000003',
            players: [
              {
                ...payload.players[0],
                steamId: invalidSteamId,
                battlePoints: 261,
                dailyTask: {
                  dayId: '20260816',
                  taskId: 'general_kills',
                  star: 1,
                  seasonPoint: 61,
                },
              },
            ],
          }),
          apiKey: localKey,
        });

      expect(res.status).toBe(200);
      expect(res.text).toContain('ERR:unauthorized');
      const player = await getPlayer(app, invalidSteamId);
      expect(player.seasonPointTotal).toBe(0);
      expect(player.matchCount).toBe(20);
      expect(await getPlayerStatsLifetime(app, invalidSteamId)).toBeFalsy();
      const taskDocument = await getTestFirestore()
        .collection('PlayerDailyTasks')
        .doc(invalidSteamId.toString())
        .get();
      expect(taskDocument.exists).toBe(false);
    });
  });

  describe('玩家写入', () => {
    const steamId = 310030004;
    const targetSteamId = 310030005;
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const send = (path: string, query: object) =>
      request(app.getHttpServer())
        .get(`/api/proxy/${path}`)
        .query({ ...query, apiKey: localKey });

    beforeAll(async () => {
      await createPlayer(app, { steamId, memberPointTotal: 5000 });
      await createPlayer(app, { steamId: targetSteamId, conductPoint: 100 });
    });

    it('player-setting-put 按 query 里的 steamId 写入并回传设置', async () => {
      const res = await send('player-setting-put', {
        requestId: 'p_4_1',
        steamId,
        body: encode({
          isRememberAbilityKey: true,
          activeAbilityKey: 'F',
          activeAbilityQuickCast: true,
        }),
      });

      expect(JSON.parse(decodeProxyTitle(res.text).data)).toMatchObject({
        id: String(steamId),
        activeAbilityKey: 'F',
        activeAbilityQuickCast: true,
      });
    });

    it('player-game-preset-put 写入按地图的预设', async () => {
      const res = await send('player-game-preset-put', {
        requestId: 'p_4_2',
        steamId,
        body: encode({ map: 'dota', remember: true, difficulty: 3 }),
      });

      expect(JSON.parse(decodeProxyTitle(res.text).data).gamePresetDota).toEqual({ difficulty: 3 });
    });

    it('player-member-points-use-post 扣分，且和原路由一样受本地限额约束', async () => {
      const used = await send('player-member-points-use-post', {
        requestId: 'p_4_3',
        body: encode({ steamId, memberPoint: 10, reason: 'lottery' }),
      });
      const player = JSON.parse(decodeProxyTitle(used.text).data);
      expect(player.useableMemberPoint).toBe(player.memberPointTotal - 10);

      const overCap = await send('player-member-points-use-post', {
        requestId: 'p_4_4',
        body: encode({ steamId, memberPoint: 51, reason: 'lottery' }),
      });
      expect(overCap.text).toContain('ERR:bad_request');
    });

    it('player-conduct-post 给目标加行为分', async () => {
      const res = await send('player-conduct-post', {
        requestId: 'p_4_5',
        body: encode({ fromSteamId: steamId, toSteamId: targetSteamId, type: 'commend' }),
      });

      expect(JSON.parse(decodeProxyTitle(res.text).data)).toMatchObject({
        id: String(targetSteamId),
        conductPoint: 102,
      });
    });
  });
});
