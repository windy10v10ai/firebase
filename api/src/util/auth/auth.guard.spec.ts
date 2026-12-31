import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { getAuth } from 'firebase-admin/auth';

import { SERVER_TYPE } from '../secret/secret.service';

import { ALLOW_LAUNCHER_KEY } from './allow-launcher.decorator';
import { ALLOW_LOCAL_KEY } from './allow-local.decorator';
import { ALLOW_QUERY_KEY_KEY } from './allow-query-key.decorator';
import { ALLOW_VIEW_OTHERS_KEY } from './allow-view-others.decorator';
import { ALLOW_WEB_KEY } from './allow-web.decorator';
import { AuthGuard } from './auth.guard';
import { IS_PUBLIC_KEY } from './public.decorator';
import { RequestWithServerType } from './server-type.decorator';

jest.mock('firebase-admin/auth');

function createContext(
  options: {
    apiKey?: string;
    queryApiKey?: string;
    bearerToken?: string;
    steamId?: string;
  } = {},
) {
  const headers: Record<string, string> = {};
  if (options.apiKey) headers['x-api-key'] = options.apiKey;
  if (options.bearerToken) headers.authorization = `Bearer ${options.bearerToken}`;
  const request = {
    headers,
    query: options.queryApiKey === undefined ? {} : { apiKey: options.queryApiKey },
    params: options.steamId === undefined ? {} : { steamId: options.steamId },
  } as unknown as RequestWithServerType;
  const context = {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
  return { context, request };
}

function createGuard(metadata: Record<string, boolean> = {}, hiddenSteamIds: string[] = []) {
  const reflector = {
    getAllAndOverride: jest.fn((key: string) => metadata[key]),
  } as unknown as Reflector;
  const secretService = {
    getServerTypeByApiKey: jest.fn((apiKey: string) => {
      if (apiKey === 'local-key') return SERVER_TYPE.LOCAL;
      if (apiKey === 'launcher-key') return SERVER_TYPE.LAUNCHER;
      return SERVER_TYPE.UNKNOWN;
    }),
  };
  const playerService = {
    findBySteamId: jest.fn(async (steamId: number) => ({
      id: `${steamId}`,
      profileHidden: hiddenSteamIds.includes(`${steamId}`),
    })),
  };
  return new AuthGuard(reflector, secretService as never, playerService as never);
}

describe('AuthGuard', () => {
  const ALLOW_KEYS = [
    ALLOW_LOCAL_KEY,
    ALLOW_LAUNCHER_KEY,
    ALLOW_WEB_KEY,
    ALLOW_VIEW_OTHERS_KEY,
    ALLOW_QUERY_KEY_KEY,
  ];
  const ALLOW_COMBINATIONS = ALLOW_KEYS.reduce<string[][]>(
    (combinations, key) => combinations.concat(combinations.map((keys) => [...keys, key])),
    [[]],
  );

  it.each(ALLOW_COMBINATIONS.map((keys) => [keys.join(',') || '无装饰器', keys] as const))(
    '未知 key 抛 401（%s）',
    async (_, keys) => {
      const guard = createGuard(Object.fromEntries(keys.map((key) => [key, true])));
      const { context } = createContext({ apiKey: 'nope' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    },
  );

  it('本地 key 未挂 AllowLocal 抛 401', async () => {
    const guard = createGuard();
    const { context } = createContext({ apiKey: 'local-key' });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('本地 key 挂了 AllowLocal 放行', async () => {
    const guard = createGuard({ [ALLOW_LOCAL_KEY]: true });
    const { context, request } = createContext({ apiKey: 'local-key' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.serverType).toBe(SERVER_TYPE.LOCAL);
  });

  it('启动器 key 未挂 AllowLauncher 抛 401，即使挂了 AllowLocal', async () => {
    const guard = createGuard({ [ALLOW_LOCAL_KEY]: true });
    const { context } = createContext({ apiKey: 'launcher-key' });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('启动器 key 在不挂装饰器的路由抛 401', async () => {
    const guard = createGuard();
    const { context } = createContext({ apiKey: 'launcher-key' });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('启动器 key 挂了 AllowLauncher 放行，并把来源写进 request', async () => {
    const guard = createGuard({ [ALLOW_LAUNCHER_KEY]: true });
    const { context, request } = createContext({ apiKey: 'launcher-key' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.serverType).toBe(SERVER_TYPE.LAUNCHER);
  });

  it('本地 key 挂了 AllowLauncher 但没挂 AllowLocal 仍抛 401', async () => {
    const guard = createGuard({ [ALLOW_LAUNCHER_KEY]: true });
    const { context } = createContext({ apiKey: 'local-key' });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('挂了 AllowQueryKey 且没有请求头时，从 query 的 apiKey 读取', async () => {
    const guard = createGuard({ [ALLOW_LOCAL_KEY]: true, [ALLOW_QUERY_KEY_KEY]: true });
    const { context, request } = createContext({ queryApiKey: 'local-key' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.serverType).toBe(SERVER_TYPE.LOCAL);
  });

  it('没挂 AllowQueryKey 时，不读取 query 的 apiKey', async () => {
    const guard = createGuard({ [ALLOW_LOCAL_KEY]: true });
    const { context } = createContext({ queryApiKey: 'local-key' });

    await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
  });

  it('请求头带了 key 时，忽略 query 的 apiKey', async () => {
    const guard = createGuard({ [ALLOW_LOCAL_KEY]: true, [ALLOW_QUERY_KEY_KEY]: true });
    const { context } = createContext({ apiKey: 'local-key', queryApiKey: 'nope' });

    await expect(guard.canActivate(context)).resolves.toBe(true);
  });

  it('Public 路由直接放行，不解析来源', async () => {
    const guard = createGuard({ [IS_PUBLIC_KEY]: true });
    const { context, request } = createContext();

    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.serverType).toBeUndefined();
  });

  describe('未登录的访客（不带任何凭据）', () => {
    it('挂了 AllowViewOthers 时按网站来源放行', async () => {
      const guard = createGuard({ [ALLOW_VIEW_OTHERS_KEY]: true });
      const { context, request } = createContext({ steamId: '999999999' });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.serverType).toBe(SERVER_TYPE.WEB);
      expect(request.viewerUid).toBeUndefined();
    });

    it('对方关闭公开时抛 403', async () => {
      const guard = createGuard({ [ALLOW_VIEW_OTHERS_KEY]: true }, ['999999999']);
      const { context } = createContext({ steamId: '999999999' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('没挂 AllowViewOthers 时照旧 401', async () => {
      const guard = createGuard({ [ALLOW_WEB_KEY]: true });
      const { context } = createContext({ steamId: '999999999' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('网站来源（Bearer ID Token）', () => {
    const verifyIdToken = getAuth as jest.MockedFunction<typeof getAuth>;

    function mockVerify(result: { uid: string } | Error) {
      verifyIdToken.mockReturnValue({
        verifyIdToken:
          result instanceof Error
            ? jest.fn().mockRejectedValue(result)
            : jest.fn().mockResolvedValue(result),
      } as never);
    }

    it('token 有效且路由未带 steamId，挂 AllowWeb 放行', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard({ [ALLOW_WEB_KEY]: true });
      const { context, request } = createContext({ bearerToken: 'valid-token' });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.serverType).toBe(SERVER_TYPE.WEB);
    });

    it('token 里的 uid 与路由 steamId 一致，放行', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard({ [ALLOW_WEB_KEY]: true });
      const { context } = createContext({ bearerToken: 'valid-token', steamId: '136407523' });

      await expect(guard.canActivate(context)).resolves.toBe(true);
    });

    it('token 里的 uid 与路由 steamId 不一致，抛 403', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard({ [ALLOW_WEB_KEY]: true });
      const { context } = createContext({ bearerToken: 'valid-token', steamId: '999999999' });

      await expect(guard.canActivate(context)).rejects.toThrow(ForbiddenException);
    });

    it('挂了 AllowViewOthers，别人的 token 也能读公开的主页，并记下访客 uid', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard({ [ALLOW_WEB_KEY]: true, [ALLOW_VIEW_OTHERS_KEY]: true });
      const { context, request } = createContext({
        bearerToken: 'valid-token',
        steamId: '999999999',
      });

      await expect(guard.canActivate(context)).resolves.toBe(true);
      expect(request.viewerUid).toBe('136407523');
    });

    it('挂了 AllowViewOthers，对方关闭公开时别人抛 403、本人照常放行', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard({ [ALLOW_WEB_KEY]: true, [ALLOW_VIEW_OTHERS_KEY]: true }, [
        '999999999',
        '136407523',
      ]);

      const other = createContext({ bearerToken: 'valid-token', steamId: '999999999' });
      await expect(guard.canActivate(other.context)).rejects.toThrow(ForbiddenException);
      const self = createContext({ bearerToken: 'valid-token', steamId: '136407523' });
      await expect(guard.canActivate(self.context)).resolves.toBe(true);
    });

    it('未挂 AllowWeb 的路由拒绝网站来源', async () => {
      mockVerify({ uid: '136407523' });
      const guard = createGuard();
      const { context } = createContext({ bearerToken: 'valid-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });

    it('token 过期或伪造，抛 401', async () => {
      mockVerify(new Error('invalid token'));
      const guard = createGuard({ [ALLOW_WEB_KEY]: true });
      const { context } = createContext({ bearerToken: 'bad-token' });

      await expect(guard.canActivate(context)).rejects.toThrow(UnauthorizedException);
    });
  });
});
