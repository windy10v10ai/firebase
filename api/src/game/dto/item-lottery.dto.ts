import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Min,
  ValidateNested,
} from 'class-validator';

export class ItemLotteryCandidateDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  name: string;

  @ApiProperty()
  @IsInt()
  level: number;
}

export class ItemLotteryRoundDto {
  @ApiProperty()
  @IsInt()
  @Min(0)
  dotaTimeSec: number;

  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  pool: string;

  @ApiProperty({ type: [ItemLotteryCandidateDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemLotteryCandidateDto)
  candidates: ItemLotteryCandidateDto[];

  // 缺省或空串都表示没选（刷新掉或到最后没选）
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  picked?: string;
}

export class ItemLotteryDto {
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

  @ApiProperty({ type: [ItemLotteryRoundDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => ItemLotteryRoundDto)
  rounds: ItemLotteryRoundDto[];
}
