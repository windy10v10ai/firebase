'use client';

import { useSyncExternalStore } from 'react';

const subscribeNothing = () => () => {};

/** scope 是要取值的元素的选择器，暖色主题的 token 要在套了主题的元素上取，默认取根元素 */
export default function TokenValue({ name, scope }: { name: string; scope?: string }) {
  const value = useSyncExternalStore(
    subscribeNothing,
    () =>
      getComputedStyle((scope && document.querySelector(scope)) || document.documentElement)
        .getPropertyValue(name)
        .trim(),
    () => '',
  );

  return <span className="font-mono text-xs break-all text-muted">{value || ' '}</span>;
}
