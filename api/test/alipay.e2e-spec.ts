/* eslint-disable @typescript-eslint/no-explicit-any */
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';

import { AlipayApiService } from '../src/alipay/alipay.api.service';
import { AlipayProductCode } from '../src/alipay/enums/alipay-product-code.enum';
import { AlipayTradeStatus } from '../src/alipay/enums/alipay-trade-status.enum';
import { AppModule } from '../src/app.module';
import { MemberLevel } from '../src/members/entities/members.entity';
import { AppGlobalSettings } from '../src/util/settings';

import { createIdTokenForSteamId } from './util/util-auth';
import { getLocalApiKey } from './util/util-http';
import { createPlayer, getMemberDto, getPlayer } from './util/util-player';

/**
 * Alipay e2e：
 *   - mock 整个 AlipayApiService（precreate 不走外网，verifyNotifySign 由测试控制开关）
 *   - 其余链路（Firestore emulator / Members / Player / Analytics）保持真实
 *   - GA4 sendEvent 走真实代码但不会真发外网，断言落到「调用了 alipayPurchase」即可
 *
 * steamId 分配规则：每个 case 独立 steamId，避免跨 case 状态污染。
 */
const STEAM_IDS = {
  CREATE_MEMBER: 300010001,
  CREATE_POINTS_QTY2: 300010002,
  CREATE_UNKNOWN_CODE: 300010003,
  CREATE_QTY_ZERO: 300010004,
  WEBHOOK_MEMBER_QTY1: 300010005,
  WEBHOOK_MEMBER_QTY3: 300010006,
  WEBHOOK_POINTS_QTY2: 300010007,
  WEBHOOK_TRADE_FINISHED: 300010008,
  WEBHOOK_SIGN_INVALID: 300010009,
  WEBHOOK_AMOUNT_MISMATCH: 300010010,
  WEBHOOK_WAIT_BUYER_PAY: 300010011,
  WEBHOOK_IDEMPOTENT: 300010012,
  LOCAL_ORDER_CAP: 300010013,
  LOCAL_ORDER_RESET: 300010014,
  PROXY_CREATE_QUERY: 300010015,
  PROXY_ORDER_CAP: 300010016,
  WEB_CREATE_QUERY: 300010017,
  WEB_ORDER_CAP: 300010018,
} as const;

