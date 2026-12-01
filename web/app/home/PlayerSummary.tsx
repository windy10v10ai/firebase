'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import CheckInBoardRow from '@/app/components/CheckInBoardRow';
import CheckInRow, { hasCheckIn } from '@/app/components/CheckInRow';
import IdWithCopy from '@/app/components/IdWithCopy';
import PlayerAvatar from '@/app/components/PlayerAvatar';
import { ApiError } from '@/app/lib/api';
import { memberStatusKey, type PlayerInfo } from '@/app/lib/player-info';
import { playerPagePath } from '@/app/lib/player-path';
import { applyPlayerWrite, playerInfoQuery } from '@/app/lib/queries';
import { useSteamProfile } from '@/app/lib/use-steam-profile';

import LevelTile from './LevelTile';

/** 首屏右侧面板（已登录）：身份、两套等级与积分、签到 */
export default function PlayerSummary({ uid }: { uid: string }) {
  const t = useTranslations('home.summary');
  const queryClient = useQueryClient();
  const infoQuery = useQuery(playerInfoQuery(uid));
  const info = infoQuery.data ?? null;
  // 面板结构始终不变，失败时数值显示为横线，高度不随请求结果变化
  const notFound = infoQuery.error instanceof ApiError && infoQuery.error.status === 404;
  const failed = !info && infoQuery.isError;
  const profile = useSteamProfile(uid);

  const member = info?.member;
  const status = memberStatusKey(member);
  const idText = t('heading', { id: uid });
  const personaName = profile?.personaName ?? null;
  const profilePath = playerPagePath(uid);
  // 写接口只带回部分字段，合进现有数据，免得别的行的状态被清掉
  const applyWrite = (player: PlayerInfo) => {
    void applyPlayerWrite(queryClient, uid, playerInfoQuery(uid).queryKey, { ...info, ...player });
  };

  const seasonValues = info
    ? {
        level: info.seasonLevel,
        currentLevelPoint: info.seasonCurrrentLevelPoint,
        nextLevelPoint: info.seasonNextLevelPoint,
        usablePoint: info.useableSeasonPoint ?? 0,
      }
    : null;
  const memberValues = info
    ? {
        level: info.memberLevel,
        currentLevelPoint: info.memberCurrentLevelPoint,
        nextLevelPoint: info.memberNextLevelPoint,
        usablePoint: info.useableMemberPoint ?? 0,
      }
    : null;

  return (
    <div className="flex flex-col">
      <section className="hero-panel card-pad">
        <div className="flex items-center gap-3.5">
          <span className="flex size-12 shrink-0 items-center justify-center overflow-hidden rounded-full border border-hero-panel-border bg-glass md:size-14">
            <PlayerAvatar
              avatarUrl={profile?.avatarUrl}
              imageClassName="size-12 object-cover md:size-14"
              iconClassName="size-6 text-muted md:size-7"
              iconStrokeWidth={1.7}
            />
          </span>
          <div className="min-w-0 flex-1">
            {/* 昵称来自接口数据，不用标题字体 */}
            <p className="flex min-w-0 items-center text-xl font-bold text-heading md:text-2xl">
              {personaName ? (
                <span className="min-w-0 truncate">{personaName}</span>
              ) : (
                <IdWithCopy
                  id={uid}
                  idText={idText}
                  copyTooltip={t('copyId.tooltip')}
                  copiedLabel={t('copyId.copied')}
                />
              )}
            </p>
            {/* 昵称没取到时标题本身就是 ID，这一行空着；高度按复制按钮留足，昵称晚到也不撑高 */}
            <p className="min-h-[22px] min-w-0 truncate text-[13px] text-muted">
              {personaName ? (
                <IdWithCopy
                  id={uid}
                  idText={idText}
                  copyTooltip={t('copyId.tooltip')}
                  copiedLabel={t('copyId.copied')}
                />
              ) : null}
            </p>
            {/* 会员状态只做陈述，订阅入口在下面的会员卡和会员页；状态与有效期各占一行、始终占位，会员信息晚到也不撑高身份行，非会员本来就空着，放骨架会预告不存在的内容 */}
            <p className="flex flex-col">
              {/* 金色代表会员有效，过期了照样上金会让人以为还在生效 */}
              <span
                className={`min-h-6 truncate ${member?.enable ? 'font-medium text-member-strong' : 'text-muted'}`}
              >
                {member ? t(`member.${status}`) : null}
              </span>
              {/* 只占一行：长语言在窄面板里折行会让面板在数据到达后变高 */}
              <span className="min-h-5 truncate text-[13px] text-muted">
                {member ? t('member.expireDate', { date: member.expireDateString ?? '' }) : null}
              </span>
            </p>
          </div>
          <Link
            href={profilePath}
            className="btn-glass hidden h-10 gap-1 px-3.5 text-sm md:inline-flex"
          >
            {t('profileLink')}
            <ChevronRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-2.5" aria-busy={!info && !failed}>
          <LevelTile tone="season" label={t('battleLevel')} values={seasonValues} failed={failed} />
          <LevelTile tone="member" label={t('memberLevel')} values={memberValues} failed={failed} />
        </div>

        <CheckInRow info={info} steamId={uid} buttonVariant="cta" onClaimed={applyWrite} />

        <CheckInBoardRow info={info} steamId={uid} notFound={notFound} onFlipped={applyWrite} />

        <Link href={profilePath} className="btn-glass h-11 gap-1 text-sm md:hidden">
          {t('profileLink')}
          <ChevronRight className="size-4" aria-hidden="true" />
        </Link>
      </section>
      {/* 签到行要等数据、且只有有效会员才有：没有它时在面板下面留出同样高的空白，下方的主要页面就不会随加载结果跳动。边框与内边距照面板写，占位行与真实的签到行同宽、折行一致 */}
      {hasCheckIn(info) ? null : (
        <div
          aria-hidden="true"
          className="invisible border-x border-transparent px-4 pt-4 md:px-6 lg:px-8 lg:pt-4.5"
        >
          <CheckInRow
            info={null}
            steamId={uid}
            onClaimed={() => {}}
            buttonVariant="cta"
            placeholder
          />
        </div>
      )}
    </div>
  );
}
