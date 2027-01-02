import { BadRequestException, Injectable, UnauthorizedException } from '@nestjs/common';
import { logger } from 'firebase-functions';
import { BaseFirestoreRepository } from 'fireorm';
import { InjectRepository } from 'nestjs-fireorm';

import { GameEndDto, GameEndPlayerDto } from '../analytics/dto/game-end-dto';
import { BigQueryService } from '../bigquery/bigquery.service';
import { GameEndAuditDecision } from '../bigquery/game-end-audit-row';
import { GameEndRecordContext } from '../bigquery/game-end-rows';
import { DAILY_TASKS, STAR_REWARDS } from '../daily-task/config/tasks';
import { DailyTaskService } from '../daily-task/services/daily-task.service';
import { GameEndSettlement, buildSettledGameEnd } from '../game/game-end-settlement';
import { PlayerService } from '../player/player.service';
import { ClientOrigin } from '../util/auth/client-origin.decorator';
import { SERVER_TYPE } from '../util/secret/secret.service';

import { IpActivityEntry, LocalRateLimit } from './entities/local-rate-limit.entity';
import { normalizeIp } from './ip.helper';

const COOLDOWN_MINUTES = 5;
export const COOLDOWN_MS = COOLDOWN_MINUTES * 60 * 1000;
const DAILY_POINT_CAP = 5000;
const LOCAL_MEMBER_POINT_SINGLE_CAP = 50;
const LOCAL_MEMBER_POINT_DAILY_CAP = 2000;
const LOCAL_DAILY_ORDER_CAP = 10;
const IP_ACTIVITY_MAX = 30;
const IP_ACTIVITY_STALE_MS = 30 * 24 * 60 * 60 * 1000;
const OTHER_IP = 'other';
const DAILY_TASK_IDS = new Set(DAILY_TASKS.map((task) => task.id));

// 检查结果：ok=false 时 reason 说明原因；ok=true 时 current/counters
// 是 savePlayerGameEnd 落盘要用的数据。不管 ok 是什么，两个字段都在，
// 不需要用类型系统去区分两种形状。
interface PlayerCheck {
  player: GameEndPlayerDto;
  steamId: number;
  battlePoints: number;
  ok: boolean;
  reason?: string;
  current: LocalRateLimit | null;
  counters: DailyCounters;
  today: Date;
}

// 每人每天只扣一次，限制单日扣分幅度
function isConductPenaltyAllowed(check: PlayerCheck, gameEnd: GameEndDto): boolean {
  return (
    check.player.isDisconnected &&
    gameEnd.playerCount >= 2 &&
    check.current?.conductPenaltyDate?.getTime() !== check.today.getTime()
  );
}

function getUtcMidnight(date: Date): Date {
  const truncated = new Date(date);
  truncated.setUTCHours(0, 0, 0, 0);
  return truncated;
}

interface DailyCounters {
  gameEndSeasonPoint: number;
  usedMemberPoint: number;
  createdOrderCount: number;
}

type IpActivityDelta = Partial<Omit<IpActivityEntry, 'ip' | 'country' | 'firstAt' | 'lastAt'>>;

// 三个计数共用 dailyDate，日期对不上时必须一起归零：只更新其中一个并把日期
// 改成今天，会把另外两个昨天的数字算进今天
function getDailyCounters(current: LocalRateLimit | null, today: Date): DailyCounters {
  if (!current?.dailyDate || current.dailyDate.getTime() !== today.getTime()) {
    return { gameEndSeasonPoint: 0, usedMemberPoint: 0, createdOrderCount: 0 };
  }
  return {
    gameEndSeasonPoint: current.dailyGameEndSeasonPoint ?? 0,
    usedMemberPoint: current.dailyUsedMemberPoint ?? 0,
    createdOrderCount: current.dailyCreatedOrderCount ?? 0,
  };
}

