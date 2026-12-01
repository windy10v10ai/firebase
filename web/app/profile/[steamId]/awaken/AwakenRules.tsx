'use client';

import { useTranslations } from 'next-intl';

import type { ReactNode } from 'react';

function RulesBody() {
  const t = useTranslations('awaken');
  const rich = {
    season: (chunks: ReactNode) => <span className="text-season">{chunks}</span>,
    member: (chunks: ReactNode) => <span className="text-member-strong">{chunks}</span>,
    b: (chunks: ReactNode) => <b className="text-heading">{chunks}</b>,
  };

  // body 没有设默认文字色，富文本里没被 chunk 包住的那部分不给颜色就是黑字
  return (
    <div className="flex flex-col gap-1 text-content max-md:text-[0.8125rem] max-md:leading-normal md:text-sm md:leading-relaxed">
      <p>
        <span className="font-bold text-heading">{t('rules.directLabel')}</span>
        {t('rules.colon')}
        {t.rich('rules.direct', rich)}
      </p>
      <p>
        <span className="font-bold text-heading">{t('rules.randomLabel')}</span>
        {t('rules.colon')}
        {t.rich('rules.random', rich)}
      </p>
      <p className="mt-0.5 border-t border-line-strong/60 pt-2 text-xs text-muted md:text-[0.8125rem]">
        {t('rules.note')}
      </p>
    </div>
  );
}

/**
 * 觉醒的价格与规则，本人与未登录预览共用。
 * 电脑放在页头左侧的叠字区，手机放在页头下面一块收紧的面板，两处各渲染一份、靠宽度切换。
 */
export default function AwakenRules({ placement }: { placement: 'hero' | 'panel' }) {
  const t = useTranslations('awaken');

  if (placement === 'hero') {
    return (
      <div className="mt-2.5 max-w-[38.75rem] max-md:hidden">
        <RulesBody />
      </div>
    );
  }

  return (
    <section className="slate-panel px-3.5 pb-3 md:hidden">
      <h2 className="mb-2.5 border-b border-line-strong py-2.5 text-[1.0625rem] font-bold tracking-wide text-warm-accent">
        {t('rules.title')}
      </h2>
      <RulesBody />
    </section>
  );
}
