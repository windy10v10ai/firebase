'use client';

import { Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';

import IdWithCopy from '@/app/components/IdWithCopy';
import PageHero from '@/app/components/PageHero';
import PlayerAvatar from '@/app/components/PlayerAvatar';

import type { PlayerInfo } from '@/app/lib/player-info';
import type { SteamProfile } from '@/app/lib/steam-profile';

interface ProfileHeroProps {
  steamId: string;
  info: PlayerInfo | null;
  profile: SteamProfile | undefined;
  isSelf: boolean;
}

/** 页头：头像、昵称与 ID；昵称没取到时标题本身就是 ID */
export default function ProfileHero({ steamId, info, profile, isSelf }: ProfileHeroProps) {
  const t = useTranslations('profile.identity');
  const idText = t('heading', { id: steamId });
  const personaName = profile?.personaName ?? null;
  const idWithCopy = (
    <IdWithCopy
      id={steamId}
      idText={idText}
      copyTooltip={t('copyId.tooltip')}
      copiedLabel={t('copyId.copied')}
    />
  );

  return (
    <PageHero
      image="/images/profile-hero.webp"
      desktop={{ zoom: '230px', ratio: 3, x: '0px', y: '-20px' }}
      mobile={{ zoom: '170px', x: '100%', y: '-16px', radius: '80%', strength: 0.92 }}
    >
      <div className="flex items-center gap-3 md:gap-4">
        <span className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-panel md:size-[4.5rem]">
          <PlayerAvatar
            avatarUrl={profile?.avatarUrl}
            imageClassName="size-full object-cover object-[50%_12%]"
            iconClassName="size-7 text-muted"
            iconStrokeWidth={1.7}
          />
        </span>
        <div className="flex min-w-0 flex-col gap-0.5">
          <h1 className="flex max-w-[14.5rem] min-w-0 items-center font-heading text-2xl leading-tight font-bold text-heading md:max-w-[35rem] md:text-[1.875rem]">
            {personaName ? <span className="min-w-0 truncate">{personaName}</span> : idWithCopy}
          </h1>
          {/* 昵称没取到时标题本身就是 ID，这一行空着；高度照留，两种情况页头一样高 */}
          <div className="flex min-h-6 min-w-0 flex-wrap items-center gap-x-2 text-[0.8125rem] text-content md:text-sm">
            {personaName ? idWithCopy : null}
            {isSelf && info?.profileHidden ? (
              <span className="inline-flex h-[1.375rem] shrink-0 items-center gap-1 rounded-md border border-line-strong bg-surface/70 px-1.5 text-xs">
                <Lock className="size-3" aria-hidden="true" />
                {t('hiddenBadge')}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </PageHero>
  );
}