// 玩家换宽带地址、去别人的主机开局都会自然产生新条目，写满时先让出最久没更新的位置。
// 若在场的全是近期来源，说明短时间内冒出大量来源，此时并进 OTHER_IP 保住金额，
// 而不是挤掉玩家自己那条
function resolveIpActivityEntry(
  entries: IpActivityEntry[],
  ip: string,
  country: string | undefined,
  now: number,
): IpActivityEntry {
  const existing = entries.find((entry) => entry.ip === ip);
  if (existing) {
    if (country) {
      existing.country = country;
    }
    return existing;
  }

  const namedCount = entries.filter((entry) => entry.ip !== OTHER_IP).length;
  if (ip !== OTHER_IP && namedCount >= IP_ACTIVITY_MAX) {
    const staleIndex = entries.findIndex(
      (entry) => entry.ip !== OTHER_IP && now - entry.lastAt > IP_ACTIVITY_STALE_MS,
    );
    if (staleIndex < 0) {
      return resolveIpActivityEntry(entries, OTHER_IP, undefined, now);
    }
    entries.splice(staleIndex, 1);
  }

  const created: IpActivityEntry = {
    ip,
    country,
    gameEndCount: 0,
    gameEndSeasonPoint: 0,
    usedMemberPoint: 0,
    createdOrderCount: 0,
    firstAt: now,
    lastAt: now,
  };
  entries.push(created);
  return created;
}

function mergeIpActivity(
  current: IpActivityEntry[] | undefined,
  origin: ClientOrigin,
  delta: IpActivityDelta,
): IpActivityEntry[] | undefined {
  const ip = normalizeIp(origin.ip);
  if (!ip) {
    return current;
  }

  const now = Date.now();
  const entries = (current ?? []).map((entry) => ({ ...entry }));
  const target = resolveIpActivityEntry(entries, ip, origin.country, now);
  target.gameEndCount += delta.gameEndCount ?? 0;
  target.gameEndSeasonPoint += delta.gameEndSeasonPoint ?? 0;
  target.usedMemberPoint += delta.usedMemberPoint ?? 0;
  target.createdOrderCount += delta.createdOrderCount ?? 0;
  target.lastAt = now;
  return entries;
}

// 每日任务奖励由客户端上报，异常值按非法请求整单拒绝，且必须早于任何落库与限流占位
function assertValidDailyTasks(gameEnd: GameEndDto): void {
  let invalid = false;
  for (const player of gameEnd.players) {
    const dailyTask = player.dailyTask;
    if (player.steamId <= 0 || !dailyTask) continue;
    const maxReward = STAR_REWARDS[dailyTask.star as keyof typeof STAR_REWARDS];
    if (DAILY_TASK_IDS.has(dailyTask.taskId) && dailyTask.seasonPoint <= maxReward) continue;
    invalid = true;
    logger.warn('game/end: invalid daily task', {
      steamId: player.steamId,
      taskId: dailyTask.taskId,
      star: dailyTask.star,
      seasonPoint: dailyTask.seasonPoint,
    });
  }
  if (invalid) {
    throw new UnauthorizedException();
  }
}

@Injectable()
export class LocalHostService {
  constructor(
    @InjectRepository(LocalRateLimit)
    private readonly rateLimitRepository: BaseFirestoreRepository<LocalRateLimit>,
    private readonly playerService: PlayerService,
    private readonly dailyTaskService: DailyTaskService,
    private readonly bigQueryService: BigQueryService,
  ) {}

