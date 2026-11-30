import { useTranslations } from 'next-intl';

import type { CheckInPrize } from '@/app/lib/player-info';
import type { ReactNode } from 'react';

export type PrizeLike = Pick<CheckInPrize, 'type' | 'amount'>;

/** 大奖在界面上的叫法：会员天数、洗点券 */
export function usePrizeName() {
  const t = useTranslations('checkInBoard.prize');
  return (prize: PrizeLike): string => {
    if (prize.type === 'memberDays') {
      return t('memberDays', { days: prize.amount });
    }
    return prize.amount > 1 ? t('resetVouchers', { count: prize.amount }) : t('resetVoucher');
  };
}

/** 签到板大奖格下方贴签上的短名，格子窄，英俄文只写天数或券名 */
export function usePrizeShortName() {
  const t = useTranslations('checkInBoard.prizeShort');
  return (prize: PrizeLike): string =>
    prize.type === 'memberDays' ? t('memberDays', { days: prize.amount }) : t('resetVoucher');
}

/** 带大奖名的两句话 */
export function usePrizeSentence() {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  return {
    next: (prize: PrizeLike, days: number): ReactNode =>
      t.rich('nextPrize', {
        days,
        type: prize.type,
        prize: prizeName(prize),
        b: (chunks) => <b className="font-bold text-heading">{chunks}</b>,
        m: (chunks) => <span className="text-member-strong">{chunks}</span>,
      }),
    today: (prize: PrizeLike): ReactNode =>
      t.rich('prizeHint', {
        type: prize.type,
        prize: prizeName(prize),
        m: (chunks) => <span className="text-member-strong">{chunks}</span>,
      }),
  };
}
