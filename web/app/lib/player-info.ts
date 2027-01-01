import { apiFetch } from './api';

export const MEMBER_LEVEL_PREMIUM = 2;

// 以下类型照抄 API 响应，字段名保留 season；转成「勇士」只发生在界面文案里。
// 标了可选的私密字段只在本人访问时返回，别人看主页时没有
export interface MemberInfo {
  enable: boolean;
  expireDateString?: string;
  level: number;
}

export interface StatsLifetime {
  kills: number;
  deaths: number;
  assists: number;
  lastHits: number;
  heroDamage: number;
  damageTaken: number;
  healing: number;
  towerKills: number;
  totalGoldEarned: number;
  stuns: number;
  roshanKills: number;
}

export interface CheckInPoints {
  dailyPoint: number;
  catchUpDays: number;
  catchUpPoint: number;
}

export interface CheckInStatus {
  memberPoint: CheckInPoints;
}

export interface CheckInResult extends CheckInStatus {
  player: PlayerInfo;
}

export interface CheckInFlip {
  day: string;
  /** 大奖格那次只发大奖、不翻积分牌，所以没有积分 */
  type?: 'season' | 'member';
  amount?: number;
  prize?: { type: CheckInPrizeType; amount: number };
}

export type CheckInPrizeType = 'memberDays' | 'resetVoucher' | 'season';

export interface CheckInPrize {
  at: number;
  type: CheckInPrizeType;
  amount: number;
}

export type CheckInGiftId =
  | 'springFestival'
  | 'springBonus'
  | 'aprilFools'
  | 'labourDay'
  | 'dragonBoat'
  | 'summerBonus'
  | 'qixi'
  | 'midAutumn'
  | 'nationalDay'
  | 'autumnBonus'
  | 'anniversary'
  | 'christmas';

export interface CheckInGiftReward {
  type: 'season' | 'memberDays';
  amount: number;
}

/** 节日礼包，只在预告期与领取期内返回 */
export interface CheckInGift {
  id: CheckInGiftId;
  /** UTC 日期 YYYY-MM-DD */
  start: string;
  /** 领取期最后一天（含） */
  end: string;
  rewards: CheckInGiftReward[];
  status: 'upcoming' | 'claimable' | 'claimed';
}

export interface CheckInBoard {
  period: string;
  checkedToday: boolean;
  flips: CheckInFlip[];
  prizes: CheckInPrize[];
  gift?: CheckInGift;
}

export interface PropertyItem {
  name: string;
  level: number;
}

export interface PlayerInfo {
  id: string;
  matchCount: number;
  winCount: number;
  conductPoint?: number;
  commendCount: number;
  reportCount: number;
  seasonLevel: number;
  seasonPointTotal: number;
  seasonCurrrentLevelPoint: number;
  seasonNextLevelPoint: number;
  useableSeasonPoint?: number;
  memberLevel: number;
  memberPointTotal: number;
  memberCurrentLevelPoint: number;
  memberNextLevelPoint: number;
  useableMemberPoint?: number;
  totalLevel: number;
  useableLevel: number;
  usedLevel?: number;
  profileHidden?: boolean;
  member?: MemberInfo;
  statsLifetime?: StatsLifetime;
  properties?: PropertyItem[];
  awakenedHeroes?: string[];
  checkIn?: CheckInStatus;
  checkInBoard?: CheckInBoard;
  resetVoucher?: number;
}

/** 重置属性的价码，与 api 的 player-property.service.ts 保持一致 */
export const RESET_PROPERTY_SEASON_POINT_COST = 2000;
export const RESET_PROPERTY_MEMBER_POINT_COST = 1000;

/** 会员状态对应的文案 key：没有记录、已过期、高级、普通 */
export function memberStatusKey(member?: MemberInfo): string {
  if (!member) {
    return 'none';
  }
  if (!member.enable) {
    return 'expired';
  }
  return member.level >= MEMBER_LEVEL_PREMIUM ? 'premium' : 'normal';
}

/** 取个人主页要的全部数据，按 URL 里的 id 请求，不从登录态取 uid */
export function fetchPlayerInfo(steamId: string) {
  return apiFetch<PlayerInfo>(
    `/api/player/${steamId}/info?include=member,statsLifetime,heroAwakening,checkInBoard`,
  );
}

/** 会员页要的数据：会员状态与会员积分 */
export function fetchPlayerMember(steamId: string) {
  return apiFetch<PlayerInfo>(`/api/player/${steamId}/info?include=member`);
}

/** 属性页要的数据，等级与可用积分本来就在响应里，一次请求够了 */
export function fetchPlayerProperties(steamId: string) {
  return apiFetch<PlayerInfo>(`/api/player/${steamId}/info?include=property,checkInBoard`);
}

/** 打开或关闭别人看自己主页的权限 */
export function updateProfileVisibility(steamId: string, profileHidden: boolean) {
  return apiFetch<{ profileHidden: boolean }>(`/api/player/${steamId}/profile-visibility`, {
    method: 'PUT',
    body: JSON.stringify({ profileHidden }),
  });
}

/** 领取今日签到与补签的积分，响应里带回刷新后的玩家信息 */
export function claimCheckIn(steamId: string) {
  return apiFetch<CheckInResult>(`/api/player/${steamId}/check-in`, { method: 'POST' });
}

// 与 api 的 check-in-board.config.ts 同一个开放时间：页面据此在首帧就决定签到行出不出现，能不能签以接口为准
const CHECK_IN_BOARD_START = Date.parse('2026-12-01T00:00:00.000Z');

/** 签到板是否已开放 */
export function isCheckInBoardOpen(now = Date.now()): boolean {
  return now >= CHECK_IN_BOARD_START;
}

/** 翻牌签到，奖励由服务器决定，响应是带最新签到板的玩家信息 */
export function flipCheckInBoard(steamId: string) {
  return apiFetch<PlayerInfo>(`/api/player/${steamId}/check-in-board`, { method: 'POST' });
}

/** level 是升到的目标等级，不是增量 */
export function upgradeProperty(steamId: string, name: string, level: number) {
  return apiFetch<PlayerInfo>(`/api/player/${steamId}/property`, {
    method: 'PUT',
    body: JSON.stringify({ name, level }),
  });
}

/** 用洗点券时只传 useVoucher，不带积分参数，回滚到旧版 API 时请求会被直接拒绝而不是误扣积分 */
export function resetProperties(steamId: string, useMemberPoint: boolean, useVoucher = false) {
  const query = useVoucher ? 'useVoucher=true' : `useMemberPoint=${useMemberPoint}`;
  return apiFetch<PlayerInfo>(`/api/player/${steamId}/property?${query}`, { method: 'DELETE' });
}
