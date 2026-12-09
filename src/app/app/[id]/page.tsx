import { redirect } from 'next/navigation';
import ReactAppDetailPage from './react-page';

export default async function AppDetailRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ render?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (query.render === 'react') return <ReactAppDetailPage />;
  redirect(`/vyrith-pages-full.html#app-${encodeURIComponent(id)}`);
}
