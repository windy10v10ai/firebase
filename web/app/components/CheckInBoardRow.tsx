'use client';

import { Check, Gift, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { CHECK_IN_BOARD_SIZE, emptyCheckInBoard, nextPrize } from '@/app/lib/check-in-board';
import { isCheckInBoardOpen, type PlayerInfo } from '@/app/lib/player-info';

import CheckInBoardDialog from './CheckInBoardDialog';
import Button from './ui/button';
import Skeleton from './ui/skeleton';
import { useBoardTitle, usePrizeSentence } from './use-check-in-text';

interface CheckInBoardRowProps {
  info: PlayerInfo | null;
  steamId: string;
  /** 玩家信息查无此人：新账号还没开过游戏，照样可以签到 */
  notFound?: boolean;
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

/** 首页与个人主页共用的签到板入口，开放前整行不渲染 */
export default function CheckInBoardRow({
  info,
  steamId,
  notFound = false,
  onFlipped,
}: CheckInBoardRowProps) {
  const t = useTranslations('checkInBoard');
  const sentence = usePrizeSentence();
  const [dialogOpen, setDialogOpen] = useState(false);

  // 本地时钟只用来决定数据到达前要不要占位，数据到了以接口为准
  const open = isCheckInBoardOpen();
  // 查无此人只在开放后才给首签入口，开放前的 404 是正常的
  const board = info?.checkInBoard ?? (notFound && open ? emptyCheckInBoard() : null);
  const { title } = useBoardTitle(board?.period);
  if (info ? !board : !open) {
    return null;
  }

  const signedToday = board?.checkedToday ?? false;
  const full = (board?.flips.length ?? 0) >= CHECK_IN_BOARD_SIZE;
  const next = board ? nextPrize(board) : null;

  return (
    <div className="@container space-y-3 border-t border-line pt-4">
      <style>{SHINE_STYLE}</style>
      <div className="flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between @sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-heading">
            <PartyPopper className="size-[18px] shrink-0 text-member-strong" aria-hidden="true" />
            {title}
          </div>
          <div className="mt-0.5 text-sm text-content">
            {!board ? (
              <Skeleton>{t('progress', { count: 0 })}</Skeleton>
            ) : full ? (
              <span className="inline-flex items-center gap-1.5 text-success">
                <Check className="size-4" aria-hidden="true" />
                {t('complete')}
              </span>
            ) : signedToday ? (
              <span className="inline-flex items-center gap-1.5 text-success">
                <Check className="size-4" aria-hidden="true" />
                {t('todayDone')}
              </span>
            ) : (
              t('progress', { count: board.flips.length })
            )}
          </div>
          <div className="min-h-5 text-sm text-content">
            {board && !full && !signedToday && next ? sentence.next(next.prize, next.days) : null}
          </div>
        </div>
        {!board ? (
          <span className="flex min-h-12 shrink-0 items-center">
            <Skeleton>{t('action')}</Skeleton>
          </span>
        ) : signedToday || full ? (
          <Button
            variant="secondary"
            onClick={() => setDialogOpen(true)}
            className="min-h-12 w-full shrink-0 @sm:w-auto"
          >
            {t('view')}
          </Button>
        ) : (
          <Button
            variant="secondary"
            onClick={() => setDialogOpen(true)}
            className="check-in-board-button relative min-h-12 w-full shrink-0 overflow-hidden rounded-[10px] border-line-strong bg-transparent px-6 text-[15px] font-medium text-heading shadow-[0_4px_14px_color-mix(in_srgb,var(--color-cta)_35%,transparent)] @sm:w-auto lg:min-h-12"
          >
            <Gift className="size-[18px] shrink-0" aria-hidden="true" />
            {t('action')}
          </Button>
        )}
      </div>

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
