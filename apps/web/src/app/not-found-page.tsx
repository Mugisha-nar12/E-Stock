import { Link } from 'react-router';
import { PageHeader } from '@/components/page-header';

export function NotFoundPage() {
  return (
    <>
      <PageHeader
        title="Page not found"
        description="The address may be wrong, or the page may have moved."
      />
      <Link to="/" className="font-medium text-primary-strong underline underline-offset-4">
        Go to the start page
      </Link>
    </>
  );
}
