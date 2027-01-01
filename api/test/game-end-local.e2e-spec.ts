import { INestApplication } from '@nestjs/common';
import { BaseFirestoreRepository } from 'fireorm';
import { getRepositoryToken } from 'nestjs-fireorm';
import request from 'supertest';

import { BigQueryService } from '../src/bigquery/bigquery.service';
import { LocalRateLimit } from '../src/local-host/entities/local-rate-limit.entity';

import { getTestFirestore } from './util/util-firestore';
import {
  get,
  getLauncherApiKey,
  getLocalApiKey,
  initTest,
  mockDate,
  restoreDate,
} from './util/util-http';
import { createPlayer, getPlayer, getPlayerStatsLifetime } from './util/util-player';

const gameEndLocalUrl = '/api/game/end/local';
const gameStartUrl = '/api/game/start/';
const localApiKey = getLocalApiKey();

interface GameEndLocalPlayerOptions {
  steamId: number;
  battlePoints?: number;
  heroName?: string;
  dailyTask?: { dayId: string; taskId: string; star: number; seasonPoint: number };
}

function createGameEndLocalPlayer(options: GameEndLocalPlayerOptions) {
  return {
    isDisconnected: false,
    score: 10,
    damageTaken: 1000,
    steamId: options.steamId,
    heroDamage: 5000,
    teamId: 2,
    level: 20,
    kills: 5,
    deaths: 3,
    assists: 2,
    healing: 0,
    lastHits: 50,
    towerKills: 1,
    totalGoldEarned: 10000,
    battlePoints: options.battlePoints ?? 100,
    heroName: options.heroName ?? 'npc_dota_hero_medusa',
    ...(options.dailyTask ? { dailyTask: options.dailyTask } : {}),
  };
}

const defaultGameOptions = {
  multiplierRadiant: 1,
  multiplierDire: 1,
  playerNumberRadiant: 1,
  playerNumberDire: 1,
  towerPowerPct: 100,
};

interface GameEndLocalPayloadOptions {
  matchId?: string;
  players: GameEndLocalPlayerOptions[];
}

function createGameEndLocalPayload(options: GameEndLocalPayloadOptions) {
  return {
    matchId: options.matchId ?? '9100000001',
    version: 'v4.05',
    winnerTeamId: 2,
    players: options.players.map(createGameEndLocalPlayer),
    playerCount: options.players.filter((player) => player.steamId > 0).length,
    gameTimeMsec: 900000,
    gameOptions: defaultGameOptions,
    difficulty: 5,
    steamId: 0,
  };
}

function postAsLocalHost(app: INestApplication, body: object): request.Test {
  return request(app.getHttpServer())
    .post(gameEndLocalUrl)
    .send(body)
    .set('x-api-key', localApiKey);
}

