'use client';

/* eslint-disable @next/next/no-img-element -- 积分图标是本地静态小图，不必过 next/image 优化器 */

import { Check, Crown, Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GAME_ICON } from '@/config/game-icons';

import InfoPopover from './InfoPopover';
import { usePrizeName, usePrizeShortName } from './use-check-in-text';

import type { CheckInFlip, CheckInPrize } from '@/app/lib/player-info';
import type { ReactNode } from 'react';

interface BoardCellProps {
  n: number;
  flip?: CheckInFlip;
  prize?: CheckInPrize;
  today: boolean;
  /** 刚翻完的那一格，盖章动画 */
  fresh?: boolean;
  /** 给出时「今天」格可点，点下去签到 */
  onToday?: () => void;
  /** 大牌正从这一格飞出去，格子先藏起来，免得和大牌重影 */
  hidden?: boolean;
}

/** 签到板上的一格：已签的小卡、今天的牌背、未签的空槽，大奖格下方贴奖品名 */
export default function BoardCell({
  n,
  flip,
  prize,
  today,
  fresh = false,
  onToday,
  hidden = false,
}: BoardCellProps) {
  const t = useTranslations('checkInBoard');
  const shortName = usePrizeShortName();
  const prizeName = usePrizeName();

  let tone: string;
  let content: ReactNode;
  let hint: string | null = null;
  let todayLabel: string | null = null;
  if (prize) {
    const PrizeIcon = prize.type === 'memberDays' ? Crown : Ticket;
    tone = `check-in-cell-prize ${flip ? 'is-got' : ''} ${today ? 'is-today' : ''}`;
    if (flip) {
      hint = t('cellPrizeDone', { n, prize: prizeName(prize) });
    } else if (today) {
      todayLabel = t('todayCellPrize', { prize: prizeName(prize) });
    } else {
      hint = t('cellPrizeLocked', { n, prize: prizeName(prize) });
    }
    content = (
      <>
        {prize.type === 'season' ? (
          <img
            src={GAME_ICON.battlePoint}
            alt=""
            width={32}
            height={27}
            className="h-[18px] w-auto"
          />
        ) : (
          <PrizeIcon className="size-[18px]" aria-hidden="true" />
        )}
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
    todayLabel = t('todayCell');
    content = <span className="check-in-cell-today-label">{t('today')}</span>;
  } else if (flip) {
    tone = 'check-in-cell-done';
    const member = flip.type === 'member';
    hint = t(member ? 'cellMember' : 'cellSeason', { n, amount: flip.amount ?? 0 });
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

  const tappable = today && onToday !== undefined && todayLabel !== null;
  const cellClass = `check-in-cell ${tone} ${fresh ? 'check-in-cell-fresh' : ''} ${tappable ? 'is-tappable' : ''}`;

  return (
    <div className={`relative min-w-0 ${hidden ? 'invisible' : ''}`} data-check-in-cell={n}>
      {tappable ? (
        <button
          type="button"
          onClick={onToday}
          aria-label={todayLabel ?? undefined}
          className={cellClass}
        >
          {content}
        </button>
      ) : hint ? (
        <InfoPopover label={hint} trigger={content} className={cellClass} compact>
          {hint}
        </InfoPopover>
      ) : (
        <div className={cellClass}>{content}</div>
      )}
      {prize ? (
        <span className={`check-in-ribbon ${flip ? 'is-got' : ''}`}>{shortName(prize)}</span>
      ) : null}
    </div>
  );
}
