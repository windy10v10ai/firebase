'use client';

import { useQueryClient } from '@tanstack/react-query';
import { Check, Gift, PartyPopper } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState, type MouseEvent } from 'react';

import Button from '@/app/components/ui/button';
import Skeleton from '@/app/components/ui/skeleton';
import { ApiError } from '@/app/lib/api';
import { claimEventGift, isEventGiftOpen, type PlayerInfo } from '@/app/lib/player-info';
import { invalidatePlayerState } from '@/app/lib/queries';

interface EventGiftRowProps {
  info: PlayerInfo | null;
  steamId: string;
  onClaimed: (player: PlayerInfo) => void;
}

// 取自 design token：会员金、浅金、勇士紫、主色橙、白
const CONFETTI_COLORS = ['#daa520', '#e0caa5', '#a874ea', '#f07a2a', '#ffffff'];
const CONFETTI_COUNT = 30;
const CONFETTI_GRAVITY = 900;

// 活动一次性效果，扫光只在这个按钮上用，不进全站样式
const SHINE_STYLE = `
.event-gift-button::after {
  content: '';
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 35%;
  pointer-events: none;
  background: rgba(255, 255, 255, 0.35);
  transform: translateX(-180%) skewX(-20deg);
  animation: event-gift-shine 3.2s cubic-bezier(0.16, 1, 0.3, 1) infinite;
}
@keyframes event-gift-shine {
  0%, 70% { transform: translateX(-180%) skewX(-20deg); }
  100% { transform: translateX(380%) skewX(-20deg); }
}
@media (prefers-reduced-motion: reduce) {
  .event-gift-button::after { display: none; }
}
`;

/** 从按钮中心向上炸开一把彩带，挂在 body 上，按钮随后被换掉也不受影响 */
function burstConfetti(origin: DOMRect) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return;
  }
  const centerX = origin.left + origin.width / 2;
  const centerY = origin.top + origin.height / 2;

  for (let i = 0; i < CONFETTI_COUNT; i++) {
    const piece = document.createElement('div');
    const width = 6 + Math.random() * 4;
    const height = 4 + Math.random() * 3;
    piece.style.cssText = [
      'position:fixed',
      `left:${centerX - width / 2}px`,
      `top:${centerY - height / 2}px`,
      `width:${width}px`,
      `height:${height}px`,
      `background:${CONFETTI_COLORS[i % CONFETTI_COLORS.length]}`,
      'border-radius:1px',
      'pointer-events:none',
      'z-index:100',
    ].join(';');
    document.body.appendChild(piece);

    const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 0.9;
    const speed = 160 + Math.random() * 240;
    const vx = Math.cos(angle) * speed;
    const vy = Math.sin(angle) * speed;
    const duration = 1100 + Math.random() * 300;
    const spin = (Math.random() - 0.5) * 900;

    const steps = 12;
    const frames: Keyframe[] = [];
    for (let step = 0; step <= steps; step++) {
      const progress = step / steps;
      const seconds = (progress * duration) / 1000;
      const x = vx * seconds;
      const y = vy * seconds + 0.5 * CONFETTI_GRAVITY * seconds * seconds;
      frames.push({
        transform: `translate(${x}px, ${y}px) rotate(${spin * progress}deg)`,
        opacity: progress < 0.6 ? 1 : 1 - (progress - 0.6) / 0.4,
        offset: progress,
      });
    }
    const animation = piece.animate(frames, { duration, easing: 'linear', fill: 'forwards' });
    animation.onfinish = () => piece.remove();
  }
}

/** 首页与个人主页共用的活动礼物领取入口，领取期外整行不渲染 */
export default function EventGiftRow({ info, steamId, onClaimed }: EventGiftRowProps) {
  const t = useTranslations('eventGift');
  const [pending, setPending] = useState(false);
  const queryClient = useQueryClient();
  const [claimedLocal, setClaimedLocal] = useState(false);
  const [failed, setFailed] = useState(false);

  // 本地时钟只用来决定数据到达前要不要占位，数据到了以接口为准，设备时间不准也不影响领取
  if (info ? !info.eventGift : !isEventGiftOpen()) {
    return null;
  }

  const status = info?.eventGift;
  const claimed = claimedLocal || Boolean(status?.claimed);

  const onClick = async (event: MouseEvent<HTMLButtonElement>) => {
    const origin = event.currentTarget.getBoundingClientRect();
    setPending(true);
    setFailed(false);
    try {
      const player = await claimEventGift(steamId);
      setClaimedLocal(true);
      onClaimed(player);
      // 礼物已经到账，彩带只是点缀，浏览器不支持动画时不能把成功显示成失败
      try {
        burstConfetti(origin);
      } catch {}
    } catch (error) {
      // 别处先领过时接口回 409：照已领取显示，并重新取一次玩家数据，不当成失败
      if (error instanceof ApiError && error.status === 409) {
        setClaimedLocal(true);
        void invalidatePlayerState(queryClient, steamId);
      } else {
        setFailed(true);
      }
    } finally {
      setPending(false);
    }
  };

  const subText = claimed
    ? t('claimedText')
    : t.rich('available', {
        b: (chunks) => <span className="font-bold text-member">{chunks}</span>,
      });

  return (
    <div className="@container space-y-3 border-t border-line pt-4">
      <style>{SHINE_STYLE}</style>
      <div className="flex flex-col gap-3 @sm:flex-row @sm:items-center @sm:justify-between @sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-content">
            <PartyPopper className="size-[18px] shrink-0 text-member-strong" aria-hidden="true" />
            {t('title')}
          </div>
          <div className="mt-0.5 text-sm text-muted">{status ? subText : <Skeleton />}</div>
        </div>
        {!status ? (
          <span className="flex min-h-12 shrink-0 items-center">
            <Skeleton>{t('action')}</Skeleton>
          </span>
        ) : claimed ? (
          <span className="inline-flex shrink-0 items-center gap-1.5 text-sm font-medium text-success">
            <Check className="size-4" aria-hidden="true" />
            {t('done')}
          </span>
        ) : (
          <Button
            variant="secondary"
            onClick={onClick}
            loading={pending}
            className="event-gift-button relative min-h-12 w-full shrink-0 overflow-hidden rounded-[10px] border-line-strong bg-transparent px-6 text-[15px] font-medium text-heading shadow-[0_4px_14px_color-mix(in_srgb,var(--color-cta)_35%,transparent)] @sm:w-auto lg:min-h-12"
          >
            {pending ? null : <Gift className="size-[18px] shrink-0" aria-hidden="true" />}
            {pending ? t('pending') : t('action')}
          </Button>
        )}
      </div>

      {failed ? <p className="text-sm text-danger">{t('failed')}</p> : null}
    </div>
  );
}
