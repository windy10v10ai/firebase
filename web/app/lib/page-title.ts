import { getTranslations } from 'next-intl/server';

import type { Metadata } from 'next';

export const SITE_NAME = 'Windy10v10AI';

/** 同一份构建还挂在备用域名下，搜索引擎只收录这一个 */
export const SITE_ORIGIN = 'https://windy10v10ai.com';
export const TITLE_TEMPLATE = `%s | ${SITE_NAME}`;

/** 要登录才有内容或属于个人的页面，不让搜索引擎收录 */
export const NO_INDEX: Metadata = { robots: { index: false } };

/** 公开页面的规范地址，备用域名与 www 下的同一页都归到主域名 */
export function canonical(path: string): Metadata {
  return { alternates: { canonical: `${SITE_ORIGIN}${path}` } };
}

/** 要被搜索引擎收录的公开页；snippet 是搜索结果摘要在 searchSnippet 下的 key */
type PublicPage = { path: string; snippet?: string };

/** 按当前语言取页面名作为标签页标题，品牌后缀由上层 layout 的模板拼接 */
export function pageTitle(namespace: string, key: string, page?: PublicPage) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations(namespace);
    // 字符串形式的 title 会让下层路由丢掉模板，带下层页面的 layout 也要能拼上后缀
    const title = { default: t(key), template: TITLE_TEMPLATE };
    if (!page) {
      return { title };
    }
    // 没有专属摘要的页面不写 description，沿用根 layout 的网站介绍
    const snippet = page.snippet
      ? { description: (await getTranslations('searchSnippet'))(page.snippet) }
      : {};
    return { title, ...snippet, ...canonical(page.path) };
  };
}
