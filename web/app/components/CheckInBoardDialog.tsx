'use client';

/* eslint-disable @next/next/no-img-element -- 积分图标是本地静态小图，不必过 next/image 优化器 */

import { useQueryClient } from '@tanstack/react-query';
import { CircleAlert, Crown, Ticket, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

import { ApiError } from '@/app/lib/api';
import {
  CHECK_IN_BOARD_SIZE,
  claimedGift,
  currentPeriod,
  nextPrize,
  todayPrize,
} from '@/app/lib/check-in-board';
import {
  flipCheckInBoard,
  type CheckInBoard,
  type CheckInFlip,
  type CheckInGift,
  type CheckInPrize,
  type PlayerInfo,
} from '@/app/lib/player-info';
import { playerStateKey } from '@/app/lib/queries';
import { GAME_ICON } from '@/config/game-icons';

import BoardCell from './CheckInBoardCell';
import { GiftBar, GiftCelebration } from './CheckInGift';
import {
  useCheckInSkin,
  usePrizeName,
  usePrizeSentence,
  usePrizeShortName,
} from './use-check-in-text';

interface CheckInBoardDialogProps {
  open: boolean;
  steamId: string;
  /** 玩家信息还没到时为 null，弹层先摆签到板骨架 */
  board: CheckInBoard | null;
  onClose: () => void;
  onFlipped: (player: PlayerInfo) => void;
}

const BOARD_COLUMNS = 7;
const MIN_CHARGE_MS = 600;
const REVEAL_HOLD_MS = 1200;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const CORNERS = [
  'top-[3px] left-[3px]',
  'top-[3px] right-[3px] -scale-x-100',
  'bottom-[3px] left-[3px] -scale-y-100',
  'right-[3px] bottom-[3px] -scale-100',
];

function PrizeIcon({ prize, className }: { prize: Pick<CheckInPrize, 'type'>; className: string }) {
  if (prize.type === 'season') {
    return (
      <img
        src={GAME_ICON.battlePoint}
        alt=""
        width={32}
        height={27}
        className="relative h-8 w-auto"
      />
    );
  }
  const Icon = prize.type === 'memberDays' ? Crown : Ticket;
  return <Icon className={className} aria-hidden="true" />;
}

function Album({
  board,
  fresh,
  hiddenN,
  onToday,
}: {
  board: CheckInBoard | null;
  fresh: boolean;
  /** 大牌正从这一格飞出去 */
  hiddenN: number | null;
  onToday: () => void;
}) {
  const t = useTranslations('checkInBoard');
  const sentence = usePrizeSentence();
  const count = board?.flips.length ?? 0;
  const prize = board ? todayPrize(board) : null;
  const next = board ? nextPrize(board) : null;
  const canCheckIn = board !== null && !board.checkedToday && count < CHECK_IN_BOARD_SIZE;
  const plaque = canCheckIn
    ? prize
      ? sentence.today(prize)
      : t('tapToday')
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
              return board ? (
                <BoardCell
                  key={n}
                  n={n}
                  flip={board.flips[n - 1]}
                  prize={board.prizes.find((item) => item.at === n)}
                  today={!board.checkedToday && n === count + 1}
                  fresh={fresh && n === count}
                  onToday={onToday}
                  hidden={n === hiddenN}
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
        <span className="relative text-xs text-muted">{t('todayReward')}</span>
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
      <span className="relative text-xs text-muted">{t('todayReward')}</span>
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

function CompleteBanner() {
  const t = useTranslations('checkInBoard');
  return (
    <div className="check-in-loot flex flex-col items-center gap-1 p-4 text-center">
      <Crown className="relative size-[26px] text-member-strong" aria-hidden="true" />
      <span className="relative text-[17px] font-bold text-member">{t('complete')}</span>
    </div>
  );
}

/** 签到弹层：手机是贴底的抽屉，签到板可滚；电脑是居中的对话框。点签到板上「今天」那格签到 */
export default function CheckInBoardDialog({
  open,
  steamId,
  board,
  onClose,
  onFlipped,
}: CheckInBoardDialogProps) {
  const skin = useCheckInSkin(board?.period ?? currentPeriod());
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
      aria-label={skin.title}
      className="m-0 mt-auto max-h-[calc(100dvh-3rem)] w-full max-w-none overflow-hidden rounded-t-[14px] rounded-b-none border border-b-0 border-hero-panel-border bg-hero p-0 text-content backdrop:bg-black/60 open:flex open:flex-col md:m-auto md:w-[min(30rem,calc(100vw-2rem))] md:rounded-[14px] md:border-b"
    >
      {/* 内容随关闭卸载，签到动画的状态不会带到下一次打开 */}
      {open ? (
        <DialogBody steamId={steamId} board={board} onClose={onClose} onFlipped={onFlipped} />
      ) : null}
    </dialog>
  );
}

interface Flight {
  flip: CheckInFlip | null;
  /** 大奖日的牌背带金边 */
  prize: boolean;
  /** 手机上弹层只占屏幕下半，大牌对准签到板中心而不是视口中心 */
  center: { x: number; y: number };
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** 这个位移加缩放能把签到板中央的大牌对到格子上 */
function cellTransform(from: DOMRect, card: DOMRect): string {
  const dx = from.left + from.width / 2 - (card.left + card.width / 2);
  const dy = from.top + from.height / 2 - (card.top + card.height / 2);
  return `translate(${dx}px, ${dy}px) scale(${from.width / card.width})`;
}

function BigCard({
  flight,
  pending,
  onTap,
  cardRef,
}: {
  flight: Flight;
  pending: boolean;
  onTap: () => void;
  cardRef: RefObject<HTMLDivElement | null>;
}) {
  const opened = flight.flip;
  const rare = opened?.type === 'member' && !opened.prize;
  const state = opened
    ? `is-open ${rare ? 'is-rare' : ''}`
    : `is-lifted ${pending ? 'is-charging' : ''}`;
  return (
    <div className="fixed inset-0 z-30 bg-black/45" onClick={opened ? onTap : undefined}>
      <div
        className="absolute -translate-x-1/2 -translate-y-1/2"
        style={{ left: flight.center.x, top: flight.center.y }}
      >
        <div ref={cardRef} className="check-in-cards relative">
          <div className="check-in-slot">
            {opened ? (
              <span
                className={`check-in-glow ${rare || opened.prize ? 'is-rare' : ''}`}
                aria-hidden="true"
              />
            ) : null}
            <div className={`check-in-card ${state} ${flight.prize ? 'is-prize' : ''}`}>
              <span className="check-in-card-face check-in-card-back" />
              {opened ? <CardFront flip={opened} /> : null}
            </div>
            {rare ? <RareTag /> : null}
          </div>
        </div>
      </div>
    </div>
  );
}

function DialogBody({ steamId, board, onClose, onFlipped }: Omit<CheckInBoardDialogProps, 'open'>) {
  const t = useTranslations('checkInBoard');
  const skin = useCheckInSkin(board?.period ?? currentPeriod());
  const queryClient = useQueryClient();
  const rewardText = useRewardText();
  const prizeName = usePrizeName();
  const prizeShort = usePrizeShortName();
  const cardRef = useRef<HTMLDivElement>(null);
  const albumRef = useRef<HTMLDivElement>(null);
  const tapRef = useRef<(() => void) | null>(null);
  const [flight, setFlight] = useState<Flight | null>(null);
  const [flightN, setFlightN] = useState<number | null>(null);
  const [stamped, setStamped] = useState(false);
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(false);
  const [result, setResult] = useState<CheckInFlip | null>(null);
  const [celebration, setCelebration] = useState<{
    gift: CheckInGift;
    center: { x: number; y: number };
  } | null>(null);

  const count = board?.flips.length ?? 0;
  const full = count >= CHECK_IN_BOARD_SIZE;
  const checkedToday = board?.checkedToday ?? false;
  const giftText = (gift: CheckInGift): string => {
    const rewards =
      gift.rewards.length > 1
        ? gift.rewards.map((reward) => `+${prizeShort(reward)}`).join(' ')
        : gift.rewards[0].type === 'season'
          ? `+${gift.rewards[0].amount} ${t('unitSeason')}`
          : prizeName(gift.rewards[0]);
    return `${t(`gift.title.${gift.id}`)} ${rewards}`;
  };
  const status = result
    ? [
        t('resultLive', { reward: rewardText(result) }),
        celebration ? giftText(celebration.gift) : '',
      ]
        .filter(Boolean)
        .join(' ')
    : failed && !checkedToday
      ? t('failed')
      : unconfirmed
        ? t('unconfirmed')
        : '';

  // 进出时用位移加缩放对到格子上；减少动效时不飞，只淡入淡出
  const moveCard = async (from: DOMRect, direction: 'in' | 'out') => {
    const element = cardRef.current;
    if (!element) {
      return;
    }
    const reduced = prefersReducedMotion();
    const center = { transform: 'translate(0px, 0px) scale(1)', opacity: 1 };
    const away = reduced
      ? { transform: center.transform, opacity: 0 }
      : { transform: cellTransform(from, element.getBoundingClientRect()), opacity: 1 };
    const animation = element.animate(direction === 'in' ? [away, center] : [center, away], {
      duration: reduced ? 200 : 380,
      easing: 'cubic-bezier(0.16, 1, 0.3, 1)',
      fill: 'both',
    });
    await animation.finished.catch(() => undefined);
  };

  const onToday = async () => {
    if (flight || !board) {
      return;
    }
    const n = count + 1;
    const cell = document.querySelector(`dialog[open] [data-check-in-cell="${n}"] button`);
    if (!cell) {
      return;
    }
    const from = cell.getBoundingClientRect();
    const album = albumRef.current?.getBoundingClientRect() ?? from;
    const center = { x: album.left + album.width / 2, y: album.top + album.height / 2 };
    setFlight({ flip: null, prize: todayPrize(board) !== null, center });
    setFlightN(n);
    setPending(true);
    setFailed(false);
    setUnconfirmed(false);
    try {
      // 等大牌挂上去再量尺寸做飞行动画
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      // 蓄力动画至少播一小会儿，结果来得再快也不会一闪而过
      const [player] = await Promise.all([
        flipCheckInBoard(steamId),
        wait(MIN_CHARGE_MS),
        moveCard(from, 'in'),
      ]);
      const flip = player.checkInBoard?.flips.at(-1);
      if (!player.checkInBoard || !flip) {
        throw new Error('missing check-in board');
      }
      setResult(flip);
      setPending(false);
      setFlight({ flip, prize: flip.prize !== undefined, center });
      onFlipped(player);
      const claimed = claimedGift(board, player.checkInBoard);
      const tapped = new Promise<void>((r) => (tapRef.current = r));
      // 后面还有礼包大牌时等玩家点，平常的日子到时间自动收起
      await (claimed ? tapped : Promise.race([wait(REVEAL_HOLD_MS), tapped]));
      tapRef.current = null;
      // 签到板在揭晓时已更新，格子位置可能变了，缩回去之前重新量
      const target = document.querySelector(`dialog[open] [data-check-in-cell="${n}"]`);
      await moveCard(target?.getBoundingClientRect() ?? from, 'out');
      setStamped(true);
      if (claimed) {
        setCelebration({ gift: claimed, center });
      }
    } catch (error) {
      // 没拿到明确结果时先向服务器确认，确认期间格子保持不可点，免得重复签
      try {
        await queryClient.refetchQueries(
          { queryKey: playerStateKey(steamId), type: 'active' },
          { throwOnError: true },
        );
        // 409 是别处先签过了，签到板刷新后会显示已签到
        setFailed(!(error instanceof ApiError && error.status === 409));
        await moveCard(from, 'out');
      } catch {
        setUnconfirmed(true);
      }
    } finally {
      setPending(false);
      setFlight(null);
      setFlightN(null);
    }
  };

  const errorLine = (text: string) => (
    <p className="flex items-center justify-center gap-1.5 text-center text-sm text-danger">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      {text}
    </p>
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={`check-in-hero relative shrink-0 ${skin.heroClass}`}>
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
            {skin.title}
          </h2>
          <span className="text-xs text-member lg:text-[13px]">{skin.subtitle}</span>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-2 pb-4 [scrollbar-width:none] md:px-6 md:pb-5">
        {board?.gift ? (
          <GiftBar gift={board.gift} checkedToday={checkedToday} onClaim={() => void onToday()} />
        ) : null}
        <div ref={albumRef}>
          <Album board={board} fresh={stamped} hiddenN={flightN} onToday={() => void onToday()} />
        </div>
        {full ? <CompleteBanner /> : null}
        {failed && !checkedToday ? errorLine(t('failed')) : null}
        {unconfirmed ? errorLine(t('unconfirmed')) : null}
        <p className="text-center text-xs text-muted">{t('refresh')}</p>
        <p className="sr-only" aria-live="polite">
          {status}
        </p>
      </div>

      {flight ? (
        <BigCard
          flight={flight}
          pending={pending}
          onTap={() => tapRef.current?.()}
          cardRef={cardRef}
        />
      ) : null}
      {celebration ? (
        <GiftCelebration
          gift={celebration.gift}
          center={celebration.center}
          onDone={setCelebration}
        />
      ) : null}
    </div>
  );
}