  /** 所有游戏来源共用账户冷却与每日额度，返回实际发放的统计视图。 */
  async recordGameEnd(
    gameEnd: GameEndDto,
    gameId: string,
    origin: ClientOrigin = {},
    context: GameEndRecordContext = { gameId, serverType: SERVER_TYPE.LOCAL, route: 'local' },
  ): Promise<GameEndSettlement> {
    assertValidDailyTasks(gameEnd);

    // 每个玩家要读限流记录和玩家档案各一次，10 人局顺序检查就是 20 次往返
    const qualifiedPlayers = gameEnd.players.filter((player) => player.steamId > 0);
    const checks = await Promise.all(
      qualifiedPlayers.map((player) => this.checkPlayerLimit(player)),
    );
    // 多人报文里有人不通过就整份拒绝，是为了省掉部分成功的处理，不是安全上的要求
    let rejected = checks.find((check) => !check.ok);
    if (!rejected) {
      const claimed = await Promise.all(checks.map((check) => this.claimCooldown(check.steamId)));
      checks.forEach((check, index) => {
        if (!claimed[index]) {
          check.ok = false;
          check.reason = 'cooldown';
        }
      });
      rejected = checks.find((check) => !check.ok);
    }
    if (rejected) {
      logger.warn('game/end: rejected, no points or daily task recorded for this match', {
        gameId,
        matchId: gameEnd.matchId,
        steamId: rejected.steamId,
        reason: rejected.reason,
        serverType: context.serverType,
        route: context.route,
        ip: origin.ip,
        country: origin.country,
      });
      await this.recordSettlementAudit(gameEnd, context, checks, new Map(), false, origin);
      return { recorded: false, analyticsGameEnd: buildSettledGameEnd(gameEnd, new Map()) };
    }

    const awarded = await Promise.all(
      checks.map(
        async (check) =>
          [
            check.steamId,
            await this.savePlayerGameEnd(check, gameEnd, gameId, origin, context),
          ] as const,
      ),
    );
    const awards = new Map(awarded);
    const analyticsGameEnd = buildSettledGameEnd(gameEnd, awards);
    await this.dailyTaskService.recordGameEnd(analyticsGameEnd.players);
    await this.recordSettlementAudit(gameEnd, context, checks, awards, true, origin);
    return { recorded: true, analyticsGameEnd };
  }

  // 前面的冷却检查与后面的落盘是两次分开的读写，客户端并发重发的请求会同时通过检查；
  // 这里在事务里再检查一次并立刻占位，同一时刻只有一个请求能占到。
  // 新玩家还没有冷却文档，跳过占位交给落盘去创建，首局撞上并发重发的概率极低
  private async claimCooldown(steamId: number): Promise<boolean> {
    return this.rateLimitRepository.runTransaction(async (transaction) => {
      const latest = await transaction.findById(steamId.toString());
      if (!latest) {
        return true;
      }
      if (latest.lastRequestAt && Date.now() - latest.lastRequestAt.getTime() < COOLDOWN_MS) {
        return false;
      }
      await transaction.update({ ...latest, lastRequestAt: new Date() });
      return true;
    });
  }

  private async recordSettlementAudit(
    gameEnd: GameEndDto,
    context: GameEndRecordContext,
    checks: PlayerCheck[],
    awards: Map<number, number>,
    accepted: boolean,
    origin: ClientOrigin,
  ): Promise<void> {
    const decisions: GameEndAuditDecision[] = checks.flatMap((check) => {
      const reasons: string[] = [];
      if (
        this.playerService.normalizeBattlePoints(check.player.battlePoints) !==
        check.player.battlePoints
      ) {
        reasons.push('points_out_of_range');
      }
      if (check.reason) reasons.push(check.reason);
      if (!accepted && check.ok) reasons.push('match_rejected');
      if (accepted && isConductPenaltyAllowed(check, gameEnd)) reasons.push('conduct_penalty');
      if (reasons.length === 0) return [];
      return [
        {
          player: check.player,
          reasons,
          accepted,
          awardedPoints: awards.get(check.steamId) ?? 0,
        },
      ];
    });
    for (const decision of decisions) {
      logger.warn('game/end: audit', {
        gameId: context.gameId,
        matchId: gameEnd.matchId,
        steamId: decision.player.steamId,
        serverType: context.serverType,
        route: context.route,
        reasons: decision.reasons,
        requestedPoints: decision.player.battlePoints,
        awardedPoints: decision.awardedPoints,
        ip: origin.ip,
        country: origin.country,
      });
    }
    await this.bigQueryService.recordGameEndAudit(gameEnd, context, decisions, origin);
  }

