'use client';

/* eslint-disable @next/next/no-img-element -- 图标是本地静态文件、尺寸已经是目标尺寸，过一道 next/image 优化器只是白付 CPU */

import { useTranslations } from 'next-intl';
import { useEffect, useState, type ReactNode } from 'react';

import AbilityDetails from '@/app/components/AbilityDetails';
import AbilityDialog from '@/app/components/AbilityDialog';
import AbilityHoverTip from '@/app/components/AbilityHoverTip';
import ItemDetails from '@/app/components/ItemDetails';
import Skeleton from '@/app/components/ui/skeleton';
import { pickText, type AbilityLocale } from '@/app/lib/ability-text';
import { GAME_ICON } from '@/config/game-icons';

import type { WikiEntry } from '@/app/wiki/entries';
import type { WikiDetail } from '@/config/wiki';

export type WikiKind = 'abilities' | 'items';
export type WikiDetailSource = WikiKind | 'match-items';

// 描边与档位标签照游戏抽选界面的五档色；类名写全，Tailwind 才扫得到
export const TIER_CLASS: Record<number, { border: string; badge: string; text: string }> = {
  5: { border: 'border-tier-5', badge: 'bg-tier-5/15 text-tier-5-text', text: 'text-tier-5-text' },
  4: { border: 'border-tier-4', badge: 'bg-tier-4/12 text-tier-4-text', text: 'text-tier-4-text' },
  3: { border: 'border-tier-3', badge: 'bg-tier-3/20 text-tier-3-text', text: 'text-tier-3-text' },
  2: { border: 'border-tier-2', badge: 'bg-tier-2/15 text-tier-2-text', text: 'text-tier-2-text' },
  1: { border: 'border-tier-1', badge: 'bg-tier-1/10 text-tier-1-text', text: 'text-tier-1-text' },
};

// 物品图是 88×64 的横图，技能图是方图；格子宽度一样，只有图标的形状不同
export const ICON_CLASS = {
  abilities: { cell: 'size-14 lg:size-16', tip: 'size-11', dialog: 'size-16' },
  items: {
    cell: 'h-10.5 w-14.5 lg:h-12 lg:w-16.5',
    tip: 'h-12 w-16.5',
    dialog: 'h-12 w-16.5 md:h-16 md:w-22',
  },
};

type DetailMap = Map<string, WikiDetail>;

/**
 * 说明数据单独成包，不随页面下发；文件名带内容 hash，浏览器长期缓存。
 * 同一页里多处要用时共用一次加载。
 */
const LOADERS: Record<WikiDetailSource, () => Promise<Record<string, WikiDetail>>> = {
  abilities: () =>
    import('@/config/wiki-ability-details.json').then(
      (data) => data.default as unknown as Record<string, WikiDetail>,
    ),
  items: () =>
    import('@/config/wiki-item-details.json').then(
      (data) => data.default as unknown as Record<string, WikiDetail>,
    ),
  'match-items': () =>
    import('@/config/match-item-details.json').then(
      (data) => data.default as unknown as Record<string, WikiDetail>,
    ),
};
const loading: Partial<Record<WikiDetailSource, Promise<DetailMap>>> = {};

function loadDetails(kind: WikiDetailSource): Promise<DetailMap> {
  loading[kind] ??= LOADERS[kind]().then((data) => new Map(Object.entries(data)));
  return loading[kind];
}

/** enabled 为 false 时不发起加载，返回 null；变成 true 后开始加载，到了再返回 */
export function useWikiDetails(kind: WikiDetailSource, enabled = true): DetailMap | null {
  const [details, setDetails] = useState<DetailMap | null>(null);
  useEffect(() => {
    if (!enabled) {
      return;
    }
    let alive = true;
    loadDetails(kind).then((loaded) => {
      if (alive) {
        setDetails(loaded);
      }
    });
    return () => {
      alive = false;
    };
  }, [kind, enabled]);
  return details;
}

