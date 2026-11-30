'use client';

import { Check, Gift, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  CHECK_IN_BOARD_SIZE,
  currentBoardRow,
  emptyCheckInBoard,
  nextPrize,
  todayPrize,
} from '@/app/lib/check-in-board';
import { isCheckInBoardOpen, type PlayerInfo } from '@/app/lib/player-info';

import BoardCell, { BOARD_STYLE } from './CheckInBoardCell';
import CheckInBoardDialog from './CheckInBoardDialog';
import Button from './ui/button';
import Skeleton from './ui/skeleton';
import { usePrizeSentence } from './use-check-in-text';

interface CheckInBoardRowProps {
  info: PlayerInfo | null;
  steamId: string;
  /** 玩家信息查无此人：新账号还没开过游戏，照样可以签到 */
  notFound?: boolean;
  /** 放在黑底面板上：按钮的橙色光晕在暖色首屏上自然，在黑底上会显得刺眼，收弱一些 */
  darkPanel?: boolean;
  onFlipped: (player: PlayerInfo) => void;
}

// 扫光只在这个按钮上用，不进全站样式
const SHINE_STYLE = `
.check-in-board-button::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 35%;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.35);
  transform: translateX(-180%) skewX(-20deg);
  animation: check-in-board-shine 3.2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
@keyframes check-in-board-shine {
  0%, 70% { transform: translateX(-180%) skewX(-20deg); }
  100% { transform: translateX(380%) skewX(-20deg); }
}
@media (prefers-reduced-motion: reduce) {
  .check-in-board-button::after { display: none; }
}
`;

/** 首页与个人主页共用的签到板入口，活动期外整行不渲染 */
export default function CheckInBoardRow({
  info,
  steamId,
  notFound = false,
  darkPanel = false,
  onFlipped,
}: CheckInBoardRowProps) {
  const t = useTranslations('checkInBoard');
  const sentence = usePrizeSentence();
  const [dialogOpen, setDialogOpen] = useState(false);

  // 本地时钟只用来决定数据到达前要不要占位，数据到了以接口为准
  const open = isCheckInBoardOpen();
  // 查无此人只在活动期内才给首签入口
  const board = info?.checkInBoard ?? (notFound && open ? emptyCheckInBoard() : null);
  if (info ? !board : !open) {
    return null;
  }

  const signedToday = board?.checkedToday ?? false;
  const count = board?.flips.length ?? 0;
  const full = count >= CHECK_IN_BOARD_SIZE;
  const next = board ? nextPrize(board) : null;
  const prize = board ? todayPrize(board) : null;
  const row = board ? currentBoardRow(board) : 0;

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <style>{SHINE_STYLE + BOARD_STYLE}</style>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex items-center gap-2 text-heading">
          <PartyPopper className="size-[18px] shrink-0 text-member-strong" aria-hidden="true" />
          {t('title')}
        </div>
        <span className="text-[13px] text-muted">
          {!board ? (
            <Skeleton>{t('todayDone')}</Skeleton>
          ) : full || signedToday ? (
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-success">
              <Check className="size-4" aria-hidden="true" />
              {t(full ? 'complete' : 'todayDone')}
            </span>
          ) : (
            t('total', { count })
          )}
        </span>
      </div>

      <div className="grid grid-cols-[repeat(7,minmax(0,3.375rem))] justify-between gap-1.5 pb-3">
        {Array.from({ length: 7 }, (_, column) => {
          const n = row * 7 + column + 1;
          return board ? (
            <BoardCell
              key={n}
              n={n}
              flip={board.flips[n - 1]}
              prize={board.prizes.find((item) => item.at === n)}
              today={!signedToday && n === count + 1}
            />
          ) : (
            <div key={n} className="check-in-cell check-in-cell-empty animate-pulse" />
          );
        })}
      </div>

      <p className="min-h-5 text-[13px] text-muted">
        {prize ? sentence.today(prize) : next ? sentence.next(next.prize, next.days) : null}
      </p>

      {!board ? (
        <span className="flex min-h-12 items-center justify-center">
          <Skeleton>{t('action')}</Skeleton>
        </span>
      ) : signedToday || full ? (
        <Button variant="secondary" onClick={() => setDialogOpen(true)} className="min-h-12 w-full">
          {t('view')}
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => setDialogOpen(true)}
          className={`check-in-board-button relative min-h-12 w-full overflow-hidden rounded-[10px] border-line-strong bg-transparent px-6 text-[15px] font-medium text-heading lg:min-h-12 ${darkPanel ? 'shadow-[0_2px_10px_color-mix(in_srgb,var(--color-cta)_12%,transparent)]' : 'shadow-[0_4px_14px_color-mix(in_srgb,var(--color-cta)_35%,transparent)]'}`}
        >
          <Gift className="size-[18px] shrink-0" aria-hidden="true" />
          {t('action')}
        </Button>
      )}

      {board ? (
        <CheckInBoardDialog
          open={dialogOpen}
          steamId={steamId}
          board={board}
          onClose={() => setDialogOpen(false)}
          onFlipped={onFlipped}
        />
      ) : null}
    </div>
  );
}
