CREATE TABLE IF NOT EXISTS `${PROJECT_ID}.${DATASET}.lottery_rounds` (
  recorded_at TIMESTAMP NOT NULL,
  custom_match_id STRING,
  version STRING,
  difficulty INT64,
  player_count INT64,
  dota_time_msec INT64,
  steam_id INT64,
  hero_name STRING,
  team_id INT64,
  is_win BOOL,
  lottery_type STRING,
  round_time_sec INT64,
  pool STRING,
  candidates ARRAY<STRUCT<name STRING, level INT64>>,
  picked_name STRING
)
PARTITION BY DATE(recorded_at)
CLUSTER BY lottery_type, version;
