import ActionCard from '@/app/components/ActionCard';

import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';

// 功能色只上图标与图标底块，与首页、头部菜单同色，见 docs/web/design-system.md「功能色」
const TONE_CLASS = {
  property: { box: 'bg-feature-property-soft', icon: 'text-feature-property' },
  awaken: { box: 'bg-feature-awaken-soft', icon: 'text-feature-awaken' },
  dailyTask: { box: 'bg-feature-daily-soft', icon: 'text-feature-daily' },
  leaderboard: { box: 'bg-season-soft', icon: 'text-season' },
} as const;

interface FeatureEntryCardProps {
  tone: keyof typeof TONE_CLASS;
  Icon: LucideIcon;
  title: string;
  badge?: ReactNode;
  href: string;
}

/** 个人主页的功能入口：与首页、「我的」页是同一张 ActionCard，副标签放在说明位置 */
export default function FeatureEntryCard({
  tone,
  Icon,
  title,
  badge,
  href,
}: FeatureEntryCardProps) {
  return (
    <ActionCard
      href={href}
      Icon={Icon}
      iconClassName={TONE_CLASS[tone].icon}
      tileClassName={TONE_CLASS[tone].box}
      title={title}
      description={badge}
      hoverClassName={tone === 'leaderboard' ? 'hover:border-season-border' : 'card-hover'}
    />
  );
}
