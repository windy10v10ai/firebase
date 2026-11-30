import { ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { BaseFirestoreRepository } from 'fireorm';
import { InjectRepository } from 'nestjs-fireorm';

import { MembersService } from '../members/members.service';
import { PlayerService } from '../player/player.service';

import { EventGiftDto } from './dto/event-gift.dto';
import { EventReward } from './entities/event-reward.entity';

// 网站领取的活动礼物独立于开局发奖的活动位，两者可以同时进行、互不覆盖
const EVENT_GIFT_START = new Date('2026-12-01T00:00:00.000Z');
const EVENT_GIFT_END = new Date('2026-12-31T23:59:59.999Z');
const EVENT_GIFT_MEMBER_DAYS = 7;

@Injectable()
export class EventRewardsService {
  constructor(
    @InjectRepository(EventReward)
    private readonly eventRewardsRepository: BaseFirestoreRepository<EventReward>,
    private readonly playerService: PlayerService,
    private readonly membersService: MembersService,
  ) {}

  /** 网站活动礼物的领取状态，领取期以外返回 undefined */
  async getEventGift(steamId: number, now = new Date()): Promise<EventGiftDto | undefined> {
    if (!isEventGiftOpen(now)) {
      return undefined;
    }
    const reward = await this.eventRewardsRepository.findById(steamId.toString());
    return {
      claimed: Boolean(reward?.anniversary6),
      memberDays: EVENT_GIFT_MEMBER_DAYS,
    };
  }

  /** 在网站上领取活动礼物，每个账号限一次 */
  async claimEventGift(steamId: number, now = new Date()): Promise<void> {
    if (!isEventGiftOpen(now)) {
      throw new ForbiddenException('event_gift_closed');
    }
    const id = steamId.toString();
    const reward = await this.eventRewardsRepository.findById(id);
    if (reward?.anniversary6) {
      throw new ConflictException('event_gift_claimed');
    }

    // 响应要返回玩家信息，新账号此时还没有玩家档案
    await this.playerService.getOrNewPlayerBySteamId(steamId);
    await this.membersService.addGiftDays(steamId, EVENT_GIFT_MEMBER_DAYS, {
      reason: 'event_reward',
    });
    if (reward) {
      reward.anniversary6 = true;
      await this.eventRewardsRepository.update(reward);
    } else {
      await this.eventRewardsRepository.create({ id, steamId, anniversary6: true });
    }
  }

  async getRewardResults(steamIds: number[]): Promise<
    {
      steamId: number;
      result: EventReward | undefined;
    }[]
  > {
    const ids = steamIds.map((id) => id.toString());
    const eventRewards = await this.eventRewardsRepository.whereIn('id', ids).find();

    return steamIds.map((steamId) => ({
      steamId,
      result: eventRewards.find((r) => r.steamId === steamId),
    }));
  }

  async setReward(steamId: number): Promise<void> {
    const id = steamId.toString();
    const eventReward = await this.eventRewardsRepository.findById(id);
    if (!eventReward) {
      // create
      await this.eventRewardsRepository.create({
        id,
        steamId,
        // FIXME 活动每次需要更新（共 5 处，搜索「FIXME 活动」逐一改全，漏一处会重复发放或发不出）：新玩家的领取字段
        compensation20261024: true,
      });
    } else {
      // update
      // FIXME 活动每次需要更新（共 5 处，搜索「FIXME 活动」逐一改全，漏一处会重复发放或发不出）：已有记录玩家的领取字段
      eventReward.compensation20261024 = true;
      await this.eventRewardsRepository.update(eventReward);
    }
  }
}

function isEventGiftOpen(now: Date): boolean {
  return now >= EVENT_GIFT_START && now <= EVENT_GIFT_END;
}