describe('AlipayController (e2e)', () => {
  let app: INestApplication;
  const prefixPath = '/api/alipay';

  // 让测试可控的 mock：默认验签通过，单独 case 可设 false 模拟伪造
  let signValid = true;
  const precreateMock = jest.fn(async () => 'https://qr.alipay.com/mock-' + Date.now());
  const verifyMock = jest.fn(() => signValid);

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideProvider(AlipayApiService)
      .useValue({ precreate: precreateMock, verifyNotifySign: verifyMock })
      .compile();

    app = moduleFixture.createNestApplication();
    AppGlobalSettings(app);
    await app.init();

    for (const steamId of Object.values(STEAM_IDS)) {
      await createPlayer(app, { steamId });
    }
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(() => {
    signValid = true;
    precreateMock.mockClear();
    verifyMock.mockClear();
  });

  const apiKey = getLocalApiKey();

  const buildNotify = (overrides: Record<string, string> = {}) => ({
    out_trade_no: '',
    trade_status: 'TRADE_SUCCESS',
    total_amount: '28.00',
    trade_no: '2026050322001400000000001',
    buyer_id: '2088000000000001',
    buyer_logon_id: 'sandbox***@example.com',
    gmt_payment: '2026-05-03 20:00:00',
    sign: 'mock-sign',
    sign_type: 'RSA2',
    notify_id: 'mock-notify-id',
    ...overrides,
  });

  const createOrder = async (body: {
    steamId: number;
    productCode: AlipayProductCode;
    quantity?: number;
  }) =>
    request(app.getHttpServer())
      .post(`${prefixPath}/order/create`)
      .set('x-api-key', apiKey)
      .send(body);

  const queryOrder = async (outTradeNo: string) =>
    request(app.getHttpServer())
      .get(`${prefixPath}/order/query`)
      .set('x-api-key', apiKey)
      .query({ outTradeNo });

  const postWebhook = async (notify: Record<string, string>) =>
    request(app.getHttpServer()).post(`${prefixPath}/webhook`).type('form').send(notify);

  describe('POST /alipay/order/create', () => {
    it('单份会员订单：返回 outTradeNo / qrCode / totalAmount=28.00，DB 写 WAITING', async () => {
      const steamId = STEAM_IDS.CREATE_MEMBER;
      const res = await createOrder({
        steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });

      expect(res.status).toBe(201);
      expect(res.body.outTradeNo).toMatch(new RegExp(`^ali-${steamId}-\\d+-[a-z0-9]{4}$`));
      expect(res.body.totalAmount).toBe('28.00');
      expect(res.body.qrCode).toMatch(/^https:\/\/qr\.alipay\.com\//);
      expect(precreateMock).toHaveBeenCalledTimes(1);

      const status = await queryOrder(res.body.outTradeNo);
      expect(status.status).toBe(200);
      expect(status.body.status).toBe(AlipayTradeStatus.WAITING);
    });

    it('积分订单 quantity=2：totalAmount 按倍乘', async () => {
      const res = await createOrder({
        steamId: STEAM_IDS.CREATE_POINTS_QTY2,
        productCode: AlipayProductCode.POINTS_TIER1,
        quantity: 2,
      });

      expect(res.status).toBe(201);
      expect(res.body.totalAmount).toBe('156.00');
    });

    it('未知 productCode → 400', async () => {
      const res = await createOrder({
        steamId: STEAM_IDS.CREATE_UNKNOWN_CODE,
        productCode: 'NOT_A_REAL_CODE' as AlipayProductCode,
      });
      expect(res.status).toBe(400);
    });

    it('quantity=0 → 400', async () => {
      const res = await createOrder({
        steamId: STEAM_IDS.CREATE_QTY_ZERO,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
        quantity: 0,
      });
      expect(res.status).toBe(400);
    });
  });

  describe('GET /alipay/order/query', () => {
    it('订单不存在 → 404', async () => {
      const res = await queryOrder('ali-not-exist');
      expect(res.status).toBe(404);
    });

    it('缺 outTradeNo 参数 → 400', async () => {
      const res = await request(app.getHttpServer())
        .get(`${prefixPath}/order/query`)
        .set('x-api-key', apiKey);
      expect(res.status).toBe(400);
    });
  });

  describe('POST /alipay/webhook - 成功路径', () => {
    it('MEMBER_PREMIUM quantity=1：响应 success（text/plain）+ 订单 SUCCESS + 会员/积分到账', async () => {
      const steamId = STEAM_IDS.WEBHOOK_MEMBER_QTY1;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(buildNotify({ out_trade_no: outTradeNo }));

      // NestJS @Post 默认 201；webhook 只要 2xx + 纯文本 'success' 支付宝就认为成功
      expect(res.status).toBeGreaterThanOrEqual(200);
      expect(res.status).toBeLessThan(300);
      expect(res.text).toBe('success');
      expect(res.headers['content-type']).toMatch(/text\/plain/);

      const status = await queryOrder(outTradeNo);
      expect(status.body.status).toBe(AlipayTradeStatus.SUCCESS);

      const member = await getMemberDto(app, steamId);
      expect(member.level).toBe(MemberLevel.PREMIUM);
      expect(member.enable).toBe(true);

      const player = await getPlayer(app, steamId);
      expect(player.memberPointTotal).toBe(1000);
    });

    it('MEMBER_PREMIUM quantity=3：发放 3 个月会员（积分 +3000）', async () => {
      const steamId = STEAM_IDS.WEBHOOK_MEMBER_QTY3;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
        quantity: 3,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, total_amount: '80.40' }),
      );

      expect(res.text).toBe('success');
      const player = await getPlayer(app, steamId);
      expect(player.memberPointTotal).toBe(3000); // 1000 * 3 个月
    });

    it('POINTS_TIER1 quantity=2：积分 +8000（无 member 记录）', async () => {
      const steamId = STEAM_IDS.WEBHOOK_POINTS_QTY2;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.POINTS_TIER1,
        quantity: 2,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, total_amount: '156.00' }),
      );

      expect(res.text).toBe('success');
      const player = await getPlayer(app, steamId);
      expect(player.memberPointTotal).toBe(8000);

      // 积分订单不应创建 member 记录
      await expect(getMemberDto(app, steamId)).rejects.toThrow();
    });

    it('TRADE_FINISHED 也按成功处理', async () => {
      const steamId = STEAM_IDS.WEBHOOK_TRADE_FINISHED;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, trade_status: 'TRADE_FINISHED' }),
      );

      expect(res.text).toBe('success');
      const status = await queryOrder(outTradeNo);
      expect(status.body.status).toBe(AlipayTradeStatus.SUCCESS);
    });
  });

  describe('POST /alipay/webhook - 异常路径', () => {
    it('验签失败：返回 failure，订单仍 WAITING，无奖励', async () => {
      const steamId = STEAM_IDS.WEBHOOK_SIGN_INVALID;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });
      const outTradeNo = order.body.outTradeNo;

      signValid = false;
      const res = await postWebhook(buildNotify({ out_trade_no: outTradeNo }));

      expect(res.text).toBe('failure');
      const status = await queryOrder(outTradeNo);
      expect(status.body.status).toBe(AlipayTradeStatus.WAITING);

      const player = await getPlayer(app, steamId);
      expect(player.memberPointTotal).toBe(0);
    });

    it('金额不匹配：返回 failure，订单不变', async () => {
      const order = await createOrder({
        steamId: STEAM_IDS.WEBHOOK_AMOUNT_MISMATCH,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, total_amount: '0.01' }),
      );

      expect(res.text).toBe('failure');
      const status = await queryOrder(outTradeNo);
      expect(status.body.status).toBe(AlipayTradeStatus.WAITING);
    });

    it('trade_status=WAIT_BUYER_PAY：返回 failure', async () => {
      const order = await createOrder({
        steamId: STEAM_IDS.WEBHOOK_WAIT_BUYER_PAY,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });
      const outTradeNo = order.body.outTradeNo;

      const res = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, trade_status: 'WAIT_BUYER_PAY' }),
      );

      expect(res.text).toBe('failure');
    });

    it('缺 out_trade_no：返回 failure', async () => {
      const notify = buildNotify();
      delete (notify as any).out_trade_no;
      const res = await postWebhook(notify);
      expect(res.text).toBe('failure');
    });

    it('订单不存在：返回 failure', async () => {
      const res = await postWebhook(buildNotify({ out_trade_no: 'ali-not-exist' }));
      expect(res.text).toBe('failure');
    });
  });

  describe('POST /alipay/webhook - 幂等', () => {
    it('重发同一 webhook：第 2 次返回 success 但奖励不重复发放', async () => {
      const steamId = STEAM_IDS.WEBHOOK_IDEMPOTENT;
      const order = await createOrder({
        steamId,
        productCode: AlipayProductCode.POINTS_TIER1,
      });
      const outTradeNo = order.body.outTradeNo;
      const beforePoints = (await getPlayer(app, steamId)).memberPointTotal;

      const r1 = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, total_amount: '78.00' }),
      );
      expect(r1.text).toBe('success');
      const afterFirst = (await getPlayer(app, steamId)).memberPointTotal;
      expect(afterFirst - beforePoints).toBe(4000);

      const r2 = await postWebhook(
        buildNotify({ out_trade_no: outTradeNo, total_amount: '78.00' }),
      );
      expect(r2.text).toBe('success');
      const afterSecond = (await getPlayer(app, steamId)).memberPointTotal;
      expect(afterSecond).toBe(afterFirst); // 不重复加
    });
  });

  describe('本地 key 下单限流', () => {
    it('当日第 11 次下单被拒', async () => {
      const steamId = STEAM_IDS.LOCAL_ORDER_CAP;
      for (let i = 0; i < 10; i++) {
        const ok = await createOrder({
          steamId: steamId,
          productCode: AlipayProductCode.MEMBER_PREMIUM,
        });
        expect(ok.status).toBe(201);
      }

      const rejected = await createOrder({
        steamId: steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });

      expect(rejected.status).toBe(400);
    });

    it('支付成功后下单次数清零', async () => {
      const steamId = STEAM_IDS.LOCAL_ORDER_RESET;
      let lastOutTradeNo = '';
      for (let i = 0; i < 10; i++) {
        const ok = await createOrder({
          steamId: steamId,
          productCode: AlipayProductCode.MEMBER_PREMIUM,
        });
        expect(ok.status).toBe(201);
        lastOutTradeNo = ok.body.outTradeNo;
      }

      const paid = await postWebhook(buildNotify({ out_trade_no: lastOutTradeNo }));
      expect(paid.text).toBe('success');

      const afterPaid = await createOrder({
        steamId: steamId,
        productCode: AlipayProductCode.MEMBER_PREMIUM,
      });

      expect(afterPaid.status).toBe(201);
    });
  });

  describe('网站来源', () => {
    const createOrderWithBearer = (idToken: string, steamId: number) =>
      request(app.getHttpServer())
        .post(`${prefixPath}/order/create`)
        .set('Authorization', `Bearer ${idToken}`)
        .send({ steamId, productCode: AlipayProductCode.MEMBER_PREMIUM, quantity: 3 });

    it('登录玩家可以下单并查单', async () => {
      const steamId = STEAM_IDS.WEB_CREATE_QUERY;
      const idToken = await createIdTokenForSteamId(steamId);

      const created = await createOrderWithBearer(idToken, steamId);
      expect(created.status).toBe(201);
      expect(created.body).toMatchObject({ totalAmount: '80.40' });

      const queried = await request(app.getHttpServer())
        .get(`${prefixPath}/order/query`)
        .set('Authorization', `Bearer ${idToken}`)
        .query({ outTradeNo: created.body.outTradeNo });

      expect(queried.status).toBe(200);
      expect(queried.body).toEqual({
        outTradeNo: created.body.outTradeNo,
        status: AlipayTradeStatus.WAITING,
      });
    });

    it('与本地来源共用下单次数限额', async () => {
      const steamId = STEAM_IDS.WEB_ORDER_CAP;
      for (let i = 0; i < 10; i++) {
        const ok = await createOrder({
          steamId: steamId,
          productCode: AlipayProductCode.MEMBER_PREMIUM,
        });
        expect(ok.status).toBe(201);
      }

      const rejected = await createOrderWithBearer(await createIdTokenForSteamId(steamId), steamId);

      expect(rejected.status).toBe(400);
    });
  });

  describe('代发路由', () => {
    const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
    const proxy = (path: string, query: object) =>
      request(app.getHttpServer())
        .get(`/api/proxy/${path}`)
        .query({ ...query, apiKey: getLocalApiKey() });
    const titleData = (html: string) => html.match(/<title>[^|]*\|(.*)<\/title>/)![1];
    const proxyCreate = (steamId: number, requestId: string) =>
      proxy('alipay-order-create-post', {
        requestId,
        body: encode({ steamId, productCode: AlipayProductCode.MEMBER_PREMIUM }),
      });

    it('alipay-order-create-post 建单，alipay-order-query 查到 WAITING', async () => {
      const created = JSON.parse(
        titleData((await proxyCreate(STEAM_IDS.PROXY_CREATE_QUERY, 'p_5_1')).text),
      );
      expect(created).toMatchObject({ totalAmount: '28.00' });
      expect(precreateMock).toHaveBeenCalledTimes(1);

      const queried = await proxy('alipay-order-query', {
        requestId: 'p_5_2',
        outTradeNo: created.outTradeNo,
      });

      expect(JSON.parse(titleData(queried.text))).toEqual({
        outTradeNo: created.outTradeNo,
        status: AlipayTradeStatus.WAITING,
      });
    });

    it('alipay-order-query 查无订单返回 ERR:not_found', async () => {
      const res = await proxy('alipay-order-query', {
        requestId: 'p_5_3',
        outTradeNo: 'ali-0-0-none',
      });

      expect(titleData(res.text)).toBe('ERR:not_found');
    });

    it('alipay-order-create-post 与原路由共用本地下单次数限额', async () => {
      const steamId = STEAM_IDS.PROXY_ORDER_CAP;
      for (let i = 0; i < 10; i++) {
        const ok = await createOrder({
          steamId: steamId,
          productCode: AlipayProductCode.MEMBER_PREMIUM,
        });
        expect(ok.status).toBe(201);
      }

      const rejected = await proxyCreate(steamId, 'p_5_4');

      expect(titleData(rejected.text)).toBe('ERR:bad_request');
    });
  });
});
