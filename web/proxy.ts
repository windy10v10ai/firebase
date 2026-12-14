import { NextResponse } from 'next/server';

import { SKIP_SHARE_CARD_HEADER } from '@/app/lib/share-card';

import type { NextRequest } from 'next/server';

// 框架会把 rsc 头从路由代码能读到的请求头里藏掉，只有这里的 matcher 能按它判断，
// 所以在这一层换成应用自己的头往下传
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(SKIP_SHARE_CARD_HEADER, '1');
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [{ source: '/profile/:path*', has: [{ type: 'header', key: 'rsc' }] }],
};
