import { Module } from '@nestjs/common';

import { AnalyticsModule } from '../analytics/analytics.module';
import { CheckInBoardModule } from '../check-in-board/check-in-board.module';
import { LocalHostModule } from '../local-host/local-host.module';
import { MembersModule } from '../members/members.module';
import { PlayerModule } from '../player/player.module';
import { PlayerHeroAwakeningModule } from '../player-hero-awakening/player-hero-awakening.module';
import { PlayerPropertyModule } from '../player-property/player-property.module';

import { PlayerDtoAssembler } from './assemblers/player-dto.assembler';
import { PlayerInfoController } from './player-info.controller';
import { PlayerInfoService } from './player-info.service';

@Module({
  imports: [
    PlayerModule,
    MembersModule,
    PlayerPropertyModule,
    AnalyticsModule,
    PlayerHeroAwakeningModule,
    LocalHostModule,
    CheckInBoardModule,
  ],
  controllers: [PlayerInfoController],
  providers: [PlayerInfoService, PlayerDtoAssembler],
  exports: [PlayerInfoService],
})
export class PlayerInfoModule {}
