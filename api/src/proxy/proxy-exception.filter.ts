import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Request, Response } from 'express';
import { logger } from 'firebase-functions';

import { ProxyErrorCode, buildProxyErrorHtml } from './proxy-response.util';

const STATUS_ERROR_CODE: Partial<Record<number, ProxyErrorCode>> = {
  [HttpStatus.BAD_REQUEST]: 'bad_request',
  [HttpStatus.UNAUTHORIZED]: 'unauthorized',
  [HttpStatus.FORBIDDEN]: 'unauthorized',
  [HttpStatus.NOT_FOUND]: 'not_found',
};

// 反馈接口的限频靠 429 的 message 区分原因，游戏要据此给玩家不同的提示
const RATE_LIMIT_ERROR_CODES: readonly ProxyErrorCode[] = [
  'too_many_reports',
  'daily_limit_reached',
];

// 签到板的 403 与 409 靠 message 区分原因，游戏要据此提示未开放、今天已签或已签满
const CHECK_IN_ERROR_CODES: readonly ProxyErrorCode[] = [
  'check_in_closed',
  'check_in_done',
  'check_in_full',
];

function resolveErrorCode(exception: unknown, status: number): ProxyErrorCode {
  if (
    (status === HttpStatus.FORBIDDEN || status === HttpStatus.CONFLICT) &&
    exception instanceof HttpException &&
    CHECK_IN_ERROR_CODES.includes(exception.message as ProxyErrorCode)
  ) {
    return exception.message as ProxyErrorCode;
  }
  if (status === HttpStatus.TOO_MANY_REQUESTS && exception instanceof HttpException) {
    const message = exception.message as ProxyErrorCode;
    return RATE_LIMIT_ERROR_CODES.includes(message) ? message : 'internal';
  }
  return STATUS_ERROR_CODE[status] ?? 'internal';
}

// 网页控件读不到非 200 的 title，所有异常（鉴权、参数校验、业务抛出）都要转成
// 200 + <title>requestId|ERR:<code></title>，让客户端能立刻读到失败原因
@Catch()
export class ProxyExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = (request.query.requestId as string) ?? '';

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    const code = resolveErrorCode(exception, status);

    if (code === 'internal') {
      // Error 的 message 与 stack 都不可枚举，直接交给日志会序列化成空对象，
      // 只剩下 requestId 无从排查
      logger.error('[Proxy] unhandled exception', {
        requestId,
        error:
          exception instanceof Error ? (exception.stack ?? exception.message) : String(exception),
      });
    }

    response.status(HttpStatus.OK).type('html').send(buildProxyErrorHtml(requestId, code));
  }
}
