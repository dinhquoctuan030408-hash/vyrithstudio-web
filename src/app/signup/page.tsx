import { redirect } from 'next/navigation';
import ReactPage from './react-page';

export default async function SignUpRoute({
  searchParams,
}: {
  searchParams: Promise<{ render?: string; redirect?: string }>;
}) {
  const params = await searchParams;
  if (params.render === 'react') return <ReactPage />;

  const query = typeof params.redirect === 'string'
    ? `?${new URLSearchParams({ redirect: params.redirect }).toString()}`
    : '';
  redirect(`/vyrith-pages-full.html${query}#signup`);
}
