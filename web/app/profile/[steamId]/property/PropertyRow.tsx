'use client';

import { Check, CircleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, type CSSProperties } from 'react';

import Skeleton from '@/app/components/ui/skeleton';
import {
  PROPERTY_MAX_LEVEL,
  cellColor,
  cellsFilled,
  formatPropertyValue,
  isOneShot,
  levelColors,
  valueColor,
  type PropertyDef,
} from '@/config/properties';

/** plus：升 1 档（额外技能点一档是 2 级），max：升到满级，act：一次激活的属性 */
export type PropertyAction = 'plus' | 'max' | 'act';

/** 一次操作要花的属性点 */
export function actionCost(def: PropertyDef, action: PropertyAction, level: number): number {
  if (action === 'max') {
    return PROPERTY_MAX_LEVEL - level;
  }
  return action === 'act' ? PROPERTY_MAX_LEVEL : def.levelPerStep;
}

interface PropertyRowProps {
  def: PropertyDef;
  /** 数据没到时为 null */
  level: number | null;
  /** 还能花的属性点，数据没到时为 null */
  usable: number | null;
  /** edit 本人可操作，view 别人或未登录只看，sample 示例里按钮只摆着 */
  mode: 'edit' | 'view' | 'sample';
  /** 请求进行中或重置中，按钮全部禁用 */
  locked?: boolean;
  /** 这一行没加上时的提示：failed 确认没加上，unknown 没法确认 */
  error?: 'failed' | 'unknown';
  onAction?: (def: PropertyDef, action: PropertyAction) => void;
}

const FLASH_MS = 1100;

export default function PropertyRow({
  def,
  level,
  usable,
  mode,
  locked = false,
  error,
  onAction,
}: PropertyRowProps) {
  const t = useTranslations('property');
  const oneShot = isOneShot(def);
  const known = level !== null;
  const current = level ?? 0;
  const full = known && current >= PROPERTY_MAX_LEVEL;
  const filled = cellsFilled(def, current);

  // 等级变高的那一刻让新亮的格子、数值和整行闪一下；首次拿到数据不闪
  const [seen, setSeen] = useState(level);
  const [flash, setFlash] = useState<{ from: number; to: number } | null>(null);
  if (level !== seen) {
    setSeen(level);
    if (seen !== null && level !== null && level > seen) {
      setFlash({ from: cellsFilled(def, seen), to: cellsFilled(def, level) });
    }
  }
  useEffect(() => {
    if (!flash) {
      return;
    }
    const timer = setTimeout(() => setFlash(null), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);

  const name = t(`names.${def.name}`);
  const subText = oneShot
    ? t('card.oneShot')
    : def.group === 'skill'
      ? t('card.skillPerLevel')
      : t('card.perCell', { value: formatPropertyValue(def, PROPERTY_MAX_LEVEL / def.barCells) });

  const colors = levelColors(def);
  const valueText = formatPropertyValue(def, current);
  const shownValue = def.group === 'skill' ? t('card.skillValue', { value: valueText }) : valueText;

  const bar = oneShot ? (
    <div className="pp-cells is-one">
      <i
        className={flash ? 'is-new' : undefined}
        style={{
          width: full ? '100%' : '0%',
          background: `linear-gradient(90deg, ${colors.join(', ')})`,
        }}
      />
    </div>
  ) : (
    <div className="pp-cells" style={{ '--n': def.barCells } as CSSProperties}>
      {Array.from({ length: def.barCells }, (_, cell) => (
        <i
          key={cell}
          className={`${cell < filled ? 'on' : ''} ${flash && cell >= flash.from && cell < flash.to ? 'is-new' : ''}`}
          style={cell < filled ? { background: cellColor(def, cell) } : undefined}
        />
      ))}
    </div>
  );

  let value: React.ReactNode;
  let valueClass = 'pp-val';
  if (!known) {
    value = <Skeleton>00</Skeleton>;
  } else if (oneShot) {
    valueClass += ` is-state ${full ? 'is-on' : ''}`;
    value = full ? t('card.owned') : mode === 'edit' ? '' : t('card.notOwned');
  } else {
    if (current === 0) {
      valueClass += ' is-zero';
    }
    value = shownValue;
  }

  const button = (action: PropertyAction, label: string, className: string) => {
    const cost = actionCost(def, action, current);
    const disabled = mode !== 'edit' || locked || !known || usable === null || usable < cost;
    return (
      <button
        type="button"
        disabled={disabled}
        aria-label={t('card.ariaCost', { name, label, cost })}
        onClick={() => onAction?.(def, action)}
        className={`btn-secondary pp-btn ${className}`}
      >
        {label}
      </button>
    );
  };

  let actions: React.ReactNode = null;
  if (mode !== 'view') {
    if (oneShot) {
      actions = full ? null : button('act', t('card.activate'), '');
    } else if (full) {
      actions = (
        <span className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap text-[0.8125rem] font-semibold text-content max-md:h-[2.125rem] max-md:justify-end">
          <Check className="size-3.5 text-success" strokeWidth={2.2} aria-hidden="true" />
          {t('card.maxed')}
        </span>
      );
    } else {
      actions = (
        <>
          {button('plus', t('card.upgrade'), '')}
          {button('max', t('card.max'), 'bg-transparent enabled:hover:bg-panel-soft')}
        </>
      );
    }
  }

  return (
    <div className="pp-rcell">
      <div
        className={`pp-row ${flash ? 'is-flash' : ''} ${error ? 'has-error' : ''} ${mode === 'view' ? 'is-view' : ''}`}
        style={{ '--c': def.color } as CSSProperties}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的本地小图，不需要 next/image 的裁剪与响应式 */}
        <img
          src={`/icons/property/${def.icon}.webp`}
          alt=""
          width={128}
          height={128}
          className="pp-ic"
        />
        <div className="pp-nm">
          <div className="min-w-0">
            <div className="pp-name">{name}</div>
            <div className="text-xs leading-[1.3] text-muted max-md:hidden">{subText}</div>
          </div>
        </div>
        <div className="pp-bar">{bar}</div>
        <div
          className={`${valueClass} ${flash ? 'is-bump' : ''}`}
          style={
            known && !oneShot && current > 0
              ? { color: valueColor(def, current, 'var(--color-heading)') }
              : undefined
          }
        >
          {value}
        </div>
        <div className="pp-act">{actions}</div>
        {error ? (
          <p
            role="alert"
            className="col-span-full mt-2 flex items-start gap-1.5 text-xs leading-[1.4] text-danger max-md:row-start-3 max-md:mt-0.5"
          >
            <CircleAlert className="mt-px size-3.5 shrink-0" aria-hidden="true" />
            <span>{t(`error.${error === 'unknown' ? 'unknown' : 'upgrade'}`)}</span>
          </p>
        ) : null}
      </div>
    </div>
  );
}
