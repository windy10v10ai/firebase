import { useEffect, useRef } from 'react';

/** 用原生 dialog 拿到焦点陷阱和 Esc 关闭，开关状态仍由 React 说了算 */
export function useModalDialog(open: boolean, focusSelector: string) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
      dialog.querySelector<HTMLElement>(focusSelector)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, focusSelector]);

  return ref;
}

/** 点在遮罩上（落在 dialog 外框之外）时才算要关闭 */
export function isBackdropClick(event: React.MouseEvent<HTMLDialogElement>): boolean {
  const rect = event.currentTarget.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}
