import { redirect } from 'next/navigation';
import ReactPage from './react-page';

export default async function SearchResultsRoute({
  params,
  searchParams,
}: {
  params: Promise<{ keyword: string }>;
  searchParams: Promise<{ render?: string }>;
}) {
  const [{ keyword }, query] = await Promise.all([params, searchParams]);
  if (query.render === 'react') return <ReactPage />;

  const search = new URLSearchParams({ q: keyword }).toString();
  redirect(`/vyrith-pages-full.html?${search}#search`);
}
