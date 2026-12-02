'use client';

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Coins, Dices, Gem, HeartPulse, Package, Sparkles, Star, Swords } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import React, { useCallback, useState } from 'react';

import { useAuth } from '@/app/lib/auth';
import { invalidatePlayerState, playerMemberQuery } from '@/app/lib/queries';

import PageHero from '../components/PageHero';
import { WarmPage } from '../profile/[steamId]/property/PropertyShell';

import AlipayPayDialog, { type AlipayRequest } from './AlipayPayDialog';
import MemberStatusCard from './MemberStatusCard';
import PurchaseSection from './PurchaseSection';
import StripeResultDialog from './StripeResultDialog';

const STRIPE_ORDER_PARAM = 'stripeOrderId';

// 与 messages 里 membership.benefits 的顺序一一对应
const BENEFIT_ICONS = [Gem, Sparkles, Coins, Package, Swords, HeartPulse, Dices];

const MANUAL_ACTIVE_LINKS = [
  {
    href: '/regist/afdian',
    labelKey: 'membership.manualActive.afdian',
  },
  {
    href: '/regist/kofi',
    labelKey: 'membership.manualActive.kofi',
  },
];

export default function MembershipPage() {
  const t = useTranslations();
  const auth = useAuth();
  const queryClient = useQueryClient();
  const uid = auth.status === 'authenticated' ? auth.uid : null;
  const memberQuery = useQuery({ ...playerMemberQuery(uid ?? ''), enabled: uid !== null });
  const [payRequest, setPayRequest] = useState<AlipayRequest | null>(null);
  const [payKey, setPayKey] = useState(0);
  const [paidExpireDate, setPaidExpireDate] = useState<string | null>(null);
  const router = useRouter();
  const pathname = usePathname();
  const stripeOrderId = useSearchParams().get(STRIPE_ORDER_PARAM);

  // 没有玩家记录或取失败都按「没有会员、积分为零」显示，页面照常能买
  const info = uid ? (memberQuery.data ?? (memberQuery.isError ? null : undefined)) : undefined;

  const onPaid = useCallback(() => {
    if (!uid) {
      return;
    }
    // 失效会立即重新请求正在显示的会员数据，等它回来再取新的有效期
    void invalidatePlayerState(queryClient, uid).then(() => {
      const state = queryClient.getQueryState(playerMemberQuery(uid).queryKey);
      // 重新请求失败时缓存里还是付款前的有效期，不能拿来当新的显示
      setPaidExpireDate(
        state?.status === 'success' ? (state.data?.member?.expireDateString ?? null) : null,
      );
    });
  }, [uid, queryClient]);

  const openPay = useCallback((request: AlipayRequest) => {
    setPayKey((key) => key + 1);
    setPayRequest(request);
  }, []);

  const onClosePay = useCallback(() => {
    setPayRequest(null);
    setPaidExpireDate(null);
  }, []);

  // 弹窗跟着地址里的订单号走，关掉时去掉它，刷新页面不再弹出
  const onCloseStripe = useCallback(() => {
    setPaidExpireDate(null);
    router.replace(pathname, { scroll: false });
  }, [router, pathname]);

  return (
    <WarmPage>
      <PageHero
        image="/images/member-hero.webp"
        desktop={{ zoom: '300px', ratio: 3, x: '0px', y: '-78px' }}
        mobile={{ zoom: '190px', x: '95%', y: '-64px', radius: '85%', strength: 0.9 }}
      >
        <h1 className="title-primary">{t('navigation.membership')}</h1>
      </PageHero>

      <div className="warm-inner space-y-4 pt-4 pb-8 lg:space-y-6 lg:pt-6 lg:pb-10">
        {uid ? (
          <MemberStatusCard authenticated steamId={uid} info={info} />
        ) : (
          <MemberStatusCard authenticated={false} />
        )}

        <section className="slate-panel card-pad">
          <h2 className="title-secondary mb-4 border-b border-line pb-3 text-xl text-member-strong lg:mb-5">
            {t('membership.title')}
          </h2>
          <div className="space-y-5">
            <p className="text-content text-center text-base max-md:text-left lg:text-lg">
              <Star
                className="mr-1.5 inline-block size-[1em] -translate-y-px text-member-strong"
                strokeWidth={1.7}
                aria-hidden="true"
              />
              {t('membership.description')}
            </p>

            <ul className="space-y-3">
              {t.raw('membership.benefits').map((benefit: string, index: number) => {
                const Icon = BENEFIT_ICONS[index]!;
                return (
                  <li key={index} className="flex items-start gap-2.5 text-content">
                    <Icon
                      className="mt-0.5 size-5 shrink-0 text-member-strong"
                      strokeWidth={1.7}
                      aria-hidden="true"
                    />
                    <span className="flex-1">{benefit}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <PurchaseSection steamId={uid} onAlipay={openPay} />

        <p className="text-muted text-sm text-center">
          {t('membership.manualActive.prompt')}
          {MANUAL_ACTIVE_LINKS.map((link, index) => (
            <React.Fragment key={link.href}>
              {index > 0 ? <span className="mx-1">/</span> : ' '}
              <Link href={link.href} className="link-inline hit-pad">
                {t(link.labelKey)}
              </Link>
            </React.Fragment>
          ))}
        </p>
      </div>

      <AlipayPayDialog
        key={payKey}
        steamId={uid}
        request={payRequest}
        paidExpireDate={paidExpireDate}
        onPaid={onPaid}
        onClose={onClosePay}
      />

      <StripeResultDialog
        orderId={stripeOrderId}
        paidExpireDate={paidExpireDate}
        onPaid={onPaid}
        onClose={onCloseStripe}
      />
    </WarmPage>
  );
}
