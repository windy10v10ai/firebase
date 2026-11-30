import { INestApplication } from '@nestjs/common';
import { getAuth } from 'firebase-admin/auth';
import { BaseFirestoreRepository } from 'fireorm';
import request from 'supertest';

import { EventReward } from '../src/event-rewards/entities/event-reward.entity';
import { Member, MemberLevel } from '../src/members/entities/members.entity';

import { createIdTokenForSteamId } from './util/util-auth';
import { initTest, mockDate, restoreDate } from './util/util-http';
import { createPlayer } from './util/util-player';

const NOW = '2026-12-15T08:00:00.000Z';
const TODAY = new Date('2026-12-15T00:00:00.000Z');

function expectStatus(response: request.Response, status: number): request.Response {
  expect(response.status).toBe(status);
  return response;
}

const day = (offset: number): Date => {
  const date = new Date(TODAY);
  date.setUTCDate(date.getUTCDate() + offset);
  return date;
};

const claimUrl = (steamId: number) => `/api/player/${steamId}/event-gift`;
const infoUrl = (steamId: number) => `/api/player/${steamId}/info?include=member,eventGift`;

describe('网站活动礼物 (e2e)', () => {
  let app: INestApplication;
  let membersRepository: BaseFirestoreRepository<Member>;
  let eventRewardRepository: BaseFirestoreRepository<EventReward>;
  let seedIndex = 0;
  let mockedTime: string | undefined;

  beforeAll(async () => {
    app = await initTest();
    membersRepository = app.get('MemberRepository');
    eventRewardRepository = app.get('EventRewardRepository');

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

  async function claim(steamId: number, time = NOW) {
    const idToken = await createIdTokenForSteamId(steamId);
    mockedTime = time;
    mockDate(time);
    return request(app.getHttpServer())
      .post(claimUrl(steamId))
      .set('Authorization', `Bearer ${idToken}`);
  }

  async function info(steamId: number, time = NOW) {
    const idToken = await createIdTokenForSteamId(steamId);
    mockedTime = time;
    mockDate(time);
    return request(app.getHttpServer())
      .get(infoUrl(steamId))
      .set('Authorization', `Bearer ${idToken}`);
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

  async function storedMember(steamId: number) {
    return membersRepository.findById(steamId.toString());
  }

  describe('会员状态', () => {
    it('没有会员记录：从今天起 7 天高级会员，周期起点是今天', async () => {
      const steamId = 700000001;
      await createPlayer(app, { steamId });

      const response = await expectStatus(await claim(steamId), 201);

      expect(response.body.member.level).toBe(MemberLevel.PREMIUM);
      expect(response.body.member.expireDateString).toBe('2026-12-22');
      expect(response.body.eventGift).toEqual({ claimed: true, memberDays: 7 });
      const member = await storedMember(steamId);
      expect(member.periodStartDate).toEqual(TODAY);
    });

    it('连玩家记录都没有的新账号：同样领取成功', async () => {
      const steamId = 700000002;

      const response = await expectStatus(await claim(steamId), 201);

      expect(response.body.member.level).toBe(MemberLevel.PREMIUM);
      expect(response.body.member.expireDateString).toBe('2026-12-22');
      expect((await storedMember(steamId)).periodStartDate).toEqual(TODAY);
    });

    it.each([
      ['普通有效', MemberLevel.NORMAL, 10, MemberLevel.NORMAL, 17, false],
      ['普通今天到期', MemberLevel.NORMAL, 0, MemberLevel.NORMAL, 7, false],
      ['普通昨天过期', MemberLevel.NORMAL, -1, MemberLevel.PREMIUM, 7, true],
      ['普通过期一年', MemberLevel.NORMAL, -365, MemberLevel.PREMIUM, 7, true],
      ['高级有效', MemberLevel.PREMIUM, 10, MemberLevel.PREMIUM, 17, false],
      ['高级今天到期', MemberLevel.PREMIUM, 0, MemberLevel.PREMIUM, 7, false],
      ['高级昨天过期', MemberLevel.PREMIUM, -1, MemberLevel.PREMIUM, 7, true],
      ['高级过期一年', MemberLevel.PREMIUM, -365, MemberLevel.PREMIUM, 7, true],
    ])(
      '%s：等级、到期日与周期起点符合规则',
      async (_label, level, expireOffset, expectedLevel, expectedOffset, resetPeriod) => {
        const steamId = 700000010 + seedIndex++;
        await createPlayer(app, { steamId });
        await seedMember(steamId, level, day(expireOffset));

        const response = await expectStatus(await claim(steamId), 201);

        expect(response.body.member.level).toBe(expectedLevel);
        const member = await storedMember(steamId);
        expect(member.level).toBe(expectedLevel);
        expect(member.expireDate).toEqual(day(expectedOffset));
        expect(member.periodStartDate).toEqual(resetPeriod ? TODAY : day(-60));
      },
    );

    it('会员记录里的其他字段原样保留', async () => {
      const steamId = 700000030;
      await createPlayer(app, { steamId });
      await seedMember(steamId, MemberLevel.NORMAL, day(10));

      await expectStatus(await claim(steamId), 201);

      const member = await storedMember(steamId);
      expect(member.lastDailyDate).toEqual(day(-1));
    });
  });

  describe('积分与等级', () => {
    it('领取前后会员积分、勇士积分与两种等级都不变', async () => {
      const steamId = 700000040;
      await createPlayer(app, {
        steamId,
        seasonPointTotal: 12345,
        memberPointTotal: 6789,
        usedSeasonPoint: 100,
        usedMemberPoint: 50,
      });
      const fields = [
        'seasonPointTotal',
        'memberPointTotal',
        'useableSeasonPoint',
        'useableMemberPoint',
        'seasonLevel',
        'memberLevel',
      ];
      const pick = (body: Record<string, unknown>) =>
        Object.fromEntries(fields.map((field) => [field, body[field]]));
      const before = (await expectStatus(await info(steamId), 200)).body;

      const response = await expectStatus(await claim(steamId), 201);

      expect(pick(response.body)).toEqual(pick(before));
    });
  });

  describe('领取记录', () => {
    it('第二次领取返回 409，会员到期日不再变化', async () => {
      const steamId = 700000050;
      await createPlayer(app, { steamId });
      await expectStatus(await claim(steamId), 201);
      const first = await storedMember(steamId);

      await expectStatus(await claim(steamId), 409);

      expect((await storedMember(steamId)).expireDate).toEqual(first.expireDate);
    });

    it('已有其他活动领取记录也能领取，旧字段保留', async () => {
      const steamId = 700000051;
      await createPlayer(app, { steamId });
      await eventRewardRepository.create({
        id: steamId.toString(),
        steamId,
        compensation20261119: true,
      });

      await expectStatus(await claim(steamId), 201);

      const reward = await eventRewardRepository.findById(steamId.toString());
      expect(reward.compensation20261119).toBe(true);
      expect(reward.anniversary6).toBe(true);
    });

    it('info 的领取状态：领取前 claimed 为 false，领取后为 true', async () => {
      const steamId = 700000052;
      await createPlayer(app, { steamId });

      const before = await expectStatus(await info(steamId), 200);
      expect(before.body.eventGift).toEqual({ claimed: false, memberDays: 7 });

      await expectStatus(await claim(steamId), 201);

      const after = await expectStatus(await info(steamId), 200);
      expect(after.body.eventGift.claimed).toBe(true);
    });
  });

  describe('活动期边界', () => {
    it('开始前一秒：403，info 不带 eventGift', async () => {
      const steamId = 700000060;
      await createPlayer(app, { steamId });

      await expectStatus(await claim(steamId, '2026-11-30T23:59:59.000Z'), 403);

      const response = await expectStatus(await info(steamId, '2026-11-30T23:59:59.000Z'), 200);
      expect(response.body.eventGift).toBeUndefined();
      expect(await storedMember(steamId)).toBeNull();
    });

    it.each([
      ['开始的一刻', 700000061, '2026-12-01T00:00:00.000Z'],
      ['结束前一秒', 700000062, '2026-12-31T23:59:59.000Z'],
    ])('%s：可以领取', async (_label, steamId, time) => {
      await createPlayer(app, { steamId });

      await expectStatus(await claim(steamId, time), 201);
    });

    it('结束后一刻：403，info 不带 eventGift', async () => {
      const steamId = 700000063;
      await createPlayer(app, { steamId });

      await expectStatus(await claim(steamId, '2027-01-01T00:00:00.000Z'), 403);

      const response = await expectStatus(await info(steamId, '2027-01-01T00:00:00.000Z'), 200);
      expect(response.body.eventGift).toBeUndefined();
    });
  });

  describe('鉴权', () => {
    it('没有 token：401', async () => {
      await request(app.getHttpServer()).post(claimUrl(700000070)).expect(401);
    });

    it('A 替 B 领取：被拒绝，B 的会员不变', async () => {
      const steamIdA = 700000071;
      const steamIdB = 700000072;
      await createPlayer(app, { steamId: steamIdB });
      await seedMember(steamIdB, MemberLevel.NORMAL, day(10));

      await expectStatus(await claimAs(steamIdA, steamIdB), 403);

      expect((await storedMember(steamIdB)).expireDate).toEqual(day(10));
    });
  });

  async function claimAs(tokenSteamId: number, targetSteamId: number) {
    const idToken = await createIdTokenForSteamId(tokenSteamId);
    mockedTime = NOW;
    mockDate(NOW);
    return request(app.getHttpServer())
      .post(claimUrl(targetSteamId))
      .set('Authorization', `Bearer ${idToken}`);
  }
});
