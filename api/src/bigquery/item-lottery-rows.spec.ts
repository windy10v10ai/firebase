import { ItemLotteryDto } from '../game/dto/item-lottery.dto';

import { buildItemLotteryRows } from './item-lottery-rows';

const lottery: ItemLotteryDto = {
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
      dotaTimeSec: 300,
      pool: 'treasured',
      candidates: [
        { name: 'item_a', level: 1 },
        { name: 'item_b', level: 2 },
      ],
      picked: 'item_b',
    },
    { dotaTimeSec: 600, pool: 'default', candidates: [{ name: 'item_c', level: 3 }] },
    { dotaTimeSec: 900, pool: 'ultra', candidates: [{ name: 'item_d', level: 4 }], picked: '' },
  ],
};

it('maps each round to one row and keeps the player fields on every row', () => {
  const recordedAt = new Date('2026-12-01T00:00:00Z');
  const rows = buildItemLotteryRows(lottery, recordedAt);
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
    round_time_sec: 300,
    pool: 'treasured',
    candidates: [
      { item_name: 'item_a', level: 1 },
      { item_name: 'item_b', level: 2 },
    ],
    picked_item: 'item_b',
  });
  expect(rows[1].steam_id).toBe(123);
  expect(rows[2].round_time_sec).toBe(900);
});

it('writes NULL picked_item when the round was not picked', () => {
  const rows = buildItemLotteryRows(lottery, new Date());
  expect(rows[1].picked_item).toBeNull();
  expect(rows[2].picked_item).toBeNull();
});
