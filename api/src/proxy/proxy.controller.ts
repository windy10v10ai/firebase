import {
  BadRequestException,
  Controller,
  Get,
  Header,
  NotFoundException,
  ParseArrayPipe,
  ParseIntPipe,
  Query,
  UseFilters,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';

import { AlipayService } from '../alipay/alipay.service';
import { CreateAlipayOrderDto } from '../alipay/dto/create-alipay-order.dto';
import { AnalyticsService } from '../analytics/analytics.service';
import { GameEndDto } from '../analytics/dto/game-end-dto';
import { createGameEndRecordContext } from '../bigquery/game-end-rows';
import { RefreshDailyTaskDto } from '../daily-task/dto/refresh-daily-task.dto';
import { DailyTaskService } from '../daily-task/services/daily-task.service';
import { CreateFeedbackDto } from '../feedback/dto/create-feedback.dto';
import { FeedbackService } from '../feedback/feedback.service';
import { HeroItemUsageDto } from '../game/dto/hero-item-usage.dto';
import { LotteryRoundsDto } from '../game/dto/lottery-rounds.dto';
import { ProbeResponse } from '../game/dto/probe.response';
import { GameService } from '../game/game.service';
import { LocalHostService } from '../local-host/local-host.service';
import { ConductPlayerDto } from '../player/dto/conduct-player.dto';
import { UpdatePlayerGamePresetDto } from '../player/dto/update-player-game-preset.dto';
import { UpdatePlayerSettingDto } from '../player/dto/update-player-setting.dto';
import { UsePlayerMemberPointsDto } from '../player/dto/use-player-member-points.dto';
import { PlayerConductService } from '../player/player-conduct.service';
import { PlayerGamePresetService } from '../player/player-game-preset.service';
import { PlayerSettingService } from '../player/player-setting.service';
import { PlayerStatsRadarService } from '../player/player-stats-radar.service';
import { PlayerInfoInclude } from '../player-info/assemblers/player-dto.assembler';
import { PlayerInfoDto } from '../player-info/dto/player-info.dto';
import { PlayerInfoService } from '../player-info/player-info.service';
import { AllowLocal } from '../util/auth/allow-local.decorator';
import { AllowQueryKey } from '../util/auth/allow-query-key.decorator';
import { ClientOrigin, CurrentClientOrigin } from '../util/auth/client-origin.decorator';
import { Public } from '../util/auth/public.decorator';
import { CurrentServerType } from '../util/auth/server-type.decorator';
import { timeStep } from '../util/request-timing';
import { SERVER_TYPE } from '../util/secret/secret.service';

import { buildProxyBridgePageHtml } from './proxy-bridge-page';
import { ProxyExceptionFilter } from './proxy-exception.filter';
import { decodeProxyBody } from './proxy-request.util';
import { buildProxySuccessHtml, validateRequestId } from './proxy-response.util';

// 游廊多人对局发不出 HTTP 请求，由代发玩家的客户端网页控件代为访问，
// 每个玩家拆成 game-start、player-info 两个并行请求，回来后按字段浅合并
const PROXY_GAME_START_INCLUDE: PlayerInfoInclude[] = ['member', 'setting', 'statsLifetime'];

// title 上限 4096，五天历史留出约三成余量给候选对象以后新增的字段
const PROXY_DAILY_TASK_HISTORY_DAYS = 5;

@ApiExcludeController()
@AllowLocal()
@AllowQueryKey()
@UseFilters(ProxyExceptionFilter)
@Controller('proxy')
export class ProxyController {
  constructor(
    private readonly gameService: GameService,
    private readonly analyticsService: AnalyticsService,
    private readonly playerInfoService: PlayerInfoService,
    private readonly localHostService: LocalHostService,
    private readonly dailyTaskService: DailyTaskService,
    private readonly playerSettingService: PlayerSettingService,
    private readonly playerGamePresetService: PlayerGamePresetService,
    private readonly playerConductService: PlayerConductService,
    private readonly alipayService: AlipayService,
    private readonly feedbackService: FeedbackService,
    private readonly playerStatsRadarService: PlayerStatsRadarService,
  ) {}

  // 游戏客户端网页控件的中转页，不含玩家数据，所以不要 key；
  // 带 country 参数时页面内容随请求来源国家变化，no-store 防止任何一层缓存把一个国家的页面给另一个国家
  @Public()
  @Get('bridge')
  @Header('Cache-Control', 'private, no-store')
  @Header('Content-Type', 'text/html; charset=utf-8')
  bridge(
    @Query('country') country: string | undefined,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): string {
    return buildProxyBridgePageHtml(country !== undefined, origin.country);
  }

  // 对应 GET /game/probe
  @Get('game-probe')
  gameProbe(
    @Query('requestId') requestId: string,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): string {
    validateRequestId(requestId);
    const body: ProbeResponse = { country: origin.country };
    return buildProxySuccessHtml(requestId, body);
  }

  // 对应 GET /game/start
  @Get('game-start')
  async gameStart(
    @Query('requestId') requestId: string,
    @Query('steamIds', new ParseArrayPipe({ items: Number, separator: ',' }))
    steamIds: number[],
    @Query('matchId', new ParseIntPipe()) matchId: number,
    @Query('version') version: string,
    @CurrentServerType() serverType: SERVER_TYPE,
  ): Promise<string> {
    validateRequestId(requestId);
    const result = await this.gameService.start(
      steamIds,
      matchId,
      version,
      serverType,
      PROXY_GAME_START_INCLUDE,
    );
    return buildProxySuccessHtml(requestId, result);
  }

  // 对应 GET /daily-task/:steamId。只回最近几天历史，今日部分开局时已下发，不重复占 title
  @Get('daily-task')
  async dailyTask(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
  ): Promise<string> {
    validateRequestId(requestId);
    const { history = [] } = await this.dailyTaskService.getSnapshotWithHistory(steamId);
    return buildProxySuccessHtml(requestId, {
      steamId,
      history: history.slice(0, PROXY_DAILY_TASK_HISTORY_DAYS),
    });
  }

  // 对应 POST /daily-task/refresh
  @Get('daily-task-refresh-post')
  async dailyTaskRefreshPost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(RefreshDailyTaskDto, body);
    const snapshot = await this.dailyTaskService.refresh(dto.steamId, dto.dayId);
    return buildProxySuccessHtml(requestId, snapshot);
  }

  // 对应 GET /player/:steamId/info
  @Get('player-info')
  async playerInfo(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
    @Query('include', new ParseArrayPipe({ items: String, separator: ',', optional: true }))
    include: PlayerInfoInclude[] = [],
  ): Promise<string> {
    validateRequestId(requestId);
    // 新玩家可能还没经过 game-start 建档，把「查无此人」当成「没有可选字段」，不算失败
    const player = await this.findPlayerInfoOrUndefined(steamId, include);
    return buildProxySuccessHtml(requestId, player ?? {});
  }

  // 对应 GET /player/:steamId/stats/radar
  @Get('player-stats-radar')
  async playerStatsRadar(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
  ): Promise<string> {
    validateRequestId(requestId);
    const radar = await this.playerStatsRadarService.getRadar(steamId);
    return buildProxySuccessHtml(requestId, radar);
  }

  // 对应 POST /game/end/local。一条请求只带一个玩家，逐人过限额与冷却；
  // 整场事件 gameEndMatch 凑不齐全场数据，不在这条路径上发，只发按玩家的 gameEndPlayerBot
  @Get('game-end-local-post')
  async gameEndLocalPost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
    @CurrentClientOrigin() origin: ClientOrigin,
    @CurrentServerType() serverType: SERVER_TYPE,
  ): Promise<string> {
    validateRequestId(requestId);
    const gameEnd = await decodeProxyBody(GameEndDto, body);
    if (gameEnd.players.length !== 1) {
      throw new BadRequestException();
    }
    const context = createGameEndRecordContext(serverType, 'proxy');
    const settlement = await timeStep('recordGameEnd', () =>
      this.localHostService.recordGameEnd(gameEnd, context.gameId, origin, context),
    );
    if (settlement.recorded) {
      await timeStep('playerStats', () => this.gameService.recordPlayerStats(gameEnd, context));
      await timeStep('ga4GameEnd', () =>
        this.analyticsService.gameEndPlayerBot(settlement.analyticsGameEnd, serverType),
      );
    }
    return buildProxySuccessHtml(requestId, { recorded: settlement.recorded });
  }

  @Get('game-hero-item-usage-post')
  async gameHeroItemUsagePost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const usage = await decodeProxyBody(HeroItemUsageDto, body);
    await this.gameService.recordHeroItemUsage(usage);
    return buildProxySuccessHtml(requestId, {});
  }

  @Get('game-lottery-rounds-post')
  async gameLotteryRoundsPost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const lottery = await decodeProxyBody(LotteryRoundsDto, body);
    await this.gameService.recordLotteryRounds(lottery);
    return buildProxySuccessHtml(requestId, {});
  }

  // 对应 PUT /player/:id/setting
  @Get('player-setting-put')
  async playerSettingPut(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(UpdatePlayerSettingDto, body);
    const setting = await this.playerSettingService.update(steamId.toString(), dto);
    return buildProxySuccessHtml(requestId, setting);
  }

  // 对应 PUT /player/:id/game-preset
  @Get('player-game-preset-put')
  async playerGamePresetPut(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(UpdatePlayerGamePresetDto, body);
    const setting = await this.playerGamePresetService.update(steamId.toString(), dto);
    return buildProxySuccessHtml(requestId, setting);
  }

  // 对应 POST /player/member-points/use
  @Get('player-member-points-use-post')
  async playerMemberPointsUsePost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
    @CurrentServerType() serverType: SERVER_TYPE,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(UsePlayerMemberPointsDto, body);
    const player = await this.playerInfoService.useMemberPoint(dto, serverType, origin);
    return buildProxySuccessHtml(requestId, player);
  }

  // 对应 POST /player/:steamId/check-in-board，没有请求体
  @Get('player-check-in-board-post')
  async playerCheckInBoardPost(
    @Query('requestId') requestId: string,
    @Query('steamId', ParseIntPipe) steamId: number,
  ): Promise<string> {
    validateRequestId(requestId);
    const player = await this.playerInfoService.checkInBoard(steamId);
    return buildProxySuccessHtml(requestId, player);
  }

  // 对应 POST /player/conduct
  @Get('player-conduct-post')
  async playerConductPost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(ConductPlayerDto, body);
    const player = await this.playerConductService.conduct(dto);
    return buildProxySuccessHtml(requestId, player);
  }

  // 对应 POST /feedback
  @Get('feedback-post')
  async feedbackPost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(CreateFeedbackDto, body);
    await this.feedbackService.create(dto, origin);
    return buildProxySuccessHtml(requestId, {});
  }

  // 对应 POST /alipay/order/create
  @Get('alipay-order-create-post')
  async alipayOrderCreatePost(
    @Query('requestId') requestId: string,
    @Query('body') body: string,
    @CurrentServerType() serverType: SERVER_TYPE,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): Promise<string> {
    validateRequestId(requestId);
    const dto = await decodeProxyBody(CreateAlipayOrderDto, body);
    const order = await this.alipayService.createOrder(dto, serverType, origin);
    return buildProxySuccessHtml(requestId, order);
  }

  // 对应 GET /alipay/order/query
  @Get('alipay-order-query')
  async alipayOrderQuery(
    @Query('requestId') requestId: string,
    @Query('outTradeNo') outTradeNo: string,
  ): Promise<string> {
    validateRequestId(requestId);
    if (!outTradeNo) {
      throw new BadRequestException();
    }
    const status = await this.alipayService.getOrderStatus(outTradeNo);
    return buildProxySuccessHtml(requestId, status);
  }

  private async findPlayerInfoOrUndefined(
    steamId: number,
    include: PlayerInfoInclude[],
  ): Promise<PlayerInfoDto | undefined> {
    try {
      return await this.playerInfoService.findPlayerInfoBySteamId(steamId, include);
    } catch (error) {
      if (error instanceof NotFoundException) {
        return undefined;
      }
      throw error;
    }
  }
}
