'use client';

import { Ghost } from 'lucide-react';
import { useTranslations } from 'next-intl';

import InfoPopover from '@/app/components/InfoPopover';
import Skeleton from '@/app/components/ui/skeleton';
import { GAME_ICON } from '@/config/game-icons';

import StatList from './StatList';

import type { PlayerInfo, StatsLifetime } from '@/app/lib/player-info';
import type { LucideIcon } from 'lucide-react';

const LIFETIME_KEYS = [
  'kills',
  'deaths',
  'assists',
  'lastHits',
  'totalGoldEarned',
  'heroDamage',
  'damageTaken',
  'healing',
  'towerKills',
  'stuns',
  'roshanKills',
] as const satisfies readonly (keyof StatsLifetime)[];

/** 图标与「近期战绩」「每日任务」共用同一个概念对同一个图标，不按卡各挑各的 */
const LIFETIME_ICON: Record<
  (typeof LIFETIME_KEYS)[number],
  { kind: 'dota'; src: string } | { kind: 'lucide'; Icon: LucideIcon }
> = {
  kills: { kind: 'dota', src: GAME_ICON.kills },
  deaths: { kind: 'lucide', Icon: Ghost },
  assists: { kind: 'dota', src: GAME_ICON.assists },
  lastHits: { kind: 'dota', src: GAME_ICON.lastHits },
  totalGoldEarned: { kind: 'dota', src: GAME_ICON.gold },
  heroDamage: { kind: 'dota', src: GAME_ICON.heroDamage },
  damageTaken: { kind: 'dota', src: GAME_ICON.damageTaken },
  healing: { kind: 'dota', src: GAME_ICON.healing },
  towerKills: { kind: 'dota', src: GAME_ICON.towers },
  stuns: { kind: 'dota', src: GAME_ICON.stun },
  roshanKills: { kind: 'dota', src: GAME_ICON.roshan },
};

/** 击杀绿、死亡红，与近期战绩 K/D/A 同一套固定色 */
const LIFETIME_VALUE_CLASS: Partial<Record<(typeof LIFETIME_KEYS)[number], string>> = {
  kills: 'text-success',
  deaths: 'text-danger',
};

function LifetimeIcon({ statKey }: { statKey: (typeof LIFETIME_KEYS)[number] }) {
  const entry = LIFETIME_ICON[statKey];
  if (entry.kind === 'dota') {
    // eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的本地小图，不需要 next/image 的裁剪与响应式
    return (
      <img src={entry.src} alt="" width={13} height={13} className="shrink-0 object-contain" />
    );
  }
  const Icon = entry.Icon;
  return <Icon className="size-3.25 shrink-0" aria-hidden="true" />;
}

const CONDUCT_TIERS = [
  { key: 'tierExcellent', multiplier: '×1.1', colorClass: 'text-success', dotClass: 'bg-success' },
  { key: 'tierNormal', multiplier: '×1.0', colorClass: 'text-heading', dotClass: 'bg-heading' },
  { key: 'tierWatch', multiplier: '×0.8', colorClass: 'text-warning', dotClass: 'bg-warning' },
  { key: 'tierLow', multiplier: '×0.5', colorClass: 'text-danger', dotClass: 'bg-danger' },
] as const;

// 窄的时候名称在上、数字在下，卡片够宽再并成一行
const OVERVIEW_BLOCK =
  'flex min-w-0 flex-col items-start gap-1.5 rounded-[9px] border border-line px-3 py-2.5 @md:flex-row @md:items-baseline @md:justify-between @md:gap-3 @md:px-3.5';
const OVERVIEW_VALUE = 'text-[1.375rem] leading-none font-bold tabular-nums text-heading';

/** 行为分只给本人看 */
export default function StatsCard({
  info,
  showConduct,
}: {
  info: PlayerInfo | null;
  showConduct: boolean;
}) {
  const t = useTranslations('profile.stats');

  const overview = [
    { label: t('games'), value: info ? info.matchCount.toLocaleString() : null },
    {
      label: t('winRate'),
      value: info
        ? `${info.matchCount > 0 ? Math.round((info.winCount / info.matchCount) * 100) : 0}%`
        : null,
    },
  ];

  const positive = (chunks: React.ReactNode) => <b className="text-success">{chunks}</b>;
  const negative = (chunks: React.ReactNode) => <b className="text-danger">{chunks}</b>;

  return (
    <section className="card-container card-pad @container space-y-6">
      <h2 className="title-secondary pf-card-h">{t('title')}</h2>
      {/* 三个概览块只是生涯数据的开头，描边弱、不上底色，数字统一标题色，不抢后面的内容 */}
      <dl className={`grid gap-2 @md:gap-3 ${showConduct ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {overview.map(({ label, value }) => (
          <div key={label} className={OVERVIEW_BLOCK}>
            <dt className="text-[0.8125rem] text-muted">{label}</dt>
            <dd className={OVERVIEW_VALUE}>{value ?? <Skeleton />}</dd>
          </div>
        ))}
        {showConduct ? (
          <div className={OVERVIEW_BLOCK}>
            <dt className="flex items-center gap-1.5 text-[0.8125rem] text-muted">
              {t('conduct')}
              <InfoPopover label={t('conductInfo.ariaLabel')}>
                <p className="text-content">{t('conductInfo.intro')}</p>
                <div className="mt-3 flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted">
                    {t('conductInfo.changesTitle')}
                  </span>
                  <p className="leading-relaxed text-content">
                    • {t.rich('conductInfo.changesFinish', { pos: positive })}
                    <br />• {t.rich('conductInfo.changesEarlyLeave', { neg: negative })}
                    <br />• {t.rich('conductInfo.changesCommend', { pos: positive, neg: negative })}
                  </p>
                </div>
                <div className="mt-3 border-t border-line-strong pt-3">
                  <span className="text-xs font-medium text-muted">
                    {t('conductInfo.multiplierTitle')}
                  </span>
                  <ul className="mt-2 flex flex-col gap-1.5">
                    {CONDUCT_TIERS.map(({ key, multiplier, colorClass, dotClass }) => (
                      <li key={key} className="flex items-center justify-between gap-3">
                        <span className="flex items-center gap-1.5 text-content">
                          <span
                            className={`size-2 shrink-0 rounded-full ${dotClass}`}
                            aria-hidden="true"
                          />
                          {t(`conductInfo.${key}`)}
                        </span>
                        <span className={`font-bold tabular-nums ${colorClass}`}>{multiplier}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </InfoPopover>
            </dt>
            <dd className={OVERVIEW_VALUE}>
              {info ? String(info.conductPoint ?? 0) : <Skeleton />}
            </dd>
          </div>
        ) : null}
      </dl>
      <div className="space-y-2">
        <h3 className="text-[0.9375rem] font-bold text-heading">{t('lifetime')}</h3>
        <StatList
          items={LIFETIME_KEYS.map((key) => ({
            key,
            label: (
              <>
                <LifetimeIcon statKey={key} />
                {t(key)}
              </>
            ),
            value: info ? Math.round(info.statsLifetime?.[key] ?? 0).toLocaleString() : null,
            valueClassName: LIFETIME_VALUE_CLASS[key],
          }))}
        />
      </div>
    </section>
  );
}
