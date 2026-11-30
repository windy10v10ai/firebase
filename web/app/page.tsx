import { getTranslations } from 'next-intl/server';

import Hero from './home/Hero';
import HomeLinks from './home/HomeLinks';
import PageCards from './home/PageCards';
import { canonical, TITLE_TEMPLATE } from './lib/page-title';

import type { Metadata } from 'next';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('searchSnippet');
  // 新玩家搜的是游戏名而不是站名，首页标题要带上它；根 layout 的标题模板管不到同一层的页面
  return {
    title: { absolute: TITLE_TEMPLATE.replace('%s', t('homeName')) },
    description: t('home'),
    ...canonical('/'),
  };
}

export default function Home() {
  return (
    // main 自带上边距，首屏要紧贴头部底边，用负边距抵消
    <div className="-mt-6 md:-mt-8">
      <Hero />
      <div className="flex flex-col gap-6 lg:gap-9">
        <PageCards />
        <HomeLinks />
      </div>
    </div>
  );
}