export function WikiIcon({
  kind,
  entry,
  size,
}: {
  kind: WikiKind;
  entry: WikiEntry;
  size: keyof (typeof ICON_CLASS)['items'];
}) {
  const t = useTranslations('wiki');
  const sizeClass = ICON_CLASS[kind][size];
  // 物品的提示框与弹窗照游戏画，游戏里那里的图标不带档位框
  const plain = kind === 'items' && size !== 'cell';
  const frame = plain ? 'rounded-sm' : `rounded-md border-2 ${TIER_CLASS[entry.tier].border}`;
  return entry.icon ? (
    <img
      src={entry.icon}
      alt=""
      width={kind === 'items' ? 88 : 128}
      height={kind === 'items' ? 64 : 128}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={`${sizeClass} shrink-0 bg-panel-soft object-cover ${frame}`}
    />
  ) : (
    <span
      className={`${sizeClass} flex shrink-0 items-center justify-center border-2 border-dashed bg-panel-soft text-[10px] text-muted ${
        plain ? 'rounded-sm border-line' : `rounded-md ${TIER_CLASS[entry.tier].border}`
      }`}
    >
      {t('iconMissing')}
    </span>
  );
}

function DetailBlock({
  kind,
  detail,
  locale,
  variant,
}: {
  kind: WikiKind;
  detail: WikiDetail | undefined;
  locale: AbilityLocale;
  variant: 'tooltip' | 'dialog';
}) {
  if (!detail) {
    return (
      <p className={`text-[13px] leading-[1.65] ${kind === 'items' ? 'p-3' : ''}`}>
        <Skeleton>0000000000000000000000000000000000000000000000000000000000</Skeleton>
      </p>
    );
  }
  const Details = kind === 'items' ? ItemDetails : AbilityDetails;
  return (
    <Details
      ability={detail.ability}
      desc={pickText(detail.desc, locale)}
      locale={locale}
      variant={variant}
    />
  );
}

/** 标题下那一行：商店物品照游戏显示金币价格，其余显示来源与档位 */
function Subtitle({ entry, large = false }: { entry: WikiEntry; large?: boolean }) {
  if (entry.price !== undefined) {
    const icon = large ? 'size-5' : 'size-4.5';
    return (
      <span className="flex items-center gap-1.5 font-bold text-game-gold tabular-nums">
        <img src={GAME_ICON.gold} alt="" width={20} height={20} className={icon} />
        {entry.price}
      </span>
    );
  }
  return entry.tag ? (
    <span className={`font-semibold ${TIER_CLASS[entry.tier].text}`}>{entry.tag}</span>
  ) : null;
}

/** 电脑档的悬浮说明，挂在 children 上；说明没到时先放骨架 */
export function WikiHoverTip({
  kind,
  entry,
  details,
  locale,
  children,
}: {
  kind: WikiKind;
  entry: WikiEntry;
  details: DetailMap | null;
  locale: AbilityLocale;
  children: ReactNode;
}) {
  return (
    <AbilityHoverTip
      icon={<WikiIcon kind={kind} entry={entry} size="tip" />}
      title={entry.label}
      subtitle={
        kind === 'items' ? (
          entry.price !== undefined || entry.tag ? (
            <Subtitle entry={entry} />
          ) : null
        ) : (
          <span className={`font-semibold ${TIER_CLASS[entry.tier].text}`}>{entry.tag}</span>
        )
      }
      content={
        <DetailBlock
          kind={kind}
          detail={details?.get(entry.key)}
          locale={locale}
          variant="tooltip"
        />
      }
      tone={kind === 'items' ? 'game' : 'site'}
      pinnable
    >
      {children}
    </AbilityHoverTip>
  );
}

/** 点开后的详情弹窗：手机是贴底抽屉，平板起居中；entry 为 null 时关闭 */
export function WikiDialog({
  kind,
  entry,
  details,
  locale,
  onClose,
}: {
  kind: WikiKind;
  entry: WikiEntry | null;
  details: DetailMap | null;
  locale: AbilityLocale;
  onClose: () => void;
}) {
  return (
    <AbilityDialog
      openKey={entry?.key ?? null}
      onClose={onClose}
      tone={kind === 'items' ? 'game' : 'site'}
      header={
        entry ? (
          <>
            <WikiIcon kind={kind} entry={entry} size="dialog" />
            <div className="min-w-0">
              <h2 className="text-lg leading-snug font-bold text-heading">{entry.label}</h2>
              {kind === 'items' ? (
                entry.price !== undefined || entry.tag ? (
                  <div className="mt-0.5 text-base">
                    <Subtitle entry={entry} large />
                  </div>
                ) : null
              ) : (
                <div className={`mt-0.5 text-sm font-semibold ${TIER_CLASS[entry.tier].text}`}>
                  {entry.tag}
                </div>
              )}
            </div>
          </>
        ) : null
      }
      body={
        entry ? (
          <DetailBlock
            kind={kind}
            detail={details?.get(entry.key)}
            locale={locale}
            variant="dialog"
          />
        ) : null
      }
    />
  );
}
