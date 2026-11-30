'use client';

/* eslint-disable @next/next/no-img-element -- 积分图标是本地静态小图，不必过 next/image 优化器 */

import { useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Crown, Ticket, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import { ApiError } from '@/app/lib/api';
import { CHECK_IN_BOARD_SIZE, nextPrize, todayPrize } from '@/app/lib/check-in-board';
import {
  flipCheckInBoard,
  type CheckInBoard,
  type CheckInFlip,
  type CheckInPrize,
  type PlayerInfo,
} from '@/app/lib/player-info';
import { playerStateKey } from '@/app/lib/queries';
import { GAME_ICON } from '@/config/game-icons';

import BoardCell from './CheckInBoardCell';
import { usePrizeName, usePrizeSentence, type PrizeLike } from './use-check-in-text';

interface CheckInBoardDialogProps {
  open: boolean;
  steamId: string;
  /** 玩家信息还没到时为 null，弹层先摆签到板骨架 */
  board: CheckInBoard | null;
  onClose: () => void;
  onFlipped: (player: PlayerInfo) => void;
}

const CARD_COUNT = 3;
const BOARD_COLUMNS = 7;
const MIN_CHARGE_MS = 600;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const CORNERS = [
  'top-[3px] left-[3px]',
  'top-[3px] right-[3px] -scale-x-100',
  'bottom-[3px] left-[3px] -scale-y-100',
  'right-[3px] bottom-[3px] -scale-100',
];

function PrizeIcon({ prize, className }: { prize: Pick<CheckInPrize, 'type'>; className: string }) {
  const Icon = prize.type === 'memberDays' ? Crown : Ticket;
  return <Icon className={className} aria-hidden="true" />;
}

function Album({ board, fresh }: { board: CheckInBoard | null; fresh: boolean }) {
  const sentence = usePrizeSentence();
  const count = board?.flips.length ?? 0;
  const prize = board ? todayPrize(board) : null;
  const next = board ? nextPrize(board) : null;
  const plaque = prize ? sentence.today(prize) : next ? sentence.next(next.prize, next.days) : null;

  return (
    <div className="check-in-album">
      {CORNERS.map((position) => (
        <svg
          key={position}
          viewBox="0 0 18 18"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.2}
          aria-hidden="true"
          className={`check-in-album-corner ${position}`}
        >
          <path d="M1 12V1h11" />
          <path d="M4 8V4h4" />
          <rect
            x="0.5"
            y="0.5"
            width="2"
            height="2"
            transform="rotate(45 1.5 1.5)"
            fill="currentColor"
            stroke="none"
          />
        </svg>
      ))}
      {plaque ? <p className="check-in-plaque">{plaque}</p> : null}
      <div className="flex flex-col gap-[18px]">
        {Array.from({ length: CHECK_IN_BOARD_SIZE / BOARD_COLUMNS }, (_, row) => (
          <div key={row} className="check-in-shelf grid grid-cols-7 gap-1.5">
            {Array.from({ length: BOARD_COLUMNS }, (_, column) => {
              const n = row * BOARD_COLUMNS + column + 1;
              return board ? (
                <BoardCell
                  key={n}
                  n={n}
                  flip={board.flips[n - 1]}
                  prize={board.prizes.find((item) => item.at === n)}
                  today={!board.checkedToday && n === count + 1}
                  fresh={fresh && n === count}
                />
              ) : (
                <div key={n} className="check-in-cell check-in-cell-empty animate-pulse" />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 翻到的奖励读出来是什么：大奖名，或「+数量 积分名」 */
function useRewardText() {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  return (flip: CheckInFlip): string =>
    flip.prize
      ? prizeName(flip.prize)
      : `+${flip.amount} ${t(flip.type === 'member' ? 'unitMember' : 'unitSeason')}`;
}

function CardFront({ flip }: { flip: CheckInFlip }) {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  if (flip.prize) {
    return (
      <span className="check-in-card-face check-in-card-front is-prize gap-1.5 px-2">
        <span className="relative text-[11px] text-muted">{t('todayReward')}</span>
        <PrizeIcon prize={flip.prize} className="relative size-8 text-member-strong" />
        <span className="relative text-center text-sm leading-tight font-bold text-member">
          {prizeName(flip.prize)}
        </span>
      </span>
    );
  }
  const rare = flip.type === 'member';
  return (
    <span className={`check-in-card-face check-in-card-front ${rare ? 'is-rare' : ''}`}>
      <span className="relative text-[11px] text-muted">{t('todayReward')}</span>
      <img
        src={rare ? GAME_ICON.memberPoint : GAME_ICON.battlePoint}
        alt=""
        width={32}
        height={27}
        className="relative w-7"
      />
      <span className="check-in-card-amount relative leading-tight font-bold text-heading">
        +{flip.amount}
      </span>
      <span className={`relative text-xs font-bold ${rare ? 'text-member' : 'text-season-light'}`}>
        {t(rare ? 'unitMember' : 'unitSeason')}
      </span>
    </span>
  );
}

function RareTag() {
  const t = useTranslations('checkInBoard');
  return <span className="check-in-rare-tag">{t('rare')}</span>;
}

/** 今天已经签过、重新打开弹层时，摆出今天翻到的那张牌 */
function TodayCard({ flip }: { flip: CheckInFlip }) {
  const rare = flip.type === 'member' && !flip.prize;
  return (
    <div className="check-in-cards flex justify-center pt-2">
      <div className="check-in-slot">
        <div className={`check-in-card is-shown ${rare ? 'is-rare' : ''}`}>
          <CardFront flip={flip} />
        </div>
        {rare ? <RareTag /> : null}
        <span className="check-in-floor is-still" aria-hidden="true" />
      </div>
    </div>
  );
}

function Cards({
  picked,
  pending,
  flip,
  prize,
  onPick,
}: {
  picked: number | null;
  pending: boolean;
  flip: CheckInFlip | null;
  /** 大奖当天只摆一张大奖牌，点开就是大奖 */
  prize: PrizeLike | null;
  onPick: (index: number) => void;
}) {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  const prizeDay = prize !== null;
  const label = (index: number) =>
    prize
      ? t('prizeCardLabel', { type: prize.type, prize: prizeName(prize) })
      : t('cardLabel', { n: index + 1 });
  return (
    <div className="check-in-cards flex justify-center gap-3 lg:gap-3.5">
      {Array.from({ length: prizeDay ? 1 : CARD_COUNT }, (_, index) => {
        const mine = picked === index;
        const opened = mine && flip ? flip : null;
        const rare = opened?.type === 'member' && !opened.prize;
        const state =
          picked === null
            ? 'is-closed'
            : opened
              ? `is-open ${rare ? 'is-rare' : ''}`
              : mine
                ? `is-lifted ${pending ? 'is-charging' : ''}`
                : 'is-gone';
        return (
          <div
            key={index}
            className="check-in-slot"
            style={{ '--d': `${index * 0.35}s` } as CSSProperties}
          >
            {opened ? (
              <span
                className={`check-in-glow ${rare || prizeDay ? 'is-rare' : ''}`}
                aria-hidden="true"
              />
            ) : null}
            <button
              type="button"
              disabled={picked !== null}
              onClick={() => onPick(index)}
              aria-label={picked === null ? label(index) : undefined}
              className={`check-in-card ${state} ${prizeDay ? 'is-prize' : ''}`}
            >
              <span className="check-in-card-face check-in-card-back" />
              {opened ? <CardFront flip={opened} /> : null}
            </button>
            {rare ? <RareTag /> : null}
            <span
              className={`check-in-floor ${picked === null ? '' : 'is-still'}`}
              aria-hidden="true"
            />
          </div>
        );
      })}
    </div>
  );
}

function CompleteBanner() {
  const t = useTranslations('checkInBoard');
  return (
    <div className="check-in-loot flex flex-col items-center gap-1 p-4 text-center">
      <Crown className="relative size-[26px] text-member-strong" aria-hidden="true" />
      <span className="relative text-[17px] font-bold text-member">{t('complete')}</span>
    </div>
  );
}

/** 签到弹层：手机是贴底的抽屉，签到板可滚、牌固定在底部；电脑是两栏的居中对话框 */
export default function CheckInBoardDialog({
  open,
  steamId,
  board,
  onClose,
  onFlipped,
}: CheckInBoardDialogProps) {
  const t = useTranslations('checkInBoard');
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={onClose}
      onClick={(event) => {
        // 点遮罩关闭：事件落在 dialog 本身而不是里面的内容时才算点在遮罩上
        if (event.target === ref.current) {
          onClose();
        }
      }}
      aria-label={t('title')}
      className="m-0 mt-auto max-h-[calc(100dvh-3rem)] w-full max-w-none overflow-hidden rounded-t-[14px] rounded-b-none border border-b-0 border-hero-panel-border bg-hero p-0 text-content backdrop:bg-black/60 open:flex open:flex-col md:m-auto md:w-[min(28rem,calc(100vw-2rem))] md:rounded-[14px] md:border-b lg:w-[min(57.5rem,calc(100vw-2rem))]"
    >
      {/* 内容随关闭卸载，翻牌状态不会带到下一次打开 */}
      {open ? (
        <DialogBody steamId={steamId} board={board} onClose={onClose} onFlipped={onFlipped} />
      ) : null}
    </dialog>
  );
}

function DialogBody({ steamId, board, onClose, onFlipped }: Omit<CheckInBoardDialogProps, 'open'>) {
  const t = useTranslations('checkInBoard');
  const queryClient = useQueryClient();
  const rewardText = useRewardText();
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const count = board?.flips.length ?? 0;
  const lastFlip = board?.flips.at(-1) ?? null;
  const full = count >= CHECK_IN_BOARD_SIZE;
  const checkedToday = board?.checkedToday ?? false;
  const showCards = (board !== null && !checkedToday && !full) || revealed;
  // 翻完后签到板已更新成「今天已签」，大奖牌要看刚翻开的那条记录
  const dayPrize = revealed ? (lastFlip?.prize ?? null) : board ? todayPrize(board) : null;
  const status =
    revealed && lastFlip
      ? t('resultLive', { reward: rewardText(lastFlip) })
      : failed && !checkedToday
        ? t('failed')
        : unconfirmed
          ? t('unconfirmed')
          : '';

  const onPick = async (index: number) => {
    if (picked !== null) {
      return;
    }
    setPicked(index);
    setPending(true);
    setFailed(false);
    setUnconfirmed(false);
    try {
      // 蓄力动画至少播一小会儿，结果来得再快也不会一闪而过
      const [player] = await Promise.all([flipCheckInBoard(steamId), wait(MIN_CHARGE_MS)]);
      if (!player.checkInBoard) {
        throw new Error('missing check-in board');
      }
      setRevealed(true);
      onFlipped(player);
    } catch (error) {
      // 没拿到明确结果时先向服务器确认，确认期间牌保持禁用，免得重复签
      try {
        await queryClient.refetchQueries(
          { queryKey: playerStateKey(steamId), type: 'active' },
          { throwOnError: true },
        );
        // 409 是别处先签过了，签到板刷新后会显示已签到
        setFailed(!(error instanceof ApiError && error.status === 409));
        setPicked(null);
      } catch {
        setUnconfirmed(true);
      }
    } finally {
      setPending(false);
    }
  };

  const errorLine = (text: string) => (
    <p className="flex items-center justify-center gap-1.5 text-center text-sm text-danger">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:overflow-y-auto">
      <div className="check-in-hero relative shrink-0">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-2 left-1/2 h-1 w-9 -translate-x-1/2 rounded-full bg-white/35 md:hidden"
        />
        <button
          type="button"
          onClick={onClose}
          aria-label={t('close')}
          className="absolute top-1.5 right-1.5 flex size-11 items-center justify-center rounded-[7px] text-content transition-colors hover:bg-glass-hover"
        >
          <X className="size-5" aria-hidden="true" />
        </button>
        <div className="absolute right-[60px] bottom-2 flex max-w-[calc(100%-12.5rem)] flex-col items-end text-right text-balance lg:right-4 lg:bottom-3.5 lg:max-w-none">
          <h2 className="text-lg leading-tight font-black tracking-[0.04em] text-heading [text-shadow:0_2px_8px_rgba(0,0,0,0.8)] lg:text-[22px]">
            {t('title')}
          </h2>
          <span className="text-xs text-member lg:text-[13px]">{t('subtitle')}</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:grid lg:flex-none lg:grid-cols-[27.5rem_minmax(0,1fr)] lg:items-center lg:gap-4 lg:px-6 lg:pt-2 lg:pb-6">
        <div className="relative flex min-h-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-3.5 [scrollbar-width:none] lg:overflow-visible lg:p-0">
            <Album board={board} fresh={revealed} />
            <p className="text-center text-xs text-muted lg:hidden">{t('refresh')}</p>
          </div>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-7 bg-[linear-gradient(transparent,var(--color-hero))] lg:hidden"
          />
        </div>

        <div className="relative z-[1] flex flex-none flex-col gap-2.5 border-t border-white/7 bg-hero px-4 pt-4 pb-3.5 shadow-[0_-12px_24px_rgba(0,0,0,0.4)] lg:gap-4 lg:border-0 lg:bg-transparent lg:px-6 lg:py-0 lg:shadow-none">
          {showCards ? (
            <>
              {picked === null && !dayPrize ? (
                <p className="text-center text-sm text-content">{t('pickHint')}</p>
              ) : null}
              <Cards
                picked={picked}
                pending={pending}
                flip={revealed ? lastFlip : null}
                prize={dayPrize}
                onPick={(index) => void onPick(index)}
              />
            </>
          ) : full ? (
            <CompleteBanner />
          ) : lastFlip ? (
            <TodayCard flip={lastFlip} />
          ) : null}

          {failed && !checkedToday ? errorLine(t('failed')) : null}
          {unconfirmed ? errorLine(t('unconfirmed')) : null}

          {checkedToday && lastFlip?.prize && (revealed || !full) ? (
            <p className="text-center text-sm text-content">{t('total', { count })}</p>
          ) : null}

          <p className="hidden text-center text-xs text-muted lg:block">{t('refresh')}</p>
          <p className="sr-only" aria-live="polite">
            {status}
          </p>
        </div>
      </div>
    </div>
  );
}
