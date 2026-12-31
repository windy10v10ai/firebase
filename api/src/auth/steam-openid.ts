import { toAccountId } from '../util/steam-id';

const STEAM_OPENID_ENDPOINT = 'https://steamcommunity.com/openid/login';
const CLAIMED_ID_PATTERN = /^https:\/\/steamcommunity\.com\/openid\/id\/(\d{17})$/;

const OPENID_PARAMS = [
  'openid.ns',
  'openid.mode',
  'openid.op_endpoint',
  'openid.claimed_id',
  'openid.identity',
  'openid.return_to',
  'openid.response_nonce',
  'openid.assoc_handle',
  'openid.signed',
  'openid.sig',
];
/** 登录结果依据的字段，必须在签名范围内 */
const REQUIRED_SIGNED_FIELDS = ['claimed_id', 'return_to'];

export { STEAM_OPENID_ENDPOINT };

/**
 * 从查询串里取出 OpenID 规定的参数，每个只允许出现一次，不合要求返回 undefined。
 * 核对与读取都用这一份，保证 Steam 确认的内容就是登录依据的内容。
 */
export function parseOpenIdParams(query: string): URLSearchParams | undefined {
  const source = new URLSearchParams(query);
  const params = new URLSearchParams();
  for (const key of OPENID_PARAMS) {
    const values = source.getAll(key);
    if (values.length > 1) {
      return undefined;
    }
    if (values.length === 1) {
      params.set(key, values[0]);
    }
  }
  const signed = params.get('openid.signed')?.split(',') ?? [];
  return REQUIRED_SIGNED_FIELDS.every((field) => signed.includes(field)) ? params : undefined;
}

/** 回调地址是否指向自家网站 */
export function isAllowedReturnTo(returnTo: string | null, allowedOrigins: string[]): boolean {
  if (!returnTo) {
    return false;
  }
  try {
    return allowedOrigins.includes(new URL(returnTo).origin);
  } catch {
    return false;
  }
}

/** 把 Steam 回调参数改成向 Steam 二次核对的请求体 */
export function buildCheckAuthenticationBody(params: URLSearchParams): URLSearchParams {
  const body = new URLSearchParams(params);
  body.set('openid.mode', 'check_authentication');
  return body;
}

/** Steam 的核对结果是 `键:值` 换行文本，不是 JSON */
export function isValidResponse(responseText: string): boolean {
  return responseText
    .split('\n')
    .map((line) => line.trim())
    .includes('is_valid:true');
}

/** 从 Claimed ID 取出 32 位账号 ID，格式不符或超出范围返回 undefined */
export function parseAccountId(claimedId: string | null): number | undefined {
  const matched = claimedId?.match(CLAIMED_ID_PATTERN);
  if (!matched) {
    return undefined;
  }
  return toAccountId(matched[1]);
}
