'use client';

import { ChevronRight, ThumbsUp, Trophy } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import CheckInBoardRow from '@/app/components/CheckInBoardRow';
import CheckInRow from '@/app/components/CheckInRow';
import Skeleton from '@/app/components/ui/skeleton';
import { memberStatusKey, type PlayerInfo } from '@/app/lib/player-info';

import ShareButton from './ShareButton';
import VisibilitySwitch from './VisibilitySwitch';

interface PlayerCardProps {
  steamId: string;
  info: PlayerInfo | null;
  /** 有效期、签到、公开开关、会员订阅入口只给本人；别人看到的地方换成分享按钮 */
  isSelf: boolean;
  /** 别人看时名次显示在身份卡里；本人的名次在入口卡上 */
  rankBadge: React.ReactNode;
  onPlayerWrite: (player: PlayerInfo) => void;
}

/** 身份卡：会员状态只做陈述，订阅入口是底部的文字链接；头像昵称在页头 */
export default function PlayerCard({
  steamId,
  info,
  isSelf,
  rankBadge,
  onPlayerWrite,
}: PlayerCardProps) {
  const t = useTranslations('profile.identity');
  const tMember = useTranslations('profile.member');
  // 别人只看得到有效的会员身份，过期的不显示，免得把付费经历摆出来
  const member = isSelf || info?.member?.enable ? info?.member : undefined;
  // 金色代表会员有效，过期了照样上金会让人以为还在生效
  const statusClass = member?.enable ? 'font-bold text-member-strong' : 'font-bold text-muted';
  // 过期态的状态词已经说明了含义，日期不再配前缀
  const dateText = member?.expireDateString
    ? member.enable
      ? tMember('expireDate', { date: member.expireDateString })
      : member.expireDateString
    : null;

  return (
    // 网格项默认 min-width:auto，内容不换行会把整列撑宽。
    // 不跟着右栏拉高：非会员没有签到行，拉满只会在卡里留出一大片空白
    // 非会员时第一块上面没有内容，它自带的分隔线会悬在卡片顶上
    <section
      className={`card-container card-pad flex min-w-0 flex-col gap-4 lg:self-start ${member ? '' : '[&>:first-child]:border-t-0 [&>:first-child]:pt-0'}`}
    >
      {/* 非会员整块不出现，放骨架会预告不存在的内容 */}
      {member ? (
        <div className="grid gap-0.5">
          <span className={`text-[1.0625rem] ${statusClass}`}>
            {tMember(memberStatusKey(member))}
          </span>
          {isSelf && dateText ? <span className="text-sm text-muted">{dateText}</span> : null}
        </div>
      ) : null}
      {isSelf ? <CheckInRow info={info} steamId={steamId} onClaimed={onPlayerWrite} /> : null}
      {isSelf ? (
        <CheckInBoardRow info={info} steamId={steamId} darkPanel onFlipped={onPlayerWrite} />
      ) : null}
      <div className="flex items-center justify-between gap-4 border-t border-line pt-4">
        <div className="flex items-center gap-1.5 text-content" title={t('conductNet')}>
          <ThumbsUp className="size-4 text-success" aria-hidden="true" />
          <span className="font-medium tabular-nums">
            {info ? info.commendCount - info.reportCount : <Skeleton />}
          </span>
          <span className="sr-only">{t('conductNet')}</span>
        </div>
        {isSelf ? (
          <Link
            href="/membership"
            className="inline-flex items-center gap-1 text-sm whitespace-nowrap text-content link-hover"
          >
            {tMember('link')}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        ) : (
          <>
            {rankBadge === undefined ? null : (
              <Link
                href="/leaderboard"
                className="group mr-auto inline-flex min-w-0 items-center gap-1.5 text-sm text-content transition-colors hover:text-heading"
              >
                <Trophy className="size-4 shrink-0 text-season" aria-hidden="true" />
                <span className="truncate">{rankBadge}</span>
                <ChevronRight
                  className="size-4 shrink-0 text-muted group-hover:text-heading"
                  aria-hidden="true"
                />
              </Link>
            )}
            <ShareButton steamId={steamId} />
          </>
        )}
      </div>
      {isSelf ? (
        // 开关紧贴文字靠左、分享靠右，和上一行右侧的会员订阅错开
        <div className="-mt-2 flex items-center justify-between gap-4 border-t border-line pt-3">
          <VisibilitySwitch steamId={steamId} info={info} />
          <ShareButton steamId={steamId} disabled={!!info?.profileHidden} />
        </div>
      ) : null}
    </section>
  );
}
