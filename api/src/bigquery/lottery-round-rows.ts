import { LotteryRoundsDto } from '../game/dto/lottery-rounds.dto';

/** 一个请求一名玩家，每轮抽奖一行。 */
export function buildLotteryRoundRows(
  lottery: LotteryRoundsDto,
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
    lottery_type: round.lotteryType,
    round_time_sec: round.dotaTimeSec,
    pool: round.pool,
    candidates: round.candidates.map((candidate) => ({
      name: candidate.name,
      level: candidate.level,
    })),
    picked_name: round.picked ? round.picked : null,
  }));
}
