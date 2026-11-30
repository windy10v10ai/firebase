import { Module } from '@nestjs/common';
import { FireormModule } from 'nestjs-fireorm';

import { MembersModule } from '../members/members.module';
import { PlayerModule } from '../player/player.module';

import { CheckInBoardService } from './check-in-board.service';
import { CheckInBoard } from './entities/check-in-board.entity';

@Module({
  imports: [FireormModule.forFeature([CheckInBoard]), PlayerModule, MembersModule],
  providers: [CheckInBoardService],
  exports: [CheckInBoardService],
})
export class CheckInBoardModule {}
