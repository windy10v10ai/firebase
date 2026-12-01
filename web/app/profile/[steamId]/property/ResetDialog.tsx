'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';

import {
  RESET_PROPERTY_MEMBER_POINT_COST,
  RESET_PROPERTY_SEASON_POINT_COST,
} from '@/app/lib/player-info';

import { isBackdropClick, useModalDialog } from './use-modal-dialog';

interface ResetDialogProps {
  open: boolean;
  busy: boolean;
  useableSeasonPoint: number;
  useableMemberPoint: number;
  resetVoucher: number;
  onClose: () => void;
  onConfirm: (useMemberPoint: boolean, useVoucher?: boolean) => void;
}

/** 洗点券的小图标：积分图标有现成的图，券只在这里用，画成内联 SVG */
function VoucherIcon() {
  return (
    <svg className="pp-rs-icon" viewBox="0 0 28 20" aria-hidden="true">
      <path
        d="M2 3h24v4.4a2.6 2.6 0 0 0 0 5.2V17H2v-4.4a2.6 2.6 0 0 0 0-5.2z"
        fill="var(--color-warm-accent)"
        stroke="var(--color-warm-accent-dim)"
        strokeWidth="1.2"
      />
      <path
        d="M19 5v10"
        stroke="var(--color-warm-accent-dim)"
        strokeWidth="1.4"
        strokeDasharray="2 2"
      />
      <path
        d="M6 8h8M6 12h5"
        stroke="var(--color-warm-accent-dim)"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** 重置属性：三个通栏按钮，点哪个就直接用哪种方式重置并关闭 */
export default function ResetDialog({
  open,
  busy,
  useableSeasonPoint,
  useableMemberPoint,
  resetVoucher,
  onClose,
  onConfirm,
}: ResetDialogProps) {
  const t = useTranslations('property.reset');
  const ref = useModalDialog(open, '.pp-rs:not(:disabled), .pp-dlg-x');

  const seasonShort = RESET_PROPERTY_SEASON_POINT_COST - useableSeasonPoint;
  const memberShort = RESET_PROPERTY_MEMBER_POINT_COST - useableMemberPoint;
  // 余额靠右，千位用逗号分隔，三种语言一致
  const format = (value: number) => value.toLocaleString('en-US');

  return (
    <dialog
      ref={ref}
      aria-labelledby="property-reset-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current && isBackdropClick(event)) {
          onClose();
        }
      }}
      className="pp-dlg pp-dlg-reset"
    >
      <button
        type="button"
        aria-label={t('close')}
        onClick={onClose}
        className="pp-dlg-x absolute right-2.5 top-2.5 grid size-8 place-items-center rounded-md text-muted hover:bg-panel-soft hover:text-heading focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-link"
      >
        <X className="size-4" aria-hidden="true" />
      </button>
      <h2 id="property-reset-title">{t('title')}</h2>
      <p>{t('description')}</p>
      <hr className="mb-3.5 h-px border-0 bg-line" />
      <p className="pp-dlg-q">{t('choose')}</p>
      <div className="flex flex-col gap-2.5">
        {resetVoucher > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onConfirm(false, true)}
            className="btn-secondary pp-rs"
          >
            <VoucherIcon />
            <span className="pp-rs-main">{t('voucher')}</span>
            <span className="pp-rs-bal">{t('voucherHave', { count: resetVoucher })}</span>
          </button>
        ) : null}
        <button
          type="button"
          disabled={busy || seasonShort > 0}
          onClick={() => onConfirm(false)}
          className="btn-season pp-rs"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的本地小图 */}
          <img src="/icons/battle-point.png" alt="" width={24} height={24} className="pp-rs-icon" />
          <span className="pp-rs-main">
            {t('battle', { cost: RESET_PROPERTY_SEASON_POINT_COST })}
          </span>
          <span className="pp-rs-bal">
            {seasonShort > 0
              ? t('short', { count: format(seasonShort) })
              : t('have', { count: format(useableSeasonPoint) })}
          </span>
        </button>
        <button
          type="button"
          disabled={busy || memberShort > 0}
          onClick={() => onConfirm(true)}
          className="btn-member pp-rs"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- 固定尺寸的本地小图 */}
          <img src="/icons/member-point.png" alt="" width={24} height={24} className="pp-rs-icon" />
          <span className="pp-rs-main">
            {t('member', { cost: RESET_PROPERTY_MEMBER_POINT_COST })}
          </span>
          <span className="pp-rs-bal">
            {memberShort > 0
              ? t('short', { count: format(memberShort) })
              : t('have', { count: format(useableMemberPoint) })}
          </span>
        </button>
      </div>
    </dialog>
  );
}
