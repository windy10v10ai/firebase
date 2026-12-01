import { pageTitle } from '../../lib/page-title';
import LegalDoc from '../LegalDoc';

export const generateMetadata = pageTitle('privacyPolicy', 'title', {
  path: '/legal/privacy',
  snippet: 'privacy',
});

export default function PrivacyPage() {
  return <LegalDoc namespace="privacyPolicy" hasRelated />;
}
