import { useTranslations } from 'next-intl';

import type { CheckInPrize } from '@/app/lib/player-info';

/** 大奖在界面上的叫法：会员天数、洗点券 */
export function usePrizeName() {
  const t = useTranslations('checkInBoard.prize');
  return (prize: Pick<CheckInPrize, 'type' | 'amount'>): string => {
    if (prize.type === 'memberDays') {
      return t('memberDays', { days: prize.amount });
    }
    return prize.amount > 1 ? t('resetVouchers', { count: prize.amount }) : t('resetVoucher');
  };
}