  /** 本地来源消耗会员积分前的限额检查：单笔超限抛 400，当日累计超限返回 false。 */
  async checkMemberPointLimit(
    steamId: number,
    memberPoint: number,
    origin: ClientOrigin = {},
  ): Promise<boolean> {
    // 单笔超限只可能来自伪造或客户端 bug，正常玩法碰不到，按错误处理
    if (memberPoint > LOCAL_MEMBER_POINT_SINGLE_CAP) {
      logger.warn('local: member point rejected', {
        steamId,
        memberPoint,
        reason: 'single cap',
        ip: origin.ip,
        country: origin.country,
      });
      throw new BadRequestException();
    }

    const current = await this.rateLimitRepository.findById(steamId.toString());
    const counters = getDailyCounters(current, getUtcMidnight(new Date()));
    if (counters.usedMemberPoint + memberPoint > LOCAL_MEMBER_POINT_DAILY_CAP) {
      // 玩得多的人正常就会碰到每日上限，不算异常
      logger.info('local: member point skipped', {
        steamId,
        memberPoint,
        reason: 'daily cap',
        ip: origin.ip,
        country: origin.country,
      });
      return false;
    }

    return true;
  }

  /** 本地来源消耗会员积分成功后累加当日计数。 */
  async recordMemberPointUsage(
    steamId: number,
    memberPoint: number,
    reason: string,
    origin: ClientOrigin = {},
  ): Promise<void> {
    const today = getUtcMidnight(new Date());
    const current = await this.rateLimitRepository.findById(steamId.toString());
    const counters = getDailyCounters(current, today);
    counters.usedMemberPoint += memberPoint;
    await this.saveDailyCounters(steamId, current, today, counters, {
      ipActivity: mergeIpActivity(current?.ipActivity, origin, { usedMemberPoint: memberPoint }),
    });

    logger.info('local: member point used', {
      steamId,
      memberPoint,
      reason,
      ip: origin.ip,
      country: origin.country,
    });
  }

  // 检查和记账是两次分开的读写，中间有空隙，并发下最多多放一次，不值得为此上事务
  /** 本地来源创建支付宝订单前的次数检查，超限抛 400。 */
  async assertOrderWithinLimit(steamId: number, origin: ClientOrigin = {}): Promise<void> {
    const current = await this.rateLimitRepository.findById(steamId.toString());
    const counters = getDailyCounters(current, getUtcMidnight(new Date()));
    if (counters.createdOrderCount >= LOCAL_DAILY_ORDER_CAP) {
      logger.warn('local: alipay order rejected', {
        steamId,
        reason: 'daily order cap',
        ip: origin.ip,
        country: origin.country,
      });
      throw new BadRequestException();
    }
  }

  /** 本地来源创建支付宝订单成功后累加当日次数。 */
  async recordOrder(steamId: number, origin: ClientOrigin = {}): Promise<void> {
    const today = getUtcMidnight(new Date());
    const current = await this.rateLimitRepository.findById(steamId.toString());
    const counters = getDailyCounters(current, today);
    counters.createdOrderCount += 1;
    await this.saveDailyCounters(steamId, current, today, counters, {
      ipActivity: mergeIpActivity(current?.ipActivity, origin, { createdOrderCount: 1 }),
    });
  }

  /** 支付成功后清零当日下单次数，让付过钱的玩家可以继续购买。 */
  async resetOrderCount(steamId: number): Promise<void> {
    const current = await this.rateLimitRepository.findById(steamId.toString());
    if (!current) {
      return;
    }

    const today = getUtcMidnight(new Date());
    const counters = getDailyCounters(current, today);
    counters.createdOrderCount = 0;
    await this.saveDailyCounters(steamId, current, today, counters);
  }

