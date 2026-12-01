'use client';

import { useTranslations } from 'next-intl';

import PageHero from '@/app/components/PageHero';

import type { ReactNode } from 'react';

/** 暖色页面外壳：铺满屏宽，套上暖色主题 */
export function AwakenPage({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <div className="theme-warm warm-page" aria-busy={busy}>
      {children}
    </div>
  );
}

interface HeroProps {
  /** 标题上方，看别人时放「回到他的主页」 */
  above?: ReactNode;
  /** 标题下面的内容，电脑上叠在图左侧，如觉醒规则 */
  children?: ReactNode;
}

export function AwakenHeader({ above, children }: HeroProps) {
  const t = useTranslations('awaken');

  return (
    <PageHero
      image="/images/awaken-hero.webp"
      desktop={{ zoom: '230px', ratio: 3, x: '0px', y: '-14px', minHeight: '176px' }}
      mobile={{
        zoom: '190px',
        x: '58%',
        y: '-30px',
        radius: '62%',
        strength: 0.82,
        minHeight: '128px',
      }}
    >
      {above ? <div className="mb-2">{above}</div> : null}
      <h1 className="title-primary max-md:text-2xl">{t('title')}</h1>
      {children}
    </PageHero>
  );
}

/** 页头以下的内容区，宽度回到 7xl */
export function AwakenBody({ children }: { children: ReactNode }) {
  return (
    <div className="warm-inner flex flex-col gap-3 pt-2.5 pb-9 md:gap-6 md:pt-4">{children}</div>
  );
}

/** 数值块一排：手机两列，「已觉醒」单独占满一行；电脑三块并排。只有一块时占满整行 */
export function StatRow({ children }: { children: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2 lg:grid-cols-3 lg:gap-3 [&>:only-child]:col-span-full">
      {children}
    </div>
  );
}

interface StatProps {
  label: string;
  /** 数字右边的小字，如「共45名」 */
  suffix?: ReactNode;
  children: ReactNode;
  /** 手机上标签与数字排成一行并占满整行，电脑上与其余块一样 */
  first?: boolean;
  /** 整排只有这一块 */
  alone?: boolean;
}

/** 数值块：标签在左、数字在右；手机上积分块标签在上、数字在下 */
export function Stat({ label, suffix, children, first, alone }: StatProps) {
  return (
    <div
      className={`flex min-w-0 gap-2 rounded-[9px] border border-line-strong bg-linear-to-b from-warm-accent/12 to-warm-accent/3 px-3 py-3 lg:items-baseline lg:justify-between lg:gap-2.5 lg:px-4 ${
        first || alone
          ? 'items-baseline justify-between'
          : 'flex-col items-start lg:flex-row lg:items-baseline'
      } ${first ? 'col-span-2 lg:col-span-1' : ''}`}
    >
      <span className="text-[0.8125rem] whitespace-nowrap text-content lg:text-sm">{label}</span>
      <b className="flex items-baseline gap-1 text-2xl leading-none font-extrabold whitespace-nowrap lg:text-[1.75rem]">
        {children}
        {suffix ? <small className="text-sm font-semibold text-muted">{suffix}</small> : null}
      </b>
    </div>
  );
}

/** 英雄卡的石板面板 */
export function CardPanel({ children }: { children: ReactNode }) {
  return <div className="slate-panel px-3 py-3.5 md:px-[1.375rem] md:py-5">{children}</div>;
}

export const CARD_GRID_CLASS = 'grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-6';
