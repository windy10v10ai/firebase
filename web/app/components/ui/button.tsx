import { LoaderCircle } from 'lucide-react';

import type { ComponentPropsWithoutRef } from 'react';

type ButtonVariant =
  'primary' | 'cta' | 'secondary' | 'ghost' | 'danger' | 'season' | 'member' | 'event';

/** 跳去 Steam 的入口：次按钮外观加 Steam 图标，登录与创意工坊订阅共用 */
export const STEAM_BUTTON_CLASS =
  'inline-flex items-center whitespace-nowrap rounded-md border border-line bg-control text-content transition-colors hover:bg-control-hover';

export const STEAM_BUTTON_SIZE_CLASS = {
  // 头部里与账号控件等高：触屏档 44px 点击区，电脑档 36px
  default: 'h-11 gap-1.5 px-2.5 lg:h-9',
  large: 'min-h-14 gap-3 px-6 text-lg',
  // 横条里的登录入口：横条很宽时按钮跟着放大，窄屏由调用方撑满整行
  wide: 'h-12 justify-center gap-2 px-7 text-base font-semibold md:min-w-64',
};

// 选型见 web/CLAUDE.md「按钮」
const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: 'btn-primary',
  cta: 'btn-cta',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  season: 'btn-season',
  member: 'btn-member',
  event: 'btn-event',
};

interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: ButtonVariant;
  /** 请求进行中：按钮内转圈并禁用，文案由调用方换成进行时 */
  loading?: boolean;
}

const Button = ({
  className = '',
  type = 'button',
  variant = 'primary',
  loading = false,
  disabled,
  children,
  ...props
}: ButtonProps) => {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`${VARIANT_CLASS[variant]} ${className}`}
      {...props}
    >
      {loading ? (
        <LoaderCircle className="size-4 shrink-0 animate-spin" aria-hidden="true" />
      ) : null}
      {children}
    </button>
  );
};

export default Button;
