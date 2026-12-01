import { Injectable } from '@nestjs/common';

import { CheckInBoardService } from '../../check-in-board/check-in-board.service';
import { MemberDto } from '../../members/dto/member.dto';
import { MembersService } from '../../members/members.service';
import { Player } from '../../player/entities/player.entity';
import { PlayerLevelHelper } from '../../player/helpers/player-level.helper';
import { PlayerSettingService } from '../../player/player-setting.service';
import { PlayerStatsLifetimeService } from '../../player/player-stats-lifetime.service';
import { PlayerHeroAwakeningService } from '../../player-hero-awakening/player-hero-awakening.service';
import { PlayerPropertyService } from '../../player-property/player-property.service';
import { PlayerInfoDto } from '../dto/player-info.dto';

export type PlayerInfoInclude =
  'member' | 'property' | 'setting' | 'statsLifetime' | 'heroAwakening' | 'checkInBoard';

@Injectable()
export class PlayerDtoAssembler {
  constructor(
    private readonly playerPropertyService: PlayerPropertyService,
    private readonly playerSettingService: PlayerSettingService,
    private readonly membersService: MembersService,
    private readonly playerStatsLifetimeService: PlayerStatsLifetimeService,
    private readonly playerHeroAwakeningService: PlayerHeroAwakeningService,
    private readonly checkInBoardService: CheckInBoardService,
  ) {}

  async assemblePlayerInfoDto(
    player: Player,
    include: PlayerInfoInclude[],
  ): Promise<PlayerInfoDto> {
    const dto = player as PlayerInfoDto;
    // 玩家文档不保证带这两个计数，接口按 number 对外承诺
    dto.commendCount = dto.commendCount ?? 0;
    dto.reportCount = dto.reportCount ?? 0;

    this.calculateLevelData(dto);
    dto.useableLevel = this.calculateUseableLevel(dto);
    this.calculateUseablePoints(dto);

    const [properties, playerSetting, member, statsLifetime, heroAwakenings, checkInBoard] =
      await Promise.all([
        include.includes('property') ? this.playerPropertyService.findBySteamId(+player.id) : null,
        include.includes('setting')
          ? this.playerSettingService.getPlayerSettingOrGenerateDefault(player.id)
          : null,
        include.includes('member') ? this.membersService.findOne(+player.id) : null,
        include.includes('statsLifetime')
          ? this.playerStatsLifetimeService.findBySteamId(+player.id)
          : null,
        include.includes('heroAwakening')
          ? this.playerHeroAwakeningService.findBySteamId(+player.id)
          : null,
        include.includes('checkInBoard')
          ? this.checkInBoardService.getBoard(+player.id)
          : undefined,
      ]);

    if (include.includes('property')) {
      dto.properties = properties ?? [];
    }
    if (include.includes('setting')) {
      dto.playerSetting = playerSetting;
    }
    if (include.includes('member') && member) {
      dto.member = new MemberDto(member);
      dto.checkIn = { memberPoint: this.membersService.getCheckInPoints(member) };
    }
    if (include.includes('statsLifetime')) {
      dto.statsLifetime = statsLifetime ?? undefined;
    }
    if (checkInBoard) {
      dto.checkInBoard = checkInBoard;
    }
    // 洗点券只随签到板一起给本人，其余调用方不应看到
    if (!include.includes('checkInBoard')) {
      delete dto.resetVoucher;
    }
    if (include.includes('heroAwakening')) {
      dto.awakenedHeroes = (heroAwakenings ?? []).map(({ heroName }) => heroName);
    }

    return dto;
  }

  private calculateLevelData(dto: PlayerInfoDto): void {
    const seasonPointTotal = dto.seasonPointTotal ?? 0;
    const memberPointTotal = dto.memberPointTotal ?? 0;

    const seasonLevel = PlayerLevelHelper.getSeasonLevelBuyPoint(seasonPointTotal);
    dto.seasonLevel = seasonLevel;
    dto.seasonCurrrentLevelPoint =
      seasonPointTotal - PlayerLevelHelper.getSeasonTotalPoint(seasonLevel);
    dto.seasonNextLevelPoint = PlayerLevelHelper.getSeasonNextLevelPoint(seasonLevel);

    const memberLevel = PlayerLevelHelper.getMemberLevelBuyPoint(memberPointTotal);
    dto.memberLevel = memberLevel;
    dto.memberCurrentLevelPoint =
      memberPointTotal - PlayerLevelHelper.getMemberTotalPoint(memberLevel);
    dto.memberNextLevelPoint = PlayerLevelHelper.getMemberNextLevelPoint(memberLevel);

    dto.totalLevel = seasonLevel + memberLevel;
  }

  private calculateUseableLevel(dto: PlayerInfoDto): number {
    return dto.totalLevel - (dto.usedLevel ?? 0);
  }

  private calculateUseablePoints(dto: PlayerInfoDto): void {
    dto.useableSeasonPoint = Math.max(0, (dto.seasonPointTotal ?? 0) - (dto.usedSeasonPoint ?? 0));
    dto.useableMemberPoint = Math.max(0, (dto.memberPointTotal ?? 0) - (dto.usedMemberPoint ?? 0));
  }
}
