import type { CSSProperties, ReactNode } from 'react';

/** 电脑与手机各自的取景：图片按高度缩放、靠右，数值只在这里为每张图单独调 */
interface Framing {
  /** 图片缩放后的高度 */
  zoom: string;
  /** 靠右偏移，只能小于等于 0 */
  x: string;
  /** 向上偏移 */
  y: string;
}

interface PageHeroProps {
  /** 头图地址，放在 public 下 */
  image: string;
  desktop: Framing & {
    /** 图片宽高比，决定左缘渐隐的范围 */
    ratio: number;
    /** 电脑页头的最低高度，各状态（如有无规则说明）下页头一样高 */
    minHeight?: string;
  };
  mobile: Framing & {
    /** 标题左下角压暗的横向范围与浓度 */
    radius: string;
    strength: number;
    /** 手机页头的最低高度，页头内容少（只有标题）时让图撑得出来 */
    minHeight?: string;
  };
  children: ReactNode;
}

/** 操作类暖色页的页头：整张图可见，遮罩只压叠字区。样式在 globals.css 的 `.page-hero` */
export default function PageHero({ image, desktop, mobile, children }: PageHeroProps) {
  const style = {
    '--hi': `url(${image})`,
    '--hz': desktop.zoom,
    '--har': desktop.ratio,
    '--hx': desktop.x,
    '--hy': desktop.y,
    '--hmin': desktop.minHeight,
    '--hzm': mobile.zoom,
    '--hxm': mobile.x,
    '--hym': mobile.y,
    '--hrm': mobile.radius,
    '--hsm': mobile.strength,
    '--hminm': mobile.minHeight,
  } as CSSProperties;

  return (
    <section className="page-hero" style={style}>
      <div className="mx-auto w-full max-w-7xl px-3 pt-6 pb-5 md:px-4 md:pt-[1.625rem] md:pb-[1.375rem]">
        {children}
      </div>
    </section>
  );
}
