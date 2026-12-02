'use client';

import { useTranslations } from 'next-intl';

import { PROPERTY_MAX_LEVEL, type PropertyDef } from '@/config/properties';

import { isBackdropClick, useModalDialog } from './use-modal-dialog';

import type { PropertyAction } from './PropertyRow';

export interface ConfirmRequest {
  def: PropertyDef;
  action: PropertyAction;
  cost: number;
  level: number;
}

interface ConfirmDialogProps {
  request: ConfirmRequest | null;
  onClose: () => void;
  onConfirm: (request: ConfirmRequest) => void;
}

function confirmKey(request: ConfirmRequest) {
  if (request.action === 'act') {
    return 'activate';
  }
  if (request.def.group !== 'skill') {
    return 'max';
  }
  return request.action === 'max' ? 'skillMax' : 'skillPlus';
}

/** 花不止 1 点的操作先确认：升满、额外技能点、激活 */
export default function ConfirmDialog({ request, onClose, onConfirm }: ConfirmDialogProps) {
  const t = useTranslations('property');
  const ref = useModalDialog(request !== null, '[data-autofocus]');

  const key = request ? confirmKey(request) : null;
  const values = request
    ? {
        name: t(`names.${request.def.name}`),
        cost: request.cost,
        level: request.level,
        // 额外技能点每级半个点，升几级就多几个点
        gain:
          (request.action === 'max'
            ? PROPERTY_MAX_LEVEL - request.level
            : request.def.levelPerStep) * request.def.valuePerLevel,
      }
    : null;

  return (
    <dialog
      ref={ref}
      aria-labelledby="property-confirm-title"
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current && isBackdropClick(event)) {
          onClose();
        }
      }}
      className="pp-dlg pp-dlg-confirm"
    >
      {request && key && values ? (
        <>
          <h2 id="property-confirm-title">{t(`confirm.${key}.title`, values)}</h2>
          <p>{t(`confirm.${key}.body`, values)}</p>
          <div className="pp-dlg-actions">
            <button type="button" onClick={onClose} className="btn-secondary">
              {t('confirm.cancel')}
            </button>
            <button
              type="button"
              data-autofocus
              onClick={() => onConfirm(request)}
              className="btn-primary"
            >
              {t(`confirm.${key}.ok`)}
            </button>
          </div>
        </>
      ) : null}
    </dialog>
  );
}
