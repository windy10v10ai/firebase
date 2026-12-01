import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

import { EXTERNAL_LINKS } from '@/config/links';

const COPYRIGHT_START_YEAR = 2025;

export default async function Footer() {
  const t = await getTranslations('navigation');

  return (
    <footer className="theme-warm border-t border-line bg-surface">
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex flex-col items-center space-y-4">
          {/* 窄屏排成两列，四个链接不会折出落单的一行 */}
          <div className="grid grid-cols-2 justify-items-center gap-x-4 gap-y-2 md:flex md:flex-wrap md:justify-center">
            {EXTERNAL_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-content link-hover"
              >
                {t(link.labelKey)}
              </a>
            ))}
            {/* 常驻链接不预取：页面全是动态渲染，每次预取都是一次函数调用 */}
            <Link href="/launch" prefetch={false} className="text-content link-hover">
              {t('launch')}
            </Link>
            <Link href="/feedback" prefetch={false} className="text-content link-hover">
              {t('feedback')}
            </Link>
          </div>
          {/* 法律页自成一组：窄屏竖排，避免折行后行尾落单一个链接 */}
          <div className="flex flex-col items-center gap-y-2 md:flex-row md:justify-center md:gap-x-4">
            <Link href="/legal/privacy" prefetch={false} className="text-content link-hover">
              {t('privacy')}
            </Link>
            <Link href="/legal/terms" prefetch={false} className="text-content link-hover">
              {t('terms')}
            </Link>
            <Link href="/legal/disclosure" prefetch={false} className="text-content link-hover">
              {t('disclosure')}
            </Link>
          </div>
          {/* 窄屏放不下一行，折行点固定在句子之间，不让 All rights reserved. 被拆开 */}
          <p className="text-center text-sm text-muted">
            <span className="whitespace-nowrap">
              © {COPYRIGHT_START_YEAR}–{new Date().getFullYear()} Windy10v10ai.
            </span>{' '}
            <span className="whitespace-nowrap">All rights reserved.</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
