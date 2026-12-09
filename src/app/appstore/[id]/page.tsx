import { redirect } from 'next/navigation';

export default async function AppStoreDetailRoute({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  redirect(`/vyrith-pages-full.html#app-${encodeURIComponent(id)}`);
}