  // 不比对 matchId 去重：本机专用服的引擎会在不同局复用相同值。
  private async checkPlayerLimit(player: GameEndPlayerDto): Promise<PlayerCheck> {
    const steamId = player.steamId;
    let battlePoints = this.playerService.normalizeBattlePoints(player.battlePoints);
    const current = await this.rateLimitRepository.findById(steamId.toString());
    // 多人对局是先查完所有玩家再统一写回，两步之间可能跨过 UTC 零点；
    // today 由 check 算定并透传给 commit，避免写回时日期已经翻页，
    // 却带着查询时算出的旧一天的计数
    const today = getUtcMidnight(new Date());
    const counters = getDailyCounters(current, today);
    const reject = (reason: string): PlayerCheck => ({
      player,
      steamId,
      battlePoints,
      ok: false,
      reason,
      current,
      today,
      counters,
    });

    const existingPlayer = await this.playerService.findBySteamId(steamId);
    if (!existingPlayer) {
      return reject('player_not_found');
    }
    if (current?.lastRequestAt) {
      const elapsedMs = Date.now() - current.lastRequestAt.getTime();
      if (elapsedMs < COOLDOWN_MS) {
        return reject('cooldown');
      }
    }

    const remaining = Math.max(0, DAILY_POINT_CAP - counters.gameEndSeasonPoint);
    const reason = battlePoints > remaining ? 'daily_cap' : undefined;
    battlePoints = Math.min(battlePoints, remaining);
    return { player, steamId, battlePoints, ok: true, reason, current, counters, today };
  }

  // 唯一的写入口，要求调用方交出完整的三个计数：只更新其中一个再把 dailyDate 推到
  // 今天，会让另外两个昨天的值变成今天的
  private async saveDailyCounters(
    steamId: number,
    current: LocalRateLimit | null,
    today: Date,
    counters: DailyCounters,
    extra: Partial<LocalRateLimit> = {},
  ): Promise<void> {
    const next = {
      ...(current ?? { id: steamId.toString() }),
      ...extra,
      dailyDate: today,
      dailyGameEndSeasonPoint: counters.gameEndSeasonPoint,
      dailyUsedMemberPoint: counters.usedMemberPoint,
      dailyCreatedOrderCount: counters.createdOrderCount,
    } as LocalRateLimit;
    if (current) {
      await this.rateLimitRepository.update(next);
    } else {
      await this.rateLimitRepository.create(next);
    }
  }

  private async savePlayerGameEnd(
    check: PlayerCheck,
    gameEnd: GameEndDto,
    gameId: string,
    origin: ClientOrigin,
    context: GameEndRecordContext,
  ): Promise<number> {
    const counters = { ...check.counters };
    counters.gameEndSeasonPoint += check.battlePoints;
    const conductPenalty = isConductPenaltyAllowed(check, gameEnd);
    await this.saveDailyCounters(check.steamId, check.current, check.today, counters, {
      ...(conductPenalty ? { conductPenaltyDate: check.today } : {}),
      lastRequestAt: new Date(),
      lastRequestMatchId: gameEnd.matchId,
      ipActivity: mergeIpActivity(check.current?.ipActivity, origin, {
        gameEndCount: 1,
        gameEndSeasonPoint: check.battlePoints,
      }),
    });

    const awardedPoints = await this.playerService.upsertGameEnd(
      check.steamId,
      check.player.teamId === gameEnd.winnerTeamId,
      check.battlePoints,
      check.player.isDisconnected,
      gameEnd.playerCount >= 2 && (!check.player.isDisconnected || conductPenalty),
      gameId,
    );
    logger.info('game/end: recorded', {
      gameId,
      matchId: gameEnd.matchId,
      steamId: check.steamId,
      battlePoints: check.battlePoints,
      version: gameEnd.version,
      serverType: context.serverType,
      route: context.route,
      ip: origin.ip,
      country: origin.country,
    });
    return awardedPoints;
  }
}
