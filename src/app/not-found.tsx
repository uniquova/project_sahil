import StorefrontView from '@/components/StorefrontView';
import { extractBodyHtml, readContentFile } from '@/lib/html-renderer';

export default function NotFoundPage() {
  const raw = readContentFile('404.html') || '<main><div class="container"><h1>404 - Page Not Found</h1></div></main>';
  return <StorefrontView bodyHtml={extractBodyHtml(raw)} />;
}
