'use client';

import { useTranslations } from 'next-intl';

import AcceleratorHint from './AcceleratorHint';
import Notice from './Notice';
import SteamLoginButton from './SteamLoginButton';

const LINE_KEYS = ['intro', 'safety', 'quick'] as const;

/** 未登录时替换玩家页面的正文，地址栏停在玩家本来要去的页面 */
export default function LoginPanel() {
  const t = useTranslations('auth.panel');

  return (
    <Notice title={t('title')}>
      <ul className="space-y-3 text-content">
        {LINE_KEYS.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
      <div className="flex flex-col items-start gap-2">
        <SteamLoginButton size="large" />
        <AcceleratorHint />
      </div>
    </Notice>
  );
}
