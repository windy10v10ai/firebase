import { BookOpen, CalendarCheck, ChartNoAxesColumn, Sparkles } from 'lucide-react';
import { notFound } from 'next/navigation';

import ActionCard from '../components/ActionCard';
import SteamIcon from '../components/SteamIcon';
import Button, { STEAM_BUTTON_CLASS, STEAM_BUTTON_SIZE_CLASS } from '../components/ui/button';

import TokenValue from './token-value';

import type { Metadata } from 'next';

export const metadata: Metadata = { title: '设计规范' };

interface Swatch {
  token: string;
  background?: string;
}

/** 暖色主题改写的中性色，加上它自己的分组标题色 */
const WARM: Swatch[] = [
  { token: 'surface' },
  { token: 'panel' },
  { token: 'panel-soft' },
  { token: 'panel-raised' },
  { token: 'line' },
  { token: 'line-strong' },
  { token: 'heading' },
  { token: 'content' },
  { token: 'muted' },
  { token: 'faint' },
  { token: 'warm-accent' },
  { token: 'warm-accent-dim' },
];

const NEUTRAL: Swatch[] = [
  { token: 'surface' },
  { token: 'panel' },
  { token: 'panel-soft' },
  { token: 'control-hover' },
  { token: 'panel-raised' },
  { token: 'control-active' },
  { token: 'line' },
  { token: 'line-strong' },
  { token: 'heading' },
  { token: 'content' },
  { token: 'muted' },
  { token: 'faint' },
];

const CURRENCY: Swatch[] = [
  { token: 'season' },
  { token: 'season-strong' },
  { token: 'member' },
  { token: 'member-strong' },
];

const BRAND: Swatch[] = [
  { token: 'afdian' },
  { token: 'kofi' },
  { token: 'alipay' },
  { token: 'stripe' },
];

const STATUS: Swatch[] = [
  { token: 'success' },
  { token: 'danger' },
  { token: 'warning' },
  { token: 'discount' },
];

const PRIMARY: Swatch[] = [
  {
    token: 'primary-from',
    background: 'linear-gradient(180deg, var(--color-primary-from), var(--color-primary-to))',
  },
  { token: 'primary-to' },
  { token: 'cta' },
  { token: 'link' },
  { token: 'link-border' },
];

const BUTTON_VARIANTS = [
  'primary',
  'cta',
  'secondary',
  'ghost',
  'danger',
  'season',
  'member',
  'event',
] as const;

function SwatchGrid({ items, scope }: { items: Swatch[]; scope?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
      {items.map(({ token, background }) => (
        <div key={token} className="box-pad min-w-0 space-y-2 rounded-lg bg-panel-soft">
          <div
            className="h-12 rounded-md border border-line-strong"
            style={{ background: background ?? `var(--color-${token})` }}
          />
          <p className="text-sm break-all text-heading">--color-{token}</p>
          <TokenValue name={`--color-${token}`} scope={scope} />
        </div>
      ))}
    </div>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card-container card-pad space-y-5">
      <h2 className="title-secondary">{title}</h2>
      {children}
    </section>
  );
}

const FEATURES = [
  {
    name: 'property',
    Icon: ChartNoAxesColumn,
    iconClass: 'text-feature-property',
    softClass: 'bg-feature-property-soft',
  },
  {
    name: 'awaken',
    Icon: Sparkles,
    iconClass: 'text-feature-awaken',
    softClass: 'bg-feature-awaken-soft',
  },
  {
    name: 'daily',
    Icon: CalendarCheck,
    iconClass: 'text-feature-daily',
    softClass: 'bg-feature-daily-soft',
  },
  {
    name: 'wiki',
    Icon: BookOpen,
    iconClass: 'text-feature-wiki',
    softClass: 'bg-feature-wiki-soft',
  },
];

const BRAND_TEXT_CLASS: Record<string, string> = {
  afdian: 'text-afdian-text',
  kofi: 'text-kofi',
  alipay: 'text-alipay-text',
  stripe: 'text-stripe-text',
};

export default function DesignSystemPage() {
  // 只给开发时对照规范，不对玩家开放
  if (process.env.NODE_ENV === 'production') notFound();

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="title-primary">设计规范</h1>

      <Block title="中性">
        <SwatchGrid items={NEUTRAL} />
      </Block>

      <Block title="暖色主题">
        <p className="text-sm text-muted">
          头部、页脚与属性页内容区套上它，改写上面中性色里同名的几项；弹窗不套。
        </p>
        <div className="theme-warm rounded-lg border border-line bg-surface p-4">
          <SwatchGrid items={WARM} scope=".theme-warm" />
        </div>
      </Block>

      <Block title="货币">
        <SwatchGrid items={CURRENCY} />
      </Block>

      <Block title="网站主色">
        <SwatchGrid items={PRIMARY} />
      </Block>

      <Block title="功能色">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {FEATURES.map(({ name, Icon, iconClass, softClass }) => (
            <div key={name} className="box-pad min-w-0 space-y-2 rounded-lg bg-panel-soft">
              <div className={`flex size-12 items-center justify-center rounded-lg ${softClass}`}>
                <Icon className={`size-6 ${iconClass}`} aria-hidden="true" />
              </div>
              <p className="text-sm break-all text-heading">--color-feature-{name}</p>
              <TokenValue name={`--color-feature-${name}`} />
            </div>
          ))}
        </div>
      </Block>

      <Block title="品牌色">
        <SwatchGrid items={BRAND} />
        <p className="flex flex-wrap gap-x-5 gap-y-1 text-base font-bold">
          {BRAND.map(({ token }) => (
            <span key={token} className={BRAND_TEXT_CLASS[token]}>
              {token}
            </span>
          ))}
        </p>
      </Block>

      <Block title="状态色">
        <SwatchGrid items={STATUS} />
      </Block>

      <Block title="按钮">
        <div className="space-y-4">
          {BUTTON_VARIANTS.map((variant) => (
            <div key={variant} className="space-y-2">
              <p className="text-sm text-muted">{variant}</p>
              <div className="flex flex-wrap gap-3">
                <Button variant={variant}>默认</Button>
                <Button variant={variant} disabled>
                  禁用
                </Button>
                <Button variant={variant} loading>
                  提交中
                </Button>
              </div>
            </div>
          ))}
          <div className="space-y-2">
            <p className="text-sm text-muted">steam</p>
            <button
              type="button"
              className={`${STEAM_BUTTON_CLASS} ${STEAM_BUTTON_SIZE_CLASS.default}`}
            >
              <SteamIcon className="size-5 shrink-0" />
              <span>Steam 登录</span>
            </button>
          </div>
        </div>
      </Block>

      <Block title="可点击卡片">
        <ActionCard
          href="#"
          Icon={ChartNoAxesColumn}
          iconClassName="text-feature-property"
          tileClassName="bg-feature-property-soft"
          title="属性加点"
          description="用勇士积分提升英雄属性"
          capsule="去加点"
        />
      </Block>

      <Block title="文字链接">
        <p className="text-base text-content">
          正文里的链接靠下划线认出来，比如
          <a href="#" className="link-inline">
            这一条内联链接
          </a>
          ，悬停时下划线提亮。
        </p>
        <p className="text-sm text-content">
          <a href="#" className="link-hover">
            导航类链接静止是中性色，悬停提亮
          </a>
        </p>
      </Block>
    </div>
  );
}
