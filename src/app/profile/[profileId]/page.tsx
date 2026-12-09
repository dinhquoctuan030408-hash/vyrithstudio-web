import { redirect } from 'next/navigation';
import ReactPublicProfilePage from './react-page';

export default async function PublicProfileRoute({
  params,
  searchParams,
}: {
  params: Promise<{ profileId: string }>;
  searchParams: Promise<{ render?: string | string[] }>;
}) {
  const [{ profileId }, query] = await Promise.all([params, searchParams]);
  if (query.render === 'react') return <ReactPublicProfilePage />;
  redirect(`/vyrith-pages-full.html#u-${encodeURIComponent(profileId)}`);
}
