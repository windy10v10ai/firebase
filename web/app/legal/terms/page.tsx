import { pageTitle } from '../../lib/page-title';
import LegalDoc from '../LegalDoc';

export const generateMetadata = pageTitle('terms', 'title', {
  path: '/legal/terms',
  snippet: 'terms',
});

export default function TermsPage() {
  return <LegalDoc namespace="terms" />;
}
