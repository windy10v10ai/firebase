'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import SteamLoginButton from '@/app/components/SteamLoginButton';
import AwakenCard from '@/app/profile/[steamId]/awaken/AwakenCard';
import AwakenDialog from '@/app/profile/[steamId]/awaken/AwakenDialog';
import AwakenRules from '@/app/profile/[steamId]/awaken/AwakenRules';
import {
  AwakenBody,
  AwakenHeader,
  AwakenPage,
  CARD_GRID_CLASS,
  CardPanel,
  Stat,
} from '@/app/profile/[steamId]/awaken/AwakenShell';
import { AWAKEN_HEROES, type AwakenHero } from '@/config/awaken';

/** 未登录时的觉醒页：英雄与技能来自本地配置，点开只看技能，觉醒要先登录 */
export default function AwakenPreview() {
  const t = useTranslations('awaken');
  const [target, setTarget] = useState<AwakenHero | null>(null);

  return (
    <AwakenPage>
      <AwakenHeader>
        <AwakenRules placement="hero" />
      </AwakenHeader>

      <AwakenBody>
        <AwakenRules placement="panel" />

        <div className="grid gap-2 md:gap-3 lg:grid-cols-3">
          <Stat label={t('preview.heroCount')} alone>
            {AWAKEN_HEROES.length}
          </Stat>
          <div className="slate-panel flex flex-col gap-3 px-3.5 py-3 md:flex-row md:items-center md:justify-between lg:col-span-2 lg:py-2">
            <span className="text-sm text-muted">{t('preview.hint')}</span>
            <SteamLoginButton size="wide" className="w-full md:w-auto" />
          </div>
        </div>

        <CardPanel>
          <div className={CARD_GRID_CLASS}>
            {AWAKEN_HEROES.map((hero) => (
              <AwakenCard
                key={hero.heroName}
                hero={hero}
                unlocked={false}
                tooPoor={false}
                busy={false}
                preview
                onOpen={setTarget}
              />
            ))}
          </div>
        </CardPanel>
      </AwakenBody>

      <AwakenDialog
        hero={target}
        unlocked={false}
        fromRandom={false}
        busy={false}
        useableSeasonPoint={0}
        useableMemberPoint={0}
        preview
        onClose={() => setTarget(null)}
        onConfirm={() => {}}
      />
    </AwakenPage>
  );
}
