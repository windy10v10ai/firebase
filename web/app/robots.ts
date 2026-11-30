import { SITE_ORIGIN } from './lib/page-title';
import { requestOrigin } from './lib/request-origin';

import type { MetadataRoute } from 'next';

export default async function robots(): Promise<MetadataRoute.Robots> {
  // 备用域名的内容与主域名完全相同，被抓取只会产生重复页
  if ((await requestOrigin()) !== SITE_ORIGIN) {
    return { rules: { userAgent: '*', disallow: '/' } };
  }
  return {
    // 玩家主页靠页面上的 noindex 排除，写进 disallow 后搜索引擎读不到那个标记
    rules: { userAgent: '*', allow: '/', disallow: ['/api/', '/my', '/login'] },
    sitemap: `${SITE_ORIGIN}/sitemap.xml`,
  };
}
