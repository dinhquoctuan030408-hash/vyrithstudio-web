import { redirect } from 'next/navigation';
import SearchLanding from './SearchLanding';

export default async function SearchRoute({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; query?: string | string[]; render?: string }>;
}) {
  const params = await searchParams;
  if (params.render === 'react') return <SearchLanding />;

  const keyword = typeof params.q === 'string'
    ? params.q.trim()
    : typeof params.query === 'string'
      ? params.query.trim()
      : '';
  const search = keyword ? `?${new URLSearchParams({ q: keyword }).toString()}` : '';
  redirect(`/vyrith-pages-full.html${search}#search`);
}
