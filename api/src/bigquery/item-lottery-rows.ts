import { ItemLotteryDto } from '../game/dto/item-lottery.dto';

/** 一个请求一名玩家，每轮抽奖一行。 */
export function buildItemLotteryRows(
  lottery: ItemLotteryDto,
  recordedAt: Date,
): Record<string, unknown>[] {
  return lottery.rounds.map((round) => ({
    recorded_at: recordedAt.toISOString(),
    custom_match_id: lottery.customMatchId,
    version: lottery.version,
    difficulty: lottery.difficulty,
    player_count: lottery.playerCount,
    dota_time_msec: lottery.dotaTimeMsec,
    steam_id: lottery.steamId,
    hero_name: lottery.heroName,
    team_id: lottery.teamId,
    is_win: lottery.isWin,
    round_time_sec: round.dotaTimeSec,
    pool: round.pool,
    candidates: round.candidates.map((candidate) => ({
      item_name: candidate.name,
      level: candidate.level,
    })),
    picked_item: round.picked ? round.picked : null,
  }));
}
