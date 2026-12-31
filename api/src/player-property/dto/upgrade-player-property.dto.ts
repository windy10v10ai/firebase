import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsString, Max, Min } from 'class-validator';

const PROPERTY_MAX_LEVEL = 8;

export class UpgradePlayerPropertyDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;
  @ApiProperty({ description: '升到的目标等级，不是增量' })
  @IsInt()
  @Min(1)
  @Max(PROPERTY_MAX_LEVEL)
  level: number;
}
