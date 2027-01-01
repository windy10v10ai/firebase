import { ApiProperty } from '@nestjs/swagger';

import {
  CheckInFlipType,
  CheckInPrizeType,
  HOLIDAY_GIFT_IDS,
  HolidayGiftId,
  HolidayGiftReward,
} from '../check-in-board.config';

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

export class CheckInGiftRewardDto implements HolidayGiftReward {
  @ApiProperty({ enum: ['season', 'memberDays'] })
  type: HolidayGiftReward['type'];
  @ApiProperty()
  amount: number;
}

export type CheckInGiftStatus = 'upcoming' | 'claimable' | 'claimed';

export class CheckInGiftDto {
  @ApiProperty({ enum: HOLIDAY_GIFT_IDS })
  id: HolidayGiftId;
  @ApiProperty({ description: '领取期首日，UTC 日期 YYYY-MM-DD' })
  start: string;
  @ApiProperty({ description: '领取期最后一天（含），UTC 日期 YYYY-MM-DD' })
  end: string;
  @ApiProperty({ type: [CheckInGiftRewardDto] })
  rewards: CheckInGiftRewardDto[];
  @ApiProperty({ enum: ['upcoming', 'claimable', 'claimed'] })
  status: CheckInGiftStatus;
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
  @ApiProperty({ required: false, type: CheckInGiftDto })
  gift?: CheckInGiftDto;
}
