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

/**
 * 按当前语言取页面名作为标签页标题，品牌后缀由上层 layout 的模板拼接；
 * 传入路径的是要被搜索引擎收录的公开页面
 */
export function pageTitle(namespace: string, key: string, canonicalPath?: string) {
  return async (): Promise<Metadata> => {
    const t = await getTranslations(namespace);
    // 字符串形式的 title 会让下层路由丢掉模板，带下层页面的 layout 也要能拼上后缀
    const title = { default: t(key), template: TITLE_TEMPLATE };
    return canonicalPath ? { title, ...canonical(canonicalPath) } : { title };
  };
}
