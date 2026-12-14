import { NextResponse } from 'next/server';

import { SKIP_SHARE_CARD_HEADER } from '@/app/lib/share-card';

import type { NextRequest } from 'next/server';

// Next 对路由代码隐藏 Flight 请求头，只有 matcher 还能按它判断，换成应用自己的头往下传
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(SKIP_SHARE_CARD_HEADER, '1');
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: [{ source: '/profile/:path*', has: [{ type: 'header', key: 'rsc', value: '1' }] }],
};
