import { INestApplication } from '@nestjs/common';
import { getAuth } from 'firebase-admin/auth';
import { BaseFirestoreRepository } from 'fireorm';
import request from 'supertest';

import { CheckInBoard, CheckInFlip } from '../src/check-in-board/entities/check-in-board.entity';
import { Member, MemberLevel } from '../src/members/entities/members.entity';
import { PlayerService } from '../src/player/player.service';

import { createIdTokenForSteamId } from './util/util-auth';
import { get, getLocalApiKey, initTest, mockDate, post, restoreDate } from './util/util-http';
import { addPlayerProperty, createPlayer, getPlayer } from './util/util-player';

const NOW = '2026-12-04T08:00:00.000Z';
const TODAY = new Date('2026-12-04T00:00:00.000Z');

function expectStatus(response: request.Response, status: number): request.Response {
  expect(response.status).toBe(status);
  return response;
}

const day = (offset: number): Date => {
  const date = new Date(TODAY);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
};

const boardUrl = (steamId: number) => `/api/player/${steamId}/check-in-board`;
const infoUrl = (steamId: number) => `/api/player/${steamId}/info?include=member,checkInBoard`;
const propertyUrl = (steamId: number) => `/api/player/${steamId}/property`;

describe('6 周年签到板 (e2e)', () => {
  let app: INestApplication;
  let membersRepository: BaseFirestoreRepository<Member>;
  let boardRepository: BaseFirestoreRepository<CheckInBoard>;
  let playerService: PlayerService;
  let seedIndex = 0;
  let mockedTime: string | undefined;

  beforeAll(async () => {
    app = await initTest();
    membersRepository = app.get('MemberRepository');
    boardRepository = app.get('CheckInBoardRepository');
    playerService = app.get(PlayerService);

    // 模拟器签发的 token 只有一小时有效期，系统时间拨到活动期后验签必然过期，
    // 所以验签这一步临时用回真实时间，其余业务代码仍读到被拨动的时间
    const auth = getAuth();
    const verifyIdToken = auth.verifyIdToken.bind(auth);
    jest
      .spyOn(auth, 'verifyIdToken')
      .mockImplementation(async (...args: Parameters<typeof verifyIdToken>) => {
        const time = mockedTime;
        restoreDate();
        try {
          return await verifyIdToken(...args);
        } finally {
          if (time) mockDate(time);
        }
      });
  });

  afterEach(() => {
    mockedTime = undefined;
    restoreDate();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    await app.close();
  });

  async function web(
    method: 'get' | 'post' | 'put' | 'delete',
    url: string,
    tokenSteamId: number,
    time = NOW,
    body?: object,
  ) {
    const idToken = await createIdTokenForSteamId(tokenSteamId);
    mockedTime = time;
    mockDate(time);
    const req = request(app.getHttpServer())[method](url).set('Authorization', `Bearer ${idToken}`);
    return body ? req.send(body) : req;
  }

  const checkIn = (steamId: number, time = NOW) => web('post', boardUrl(steamId), steamId, time);
  const info = (steamId: number, time = NOW) => web('get', infoUrl(steamId), steamId, time);

  // 逐天签到要靠真实时间走一个月，只能直接写签到板
  async function seedBoard(steamId: number, count: number, period = '2026-12') {
    const flips: CheckInFlip[] = Array.from({ length: count }, (_, i) => ({
      day: `${period}-${String(i + 1).padStart(2, '0')}`,
      type: 'season',
      amount: 50,
    }));
    await boardRepository.create({ id: `${steamId}_${period}`, steamId, period, flips });
  }

  // 已过期或指定到期日的会员无法靠接口造出，只能直接写
  async function seedMember(steamId: number, level: MemberLevel, expireDate: Date) {
    await membersRepository.create({
      id: steamId.toString(),
      steamId,
      level,
      expireDate,
      periodStartDate: day(-60),
      lastDailyDate: day(-1),
    });
  }

  describe('签到', () => {
    it('没有玩家档案的新账号：首签成功并建档，积分与翻到的牌一致', async () => {
      const steamId = 710000001;

      const response = expectStatus(await checkIn(steamId), 201);

      const flips = response.body.checkInBoard.flips;
      expect(flips).toHaveLength(1);
      expect(flips[0].day).toBe('2026-12-04');
      expect(response.body.checkInBoard.checkedToday).toBe(true);
      const player = await getPlayer(app, steamId);
      expect(player).not.toBeNull();
      if (flips[0].type === 'season') {
        expect(player.seasonPointTotal).toBe(flips[0].amount);
        expect(player.memberPointTotal).toBe(0);
      } else {
        expect(player.memberPointTotal).toBe(flips[0].amount);
        expect(player.seasonPointTotal).toBe(0);
      }
    });

    it('同一天重复签：409，次数与积分不变；过了 UTC 0 点能再签', async () => {
      const steamId = 710000002;
      await createPlayer(app, { steamId });
      expectStatus(await checkIn(steamId), 201);
      const afterFirst = await getPlayer(app, steamId);

      expectStatus(await checkIn(steamId, '2026-12-04T23:59:59.000Z'), 409);
      const afterSecond = await getPlayer(app, steamId);
      expect(afterSecond.seasonPointTotal).toBe(afterFirst.seasonPointTotal);
      expect(afterSecond.memberPointTotal).toBe(afterFirst.memberPointTotal);

      const next = expectStatus(await checkIn(steamId, '2026-12-05T00:00:00.000Z'), 201);
      expect(next.body.checkInBoard.flips).toHaveLength(2);
    });

    it('12 月 31 日 23:59 UTC 仍可签；1 月 1 日换新月份的板，带元旦节日大奖', async () => {
      const steamId = 710000003;
      await createPlayer(app, { steamId });
      expectStatus(await checkIn(steamId, '2026-12-31T23:59:00.000Z'), 201);
      const beforePlayer = await getPlayer(app, steamId);

      const newMonth = '2027-01-01T00:00:00.000Z';
      const before = expectStatus(await info(steamId, newMonth), 200);
      expect(before.body.checkInBoard).toMatchObject({
        period: '2027-01',
        checkedToday: false,
        flips: [],
      });
      expect(before.body.checkInBoard.prizes.map((prize: { at: number }) => prize.at)).toEqual([
        1, 12, 24,
      ]);

      const response = expectStatus(await checkIn(steamId, newMonth), 201);
      expect(response.body.checkInBoard.period).toBe('2027-01');
      expect(response.body.checkInBoard.flips).toEqual([
        { day: '2027-01-01', prize: { type: 'season', amount: 2000 } },
      ]);
      const afterPlayer = await getPlayer(app, steamId);
      expect(afterPlayer.seasonPointTotal).toBe(beforePlayer.seasonPointTotal + 2000);
      expect(afterPlayer.memberPointTotal).toBe(beforePlayer.memberPointTotal);
    });

    it('1 月多一个 2000 勇士积分大奖，其他月份为常驻表', async () => {
      const steamId = 710000008;
      await createPlayer(app, { steamId });
      const daily = [
        { at: 12, type: 'memberDays', amount: 1 },
        { at: 24, type: 'resetVoucher', amount: 1 },
      ];

      const january = expectStatus(await info(steamId, '2027-01-10T08:00:00.000Z'), 200);
      expect(january.body.checkInBoard.prizes).toEqual([
        { at: 1, type: 'season', amount: 2000 },
        ...daily,
      ]);
      const february = expectStatus(await info(steamId, '2027-02-20T08:00:00.000Z'), 200);
      expect(february.body.checkInBoard.prizes).toEqual(daily);
      expect(february.body.checkInBoard.gift).toBeUndefined();
    });

    it('写入后跨过 UTC 0 点：响应仍是刚写入的签到板，不是「今天未签」', async () => {
      const steamId = 710000007;
      await createPlayer(app, { steamId });
      const create = boardRepository.create.bind(boardRepository);
      jest.spyOn(boardRepository, 'create').mockImplementation(async (item) => {
        const created = await create(item);
        mockDate('2026-12-05T00:00:01.000Z');
        return created;
      });

      try {
        const response = expectStatus(await checkIn(steamId, '2026-12-04T23:59:59.000Z'), 201);

        expect(response.body.checkInBoard.checkedToday).toBe(true);
        expect(response.body.checkInBoard.flips).toHaveLength(1);
      } finally {
        jest.mocked(boardRepository.create).mockRestore();
      }
    });

    it('开放前：403，info 不带签到板', async () => {
      const steamId = 710000004;
      await createPlayer(app, { steamId });
      const time = '2026-11-30T23:59:59.000Z';

      expectStatus(await checkIn(steamId, time), 403);

      const response = expectStatus(await info(steamId, time), 200);
      expect(response.body.checkInBoard).toBeUndefined();
    });

    it('28 格已满：409', async () => {
      const steamId = 710000005;
      await createPlayer(app, { steamId });
      await seedBoard(steamId, 28);

      expectStatus(await checkIn(steamId, '2026-12-29T08:00:00.000Z'), 409);
    });

    it('info：未签时 checkedToday 为 false，带本月大奖表', async () => {
      const steamId = 710000006;
      await createPlayer(app, { steamId });

      const response = expectStatus(await info(steamId), 200);

      expect(response.body.checkInBoard.checkedToday).toBe(false);
      expect(response.body.checkInBoard.prizes.map((prize: { at: number }) => prize.at)).toEqual([
        4, 12, 20, 28,
      ]);
    });
  });

  describe('大奖：第 4 次送会员天数', () => {
    it.each([
      ['没有会员记录', null, 0, MemberLevel.PREMIUM, 3, true],
      ['普通有效', MemberLevel.NORMAL, 10, MemberLevel.NORMAL, 13, false],
      ['普通今天到期', MemberLevel.NORMAL, 0, MemberLevel.NORMAL, 3, false],
      ['普通昨天过期', MemberLevel.NORMAL, -1, MemberLevel.PREMIUM, 3, true],
      ['高级有效', MemberLevel.PREMIUM, 10, MemberLevel.PREMIUM, 13, false],
      ['高级昨天过期', MemberLevel.PREMIUM, -1, MemberLevel.PREMIUM, 3, true],
    ])(
      '%s：等级、到期日与周期起点符合规则',
      async (_label, level, expireOffset, expectedLevel, expectedOffset, resetPeriod) => {
        const steamId = 710000100 + seedIndex++;
        await createPlayer(app, { steamId });
        await seedBoard(steamId, 3);
        if (level) {
          await seedMember(steamId, level, day(expireOffset));
        }

        const response = expectStatus(await checkIn(steamId), 201);

        const flips = response.body.checkInBoard.flips;
        expect(flips).toHaveLength(4);
        expect(flips[3]).toEqual({ day: '2026-12-04', prize: { type: 'memberDays', amount: 3 } });
        const player = await getPlayer(app, steamId);
        expect(player.seasonPointTotal).toBe(0);
        expect(player.memberPointTotal).toBe(0);
        const member = await membersRepository.findById(steamId.toString());
        expect(member.level).toBe(expectedLevel);
        expect(member.expireDate).toEqual(day(expectedOffset));
        expect(member.periodStartDate).toEqual(resetPeriod ? TODAY : day(-60));
      },
    );

    it.each([
      [20, 1],
      [28, 3],
    ])('第 %i 次送 %i 天会员', async (at, days) => {
      const steamId = 710000170 + at;
      await createPlayer(app, { steamId });
      await seedBoard(steamId, at - 1);
      await seedMember(steamId, MemberLevel.NORMAL, day(10));

      const response = expectStatus(await checkIn(steamId), 201);

      const flip = response.body.checkInBoard.flips[at - 1];
      expect(flip.prize).toEqual({ type: 'memberDays', amount: days });
      expect(flip.amount).toBeUndefined();
      expect((await getPlayer(app, steamId)).seasonPointTotal).toBe(0);
      const member = await membersRepository.findById(steamId.toString());
      expect(member.expireDate).toEqual(day(10 + days));
    });

    it('不是大奖格的签到不送会员', async () => {
      const steamId = 710000150;
      await createPlayer(app, { steamId });

      expectStatus(await checkIn(steamId), 201);

      expect(await membersRepository.findById(steamId.toString())).toBeNull();
    });
  });

  describe('大奖：第 12 次送洗点券', () => {
    it('只发 1 张洗点券、不发积分，只在本人从网站查看时可见', async () => {
      const steamId = 710000160;
      await createPlayer(app, { steamId });
      await seedBoard(steamId, 11);

      const response = expectStatus(await checkIn(steamId, '2026-12-12T08:00:00.000Z'), 201);

      expect(response.body.resetVoucher).toBe(1);
      expect(response.body.checkInBoard.flips[11]).toEqual({
        day: '2026-12-12',
        prize: { type: 'resetVoucher', amount: 1 },
      });
      const player = await getPlayer(app, steamId);
      expect(player.seasonPointTotal).toBe(0);
      expect(player.memberPointTotal).toBe(0);
    });
  });

  describe('节日礼包', () => {
    it('周年庆：预告、领取、次日不重复发，会员与积分到账', async () => {
      const steamId = 710000180;
      await createPlayer(app, { steamId });
      const gift = {
        id: 'anniversary',
        start: '2027-12-04',
        end: '2027-12-10',
        rewards: [
          { type: 'memberDays', amount: 3 },
          { type: 'season', amount: 2000 },
        ],
      };

      const preview = expectStatus(await info(steamId, '2027-11-29T00:00:00.000Z'), 200);
      expect(preview.body.checkInBoard.gift).toEqual({ ...gift, status: 'upcoming' });
      const before = expectStatus(await info(steamId, '2027-12-04T08:00:00.000Z'), 200);
      expect(before.body.checkInBoard.gift).toEqual({ ...gift, status: 'claimable' });

      const first = expectStatus(await checkIn(steamId, '2027-12-04T08:00:00.000Z'), 201);
      expect(first.body.checkInBoard.gift).toEqual({ ...gift, status: 'claimed' });
      const second = expectStatus(await checkIn(steamId, '2027-12-05T08:00:00.000Z'), 201);
      expect(second.body.checkInBoard.gift).toEqual({ ...gift, status: 'claimed' });

      const flips: CheckInFlip[] = second.body.checkInBoard.flips;
      const flipped = (type: string) =>
        flips.reduce((sum, flip) => sum + (flip.type === type ? flip.amount : 0), 0);
      const player = await getPlayer(app, steamId);
      expect(player.seasonPointTotal).toBe(2000 + flipped('season'));
      expect(player.memberPointTotal).toBe(flipped('member'));
      const member = await membersRepository.findById(steamId.toString());
      expect(member.expireDate).toEqual(new Date('2027-12-07T00:00:00.000Z'));
      const board = await boardRepository.findById(`${steamId}_2027-12`);
      expect(board.claimedGifts).toEqual(['anniversary']);
    });
  });

  describe('鉴权与可见性', () => {
    it('没有 token：401', async () => {
      await request(app.getHttpServer()).post(boardUrl(710000200)).expect(401);
    });

    it('网页登录与本地主机 key 都能签到，同一天第二次 409 不重复发奖', async () => {
      const steamId = 710000201;
      await createPlayer(app, { steamId });

      const first = expectStatus(await checkIn(steamId), 201);
      expect(first.body.checkInBoard.checkedToday).toBe(true);
      expect(first.body.checkInBoard.flips).toHaveLength(1);
      const afterFirst = await getPlayer(app, steamId);

      mockDate(NOW);
      expectStatus(await post(app, boardUrl(steamId), {}), 409);
      const afterSecond = await getPlayer(app, steamId);
      expect(afterSecond.seasonPointTotal).toBe(afterFirst.seasonPointTotal);
      expect(afterSecond.memberPointTotal).toBe(afterFirst.memberPointTotal);
      expect((await boardRepository.findById(`${steamId}_2026-12`))?.flips).toHaveLength(1);
    });

    it('代发路由能签到并带回签到板，今天已签返回 ERR:check_in_done', async () => {
      const steamId = 710000205;
      await createPlayer(app, { steamId });
      const proxy = (requestId: string) =>
        request(app.getHttpServer())
          .get('/api/proxy/player-check-in-board-post')
          .query({ requestId, steamId, apiKey: getLocalApiKey() });
      const title = (html: string) => html.match(/<title>(.*)<\/title>/)?.[1] ?? '';
      mockDate(NOW);

      const first = await proxy('cib_1');
      const separator = title(first.text).indexOf('|');
      expect(title(first.text).slice(0, separator)).toBe('cib_1');
      const body = JSON.parse(title(first.text).slice(separator + 1));
      expect(body.checkInBoard.checkedToday).toBe(true);
      expect(body.checkInBoard.flips).toHaveLength(1);

      mockDate(NOW);
      expect(title((await proxy('cib_2')).text)).toBe('cib_2|ERR:check_in_done');
    });

    it('代发路由最坏情况（签满 28 格加高级会员）：标题不超 4096 字符', async () => {
      const steamId = 710000207;
      await createPlayer(app, { steamId, seasonPointTotal: 99999999, memberPointTotal: 99999999 });
      await playerService.addResetVoucher(steamId, 9);
      await seedMember(steamId, MemberLevel.PREMIUM, day(300));
      const flips: CheckInFlip[] = Array.from({ length: 27 }, (_, i) => {
        const at = i + 1;
        const prize =
          at === 12
            ? { type: 'resetVoucher' as const, amount: 1 }
            : [4, 20].includes(at)
              ? { type: 'memberDays' as const, amount: 3 }
              : undefined;
        return {
          day: `2026-12-${String(at).padStart(2, '0')}`,
          ...(prize ? { prize } : { type: 'member' as const, amount: 100 }),
        };
      });
      await boardRepository.create({ id: `${steamId}_2026-12`, steamId, period: '2026-12', flips });
      mockDate('2026-12-28T08:00:00.000Z');

      const res = await request(app.getHttpServer())
        .get('/api/proxy/player-check-in-board-post')
        .query({ requestId: 'p_1234567890_12345', steamId, apiKey: getLocalApiKey() });

      const titleLength = (res.text.match(/<title>(.*)<\/title>/)?.[1] ?? '').length;
      // eslint-disable-next-line no-console
      console.log(`worst-case proxy title length: ${titleLength}`);
      expect(res.text).not.toContain('ERR:');
      expect(JSON.parse(res.text.match(/\|(.*)<\/title>/)![1]).checkInBoard.flips).toHaveLength(28);
      expect(titleLength).toBeLessThan(4096);
    });

    it('代发路由：未开放 ERR:check_in_closed，签满 ERR:check_in_full', async () => {
      const steamId = 710000206;
      await createPlayer(app, { steamId });
      const proxy = () =>
        request(app.getHttpServer())
          .get('/api/proxy/player-check-in-board-post')
          .query({ requestId: 'cib_3', steamId, apiKey: getLocalApiKey() });

      mockDate('2026-11-30T23:59:59.000Z');
      expect((await proxy()).text).toContain('ERR:check_in_closed');

      await seedBoard(steamId, 28);
      mockDate('2026-12-29T08:00:00.000Z');
      expect((await proxy()).text).toContain('ERR:check_in_full');
    });

    it('A 替 B 签到：被拒绝', async () => {
      const steamIdB = 710000203;
      await createPlayer(app, { steamId: steamIdB });
      const idToken = await createIdTokenForSteamId(710000202);
      mockedTime = NOW;
      mockDate(NOW);

      const response = await request(app.getHttpServer())
        .post(boardUrl(steamIdB))
        .set('Authorization', `Bearer ${idToken}`);

      expectStatus(response, 403);
      expect(await boardRepository.findById(`${steamIdB}_2026-12`)).toBeNull();
    });

    it('访客拿不到签到板与洗点券，本地主机 key 能读到', async () => {
      const steamId = 710000204;
      await createPlayer(app, { steamId });
      await playerService.addResetVoucher(steamId, 1);
      mockDate(NOW);
      const url = infoUrl(steamId);

      const self = expectStatus(await info(steamId), 200);
      expect(self.body.checkInBoard).toBeDefined();
      expect(self.body.resetVoucher).toBe(1);

      mockDate(NOW);
      const visitor = expectStatus(await request(app.getHttpServer()).get(url), 200);
      expect(visitor.body.checkInBoard).toBeUndefined();
      expect(visitor.body.resetVoucher).toBeUndefined();

      mockDate(NOW);
      const game = expectStatus(
        await get(app, url.replace('?include=member,checkInBoard', '')),
        200,
      );
      expect(game.body.checkInBoard).toBeUndefined();
      expect(game.body.resetVoucher).toBeUndefined();
      const gameWithInclude = expectStatus(await get(app, url), 200);
      expect(gameWithInclude.body.checkInBoard.checkedToday).toBe(false);
      expect(gameWithInclude.body.resetVoucher).toBe(1);

      mockDate(NOW);
      const proxied = await request(app.getHttpServer())
        .get('/api/proxy/player-info')
        .query({ requestId: 'cib_4', steamId, include: 'checkInBoard', apiKey: getLocalApiKey() });
      expect(proxied.text).toContain('"checkInBoard"');
    });
  });

  describe('洗点券', () => {
    const resetWithVoucher = (steamId: number, time = NOW) =>
      web('delete', `${propertyUrl(steamId)}?useVoucher=true`, steamId, time);

    it('抵扣成功：只扣券，积分不动，加点清零', async () => {
      const steamId = 710000300;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await addPlayerProperty(app, steamId, 'property_cooldown_percentage', 3);
      await playerService.addResetVoucher(steamId, 1);

      const response = expectStatus(await resetWithVoucher(steamId), 200);

      expect(response.body.resetVoucher).toBe(0);
      expect(response.body.properties).toEqual([]);
      const player = await getPlayer(app, steamId);
      expect(player.usedLevel).toBe(0);
      expect(player.usedSeasonPoint ?? 0).toBe(0);
      expect(player.usedMemberPoint ?? 0).toBe(0);
    });

    it('没有券：400，不回落去扣积分，加点保留', async () => {
      const steamId = 710000301;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await addPlayerProperty(app, steamId, 'property_cooldown_percentage', 3);

      expectStatus(await resetWithVoucher(steamId), 400);

      const player = await getPlayer(app, steamId);
      expect(player.usedLevel).toBe(3);
      expect(player.usedSeasonPoint ?? 0).toBe(0);
    });

    it('没加点：400，券不扣', async () => {
      const steamId = 710000302;
      await createPlayer(app, { steamId });
      await playerService.addResetVoucher(steamId, 1);

      expectStatus(await resetWithVoucher(steamId), 400);

      expect((await getPlayer(app, steamId)).resetVoucher).toBe(1);
    });

    it('跨月后保留：1 月仍能看到并使用', async () => {
      const steamId = 710000303;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await addPlayerProperty(app, steamId, 'property_cooldown_percentage', 2);
      await playerService.addResetVoucher(steamId, 1);

      const response = expectStatus(await info(steamId, '2027-01-10T08:00:00.000Z'), 200);
      expect(response.body.resetVoucher).toBe(1);

      expectStatus(await resetWithVoucher(steamId, '2027-01-10T08:00:00.000Z'), 200);
    });

    it('useMemberPoint 与 useVoucher 都不传：400，不扣券不扣积分', async () => {
      const steamId = 710000305;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await addPlayerProperty(app, steamId, 'property_cooldown_percentage', 2);
      await playerService.addResetVoucher(steamId, 1);

      expectStatus(await web('delete', propertyUrl(steamId), steamId), 400);

      const player = await getPlayer(app, steamId);
      expect(player.usedLevel).toBe(2);
      expect(player.resetVoucher).toBe(1);
    });

    it('本人加点的响应仍带洗点券', async () => {
      const steamId = 710000306;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await playerService.addResetVoucher(steamId, 1);
      const body = { name: 'property_cooldown_percentage', level: 1 };

      const self = expectStatus(await web('put', propertyUrl(steamId), steamId, NOW, body), 200);
      expect(self.body.resetVoucher).toBe(1);
    });

    it('不带 useVoucher 的积分洗点照旧，券不动', async () => {
      const steamId = 710000304;
      await createPlayer(app, { steamId, seasonPointTotal: 100000 });
      await addPlayerProperty(app, steamId, 'property_cooldown_percentage', 2);
      await playerService.addResetVoucher(steamId, 1);

      expectStatus(
        await web('delete', `${propertyUrl(steamId)}?useMemberPoint=false`, steamId),
        200,
      );

      const player = await getPlayer(app, steamId);
      expect(player.usedSeasonPoint).toBe(2000);
      expect(player.resetVoucher).toBe(1);
    });
  });
});
