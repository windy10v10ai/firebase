import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import type { CheckInPrize } from '@/app/lib/player-info';

type PrizeLike = Pick<CheckInPrize, 'type' | 'amount'>;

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

/** 带大奖名的两句话，按大奖类型选句式：中文里数字开头的奖品名前要留空格 */
export function usePrizeSentence() {
  const t = useTranslations('checkInBoard');
  const prizeName = usePrizeName();
  return {
    next: (prize: PrizeLike, days: number): ReactNode =>
      t.rich('nextPrize', {
        days,
        type: prize.type,
        prize: prizeName(prize),
        m: (chunks) => <span className="text-member-strong">{chunks}</span>,
      }),
    today: (prize: PrizeLike, count: number): string =>
      t('prizeToday', { count, type: prize.type, prize: prizeName(prize) }),
  };
}
