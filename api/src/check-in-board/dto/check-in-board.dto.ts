import { ApiProperty } from '@nestjs/swagger';

import { CheckInFlipType, CheckInPrizeType } from '../check-in-board.config';

export class CheckInPrizeDto {
  @ApiProperty({ enum: ['memberDays', 'resetVoucher', 'season'] })
  type: CheckInPrizeType;
  @ApiProperty()
  amount: number;
}

export class CheckInFlipDto {
  @ApiProperty()
  day: string;
  @ApiProperty({ required: false, enum: ['season', 'member'] })
  type?: CheckInFlipType;
  @ApiProperty({ required: false })
  amount?: number;
  @ApiProperty({ required: false, type: CheckInPrizeDto })
  prize?: CheckInPrizeDto;
}

export class CheckInPrizeSlotDto extends CheckInPrizeDto {
  @ApiProperty()
  at: number;
}

export class CheckInBoardDto {
  @ApiProperty()
  period: string;
  @ApiProperty()
  checkedToday: boolean;
  @ApiProperty({ type: [CheckInFlipDto] })
  flips: CheckInFlipDto[];
  @ApiProperty({ type: [CheckInPrizeSlotDto] })
  prizes: CheckInPrizeSlotDto[];
}
