'use client';

import { useTranslations } from 'next-intl';

import SteamLoginButton from '@/app/components/SteamLoginButton';
import PropertyRow from '@/app/profile/[steamId]/property/PropertyRow';
import {
  PointsBar,
  PropertyGroups,
  PropertyHero,
  WarmPage,
} from '@/app/profile/[steamId]/property/PropertyShell';

/** 示例玩家：勇士等级 28、会员等级 14，共 42 点，加了 32 点 */
const SAMPLE_LEVELS: Record<string, number> = {
  cd: 5,
  move: 3,
  truestrike: 8,
  amp: 8,
  atkrange: 2,
  armor: 4,
  skillpoint: 2,
};
const SAMPLE_TOTAL = 42;
const SAMPLE_SEASON_LEVEL = 28;
const SAMPLE_MEMBER_LEVEL = 14;

/** 未登录时的属性页：数值是本地示例，不请求接口，整块用虚线框标出，顶部是登录入口 */
export default function PropertyPreview() {
  const t = useTranslations('property');
  const used = Object.values(SAMPLE_LEVELS).reduce((sum, level) => sum + level, 0);

  return (
    <WarmPage>
      <PropertyHero
        profileHref={null}
        seasonLevel={SAMPLE_SEASON_LEVEL}
        memberLevel={SAMPLE_MEMBER_LEVEL}
      />
      <div className="pp-inner pp-body">
        <div className="pp-sample">
          <div className="pp-sample-top">
            <span className="pp-sample-tag">{t('sample.tag')}</span>
            <p>{t('sample.text')}</p>
            <SteamLoginButton size="wide" className="pp-login-btn" />
          </div>
          <PointsBar number={used} total={SAMPLE_TOTAL} used={used} label={t('points.usedLabel')} />
          <div className="pp-body">
            <PropertyGroups
              renderRow={(def) => (
                <PropertyRow
                  key={def.name}
                  def={def}
                  level={SAMPLE_LEVELS[def.icon] ?? 0}
                  usable={0}
                  mode="sample"
                />
              )}
            />
          </div>
        </div>
      </div>
    </WarmPage>
  );
}
