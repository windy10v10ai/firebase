import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseArrayPipe,
  ParseBoolPipe,
  ParseIntPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';

import { MembersService } from '../members/members.service';
import { UsePlayerMemberPointsDto } from '../player/dto/use-player-member-points.dto';
import { PlayerService } from '../player/player.service';
import { AwakenHeroDto } from '../player-hero-awakening/dto/awaken-hero.dto';
import { EnsureRandomCandidatesDto } from '../player-hero-awakening/dto/ensure-random-candidates.dto';
import { PlayerHeroAwakeningService } from '../player-hero-awakening/player-hero-awakening.service';
import { UpgradePlayerPropertyDto } from '../player-property/dto/upgrade-player-property.dto';
import { PlayerPropertyService } from '../player-property/player-property.service';
import { AllowLocal } from '../util/auth/allow-local.decorator';
import { AllowViewOthers } from '../util/auth/allow-view-others.decorator';
import { AllowWeb } from '../util/auth/allow-web.decorator';
import { ClientOrigin, CurrentClientOrigin } from '../util/auth/client-origin.decorator';
import { CanViewPrivate, CurrentServerType } from '../util/auth/server-type.decorator';
import { SERVER_TYPE } from '../util/secret/secret.service';

import { PlayerInfoInclude } from './assemblers/player-dto.assembler';
import { CheckInResultDto } from './dto/check-in-result.dto';
import { PlayerInfoDto } from './dto/player-info.dto';
import { PlayerInfoService } from './player-info.service';

@ApiTags('Player Info')
@Controller('player')
export class PlayerInfoController {
  constructor(
    private readonly playerInfoService: PlayerInfoService,
    private readonly playerPropertyService: PlayerPropertyService,
    private readonly playerService: PlayerService,
    private readonly playerHeroAwakeningService: PlayerHeroAwakeningService,
    private readonly membersService: MembersService,
  ) {}

  @AllowLocal()
  @AllowWeb()
  @AllowViewOthers()
  @Get(':steamId/info')
  @ApiOperation({ summary: 'Get player info with optional includes' })
  @ApiQuery({
    name: 'include',
    required: false,
    description: 'Comma-separated list of optional fields: member, property, setting',
    example: 'member,property,setting',
  })
  async getPlayerInfo(
    @Param('steamId', ParseIntPipe) steamId: number,
    @Query('include', new ParseArrayPipe({ items: String, separator: ',', optional: true }))
    include: PlayerInfoInclude[] = [],
    @CanViewPrivate() canViewPrivate: boolean,
  ): Promise<PlayerInfoDto> {
    if (!canViewPrivate) {
      return this.playerInfoService.findPublicPlayerInfoBySteamId(steamId, include);
    }
    return this.playerInfoService.findPlayerInfoBySteamId(steamId, include);
  }

  @AllowLocal()
  @Post('/member-points/use')
  @ApiOperation({ summary: 'Use available member points' })
  async useMemberPoint(
    @Body() dto: UsePlayerMemberPointsDto,
    @CurrentServerType() serverType: SERVER_TYPE,
    @CurrentClientOrigin() origin: ClientOrigin,
  ): Promise<PlayerInfoDto> {
    return this.playerInfoService.useMemberPoint(dto, serverType, origin);
  }

  @AllowWeb()
  @Post(':steamId/check-in')
  @ApiOperation({ summary: "Claim today's check-in points" })
  async checkIn(@Param('steamId', ParseIntPipe) steamId: number): Promise<CheckInResultDto> {
    const memberPoint = await this.membersService.checkIn(steamId);
    const player = await this.playerInfoService.findPlayerInfoBySteamId(steamId, ['member']);
    return { memberPoint, player };
  }

  @AllowLocal()
  @AllowWeb()
  @Post(':steamId/check-in-board')
  @ApiOperation({ summary: "Flip a card for today's check-in board reward" })
  async checkInBoard(@Param('steamId', ParseIntPipe) steamId: number): Promise<PlayerInfoDto> {
    return this.playerInfoService.checkInBoard(steamId);
  }

  @AllowWeb()
  @Put(':steamId/property')
  @ApiOperation({ summary: 'Upgrade player property' })
  async upgradePlayerProperty(
    @Param('steamId', ParseIntPipe) steamId: number,
    @Body() dto: UpgradePlayerPropertyDto,
    @CurrentServerType() serverType: SERVER_TYPE,
  ): Promise<PlayerInfoDto> {
    await this.playerPropertyService.upgrade(
      { steamId, name: dto.name, level: dto.level },
      serverType,
    );
    return this.playerInfoService.findPlayerInfoBySteamId(
      steamId,
      serverType === SERVER_TYPE.WEB ? ['property', 'checkInBoard'] : ['property'],
    );
  }

  @AllowWeb()
  @Delete(':steamId/property')
  @ApiOperation({ summary: 'Reset player properties' })
  async resetPlayerProperty(
    @Param('steamId', ParseIntPipe) steamId: number,
    @Query('useMemberPoint', new ParseBoolPipe({ optional: true }))
    useMemberPoint: boolean | undefined,
    @Query('useVoucher', new ParseBoolPipe({ optional: true })) useVoucher: boolean | undefined,
    @CurrentServerType() serverType: SERVER_TYPE,
  ): Promise<PlayerInfoDto> {
    // 只有用券时可以不传 useMemberPoint；旧版 API 把它当必填，网站回滚后用券请求会被直接拒绝
    if (useMemberPoint === undefined && !useVoucher) {
      throw new BadRequestException();
    }
    await this.playerPropertyService.reset(
      steamId,
      useMemberPoint ?? false,
      serverType,
      useVoucher,
    );
    return this.playerInfoService.findPlayerInfoBySteamId(
      steamId,
      serverType === SERVER_TYPE.WEB ? ['property', 'checkInBoard'] : ['property'],
    );
  }

  @AllowWeb()
  @Put(':steamId/hero-awakening')
  @ApiOperation({ summary: 'Awaken a hero, spending season or member points' })
  async awakenHero(
    @Param('steamId', ParseIntPipe) steamId: number,
    @Body() dto: AwakenHeroDto,
    @CurrentServerType() serverType: SERVER_TYPE,
  ): Promise<PlayerInfoDto> {
    await this.playerHeroAwakeningService.awaken(
      steamId,
      dto.heroName,
      dto.useMemberPoint,
      serverType,
    );
    return this.playerInfoService.findPlayerInfoBySteamId(steamId, ['heroAwakening']);
  }

  @AllowWeb()
  @Put(':steamId/hero-awakening/random')
  @ApiOperation({ summary: 'Ensure random hero awakening candidates exist (idempotent, free)' })
  async ensureRandomHeroAwakeningCandidates(
    @Param('steamId', ParseIntPipe) steamId: number,
    @Body() dto: EnsureRandomCandidatesDto,
  ): Promise<{ candidates: string[] }> {
    const candidates = await this.playerHeroAwakeningService.ensureRandomCandidates(
      steamId,
      dto.candidates,
    );
    return { candidates };
  }
}
