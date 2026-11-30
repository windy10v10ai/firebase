'use client';

/* eslint-disable @next/next/no-img-element -- 勇士积分图标是本地静态小图，不必过 next/image 优化器 */

import { Check, Crown, Ticket } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { GAME_ICON } from '@/config/game-icons';

import { usePrizeShortName } from './use-check-in-text';

import type { CheckInFlip, CheckInPrize } from '@/app/lib/player-info';
import type { ReactNode } from 'react';

// 卡册的配色只属于这个活动，写在组件里不进全站 token；签到板与首页本周小卡共用
export const BOARD_STYLE = `
.check-in-album {
  position: relative;
  border-radius: 14px;
  padding: 14px 12px 20px;
  border: 1px solid #6b4f2a;
  background:
    radial-gradient(ellipse at 50% 0%, rgba(255, 200, 150, 0.08), transparent 60%),
    repeating-linear-gradient(45deg, rgba(255, 255, 255, 0.014) 0 2px, transparent 2px 6px),
    linear-gradient(#25190f, #160e09);
  box-shadow:
    inset 0 0 0 3px #140d08,
    inset 0 0 0 4px color-mix(in srgb, var(--color-member-strong) 30%, transparent),
    inset 0 10px 26px rgba(0, 0, 0, 0.55),
    0 12px 26px rgba(0, 0, 0, 0.45);
}
.check-in-album-corner {
  position: absolute;
  width: 18px;
  height: 18px;
  color: #c39a45;
  pointer-events: none;
}
.check-in-plaque {
  width: fit-content;
  max-width: 100%;
  margin: 0 auto 14px;
  padding: 4px 14px;
  border-radius: 14px;
  border: 1px solid #8a6a2a;
  background: linear-gradient(#3a2814, #20160b);
  box-shadow: inset 0 1px 0 rgba(255, 230, 180, 0.15), 0 4px 10px rgba(0, 0, 0, 0.5);
  font-size: 12px;
  line-height: 1.5;
  text-align: center;
  color: var(--color-content);
}
.check-in-shelf { position: relative; }
.check-in-shelf:not(:last-child)::after {
  content: '';
  position: absolute;
  left: -6px;
  right: -6px;
  bottom: -10px;
  height: 1px;
  background: linear-gradient(90deg, transparent, color-mix(in srgb, var(--color-member-strong) 22%, transparent) 20% 80%, transparent);
}
.check-in-cell {
  position: relative;
  display: flex;
  aspect-ratio: 3 / 4;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  overflow: hidden;
  border-radius: 5px;
  font-size: 12px;
  font-weight: 700;
  line-height: 1.05;
  text-align: center;
}
.check-in-cell-empty {
  border: 1px solid rgba(255, 214, 186, 0.08);
  background: linear-gradient(#130d0a, #0c0806);
  box-shadow: inset 0 2px 7px rgba(0, 0, 0, 0.75), 0 1px 0 rgba(255, 214, 186, 0.05);
  color: #7f6e63;
}
.check-in-cell-empty::before {
  content: '';
  position: absolute;
  width: 38%;
  aspect-ratio: 1;
  transform: rotate(45deg);
  border: 1px solid rgba(255, 214, 186, 0.07);
}
.check-in-cell-done {
  border: 1px solid #8d6cc4;
  background:
    radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--color-season) 38%, transparent), transparent 70%),
    linear-gradient(#2e2142, #181124);
  box-shadow:
    inset 0 0 0 2px #1a1228,
    inset 0 0 0 3px color-mix(in srgb, var(--color-season-light) 22%, transparent),
    0 3px 7px rgba(0, 0, 0, 0.6);
  color: #f3ecff;
}
.check-in-cell-done::after {
  content: '';
  position: absolute;
  inset: 0 0 55% 0;
  background: linear-gradient(rgba(255, 255, 255, 0.1), transparent);
  pointer-events: none;
}
.check-in-cell-done img { width: 15px; height: auto; }
.check-in-cell-prize {
  border: 1px solid #c89a3a;
  background: linear-gradient(160deg, #3b2a10, #1b1307);
  box-shadow:
    inset 0 0 0 2px #1b1307,
    inset 0 0 0 3px rgba(240, 201, 106, 0.32),
    0 0 10px color-mix(in srgb, var(--color-member-strong) 16%, transparent);
  color: #f0d9a8;
}
.check-in-cell-prize.is-today {
  border-color: rgba(255, 255, 255, 0.65);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.7), 0 0 12px color-mix(in srgb, var(--color-member-strong) 35%, transparent);
  transform: translateY(-4px) rotate(-3deg);
}
.check-in-cell-prize.is-got {
  border-color: #fbe6a6;
  background: linear-gradient(160deg, #f6d77e, #c4952c 55%, #9c7019);
  box-shadow:
    inset 0 0 0 2px rgba(255, 255, 255, 0.22),
    0 0 14px color-mix(in srgb, var(--color-member-strong) 50%, transparent);
  color: var(--color-primary-text);
}
.check-in-cell-check {
  position: absolute;
  top: 2px;
  right: 2px;
  display: grid;
  width: 12px;
  height: 12px;
  place-items: center;
  border-radius: 50%;
  background: var(--color-primary-text);
  color: #f6da8c;
}
.check-in-cell-today {
  justify-content: flex-end;
  border: 1px solid rgba(255, 255, 255, 0.65);
  background: url(/images/check-in/card-back.webp) center / cover;
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.7);
  transform: translateY(-4px) rotate(-3deg);
}
.check-in-cell-today-label {
  position: absolute;
  inset-inline: 0;
  bottom: 0;
  padding: 6px 0 2px;
  background: linear-gradient(transparent, rgba(0, 0, 0, 0.8) 45%);
  font-size: 10px;
  font-weight: 500;
  color: var(--color-heading);
}
.check-in-ribbon {
  position: absolute;
  left: 50%;
  bottom: -11px;
  z-index: 2;
  transform: translateX(-50%);
  padding: 3px 6px;
  border-radius: 3px;
  border: 1px solid #9a7630;
  background: linear-gradient(#33240f, #22180a);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.65);
  font-size: 10px;
  font-weight: 700;
  line-height: 1;
  white-space: nowrap;
  color: #f0d9a8;
}
.check-in-ribbon.is-got {
  border-color: #fbe6a6;
  background: linear-gradient(#f6d77e, #c4952c);
  color: var(--color-primary-text);
}
.check-in-cell-fresh { animation: check-in-stamp 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.3s both; }
@keyframes check-in-stamp {
  0% { transform: scale(1.5); opacity: 0; }
  60% { transform: scale(0.92); opacity: 1; }
  100% { transform: scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .check-in-cell-fresh { animation: none; }
}
`;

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
      </>
    );
  } else {
    tone = 'check-in-cell-empty';
    content = <span className="relative">{n}</span>;
  }

  return (
    <div className={`relative min-w-0 ${today ? 'z-[1]' : ''}`}>
      <div className={`check-in-cell ${tone} ${fresh ? 'check-in-cell-fresh' : ''}`}>{content}</div>
      {prize ? (
        <span className={`check-in-ribbon ${flip ? 'is-got' : ''}`}>{shortName(prize)}</span>
      ) : null}
    </div>
  );
}
