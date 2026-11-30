'use client';

/* eslint-disable @next/next/no-img-element -- 积分图标是本地静态小图，不必过 next/image 优化器 */

import { Check, Crown, Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GAME_ICON } from '@/config/game-icons';

import { usePrizeShortName } from './use-check-in-text';

import type { CheckInFlip, CheckInPrize } from '@/app/lib/player-info';
import type { ReactNode } from 'react';

interface BoardCellProps {
  n: number;
  flip?: CheckInFlip;
  prize?: CheckInPrize;
  today: boolean;
  /** 刚翻完的那一格，盖章动画 */
  fresh?: boolean;
}

/** 签到板上的一格：已签的小卡、今天的牌背、未签的空槽，大奖格下方贴奖品名 */
export default function BoardCell({ n, flip, prize, today, fresh = false }: BoardCellProps) {
  const t = useTranslations('checkInBoard');
  const shortName = usePrizeShortName();

  let tone: string;
  let content: ReactNode;
  if (prize) {
    const PrizeIcon = prize.type === 'memberDays' ? Crown : Ticket;
    tone = `check-in-cell-prize ${flip ? 'is-got' : ''} ${today ? 'is-today' : ''}`;
    content = (
      <>
        <PrizeIcon className="size-[18px]" aria-hidden="true" />
        {today ? <span className="check-in-cell-today-label">{t('today')}</span> : null}
        {flip ? (
          <span className="check-in-cell-check">
            <Check className="size-2" strokeWidth={4} aria-hidden="true" />
          </span>
        ) : null}
      </>
    );
  } else if (today) {
    tone = 'check-in-cell-today';
    content = <span className="check-in-cell-today-label">{t('today')}</span>;
  } else if (flip) {
    tone = 'check-in-cell-done';
    const member = flip.type === 'member';
    content = (
      <>
        <img
          src={member ? GAME_ICON.memberPoint : GAME_ICON.battlePoint}
          alt=""
          width={32}
          height={27}
        />
        <span className={member ? 'text-member' : ''}>{flip.amount}</span>
        <span className="sr-only">{t(member ? 'unitMember' : 'unitSeason')}</span>
      </>
    );
  } else {
    tone = 'check-in-cell-empty';
    content = <span className="relative">{n}</span>;
  }

  return (
    <div className="relative min-w-0">
      <div className={`check-in-cell ${tone} ${fresh ? 'check-in-cell-fresh' : ''}`}>{content}</div>
      {prize ? (
        <span className={`check-in-ribbon ${flip ? 'is-got' : ''}`}>{shortName(prize)}</span>
      ) : null}
    </div>
  );
}
