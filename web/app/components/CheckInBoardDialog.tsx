'use client';

/* eslint-disable @next/next/no-img-element -- 勇士积分图标是本地静态小图，不必过 next/image 优化器 */

import { useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Crown, Gem, LoaderCircle, Sparkle, Ticket, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';

import { ApiError } from '@/app/lib/api';
import { CHECK_IN_BOARD_SIZE, nextPrize } from '@/app/lib/check-in-board';
import {
  flipCheckInBoard,
  type CheckInBoard,
  type CheckInFlip,
  type CheckInPrize,
  type PlayerInfo,
} from '@/app/lib/player-info';
import { playerStateKey } from '@/app/lib/queries';

import BoardCell, { BOARD_STYLE } from './CheckInBoardCell';
import { usePrizeSentence } from './use-check-in-text';

interface CheckInBoardDialogProps {
  open: boolean;
  steamId: string;
  board: CheckInBoard;
  onClose: () => void;
  onFlipped: (player: PlayerInfo) => void;
}

const CARD_COUNT = 3;
const BOARD_COLUMNS = 7;

// 头图、牌与奖励横幅的样式只用在这个弹层里，不进全站样式
const DIALOG_STYLE = `
.check-in-hero {
  height: 96px;
  background:
    linear-gradient(90deg, transparent 38%, rgba(0, 0, 0, 0.5) 70%, rgba(0, 0, 0, 0.75)),
    linear-gradient(180deg, transparent 50%, var(--color-hero) 100%),
    url(/images/check-in/header.webp) -64px 22% / auto 200% no-repeat,
    var(--color-hero);
}
@media (max-height: 699px) {
  .check-in-hero { height: 72px; background-position: 0 0, 0 0, -40px 22%, 0 0; }
}
.check-in-cards { --card-w: 100px; perspective: 900px; }
@media (max-height: 699px) {
  .check-in-cards { --card-w: 88px; }
}
@media (min-width: 64rem) {
  .check-in-hero {
    height: 170px;
    background-position: 0 0, 0 0, 0 18%, 0 0;
    background-size: auto, auto, cover, auto;
  }
  .check-in-cards { --card-w: 120px; }
}
.check-in-slot {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}
.check-in-card {
  position: relative;
  z-index: 1;
  display: block;
  width: var(--card-w);
  aspect-ratio: 3 / 4;
  padding: 0;
  border: 0;
  background: none;
  transform-style: preserve-3d;
  transition: translate 0.25s cubic-bezier(0.16, 1, 0.3, 1), scale 0.25s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.25s, filter 0.25s;
}
.check-in-card-face {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 2px;
  overflow: hidden;
  border-radius: 10px;
  backface-visibility: hidden;
}
.check-in-card-back {
  border: 1px solid rgba(255, 214, 186, 0.25);
  background: url(/images/check-in/card-back.webp) center / cover;
  box-shadow: 0 12px 26px rgba(0, 0, 0, 0.6);
  transition: border-color 0.25s, box-shadow 0.25s;
}
.check-in-card.is-closed { animation: check-in-bob 3s ease-in-out var(--d) infinite; }
.check-in-card.is-closed .check-in-card-back::after {
  content: '';
  position: absolute;
  inset: -20%;
  background: linear-gradient(115deg, transparent 40%, rgba(255, 240, 220, 0.28) 50%, transparent 60%);
  transform: translateX(-120%);
  animation: check-in-sheen 4.2s ease-in-out calc(var(--d) * 2) infinite;
}
.check-in-card.is-closed:hover {
  animation-play-state: paused;
  translate: 0 -10px;
  scale: 1.03;
}
.check-in-card.is-closed:hover .check-in-card-back {
  border-color: var(--color-cta-border);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.6), 0 0 22px var(--color-cta-glow);
}
.check-in-card:focus-visible { outline: 2px solid var(--color-link); outline-offset: 4px; }
.check-in-card.is-lifted { translate: 0 -12px; scale: 1.06; }
.check-in-card.is-lifted .check-in-card-back {
  box-shadow: 0 18px 30px rgba(0, 0, 0, 0.6), 0 0 0 1.5px rgba(255, 255, 255, 0.75);
}
.check-in-card.is-gone { opacity: 0.35; filter: grayscale(0.6); scale: 0.92; }
.check-in-card.is-open, .check-in-card.is-shown { transform: rotateY(180deg); }
.check-in-card.is-open { animation: check-in-turn 0.55s both; }
.check-in-card.is-open .check-in-card-back { animation: check-in-glare 0.55s both; }
.check-in-card.is-rare { scale: 1.1; }
.check-in-card-front {
  transform: rotateY(180deg);
  border: 1.5px solid color-mix(in srgb, var(--color-season-light) 80%, transparent);
  background:
    radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--color-season) 40%, transparent), transparent 62%),
    linear-gradient(#2d2140, #170f22);
  box-shadow: 0 0 24px color-mix(in srgb, var(--color-season) 45%, transparent), 0 12px 26px rgba(0, 0, 0, 0.6);
}
.check-in-card-front.is-rare {
  border-color: var(--color-member-strong);
  background:
    radial-gradient(circle at 50% 40%, color-mix(in srgb, var(--color-member-strong) 40%, transparent), transparent 62%),
    linear-gradient(#3a2d14, #1a140a);
  box-shadow: 0 0 24px color-mix(in srgb, var(--color-member-strong) 45%, transparent), 0 12px 26px rgba(0, 0, 0, 0.6);
  outline: 1px solid rgba(246, 218, 140, 0.45);
  outline-offset: 3px;
}
.check-in-card-amount { font-size: calc(var(--card-w) * 0.3); }
.check-in-rays {
  position: absolute;
  inset: -40%;
  background: repeating-conic-gradient(from 0deg, rgba(255, 255, 255, 0.07) 0 8deg, transparent 8deg 22deg);
  animation: check-in-spin 18s linear infinite;
  pointer-events: none;
}
.is-rare > .check-in-rays {
  background: repeating-conic-gradient(from 0deg, rgba(246, 218, 140, 0.16) 0 8deg, transparent 8deg 20deg);
}
.check-in-burst {
  position: absolute;
  left: 50%;
  top: 42%;
  width: 170%;
  aspect-ratio: 1;
  translate: -50% -50%;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(255, 250, 240, 0.55), rgba(255, 230, 200, 0.18) 45%, transparent 70%);
  pointer-events: none;
  animation: check-in-burst 0.55s ease-out both;
}
.check-in-burst.is-rare {
  background: radial-gradient(closest-side, rgba(246, 218, 140, 0.55), color-mix(in srgb, var(--color-member-strong) 18%, transparent) 45%, transparent 70%);
  animation-name: check-in-burst-stay;
}
.check-in-spark {
  position: absolute;
  z-index: 2;
  color: #f6da8c;
  pointer-events: none;
  animation: check-in-pop 0.4s ease-out 0.45s both;
}
.check-in-rare-tag {
  position: absolute;
  top: -15px;
  left: 50%;
  z-index: 2;
  translate: -50% 0;
  padding: 1px 8px;
  border-radius: 999px;
  background: linear-gradient(160deg, #f6da8c, #b8861f);
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  font-size: 10px;
  font-weight: 800;
  letter-spacing: 0.12em;
  white-space: nowrap;
  color: var(--color-primary-text);
  animation: check-in-pop 0.4s ease-out 0.45s both;
}
.check-in-floor {
  width: 64px;
  height: 8px;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(0, 0, 0, 0.65), transparent);
  animation: check-in-floor 3s ease-in-out var(--d) infinite;
}
.check-in-floor.is-still { animation: none; opacity: 0.5; scale: 0.7 1; }
.check-in-loot {
  position: relative;
  overflow: hidden;
  border-radius: 12px;
  border: 1px solid color-mix(in srgb, var(--color-member-strong) 50%, transparent);
  background: linear-gradient(90deg, color-mix(in srgb, var(--color-member-strong) 22%, transparent), color-mix(in srgb, var(--color-cta) 6%, transparent));
}
.check-in-loot > .check-in-rays { inset: -200% -20%; }
.check-in-loot-medal {
  background: linear-gradient(160deg, #f0c96a, #b08020);
  box-shadow: 0 0 18px color-mix(in srgb, var(--color-member-strong) 55%, transparent);
}
@keyframes check-in-bob {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(-7px); }
}
@keyframes check-in-floor {
  0%, 100% { transform: scaleX(1); opacity: 1; }
  50% { transform: scaleX(0.75); opacity: 0.6; }
}
@keyframes check-in-sheen {
  0%, 55% { transform: translateX(-120%); }
  85%, 100% { transform: translateX(120%); }
}
@keyframes check-in-turn {
  0% { transform: rotateY(0); animation-timing-function: ease-in; }
  40% { transform: rotateY(74deg); animation-timing-function: cubic-bezier(0.16, 1, 0.3, 1); }
  100% { transform: rotateY(180deg); }
}
@keyframes check-in-glare {
  0% { filter: none; }
  40%, 100% { filter: brightness(1.7) saturate(1.2); }
}
@keyframes check-in-burst {
  0% { opacity: 0; scale: 0.6; }
  40% { opacity: 1; scale: 1; }
  100% { opacity: 0; scale: 1.1; }
}
@keyframes check-in-burst-stay {
  0% { opacity: 0; scale: 0.6; }
  40%, 100% { opacity: 1; scale: 1; }
}
@keyframes check-in-pop {
  0% { opacity: 0; scale: 0.4; }
  100% { opacity: 1; scale: 1; }
}
@keyframes check-in-spin { to { rotate: 1turn; } }
@media (prefers-reduced-motion: reduce) {
  .check-in-card.is-closed, .check-in-card.is-open, .check-in-card.is-open .check-in-card-back,
  .check-in-card.is-closed .check-in-card-back::after, .check-in-floor, .check-in-rays,
  .check-in-burst, .check-in-spark, .check-in-rare-tag { animation: none; }
  .check-in-card.is-closed .check-in-card-back::after { display: none; }
  .check-in-card.is-closed:hover { translate: none; scale: none; }
}
`;

// 稀有牌四周的闪光：[左 %, 上 %, 尺寸 px]
const SPARKS = [
  [-8, 14, 14],
  [86, 6, 10],
  [92, 62, 16],
  [-10, 72, 10],
  [22, -4, 11],
] as const;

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

function Album({ board, fresh }: { board: CheckInBoard; fresh: boolean }) {
  const t = useTranslations('checkInBoard');
  const sentence = usePrizeSentence();
  const count = board.flips.length;
  const next = nextPrize(board);
  const plaque =
    count >= CHECK_IN_BOARD_SIZE
      ? t('complete')
      : next
        ? sentence.next(next.prize, next.days)
        : null;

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
              return (
                <BoardCell
                  key={n}
                  n={n}
                  flip={board.flips[n - 1]}
                  prize={board.prizes.find((item) => item.at === n)}
                  today={!board.checkedToday && n === count + 1}
                  fresh={fresh && n === count}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

function CardFront({ flip }: { flip: CheckInFlip }) {
  const t = useTranslations('checkInBoard');
  const rare = flip.type === 'member';
  return (
    <span className={`check-in-card-face check-in-card-front ${rare ? 'is-rare' : ''}`}>
      <span className="check-in-rays" aria-hidden="true" />
      <span className="relative text-[11px] text-muted">{t('todayReward')}</span>
      {rare ? (
        <Gem className="relative size-7 text-member" aria-hidden="true" />
      ) : (
        <img src="/icons/battle-point.png" alt="" width={28} height={24} className="relative" />
      )}
      <span className="check-in-card-amount relative leading-tight font-bold text-heading">
        +{flip.amount}
      </span>
      <span className={`relative text-xs font-bold ${rare ? 'text-member' : 'text-season-light'}`}>
        {t(rare ? 'unitMember' : 'unitSeason')}
      </span>
    </span>
  );
}

function RareExtras() {
  const t = useTranslations('checkInBoard');
  return (
    <>
      {SPARKS.map(([left, top, size]) => (
        <Sparkle
          key={`${left}-${top}`}
          className="check-in-spark"
          style={{ left: `${left}%`, top: `${top}%`, width: size, height: size }}
          fill="currentColor"
          strokeWidth={0}
          aria-hidden="true"
        />
      ))}
      <span className="check-in-rare-tag">{t('rare')}</span>
    </>
  );
}

/** 今天已经签过、重新打开弹层时，摆出今天翻到的那张牌 */
function TodayCard({ flip }: { flip: CheckInFlip }) {
  const rare = flip.type === 'member';
  return (
    <div className="check-in-cards flex justify-center pt-2">
      <div className="check-in-slot">
        <div className={`check-in-card is-shown ${rare ? 'is-rare' : ''}`}>
          <CardFront flip={flip} />
        </div>
        {rare ? <RareExtras /> : null}
        <span className="check-in-floor is-still" aria-hidden="true" />
      </div>
    </div>
  );
}

function Cards({
  picked,
  pending,
  flip,
  onPick,
}: {
  picked: number | null;
  pending: boolean;
  flip: CheckInFlip | null;
  onPick: (index: number) => void;
}) {
  const t = useTranslations('checkInBoard');
  return (
    <div className="check-in-cards flex justify-center gap-3 lg:gap-3.5">
      {Array.from({ length: CARD_COUNT }, (_, index) => {
        const mine = picked === index;
        const opened = mine && flip ? flip : null;
        const rare = opened?.type === 'member';
        const state =
          picked === null
            ? 'is-closed'
            : opened
              ? `is-open ${rare ? 'is-rare' : ''}`
              : mine
                ? 'is-lifted'
                : 'is-gone';
        return (
          <div
            key={index}
            className="check-in-slot"
            style={{ '--d': `${index * 0.35}s` } as CSSProperties}
          >
            {opened ? (
              <span className={`check-in-burst ${rare ? 'is-rare' : ''}`} aria-hidden="true" />
            ) : null}
            <button
              type="button"
              disabled={picked !== null}
              onClick={() => onPick(index)}
              aria-label={picked === null ? t('cardLabel', { n: index + 1 }) : undefined}
              className={`check-in-card ${state}`}
            >
              <span className="check-in-card-face check-in-card-back">
                {mine && pending ? (
                  <LoaderCircle
                    className="size-[26px] animate-spin text-heading"
                    aria-hidden="true"
                  />
                ) : null}
              </span>
              {opened ? <CardFront flip={opened} /> : null}
            </button>
            {rare ? <RareExtras /> : null}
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

function PrizeBanner({
  prize,
  count,
}: {
  prize: Pick<CheckInPrize, 'type' | 'amount'>;
  count: number;
}) {
  const t = useTranslations('checkInBoard');
  const sentence = usePrizeSentence();
  return (
    <div className="check-in-loot flex items-center gap-3 px-3.5 py-3">
      <span className="check-in-rays" aria-hidden="true" />
      <span className="check-in-loot-medal relative grid size-11 shrink-0 place-items-center rounded-full">
        <PrizeIcon prize={prize} className="size-[22px] text-primary-text" />
      </span>
      <span className="relative flex min-w-0 flex-col leading-snug">
        <span className="text-[13px] text-content">{t('total', { count })}</span>
        <span className="text-[17px] font-bold text-member">{sentence.gain(prize)}</span>
      </span>
    </div>
  );
}

function CompleteBanner() {
  const t = useTranslations('checkInBoard');
  return (
    <div className="check-in-loot flex flex-col items-center gap-1 p-4 text-center">
      <span className="check-in-rays" aria-hidden="true" />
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
  const [picked, setPicked] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);

  const count = board.flips.length;
  const lastFlip = board.flips.at(-1) ?? null;
  const full = count >= CHECK_IN_BOARD_SIZE;
  const showCards = (!board.checkedToday && !full) || revealed;

  const onPick = async (index: number) => {
    if (picked !== null) {
      return;
    }
    setPicked(index);
    setPending(true);
    setFailed(false);
    setUnconfirmed(false);
    try {
      const player = await flipCheckInBoard(steamId);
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
      <style>{BOARD_STYLE + DIALOG_STYLE}</style>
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
              {picked === null ? (
                <p className="text-center text-sm text-content">{t('pickHint')}</p>
              ) : null}
              <Cards
                picked={picked}
                pending={pending}
                flip={revealed ? lastFlip : null}
                onPick={(index) => void onPick(index)}
              />
            </>
          ) : full ? (
            <CompleteBanner />
          ) : lastFlip ? (
            <TodayCard flip={lastFlip} />
          ) : null}

          {failed && !board.checkedToday ? errorLine(t('failed')) : null}
          {unconfirmed ? errorLine(t('unconfirmed')) : null}

          {/* 签满后再打开只看集齐横幅，签满当天翻完那一下仍显示大奖 */}
          {board.checkedToday && lastFlip?.prize && (revealed || !full) ? (
            <PrizeBanner prize={lastFlip.prize} count={count} />
          ) : null}

          <p className="hidden text-center text-xs text-muted lg:block">{t('refresh')}</p>
        </div>
      </div>
    </div>
  );
}
