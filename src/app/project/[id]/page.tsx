import { redirect } from 'next/navigation';
import ReactProjectDetailPage from './react-page';

export default async function ProjectDetailRoute({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ render?: string | string[] }>;
}) {
  const [{ id }, query] = await Promise.all([params, searchParams]);
  if (query.render === 'react') return <ReactProjectDetailPage />;
  redirect(`/vyrith-pages-full.html#proj-${encodeURIComponent(id)}`);
}
