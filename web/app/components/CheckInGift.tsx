'use client';

/* eslint-disable @next/next/no-img-element -- 积分图标是本地静态小图，不必过 next/image 优化器 */

import { Crown } from 'lucide-react';
import { useFormatter, useTranslations } from 'next-intl';
import { useEffect } from 'react';

import { GAME_ICON } from '@/config/game-icons';

import { usePrizeName } from './use-check-in-text';

import type { CheckInGift, CheckInGiftReward } from '@/app/lib/player-info';

const CELEBRATE_MS = 3000;

function RewardIcon({ type, className }: { type: CheckInGiftReward['type']; className: string }) {
  return type === 'season' ? (
    <img src={GAME_ICON.battlePoint} alt="" width={32} height={27} className={className} />
  ) : (
    <Crown className={`${className} text-member-strong`} aria-hidden="true" />
  );
}

/** 签到板上方的节日礼包条 */
export function GiftBar({ gift, checkedToday }: { gift: CheckInGift; checkedToday: boolean }) {
  const t = useTranslations('checkInBoard.gift');
  const format = useFormatter();
  const prizeName = usePrizeName();
  // 接口给的是 UTC 日期，按 UTC 格式化才不会因玩家时区差一天
  const date = (day: string) =>
    format.dateTime(new Date(day), { month: 'long', day: 'numeric', timeZone: 'UTC' });
  const hint =
    gift.status === 'claimed'
      ? t('claimed')
      : gift.status === 'upcoming'
        ? t('upcoming', { date: date(gift.start) })
        : t(checkedToday ? 'tomorrow' : 'claimable', { date: date(gift.end) });

  return (
    <div className={`check-in-gift is-${gift.status}`}>
      <span className="check-in-gift-icons flex shrink-0 items-center gap-1.5">
        {gift.rewards.map((reward) => (
          <RewardIcon key={reward.type} type={reward.type} className="size-7 object-contain" />
        ))}
      </span>
      <div className="flex min-w-0 flex-col gap-0.5">
        <p className="flex flex-wrap items-baseline gap-x-2.5 text-sm font-bold">
          <span className="text-heading">{t(`name.${gift.id}`)}</span>
          <span className="check-in-gift-value flex flex-wrap items-baseline gap-x-1">
            {gift.rewards.map((reward, index) => (
              <span key={reward.type} className="whitespace-nowrap">
                {index > 0 ? <span className="mr-1 font-normal">{t('plus')}</span> : null}
                {prizeName(reward)}
              </span>
            ))}
          </span>
        </p>
        <p className="check-in-gift-hint text-xs">{hint}</p>
      </div>
    </div>
  );
}

/** 领到礼包时的金色大牌，到时间自动收起，点一下提前收起 */
export function GiftCelebration({
  gift,
  center,
  onDone,
}: {
  gift: CheckInGift;
  center: { x: number; y: number };
  /** 要传稳定的引用，否则重渲染会让倒计时重来 */
  onDone: (next: null) => void;
}) {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();

  useEffect(() => {
    const timer = setTimeout(() => onDone(null), CELEBRATE_MS);
    return () => clearTimeout(timer);
  }, [onDone]);

  return (
    <button type="button" className="fixed inset-0 z-30 bg-black/60" onClick={() => onDone(null)}>
      <span
        className="check-in-cards absolute block -translate-x-1/2 -translate-y-1/2"
        style={{ left: center.x, top: center.y }}
      >
        <span className="check-in-gift-card">
          <span className="check-in-gift-card-title font-black text-heading">
            {t(`gift.title.${gift.id}`)}
          </span>
          {gift.rewards.length > 1 ? (
            gift.rewards.map((reward) => (
              <span key={reward.type} className="check-in-gift-card-row font-bold text-heading">
                <RewardIcon type={reward.type} className="check-in-gift-card-icon" />
                <span>{prizeName(reward)}</span>
              </span>
            ))
          ) : (
            <>
              <RewardIcon type={gift.rewards[0].type} className="check-in-gift-card-icon" />
              {gift.rewards[0].type === 'season' ? (
                <>
                  <span className="check-in-gift-card-amount font-bold text-heading">
                    {gift.rewards[0].amount}
                  </span>
                  <span className="font-bold text-member">{t('unitSeason')}</span>
                </>
              ) : (
                <span className="check-in-gift-card-title font-bold text-heading">
                  {prizeName(gift.rewards[0])}
                </span>
              )}
            </>
          )}
          <span className="text-member">
            {t('gift.arrived', { name: t(`gift.name.${gift.id}`) })}
          </span>
        </span>
      </span>
    </button>
  );
}
