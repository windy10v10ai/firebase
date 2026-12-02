import { useTranslations } from 'next-intl';

import { GAME_ICON } from '@/config/game-icons';
import { heroAsset, heroIconPath } from '@/config/heroes';

import type { TaskCandidate, TaskMetric } from '@/app/lib/daily-task';

// 与生涯数据、近期战绩共用同一个概念对同一个图标，见 docs/web/design-system.md「游戏图标」
const METRIC_ICON: Record<TaskMetric, string> = {
  kills: GAME_ICON.kills,
  assists: GAME_ICON.assists,
  last_hits: GAME_ICON.lastHits,
  tower_kills: GAME_ICON.towers,
  hero_damage: GAME_ICON.heroDamage,
  healing: GAME_ICON.healing,
  total_gold_earned: GAME_ICON.gold,
  damage_taken: GAME_ICON.damageTaken,
  stun_duration: GAME_ICON.stun,
  roshan_kills: GAME_ICON.roshan,
};

// 通用任务与英雄任务共用同一个框：中性灰底、不再用每日任务青，那个色只留给入口图标
const BOX_CLASS =
  'flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-md border border-line bg-control';

/** 英雄任务出小地图头像，通用任务出指标图标——两种任务在列表里要一眼分得开 */
export default function TaskIcon({ task }: { task: TaskCandidate }) {
  const t = useTranslations('dailyTask');
  const hero = task.heroName ? heroAsset(task.heroName) : undefined;

  if (task.heroName && hero?.icon) {
    return (
      <span className={BOX_CLASS}>
        {/* eslint-disable-next-line @next/next/no-img-element -- 32px 固定尺寸的本地图，不需要 next/image 的裁剪与响应式 */}
        <img
          src={heroIconPath(hero.icon)}
          alt=""
          width={28}
          height={28}
          className="size-full object-cover"
        />
      </span>
    );
  }

  return (
    <span className={BOX_CLASS} title={t(`metric.${task.metric}`)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的本地小图，不需要 next/image 的裁剪与响应式 */}
      <img
        src={METRIC_ICON[task.metric]}
        alt=""
        width={20}
        height={20}
        className="object-contain"
      />
    </span>
  );
}
