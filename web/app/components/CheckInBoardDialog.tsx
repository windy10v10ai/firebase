'use client';

/* eslint-disable @next/next/no-img-element -- 头图与牌背是本地静态图，不必过 next/image 优化器 */

import { useQueryClient } from '@tanstack/react-query';
import { Gift, LoaderCircle, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';

import { ApiError } from '@/app/lib/api';
import { CHECK_IN_BOARD_SIZE, nextPrize } from '@/app/lib/check-in-board';
import {
  flipCheckInBoard,
  type CheckInBoard,
  type CheckInFlip,
  type CheckInPrize,
  type PlayerInfo,
} from '@/app/lib/player-info';
import { invalidatePlayerState } from '@/app/lib/queries';

import { usePrizeName } from './use-prize-name';

interface CheckInBoardDialogProps {
  open: boolean;
  steamId: string;
  board: CheckInBoard;
  onClose: () => void;
  onFlipped: (player: PlayerInfo) => void;
}

const CARD_COUNT = 3;

// 牌的漂浮与翻开动画只用在这个弹层里，不进全站样式
const CARD_STYLE = `
.check-in-card-closed {
  animation: check-in-bob 2.4s ease-in-out infinite;
  transition: translate 0.25s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.25s;
}
.check-in-card-closed:nth-child(2) { animation-delay: 0.3s; }
.check-in-card-closed:nth-child(3) { animation-delay: 0.6s; }
.check-in-card-closed:hover {
  animation-play-state: paused;
  translate: 0 -6px;
  box-shadow: 0 10px 24px var(--color-cta-glow);
}
.check-in-card-open { animation: check-in-flip 0.5s cubic-bezier(0.16, 1, 0.3, 1); }
@keyframes check-in-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-4px); }
}
@keyframes check-in-flip {
  0% { transform: rotateY(90deg) scale(0.96); }
  100% { transform: rotateY(0) scale(1); }
}
@media (prefers-reduced-motion: reduce) {
  .check-in-card-closed, .check-in-card-open { animation: none; }
  .check-in-card-closed:hover { translate: none; }
}
`;

function FlipUnit({ flip }: { flip: CheckInFlip }) {
  const t = useTranslations('checkInBoard');
  return (
    <span
      className={`text-xs font-bold ${flip.type === 'season' ? 'text-season-light' : 'text-member'}`}
    >
      {t(flip.type === 'season' ? 'unitSeason' : 'unitMember')}
    </span>
  );
}

function BoardGrid({ board }: { board: CheckInBoard }) {
  const t = useTranslations('checkInBoard');
  const count = board.flips.length;

  return (
    <div className="grid grid-cols-7 gap-1.5">
      {Array.from({ length: CHECK_IN_BOARD_SIZE }, (_, index) => {
        const n = index + 1;
        const flip = board.flips[index];
        const prize = board.prizes.find((item) => item.at === n);
        const isToday = !board.checkedToday && n === count + 1;
        const tone = prize
          ? flip
            ? 'border-member-strong bg-member-strong text-primary-text'
            : 'border-member-border bg-member-soft text-member'
          : flip
            ? 'border-season-border bg-season-soft text-season-light'
            : 'border-line bg-panel-raised text-muted';
        return (
          <div
            key={n}
            className={`relative flex aspect-square min-w-0 flex-col items-center justify-center gap-px rounded-lg border p-0.5 text-center ${tone}`}
          >
            <span className="absolute top-[3px] left-1 text-[10px] leading-none opacity-80">
              {n}
            </span>
            {prize ? <Gift className="size-4" aria-hidden="true" /> : null}
            {!prize && flip ? (
              <span className="text-[11px] leading-tight font-medium">+{flip.amount}</span>
            ) : null}
            {isToday ? (
              <span className="text-[11px] leading-tight text-content">{t('today')}</span>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

function PrizeLegend({ board }: { board: CheckInBoard }) {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  if (board.prizes.length === 0) {
    return null;
  }
  const count = board.flips.length;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-2">
      <span className="text-xs text-muted">{t('legendTitle')}</span>
      <div className="grid grid-cols-4 gap-1.5">
        {board.prizes.map((prize) => (
          <div key={prize.at} className="flex flex-col items-center gap-px text-center">
            <span className="text-[11px] text-muted">{t('legendDays', { days: prize.at })}</span>
            <span
              className={`text-xs font-bold ${count >= prize.at ? 'text-muted' : 'text-member'}`}
            >
              {prizeName(prize)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 签到弹层：手机是贴底的抽屉，平板起居中；头图、签到板、选牌、翻牌结果都在这里 */
export default function CheckInBoardDialog({
  open,
  steamId,
  board,
  onClose,
  onFlipped,
}: CheckInBoardDialogProps) {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  const queryClient = useQueryClient();
  const ref = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [result, setResult] = useState<CheckInBoard | null>(null);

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

  const shown = result ?? board;
  const count = shown.flips.length;
  const lastFlip = shown.flips.at(-1);
  const next = nextPrize(shown);
  const full = count >= CHECK_IN_BOARD_SIZE;
  const flipped = result !== null && picked !== null;
  const showCards = !shown.checkedToday || flipped;

  const onPick = async (index: number) => {
    if (pending || picked !== null) {
      return;
    }
    setPicked(index);
    setPending(true);
    setFailed(false);
    try {
      const player = await flipCheckInBoard(steamId);
      setResult(player.checkInBoard ?? null);
      onFlipped(player);
    } catch (error) {
      setPicked(null);
      // 别处先签过时接口回 409：重新取一次玩家数据，弹层会按已签到显示
      if (error instanceof ApiError && error.status === 409) {
        void invalidatePlayerState(queryClient, steamId);
      } else {
        setFailed(true);
      }
    } finally {
      setPending(false);
    }
  };

  const nextText = (prize: CheckInPrize, days: number) =>
    t('nextPrize', { days, prize: prizeName(prize) });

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
      className="card-container m-0 mt-auto max-h-[calc(100dvh-3rem)] w-full max-w-none overflow-hidden rounded-t-[14px] rounded-b-none border-b-0 p-0 text-content backdrop:bg-black/60 open:flex open:flex-col md:m-auto md:w-[min(28rem,calc(100vw-2rem))] md:rounded-[10px] md:border-b"
    >
      {open ? (
        <div className="flex flex-col overflow-y-auto">
          <style>{CARD_STYLE}</style>
          <div className="relative h-36 shrink-0 bg-hero">
            <img
              src="/images/check-in/header.webp"
              alt=""
              width={1200}
              height={400}
              className="absolute inset-0 size-full object-cover object-left"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-[linear-gradient(90deg,transparent_30%,rgba(18,12,10,0.7)_70%,rgba(18,12,10,0.9)_100%),linear-gradient(180deg,transparent_55%,var(--color-panel)_100%)]"
            />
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
            <div className="absolute right-4 bottom-3 flex flex-col items-end gap-0.5 text-right">
              <h2 className="text-xl font-bold text-heading [text-shadow:0_1px_6px_rgba(0,0,0,0.6)]">
                {t('title')}
              </h2>
              <span className="text-[13px] text-member">{t('subtitle')}</span>
              <span className="text-[13px] text-content">{t('progress', { count })}</span>
              {next ? (
                <span className="text-[13px] text-content">{nextText(next.prize, next.days)}</span>
              ) : full ? (
                <span className="text-[13px] text-content">{t('complete')}</span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-col gap-3 px-4 pt-1 pb-6">
            <div className="flex flex-col gap-2 rounded-xl border border-line bg-panel-soft p-2.5">
              <BoardGrid board={shown} />
              <PrizeLegend board={shown} />
            </div>

            {showCards ? (
              <>
                {picked === null ? (
                  <p className="text-center text-sm text-content">{t('pickHint')}</p>
                ) : null}
                <div className="mx-auto grid w-full max-w-90 grid-cols-3 gap-3 [perspective:800px]">
                  {Array.from({ length: CARD_COUNT }, (_, index) => {
                    const mine = picked === index;
                    const opened = mine && flipped && lastFlip;
                    return opened ? (
                      <div
                        key={index}
                        className="check-in-card-open flex aspect-[3/4] flex-col items-center justify-center gap-1 rounded-xl border border-member-strong bg-[radial-gradient(circle_at_50%_35%,rgba(240,122,42,0.35),rgba(24,24,27,0.95)_70%)] shadow-[0_0_18px_var(--color-cta-glow)]"
                      >
                        <span className="text-xs text-member">{t('todayReward')}</span>
                        <span className="text-[26px] leading-tight font-bold text-heading">
                          +{lastFlip.amount}
                        </span>
                        <FlipUnit flip={lastFlip} />
                      </div>
                    ) : (
                      <button
                        key={index}
                        type="button"
                        disabled={picked !== null}
                        onClick={() => void onPick(index)}
                        aria-label={t('cardLabel', { n: index + 1 })}
                        className={`relative flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl border border-member-border bg-panel-raised bg-cover bg-center p-0 shadow-[0_4px_12px_rgba(0,0,0,0.4)] ${
                          picked === null
                            ? 'check-in-card-closed'
                            : mine
                              ? ''
                              : 'opacity-35 grayscale-[0.6]'
                        }`}
                        style={{ backgroundImage: 'url(/images/check-in/card-back.webp)' }}
                      >
                        {mine && pending ? (
                          <LoaderCircle
                            className="size-6 animate-spin text-heading"
                            aria-hidden="true"
                          />
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </>
            ) : null}

            {failed ? <p className="text-center text-sm text-danger">{t('failed')}</p> : null}

            {shown.checkedToday && lastFlip && (flipped || !showCards) ? (
              <div className="flex flex-col gap-1.5 rounded-[10px] border border-line bg-panel-soft px-3.5 py-3 text-sm">
                <p className="font-bold text-heading">
                  {t(lastFlip.type === 'season' ? 'gainSeason' : 'gainMember', {
                    amount: lastFlip.amount,
                  })}
                </p>
                {lastFlip.prize ? (
                  <p>
                    {t('prizeToday', {
                      count,
                      prize: prizeName(lastFlip.prize),
                    })}
                  </p>
                ) : next ? (
                  <p>{nextText(next.prize, next.days)}</p>
                ) : full ? (
                  <p>{t('complete')}</p>
                ) : null}
              </div>
            ) : null}

            <p className="text-center text-[13px] text-muted">{t('refresh')}</p>
          </div>
        </div>
      ) : null}
    </dialog>
  );
}
