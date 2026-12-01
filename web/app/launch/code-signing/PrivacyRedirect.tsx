'use client';

import { useLayoutEffect } from 'react';

// 锚点不会发到服务器，旧版启动器的 #privacy 链接只能在浏览器里转到新页
export default function PrivacyRedirect() {
  useLayoutEffect(() => {
    if (window.location.hash === '#privacy') {
      window.location.replace('/legal/terms#privacy');
    }
  }, []);
  return null;
}
