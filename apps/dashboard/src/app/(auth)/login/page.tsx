import { LoginPage } from '@/modules/auth/pages/login';
import { getPageMetaData } from '@/utils/seo';

export const metadata = getPageMetaData({ title: 'Sign in' });

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return <LoginPage error={error} />;
}
