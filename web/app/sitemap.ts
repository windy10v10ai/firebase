import { SITE_ORIGIN } from './lib/page-title';

import type { MetadataRoute } from 'next';

// 只列不登录也有内容的公开页，个人页面都标了 noindex
const PUBLIC_PATHS = [
  '/',
  '/launch',
  '/launch/code-signing',
  '/membership',
  '/leaderboard',
  '/wiki/abilities',
  '/wiki/items',
  '/regist/kofi',
  '/regist/afdian',
  '/legal/disclosure',
  '/legal/privacy',
  '/legal/terms',
];

export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_PATHS.map((path) => ({ url: `${SITE_ORIGIN}${path}` }));
}
