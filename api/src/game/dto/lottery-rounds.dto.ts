import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

// 以后接入技能抽奖时在这里加一项
export const LOTTERY_TYPES = ['item'] as const;
export type LotteryType = (typeof LOTTERY_TYPES)[number];

export class LotteryCandidateDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsInt()
  level: number;
}

export class LotteryRoundDto {
  @ApiProperty({ enum: LOTTERY_TYPES })
  @IsIn(LOTTERY_TYPES)
  lotteryType: LotteryType;

  @ApiProperty()
  @IsInt()
  @Min(0)
  dotaTimeSec: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  pool: string;

  @ApiProperty({ type: [LotteryCandidateDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LotteryCandidateDto)
  candidates: LotteryCandidateDto[];

  // 缺省或空串都表示没选（刷新掉或到最后没选）
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  picked?: string;
}

export class LotteryRoundsDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  customMatchId: string;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  version: string;

  @ApiProperty()
  @IsInt()
  difficulty: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  playerCount: number;

  @ApiProperty()
  @IsInt()
  @Min(0)
  dotaTimeMsec: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  steamId: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  heroName: string;

  @ApiProperty()
  @IsInt()
  teamId: number;

  @ApiProperty()
  @IsBoolean()
  isWin: boolean;

  @ApiProperty({ type: [LotteryRoundDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => LotteryRoundDto)
  rounds: LotteryRoundDto[];
}
