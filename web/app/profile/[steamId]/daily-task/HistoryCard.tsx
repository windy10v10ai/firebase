import { useTranslations } from 'next-intl';

import Skeleton from '@/app/components/ui/skeleton';
import { HISTORY_DAY_LIMIT, ROUNDS_PER_DAY } from '@/config/daily-task';

import TaskSlot from './TaskSlot';

import type { DailyTaskHistoryEntry, DailyTaskSnapshot } from '@/app/lib/daily-task';

/** `20260921` → `09-21`。只到月日，与游戏内一致 */
function formatDayId(dayId: string): string {
  return /^\d{8}$/.test(dayId) ? `${dayId.slice(4, 6)}-${dayId.slice(6, 8)}` : dayId;
}

/** 今天往前数满 `HISTORY_DAY_LIMIT` 个日历日的第一天，天号是定宽数字串，可以直接按字符串比较 */
function windowStartDayId(today: string): string {
  const date = new Date(
    Date.UTC(Number(today.slice(0, 4)), Number(today.slice(4, 6)) - 1, Number(today.slice(6, 8))),
  );
  date.setUTCDate(date.getUTCDate() - (HISTORY_DAY_LIMIT - 1));
  return date.toISOString().slice(0, 10).replace(/-/g, '');
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="dt-stat">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/**
 * 历史：顶部是最近 30 天的总量，下面一行一天，今天固定排第一行。
 * 日期不连续：没完成任务的日子根本不进历史，不补空日，日历格子会把「没打游戏」和「打了但没完成」画成同一个空格。
 * 后端按条数保留历史，列表照单全列；只有汇总按日历窗口筛，今天的进度也算在窗口里。
 */
export default function HistoryCard({ snapshot }: { snapshot: DailyTaskSnapshot | null }) {
  const t = useTranslations('dailyTask');

  const past: DailyTaskHistoryEntry[] | null = snapshot ? (snapshot.history ?? []) : null;
  const counted =
    snapshot && past
      ? [
          {
            dayId: snapshot.dayId,
            tasks: snapshot.completedTasks,
            seasonPoint: snapshot.todaySeasonPoint,
          },
          ...past,
        ].filter(
          (entry) => entry.tasks.length > 0 && entry.dayId >= windowStartDayId(snapshot.dayId),
        )
      : null;

  const days = counted?.length ?? null;
  const points = counted?.reduce((sum, entry) => sum + entry.seasonPoint, 0) ?? null;

  const todayDone = snapshot ? Math.min(snapshot.completedTasks.length, ROUNDS_PER_DAY) : 0;

  return (
    <section className="slate-panel pp-gp dt-panel">
      <div className="pp-gp-h">
        <h2>{t('history')}</h2>
      </div>

      <div className="dt-body">
        <div className="dt-sum">
          <p>{t('summary.title', { days: HISTORY_DAY_LIMIT })}</p>
          <dl>
            <Stat label={t('summary.days')}>
              {days === null ? <Skeleton>00</Skeleton> : t('summary.dayCount', { n: days })}
            </Stat>
            <Stat label={t('summary.points')}>
              <span className="text-season">
                {points === null ? <Skeleton>0,000</Skeleton> : points.toLocaleString()}
              </span>
            </Stat>
          </dl>
        </div>

        <div className="dt-hrow dt-hcols" aria-hidden="true">
          <span>{t('columns.date')}</span>
          <span className="dt-hcols-tasks">{t('columns.tasks')}</span>
          <span className="text-right">{t('columns.points')}</span>
        </div>

        <ul>
          {snapshot === null || past === null
            ? Array.from({ length: 3 }, (_, index) => (
                <li key={index} className="dt-hrow">
                  <Skeleton>00-00</Skeleton>
                  <div className="dt-slots">
                    {Array.from({ length: ROUNDS_PER_DAY }, (_, slot) => (
                      <TaskSlot key={slot} task={null} fallback="loading" />
                    ))}
                  </div>
                  <span className="dt-pts text-right">
                    <Skeleton>+000</Skeleton>
                  </span>
                </li>
              ))
            : [
                <li key={snapshot.dayId} className="dt-hrow is-now">
                  <span className="text-sm font-bold text-heading">{t('today')}</span>
                  <div className="dt-slots">
                    {Array.from({ length: ROUNDS_PER_DAY }, (_, slot) => (
                      <TaskSlot
                        key={slot}
                        task={snapshot.completedTasks[slot] ?? null}
                        fallback={slot === todayDone ? 'pending' : 'empty'}
                      />
                    ))}
                  </div>
                  <span
                    className={`dt-pts text-right text-sm font-bold ${
                      snapshot.todaySeasonPoint > 0 ? 'text-season' : 'text-muted'
                    }`}
                  >
                    {t('reward', { n: snapshot.todaySeasonPoint })}
                  </span>
                </li>,
                ...past.map((entry) => (
                  <li key={entry.dayId} className="dt-hrow">
                    <span className="text-sm font-semibold text-heading tabular-nums">
                      {formatDayId(entry.dayId)}
                    </span>
                    <div className="dt-slots">
                      {Array.from({ length: ROUNDS_PER_DAY }, (_, slot) => (
                        <TaskSlot key={slot} task={entry.tasks[slot] ?? null} />
                      ))}
                    </div>
                    <span className="dt-pts text-right text-sm font-bold text-season">
                      {t('reward', { n: entry.seasonPoint })}
                    </span>
                  </li>
                )),
              ]}
        </ul>
      </div>
    </section>
  );
}
