'use client';

import { ChevronRight } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';

import PageHero from '@/app/components/PageHero';
import SteamLoginButton from '@/app/components/SteamLoginButton';
import Skeleton from '@/app/components/ui/skeleton';
import { PROPERTY_GROUPS, PROPERTY_LIST, type PropertyDef } from '@/config/properties';

import './property.css';

/** 暖色页面外壳：铺满屏宽，套上暖色主题 */
export function WarmPage({ children, busy }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className="theme-warm warm-page" aria-busy={busy}>
      {children}
    </div>
  );
}

interface HeroProps {
  /** 个人主页的链接；示例里没有主页，两个等级画成不能点的标签 */
  profileHref: string | null;
  seasonLevel: number | null;
  memberLevel: number | null;
  /** 标题上方，看别人时放「回到他的主页」 */
  above?: ReactNode;
}

export function PropertyHero({ profileHref, seasonLevel, memberLevel, above }: HeroProps) {
  const t = useTranslations('property');
  const chip = (label: string, value: number | null, colorClass: string, href: string | null) => {
    const content = (
      <>
        {label}
        <b className={colorClass}>{value ?? <Skeleton>00</Skeleton>}</b>
        {href ? <ChevronRight className="size-3" aria-hidden="true" /> : null}
      </>
    );
    return href ? (
      <Link href={href} prefetch={false} className="pp-lv-chip">
        {content}
      </Link>
    ) : (
      <span className="pp-lv-chip">{content}</span>
    );
  };

  return (
    <PageHero
      image="/images/property-hero.webp"
      desktop={{ zoom: '330px', ratio: 16 / 9, x: '0px', y: '-62px' }}
      mobile={{ zoom: '240px', x: '92%', y: '-45px', radius: '85%', strength: 0.9 }}
    >
      {above ? <div className="mb-2">{above}</div> : null}
      <h1 className="title-primary">{t('title')}</h1>
      <p className="pp-hero-intro">{t.rich('intro', { br: () => <br className="md:hidden" /> })}</p>
      <div className="flex flex-wrap gap-2">
        {chip(t('points.battleLevel'), seasonLevel, 'is-season', profileHref)}
        {chip(t('points.memberLevel'), memberLevel, 'is-member', profileHref && '/membership')}
      </div>
    </PageHero>
  );
}

interface PointsBarProps {
  /** 本人是还能花的点数，别人与示例是已经加了的点数；数据没到时为 null */
  number: number | null;
  total: number | null;
  /** 已经加了的点数，进度条据此画长短 */
  used: number | null;
  label: string;
  /** 点数条右侧的「想重新加点？」那一块，手机上不显示在这里 */
  note?: ReactNode;
}

export function PointsBar({ number, total, used, label, note }: PointsBarProps) {
  const t = useTranslations('property.points');
  const percent = total && used !== null ? Math.round((used / total) * 100) : 0;

  // 点数变化的那一刻让数字跳一下；首次拿到数据不跳
  const [seen, setSeen] = useState(number);
  const [bump, setBump] = useState(false);
  if (number !== seen) {
    setSeen(number);
    if (seen !== null && number !== null) {
      setBump(true);
    }
  }
  useEffect(() => {
    if (!bump) {
      return;
    }
    const timer = setTimeout(() => setBump(false), 700);
    return () => clearTimeout(timer);
  }, [bump]);

  return (
    <section className="pp-pbar" aria-label={t('title')}>
      <div className="warm-inner pp-pbar-in">
        <div className="flex flex-none items-center gap-3">
          <b className={`pp-pt-num ${number === 0 ? 'is-zero' : ''} ${bump ? 'is-bump' : ''}`}>
            {number ?? <Skeleton>00</Skeleton>}
          </b>
          <div className="pp-pt-txt">
            <span className="pp-pt-label">{label}</span>
            <span className="whitespace-nowrap text-xs text-muted max-md:leading-[0.8125rem]">
              {total === null ? <Skeleton>000</Skeleton> : t('of', { total })}
            </span>
          </div>
        </div>
        <div className="pp-track" aria-hidden="true">
          <i style={{ width: `${percent}%` }} />
        </div>
        {note}
      </div>
    </section>
  );
}

interface GroupsProps {
  renderRow: (def: PropertyDef) => ReactNode;
}

/** 三个分组面板：生效方式不同的属性各占一块 */
export function PropertyGroups({ renderRow }: GroupsProps) {
  const t = useTranslations('property');
  return (
    <>
      {PROPERTY_GROUPS.map((group) => (
        <section key={group} className="slate-panel pp-gp">
          <div className="pp-gp-h">
            <h2>{t(`group.${group}.title`)}</h2>
            <span>{t(`group.${group}.hint`)}</span>
          </div>
          <div className="pp-rows">
            {PROPERTY_LIST.filter((def) => def.group === group).map((def) => renderRow(def))}
          </div>
        </section>
      ))}
    </>
  );
}

/** 未登录时顶部的登录提示 */
export function LoginBanner() {
  const t = useTranslations('property.login');
  return (
    <div
      className="slate-panel flex flex-wrap items-center justify-between gap-x-6 gap-y-3.5 p-3.5 md:px-5 md:py-4"
      role="region"
      aria-label={t('title')}
    >
      <div>
        <b className="block text-base text-heading">{t('title')}</b>
        <span className="text-[0.8125rem] text-muted">{t('description')}</span>
      </div>
      <SteamLoginButton size="wide" className="pp-login-btn" />
    </div>
  );
}
