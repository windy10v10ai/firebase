import { LotteryRoundsDto } from '../game/dto/lottery-rounds.dto';

import { buildLotteryRoundRows } from './lottery-round-rows';

const lottery: LotteryRoundsDto = {
  customMatchId: 'custom-match',
  version: 'v4.00',
  difficulty: 6,
  playerCount: 2,
  dotaTimeMsec: 60000,
  steamId: 123,
  heroName: 'npc_dota_hero_axe',
  teamId: 2,
  isWin: true,
  rounds: [
    {
      lotteryType: 'item',
      dotaTimeSec: 300,
      pool: 'treasured',
      candidates: [
        { name: 'item_a', level: 1 },
        { name: 'item_b', level: 2 },
      ],
      picked: 'item_b',
    },
    {
      lotteryType: 'item',
      dotaTimeSec: 600,
      pool: 'default',
      candidates: [{ name: 'item_c', level: 3 }],
    },
    {
      lotteryType: 'item',
      dotaTimeSec: 900,
      pool: 'ultra',
      candidates: [{ name: 'item_d', level: 4 }],
      picked: '',
    },
  ],
};

it('maps each round to one row and keeps the player fields on every row', () => {
  const recordedAt = new Date('2026-12-01T00:00:00Z');
  const rows = buildLotteryRoundRows(lottery, recordedAt);
  expect(rows).toHaveLength(3);
  expect(rows[0]).toEqual({
    recorded_at: recordedAt.toISOString(),
    custom_match_id: 'custom-match',
    version: 'v4.00',
    difficulty: 6,
    player_count: 2,
    dota_time_msec: 60000,
    steam_id: 123,
    hero_name: 'npc_dota_hero_axe',
    team_id: 2,
    is_win: true,
    lottery_type: 'item',
    round_time_sec: 300,
    pool: 'treasured',
    candidates: [
      { name: 'item_a', level: 1 },
      { name: 'item_b', level: 2 },
    ],
    picked_name: 'item_b',
  });
  expect(rows[1].steam_id).toBe(123);
  expect(rows[2].round_time_sec).toBe(900);
});

it('writes NULL picked_name when the round was not picked', () => {
  const rows = buildLotteryRoundRows(lottery, new Date());
  expect(rows[1].picked_name).toBeNull();
  expect(rows[2].picked_name).toBeNull();
});
