import { redirect } from 'next/navigation';
import ReactPage from './react-page';

export default async function AppStoreRoute({
  searchParams,
}: {
  searchParams: Promise<{ render?: string }>;
}) {
  const { render } = await searchParams;
  if (render === 'react') return <ReactPage />;
  redirect('/vyrith-pages-full.html#appstore');
}
