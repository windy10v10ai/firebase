'use client';

import { Check, Gift, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import {
  CHECK_IN_BOARD_SIZE,
  emptyCheckInBoard,
  nextPrize,
  todayPrize,
} from '@/app/lib/check-in-board';
import { isCheckInBoardOpen, type PlayerInfo } from '@/app/lib/player-info';

import CheckInBoardDialog from './CheckInBoardDialog';
import Button from './ui/button';
import Skeleton from './ui/skeleton';
import { usePrizeSentence } from './use-check-in-text';

interface CheckInBoardRowProps {
  info: PlayerInfo | null;
  steamId: string;
  /** 玩家信息查无此人：新账号还没开过游戏，照样可以签到 */
  notFound?: boolean;
  /** 黑底面板上橙色光晕显得突兀，收弱 */
  darkPanel?: boolean;
  onFlipped: (player: PlayerInfo) => void;
}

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
  const board = info?.checkInBoard ?? (notFound && open ? emptyCheckInBoard() : null);
  if (info ? !board : !open) {
    return null;
  }

  const signedToday = board?.checkedToday ?? false;
  const count = board?.flips.length ?? 0;
  const full = count >= CHECK_IN_BOARD_SIZE;
  const next = board ? nextPrize(board) : null;
  const prize = board ? todayPrize(board) : null;
  const complete = (
    <span className="inline-flex items-center gap-1.5 font-medium text-success">
      <Check className="size-4" aria-hidden="true" />
      {t('complete')}
    </span>
  );

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-4">
      <div className="flex items-start gap-2.5">
        <PartyPopper
          className="mt-0.5 size-[18px] shrink-0 text-member-strong"
          aria-hidden="true"
        />
        <div className="flex min-w-0 flex-col gap-0.5">
          <span className="text-heading">{t('title')}</span>
          <p className="min-h-5 text-[13px] text-muted">
            {!board ? (
              <Skeleton>{t('total', { count: 0 })}</Skeleton>
            ) : full ? (
              complete
            ) : prize ? (
              sentence.today(prize)
            ) : next ? (
              sentence.next(next.prize, next.days)
            ) : (
              complete
            )}
          </p>
        </div>
      </div>

      {full || signedToday ? (
        <Button variant="secondary" onClick={() => setDialogOpen(true)} className="min-h-12 w-full">
          {full ? t('view') : t('todayDone')}
        </Button>
      ) : (
        <Button
          variant="secondary"
          onClick={() => setDialogOpen(true)}
          className={`check-in-board-button relative min-h-12 w-full overflow-hidden rounded-[10px] border-line-strong px-6 text-[15px] font-medium text-heading lg:min-h-12 ${darkPanel ? 'shadow-[0_2px_10px_color-mix(in_srgb,var(--color-cta)_12%,transparent)]' : 'shadow-[0_4px_14px_color-mix(in_srgb,var(--color-cta)_35%,transparent)]'}`}
        >
          <Gift className="size-[18px] shrink-0" aria-hidden="true" />
          {t('action')}
        </Button>
      )}

      <CheckInBoardDialog
        open={dialogOpen}
        steamId={steamId}
        board={board}
        onClose={() => setDialogOpen(false)}
        onFlipped={onFlipped}
      />
    </div>
  );
}
