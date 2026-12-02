import { pageTitle } from '../../lib/page-title';
import LegalDoc from '../LegalDoc';

export const generateMetadata = pageTitle('legal', 'title', {
  path: '/legal/terms',
  snippet: 'legal',
});

export default function LegalPage() {
  return <LegalDoc />;
}
