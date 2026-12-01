import Link from 'next/link';
import { useTranslations } from 'next-intl';

interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

interface LegalPart {
  title: string;
  /** 锚点，供反馈页、启动器说明页和已发布的启动器链接 */
  id?: string;
  sections: LegalSection[];
}

const link = (href: string) => {
  const InlineLink = (chunks: React.ReactNode) => (
    <Link href={href} className="link-inline">
      {chunks}
    </Link>
  );
  return InlineLink;
};

const external = (href: string) => {
  const ExternalLink = (chunks: React.ReactNode) => (
    <a href={href} target="_blank" rel="noopener noreferrer" className="link-inline break-all">
      {chunks}
    </a>
  );
  return ExternalLink;
};

const TAGS = {
  feedback: link('/feedback'),
  disclosure: link('/legal/disclosure'),
  qq: external('https://qm.qq.com/q/BPUhaLiec2'),
  discord: external('https://discord.com/invite/MfawtDpxks'),
};

export default function LegalDoc() {
  const t = useTranslations('legal');
  const parts = t.raw('parts') as LegalPart[];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="title-primary">{t('title')}</h1>
      <p className="text-content text-pretty">{t('intro')}</p>

      {parts.map((part, p) => (
        <div key={part.title} id={part.id} className="scroll-mt-24 space-y-6">
          <h2 className="text-xl font-bold text-heading text-balance">{part.title}</h2>
          {part.sections.map((section, i) => (
            <section key={section.title} className="space-y-3">
              <h3 className="text-lg font-bold text-heading text-balance">{section.title}</h3>
              {section.paragraphs?.map((_, j) => (
                <p key={j} className="text-content text-pretty">
                  {t.rich(`parts.${p}.sections.${i}.paragraphs.${j}`, TAGS)}
                </p>
              ))}
              {section.items ? (
                <ul className="list-disc space-y-2 pl-5 text-content text-pretty">
                  {section.items.map((_, j) => (
                    <li key={j}>{t.rich(`parts.${p}.sections.${i}.items.${j}`, TAGS)}</li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      ))}

      <p className="text-muted text-sm">{t('lastUpdate')}</p>
    </div>
  );
}
