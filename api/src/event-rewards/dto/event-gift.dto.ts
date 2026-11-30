import { ApiProperty } from '@nestjs/swagger';

export class EventGiftDto {
  @ApiProperty()
  claimed: boolean;
  @ApiProperty()
  memberDays: number;
}
