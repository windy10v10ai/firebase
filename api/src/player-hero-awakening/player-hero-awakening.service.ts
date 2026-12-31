import { randomInt } from 'node:crypto';

import { BadRequestException, Injectable } from '@nestjs/common';
import { FieldValue } from 'firebase-admin/firestore';
import { logger } from 'firebase-functions';
import { BaseFirestoreRepository } from 'fireorm';
import { InjectRepository } from 'nestjs-fireorm';

import { AnalyticsService } from '../analytics/analytics.service';
import { GetHeroId } from '../analytics/data/hero-data';
import { PlayerService } from '../player/player.service';
import { SERVER_TYPE } from '../util/secret/secret.service';

import { AWAKEN_HERO_NAMES } from './data/awaken-heroes';
import { PlayerHeroAwakening } from './entities/player-hero-awakening.entity';
import { HeroAwakeningItem } from './types/hero-awakening-item.types';

const HERO_AWAKENING_SEASON_POINT_COST = 8000;
const HERO_AWAKENING_SEASON_POINT_COST_RANDOM = 4000;
const HERO_AWAKENING_MEMBER_POINT_COST = 4000;
const HERO_AWAKENING_MEMBER_POINT_COST_RANDOM = 2000;
const HERO_AWAKENING_REASON = 'hero_awakening';
const HERO_AWAKENING_REASON_RANDOM = 'hero_awakening_random';
const RANDOM_CANDIDATE_COUNT = 3;

@Injectable()
export class PlayerHeroAwakeningService {
  constructor(
    @InjectRepository(PlayerHeroAwakening)
    private readonly playerHeroAwakeningRepository: BaseFirestoreRepository<PlayerHeroAwakening>,
    private readonly playerService: PlayerService,
    private readonly analyticsService: AnalyticsService,
  ) {}

  async awaken(
    steamId: number,
    heroName: string,
    useMemberPoint: boolean,
    serverType: SERVER_TYPE,
  ): Promise<void> {
    GetHeroId(heroName);

    const player = await this.playerService.findBySteamId(steamId);
    if (!player) {
      throw new BadRequestException();
    }

    const existing = await this.findBySteamId(steamId);
    if (existing.some((a) => a.heroName === heroName)) {
      logger.warn('[Hero Awakening] awaken no-op: already awakened', { steamId, heroName });
      return;
    }

    const doc = await this.findOrCreateDoc(steamId);
    const isRandomHit = doc.randomCandidates?.candidates.includes(heroName) ?? false;

    const item: HeroAwakeningItem = { heroName };
    const reason = isRandomHit ? HERO_AWAKENING_REASON_RANDOM : HERO_AWAKENING_REASON;

    const cost = this.resolveCost(useMemberPoint, isRandomHit);
    if (useMemberPoint) {
      const useableMemberPoint = (player.memberPointTotal ?? 0) - (player.usedMemberPoint ?? 0);
      if (useableMemberPoint < cost) {
        throw new BadRequestException();
      }
      await this.playerService.upsertAddPoint(steamId, { usedMemberPoint: cost }, { reason });
      item.usedMemberPoint = cost;
    } else {
      const useableSeasonPoint = (player.seasonPointTotal ?? 0) - (player.usedSeasonPoint ?? 0);
      if (useableSeasonPoint < cost) {
        throw new BadRequestException();
      }
      await this.playerService.upsertAddPoint(steamId, { usedSeasonPoint: cost }, { reason });
      item.usedSeasonPoint = cost;
    }
    await this.saveAwakening(doc, item, isRandomHit);
    await this.analyticsService.playerUsePoint(steamId, cost, useMemberPoint, reason, serverType);
  }

  private resolveCost(useMemberPoint: boolean, isRandomHit: boolean): number {
    if (useMemberPoint) {
      return isRandomHit
        ? HERO_AWAKENING_MEMBER_POINT_COST_RANDOM
        : HERO_AWAKENING_MEMBER_POINT_COST;
    }
    return isRandomHit ? HERO_AWAKENING_SEASON_POINT_COST_RANDOM : HERO_AWAKENING_SEASON_POINT_COST;
  }

  async ensureRandomCandidates(steamId: number): Promise<string[]> {
    const id = steamId.toString();
    // 并发的首次请求必须拿到同一份已保存的候选，否则认领时按全价扣费
    return this.playerHeroAwakeningRepository.runTransaction(async (transaction) => {
      const doc = await transaction.findById(id);
      if (doc?.randomCandidates) {
        return doc.randomCandidates.candidates;
      }

      const player = await this.playerService.findBySteamId(steamId);
      if (!player) {
        throw new BadRequestException();
      }

      const candidates = this.drawCandidates(doc?.awakenings ?? []);
      const randomCandidates = { candidates, createdAt: new Date() };
      if (doc) {
        await transaction.update({ ...doc, randomCandidates });
      } else {
        await transaction.create({ id, steamId, awakenings: [], randomCandidates });
      }
      return candidates;
    });
  }

  private drawCandidates(awakenings: HeroAwakeningItem[]): string[] {
    const awakened = new Set(awakenings.map((a) => a.heroName));
    const pool = AWAKEN_HERO_NAMES.filter((heroName) => !awakened.has(heroName));
    if (pool.length < RANDOM_CANDIDATE_COUNT) {
      throw new BadRequestException();
    }
    return Array.from(
      { length: RANDOM_CANDIDATE_COUNT },
      () => pool.splice(randomInt(pool.length), 1)[0],
    );
  }

  async findBySteamId(steamId: number): Promise<HeroAwakeningItem[]> {
    const doc = await this.playerHeroAwakeningRepository.findById(steamId.toString());
    return doc?.awakenings ?? [];
  }

  private async findOrCreateDoc(steamId: number): Promise<PlayerHeroAwakening> {
    const id = steamId.toString();
    const doc = await this.playerHeroAwakeningRepository.findById(id);
    if (doc) {
      return doc;
    }
    const created: PlayerHeroAwakening = { id, steamId, awakenings: [] };
    return this.playerHeroAwakeningRepository.create(created);
  }

  private async saveAwakening(
    doc: PlayerHeroAwakening,
    item: HeroAwakeningItem,
    clearRandomCandidates: boolean,
  ): Promise<PlayerHeroAwakening> {
    doc.awakenings.push(item);
    if (clearRandomCandidates) {
      doc.randomCandidates = FieldValue.delete() as unknown as undefined;
    }
    return this.playerHeroAwakeningRepository.update(doc);
  }
}
