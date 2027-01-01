import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { logger } from 'firebase-functions';
import { BaseFirestoreRepository } from 'fireorm';
import { InjectRepository } from 'nestjs-fireorm';

import { MembersService } from '../members/members.service';
import { PlayerService } from '../player/player.service';

import {
  BOARD_SIZE,
  CHECK_IN_BOARD_START,
  FLIP_POOL,
  FlipCard,
  HolidayGiftId,
  holidayGiftEnd,
  holidayGiftOn,
  prizesFor,
} from './check-in-board.config';
import { CheckInBoardDto, CheckInGiftDto } from './dto/check-in-board.dto';
import { CheckInBoard, CheckInFlip } from './entities/check-in-board.entity';

const CHECK_IN_BOARD_REASON = 'check_in_board';

/** UTC 月份，YYYY-MM */
export function toPeriod(now: Date): string {
  return now.toISOString().slice(0, 7);
}

/** UTC 日期，YYYY-MM-DD */
export function toDay(now: Date): string {
  return now.toISOString().slice(0, 10);
}

function isOpen(now: Date): boolean {
  return now >= CHECK_IN_BOARD_START;
}

/** 按权重抽一张牌，random 返回 [0, 1)。 */
export function pickFlipCard(random: () => number = Math.random): FlipCard {
  const totalWeight = FLIP_POOL.reduce((sum, card) => sum + card.weight, 0);
  let point = random() * totalWeight;
  for (const card of FLIP_POOL) {
    if (point < card.weight) {
      return card;
    }
    point -= card.weight;
  }
  return FLIP_POOL[FLIP_POOL.length - 1];
}

@Injectable()
export class CheckInBoardService {
  constructor(
    @InjectRepository(CheckInBoard)
    private readonly boardRepository: BaseFirestoreRepository<CheckInBoard>,
    private readonly playerService: PlayerService,
    private readonly membersService: MembersService,
  ) {}

  /** 签到板与大奖表，未到开放时间返回 undefined。 */
  async getBoard(steamId: number, now = new Date()): Promise<CheckInBoardDto | undefined> {
    if (!isOpen(now)) {
      return undefined;
    }
    const period = toPeriod(now);
    const board = await this.boardRepository.findById(boardId(steamId, period));
    return toBoardDto(period, board?.flips ?? [], board?.claimedGifts ?? [], now);
  }

  /** 完成今天的签到：大奖格只发大奖，其余由服务器抽一张积分牌，领取期内附带节日礼包，返回刚写入的签到板。 */
  async checkIn(steamId: number, now = new Date(), random = Math.random): Promise<CheckInBoardDto> {
    if (!isOpen(now)) {
      throw new ForbiddenException('check_in_closed');
    }
    const period = toPeriod(now);
    const day = toDay(now);
    const id = boardId(steamId, period);
    const board = await this.boardRepository.findById(id);
    const flips = board?.flips ?? [];
    if (flips[flips.length - 1]?.day === day) {
      throw new ConflictException('check_in_done');
    }
    if (flips.length >= BOARD_SIZE) {
      throw new ConflictException('check_in_full');
    }

    // 新账号没有玩家档案，发奖和返回玩家信息都需要它
    await this.playerService.getOrNewPlayerBySteamId(steamId);

    const prize = prizesFor(period).find((item) => item.at === flips.length + 1);
    let flip: CheckInFlip;
    if (prize) {
      flip = { day, prize: { type: prize.type, amount: prize.amount } };
    } else {
      const card = pickFlipCard(random);
      flip = { day, type: card.type, amount: card.amount };
    }

    const claimedGifts = board?.claimedGifts ?? [];
    const gift = giftDto(day, claimedGifts);
    const claimedGift = gift?.status === 'claimable' ? gift : undefined;
    const nextClaimedGifts = claimedGift ? [...claimedGifts, claimedGift.id] : claimedGifts;

    // 先落签到板再发奖：发奖中途出错最多少给一次，不会重复发
    const nextFlips = [...flips, flip];
    if (board) {
      board.flips = nextFlips;
      if (claimedGift) {
        board.claimedGifts = nextClaimedGifts;
      }
      await this.boardRepository.update(board);
    } else {
      await this.boardRepository.create({
        id,
        steamId,
        period,
        flips: nextFlips,
        ...(claimedGift && { claimedGifts: nextClaimedGifts }),
      });
    }

    const grants: CheckInFlip[] = [
      flip,
      ...(claimedGift?.rewards ?? []).map((reward) => ({ day, prize: reward })),
    ];
    for (const [index, item] of grants.entries()) {
      try {
        await this.grant(steamId, item);
      } catch (error) {
        logger.error('[Check In Board] grant failed, needs manual compensation', {
          steamId,
          period,
          flip,
          giftId: claimedGift?.id,
          ungranted: grants.slice(index),
          error,
        });
        throw error;
      }
    }
    return toBoardDto(period, nextFlips, nextClaimedGifts, now);
  }

  private async grant(steamId: number, flip: CheckInFlip): Promise<void> {
    const source = { reason: CHECK_IN_BOARD_REASON };
    if (flip.prize?.type === 'memberDays') {
      await this.membersService.addGiftDays(steamId, flip.prize.amount, source);
    } else if (flip.prize?.type === 'resetVoucher') {
      await this.playerService.addResetVoucher(steamId, flip.prize.amount);
    } else if (flip.prize?.type === 'season') {
      await this.playerService.upsertAddPoint(
        steamId,
        { seasonPointTotal: flip.prize.amount },
        source,
      );
    } else if (flip.type && flip.amount) {
      await this.playerService.upsertAddPoint(
        steamId,
        flip.type === 'season'
          ? { seasonPointTotal: flip.amount }
          : { memberPointTotal: flip.amount },
        source,
      );
    }
  }
}

function toBoardDto(
  period: string,
  flips: CheckInFlip[],
  claimedGifts: HolidayGiftId[],
  now: Date,
): CheckInBoardDto {
  const day = toDay(now);
  const gift = giftDto(day, claimedGifts);
  return {
    period,
    checkedToday: flips[flips.length - 1]?.day === day,
    flips,
    prizes: [...prizesFor(period)],
    ...(gift && { gift }),
  };
}

function giftDto(day: string, claimedGifts: HolidayGiftId[]): CheckInGiftDto | undefined {
  const gift = holidayGiftOn(day);
  if (!gift) {
    return undefined;
  }
  let status: CheckInGiftDto['status'] = 'claimable';
  if (claimedGifts.includes(gift.id)) {
    status = 'claimed';
  } else if (day < gift.start) {
    status = 'upcoming';
  }
  return {
    id: gift.id,
    start: gift.start,
    end: holidayGiftEnd(gift),
    rewards: [...gift.rewards],
    status,
  };
}

function boardId(steamId: number, period: string): string {
  return `${steamId}_${period}`;
}