describe('POST /api/game/end/local (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await initTest();
  });

  afterEach(() => {
    restoreDate();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('启动器与本地主机结算共享账户冷却，拒绝后不重复加分或写战绩', async () => {
    const steamId = 105620031;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });

    const payload = createGameEndLocalPayload({
      matchId: '9100000032',
      players: [{ steamId, battlePoints: 200 }],
    });
    await request(app.getHttpServer())
      .post(gameEndLocalUrl)
      .set('x-api-key', getLauncherApiKey())
      .send(payload)
      .expect(201);

    await postAsLocalHost(app, { ...payload, matchId: '9100000033' }).expect(201);
    let player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);
    expect(player.matchCount).toBe(21);
    expect((await getPlayerStatsLifetime(app, steamId))?.kills).toBe(5);

    mockDate('2026-08-16T01:05:00.000Z');
    await postAsLocalHost(app, { ...payload, matchId: '9100000034' }).expect(201);
    const proxyResult = await request(app.getHttpServer())
      .get('/api/proxy/game-end-local-post')
      .query({
        requestId: 'audit_cooldown',
        body: Buffer.from(JSON.stringify({ ...payload, matchId: '9100000036' })).toString(
          'base64url',
        ),
      })
      .set('x-api-key', localApiKey)
      .expect(200);
    expect(proxyResult.text).toContain('"recorded":false');
    await request(app.getHttpServer())
      .post(gameEndLocalUrl)
      .set('x-api-key', getLauncherApiKey())
      .send({ ...payload, matchId: '9100000035' })
      .expect(201);
    player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(400);
    expect(player.matchCount).toBe(22);
    expect((await getPlayerStatsLifetime(app, steamId))?.kills).toBe(10);
  }, 60000);

  it('合法本地单人结算：累加积分与战绩，不动行为分', async () => {
    const steamId = 105620001;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20, conductPoint: 95 });

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000001',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );

    expect(result.status).toBe(201);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);
    expect(player.matchCount).toBe(21);
    expect(player.winCount).toBe(1);
    expect(player.conductPoint).toBe(95);

    const statsLifetime = await getPlayerStatsLifetime(app, steamId);
    expect(statsLifetime?.kills).toBe(5);
  });

  it('英雄名不在英雄表里：返回 400，积分、战绩与冷却都不写', async () => {
    const steamId = 105620030;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });

    const rejected = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000030',
        players: [{ steamId, battlePoints: 200, heroName: 'npc_dota_hero_zeus' }],
      }),
    );

    expect(rejected.status).toBe(400);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(0);
    expect(player.matchCount).toBe(20);
    expect(await getPlayerStatsLifetime(app, steamId)).toBeFalsy();

    const accepted = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000031',
        players: [{ steamId, battlePoints: 200, heroName: 'npc_dota_hero_zuus' }],
      }),
    );
    expect(accepted.status).toBe(201);
    expect((await getPlayer(app, steamId)).seasonPointTotal).toBe(200);
  });

  it('旧版游戏不带 playerCount：照常结算', async () => {
    const steamId = 105620021;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });
    const { playerCount: _playerCount, ...payload } = createGameEndLocalPayload({
      matchId: '9100000021',
      players: [{ steamId, battlePoints: 200 }],
    });

    const result = await postAsLocalHost(app, payload);

    expect(result.status).toBe(201);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);
    expect(player.matchCount).toBe(21);
  });

  it('玩家不存在：拒绝，不自动建号', async () => {
    const steamId = 105620003;
    mockDate('2026-08-16T01:00:00.000Z');

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000003',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );

    expect(result.status).toBe(201);
    const player = await getPlayer(app, steamId);
    expect(player).toBeFalsy();
  });

  it('刚建号的新玩家：第一局就能结算', async () => {
    const steamId = 105620004;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId });

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000004',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );

    expect(result.status).toBe(201);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);
    expect(player.matchCount).toBe(1);
  });

  it('5 分钟内重复结算（不同 matchId）拒绝；满 5 分钟后再次结算成功', async () => {
    const steamId = 105620005;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });

    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000005',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );
    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000006',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );
    let player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);

    mockDate('2026-08-16T01:05:00.000Z');
    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000007',
        players: [{ steamId, battlePoints: 200 }],
      }),
    );
    player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(400);
  });

  it('同一 matchId 重试：直接判定失败，不重复加分', async () => {
    const steamId = 105620006;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });
    const payload = createGameEndLocalPayload({
      matchId: '9100000008',
      players: [{ steamId, battlePoints: 200 }],
    });

    await postAsLocalHost(app, payload);
    await postAsLocalHost(app, payload);

    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(200);
  });

  it('多人比赛中只要有一人未通过检查，整场比赛都不结算、不记录每日任务', async () => {
    const okSteamId = 105620012;
    const badSteamId = 105620013; // 没有建号，会拖累整场比赛
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId: okSteamId, matchCount: 20 });

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000016',
        players: [
          { steamId: okSteamId, battlePoints: 200 },
          { steamId: badSteamId, battlePoints: 200 },
        ],
      }),
    );

    expect(result.status).toBe(201);
    // 即使 okSteamId 本身满足所有条件，也因为同一请求里 badSteamId 未通过而不结算。
    const okPlayer = await getPlayer(app, okSteamId);
    expect(okPlayer.seasonPointTotal).toBe(0);
  });

  it('所有入口共享每日额度：剩余额度部分发放，用尽后仍记录战绩，次日重置', async () => {
    const steamId = 105620007;
    const firstMatchTime = new Date('2026-08-16T01:00:00.000Z').getTime();
    const matchIntervalMs = 5 * 60 * 1000;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });

    const started = await get(app, gameStartUrl, { steamIds: [steamId], matchId: 9100000099 });
    const snapshot = started.body.dailyTasks.find(
      (task: { steamId: number }) => task.steamId === steamId,
    );
    const candidate = snapshot.candidates[0];

    for (let i = 0; i < 10; i++) {
      mockDate(new Date(firstMatchTime + i * matchIntervalMs).toISOString());
      const payload = createGameEndLocalPayload({
        matchId: `${9100000100 + i}`,
        players: [{ steamId, battlePoints: i === 9 ? 450 : 500 }],
      });
      if (i % 2 === 0) {
        await postAsLocalHost(app, payload).expect(201);
      } else {
        await request(app.getHttpServer())
          .post(gameEndLocalUrl)
          .set('x-api-key', getLauncherApiKey())
          .send(payload)
          .expect(201);
      }
    }
    let player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(4950);

    mockDate(new Date(firstMatchTime + 10 * matchIntervalMs).toISOString());
    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000110',
        players: [{ steamId, battlePoints: 500 }],
      }),
    );

    player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(5000);
    expect(player.matchCount).toBe(31);

    mockDate(new Date(firstMatchTime + 11 * matchIntervalMs).toISOString());
    await request(app.getHttpServer())
      .get('/api/proxy/game-end-local-post')
      .query({
        requestId: 'audit_daily_cap',
        body: Buffer.from(
          JSON.stringify(
            createGameEndLocalPayload({
              matchId: '9100000111',
              players: [
                {
                  steamId,
                  battlePoints: 500,
                  dailyTask: {
                    dayId: snapshot.dayId,
                    taskId: candidate.taskId,
                    star: candidate.star,
                    seasonPoint: candidate.rewardSeasonPoint,
                  },
                },
              ],
            }),
          ),
        ).toString('base64url'),
      })
      .set('x-api-key', localApiKey)
      .expect(200);
    player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(5000);
    expect(player.matchCount).toBe(32);
    expect((await getPlayerStatsLifetime(app, steamId))?.kills).toBe(60);
    const nextStart = await get(app, gameStartUrl, { steamIds: [steamId], matchId: 9100000113 });
    const nextSnapshot = nextStart.body.dailyTasks.find(
      (task: { steamId: number }) => task.steamId === steamId,
    );
    expect(nextSnapshot.completedTasks).toEqual([
      expect.objectContaining({ taskId: candidate.taskId }),
    ]);
    expect(nextSnapshot.todaySeasonPoint).toBe(0);

    mockDate('2026-08-17T01:00:00.000Z');
    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000112',
        players: [{ steamId, battlePoints: 500 }],
      }),
    ).expect(201);
    expect((await getPlayer(app, steamId)).seasonPointTotal).toBe(5500);
  });

  it('本地结算也会记录每日任务完成状态', async () => {
    const steamId = 105620011;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });

    const startResult = await get(app, gameStartUrl, { steamIds: [steamId], matchId: 9100000014 });
    const snapshot = startResult.body.dailyTasks.find(
      (s: { steamId: number }) => s.steamId === steamId,
    );
    const candidate = snapshot.candidates[0];

    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000014',
        players: [
          {
            steamId,
            battlePoints: 100 + candidate.rewardSeasonPoint,
            dailyTask: {
              dayId: snapshot.dayId,
              taskId: candidate.taskId,
              star: candidate.star,
              seasonPoint: candidate.rewardSeasonPoint,
            },
          },
        ],
      }),
    );

    const nextStart = await get(app, gameStartUrl, { steamIds: [steamId], matchId: 9100000015 });
    const nextSnapshot = nextStart.body.dailyTasks.find(
      (s: { steamId: number }) => s.steamId === steamId,
    );
    expect(nextSnapshot.completedTasks).toHaveLength(1);
    expect(nextSnapshot.completedTasks[0].taskId).toBe(candidate.taskId);
  });

  it('每日任务分值超过星级奖励：返回 401，整份请求的积分、任务、统计、BigQuery 与限流都不写', async () => {
    const validSteamId = 105620071;
    const invalidSteamId = 105620072;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId: validSteamId, matchCount: 20 });
    await createPlayer(app, { steamId: invalidSteamId, matchCount: 20 });
    const bigQueryService = app.get(BigQueryService);
    const recordGameEndSpy = jest.spyOn(bigQueryService, 'recordGameEnd');
    const recordGameEndAuditSpy = jest.spyOn(bigQueryService, 'recordGameEndAudit');
    const rateLimitRepository = app.get<BaseFirestoreRepository<LocalRateLimit>>(
      getRepositoryToken(LocalRateLimit),
    );

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000071',
        players: [
          {
            steamId: validSteamId,
            battlePoints: 260,
            dailyTask: {
              dayId: '20260816',
              taskId: 'general_kills',
              star: 1,
              seasonPoint: 60,
            },
          },
          {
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
    );

    expect(result.status).toBe(401);
    for (const steamId of [validSteamId, invalidSteamId]) {
      const player = await getPlayer(app, steamId);
      expect(player.seasonPointTotal).toBe(0);
      expect(player.matchCount).toBe(20);
      expect(await getPlayerStatsLifetime(app, steamId)).toBeFalsy();
      const taskDocument = await getTestFirestore()
        .collection('PlayerDailyTasks')
        .doc(steamId.toString())
        .get();
      expect(taskDocument.exists).toBe(false);
      expect(await rateLimitRepository.findById(steamId.toString())).toBeFalsy();
    }
    expect(recordGameEndSpy).not.toHaveBeenCalled();
    expect(recordGameEndAuditSpy).not.toHaveBeenCalled();
  });

  it('每日任务 ID 不在任务库：返回 401，不写任何数据', async () => {
    const steamId = 105620073;
    mockDate('2026-08-16T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });
    const bigQueryService = app.get(BigQueryService);
    const recordGameEndSpy = jest.spyOn(bigQueryService, 'recordGameEnd');
    const recordGameEndAuditSpy = jest.spyOn(bigQueryService, 'recordGameEndAudit');
    const rateLimitRepository = app.get<BaseFirestoreRepository<LocalRateLimit>>(
      getRepositoryToken(LocalRateLimit),
    );

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000073',
        players: [
          {
            steamId,
            battlePoints: 260,
            dailyTask: {
              dayId: '20260816',
              taskId: 'unknown_task',
              star: 1,
              seasonPoint: 60,
            },
          },
        ],
      }),
    );

    expect(result.status).toBe(401);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(0);
    expect(player.matchCount).toBe(20);
    expect(await getPlayerStatsLifetime(app, steamId)).toBeFalsy();
    const taskDocument = await getTestFirestore()
      .collection('PlayerDailyTasks')
      .doc(steamId.toString())
      .get();
    expect(taskDocument.exists).toBe(false);
    expect(await rateLimitRepository.findById(steamId.toString())).toBeFalsy();
    expect(recordGameEndSpy).not.toHaveBeenCalled();
    expect(recordGameEndAuditSpy).not.toHaveBeenCalled();
  });

  it('合法的每日任务上报照常结算并记录任务', async () => {
    const steamId = 105620074;
    mockDate('2026-08-16T10:00:00.000Z');
    const startResult = await get(app, gameStartUrl, { steamIds: [steamId], matchId: 9100000074 });
    const snapshot = startResult.body.dailyTasks.find(
      (s: { steamId: number }) => s.steamId === steamId,
    );
    const candidate = snapshot.candidates[0];

    const result = await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000074',
        players: [
          {
            steamId,
            battlePoints: 100 + candidate.rewardSeasonPoint,
            dailyTask: {
              dayId: snapshot.dayId,
              taskId: candidate.taskId,
              star: candidate.star,
              seasonPoint: candidate.rewardSeasonPoint,
            },
          },
        ],
      }),
    );

    expect(result.status).toBe(201);
    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(100 + candidate.rewardSeasonPoint);
    expect(player.matchCount).toBe(1);
    const taskDocument = await getTestFirestore()
      .collection('PlayerDailyTasks')
      .doc(steamId.toString())
      .get();
    expect(taskDocument.get('completedTasks')).toEqual([
      { taskId: candidate.taskId, star: candidate.star },
    ]);
    expect(taskDocument.get('todaySeasonPoint')).toBe(candidate.rewardSeasonPoint);
  });

  it('记录边缘透传的来源地址与国家', async () => {
    const steamId = 105620020;
    await createPlayer(app, { steamId, matchCount: 20 });

    await postAsLocalHost(
      app,
      createGameEndLocalPayload({
        matchId: '9100000020',
        players: [{ steamId, battlePoints: 200 }],
      }),
    )
      .set('cf-connecting-ip', '2400:4050:1234:5600:a1b2:c3d4:e5f6:7890')
      .set('cf-ipcountry', 'JP')
      .expect(201);

    const repository = app.get<BaseFirestoreRepository<LocalRateLimit>>(
      getRepositoryToken(LocalRateLimit),
    );
    const saved = await repository.findById(steamId.toString());
    expect(saved?.ipActivity).toEqual([
      expect.objectContaining({
        ip: '2400:4050:1234:5600::',
        country: 'JP',
        gameEndCount: 1,
        gameEndSeasonPoint: 200,
        usedMemberPoint: 0,
      }),
    ]);
  });
});

