import Link from 'next/link';
import { useTranslations } from 'next-intl';

interface LegalSection {
  title: string;
  paragraphs?: string[];
  items?: string[];
}

interface LegalDocProps {
  namespace: 'privacyPolicy' | 'terms';
  /** 页末的相关页面链接，对应消息里的 related，没有就不写 */
  hasRelated?: boolean;
}

const link = (href: string) => {
  const InlineLink = (chunks: React.ReactNode) => (
    <Link href={href} className="link-inline">
      {chunks}
    </Link>
  );
  return InlineLink;
};

const TAGS = {
  feedback: link('/feedback'),
  disclosure: link('/legal/disclosure'),
  terms: link('/legal/terms'),
  privacy: link('/legal/privacy'),
  membership: link('/membership'),
  launch: link('/launch/code-signing'),
};

export default function LegalDoc({ namespace, hasRelated = false }: LegalDocProps) {
  const t = useTranslations(namespace);
  const sections = t.raw('sections') as LegalSection[];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="title-primary">{t('title')}</h1>
      <p className="text-content text-pretty">{t('intro')}</p>

      {sections.map((section, i) => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-lg font-bold text-heading text-balance">{section.title}</h2>
          {section.paragraphs?.map((_, j) => (
            <p key={j} className="text-content text-pretty">
              {t.rich(`sections.${i}.paragraphs.${j}`, TAGS)}
            </p>
          ))}
          {section.items ? (
            <ul className="list-disc space-y-2 pl-5 text-content text-pretty">
              {section.items.map((_, j) => (
                <li key={j}>{t.rich(`sections.${i}.items.${j}`, TAGS)}</li>
              ))}
            </ul>
          ) : null}
        </section>
      ))}

      {hasRelated ? <p className="text-content text-pretty">{t.rich('related', TAGS)}</p> : null}
      <p className="text-muted text-sm">{t('lastUpdate')}</p>
    </div>
  );
}
