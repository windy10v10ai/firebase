import { WarmPage } from '@/app/profile/[steamId]/property/PropertyShell';

interface NoticeProps {
  title: string;
  children?: React.ReactNode;
}

/** 正文区整块换成一条说明：需要登录、资料未公开、读取失败都用它 */
export default function Notice({ title, children }: NoticeProps) {
  return (
    <section className="slate-panel card-pad mx-auto max-w-3xl space-y-5">
      <h1 className="title-primary">{title}</h1>
      {children}
    </section>
  );
}

/** 暖色页里只有一张说明卡的整页状态，不带页头图 */
export function NoticePage({ children }: { children: React.ReactNode }) {
  return (
    <WarmPage>
      <div className="warm-inner py-8 md:py-14">{children}</div>
    </WarmPage>
  );
}