describe('POST /api/game/end/local 启动器来源 (e2e)', () => {
  let app: INestApplication;
  const launcherApiKey = getLauncherApiKey();

  beforeAll(async () => {
    app = await initTest();
  });

  afterEach(() => {
    restoreDate();
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  it('启动器 key 可以结算，积分照常记上，同一玩家冷却内重发不重复加分', async () => {
    const steamId = 105620061;
    mockDate('2026-08-17T01:00:00.000Z');
    await createPlayer(app, { steamId, matchCount: 20 });
    const payload = createGameEndLocalPayload({
      matchId: '9100000061',
      players: [{ steamId, battlePoints: 150 }],
    });

    await request(app.getHttpServer())
      .post(gameEndLocalUrl)
      .set('x-api-key', launcherApiKey)
      .send(payload)
      .expect(201);
    await request(app.getHttpServer())
      .post(gameEndLocalUrl)
      .set('x-api-key', launcherApiKey)
      .send({ ...payload, matchId: '9100000062' })
      .expect(201);

    const player = await getPlayer(app, steamId);
    expect(player.seasonPointTotal).toBe(150);
    expect(player.matchCount).toBe(21);
  });

  it('启动器 key 不能调本地结算以外的接口', async () => {
    const steamId = 105620062;
    await createPlayer(app, { steamId });
    await request(app.getHttpServer())
      .get(`/api/player/${steamId}/info`)
      .set('x-api-key', launcherApiKey)
      .expect(401);
    await request(app.getHttpServer())
      .get('/api/game/start')
      .query({ steamIds: `${steamId}`, matchId: 1, version: 'v4.05' })
      .set('x-api-key', launcherApiKey)
      .expect(401);
  });
});
