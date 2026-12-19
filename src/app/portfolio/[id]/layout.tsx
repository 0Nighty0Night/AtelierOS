import type { Metadata } from 'next';
import { createServiceClient } from '@/lib/supabase/server';
import { isUuid } from '@/lib/admin-server';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  let name: string | null = null;
  if (isUuid(id)) {
    const { data } = await createServiceClient()
      .from('profiles')
      .select('display_name, portfolio_public')
      .eq('id', id)
      .maybeSingle();
    if (data?.portfolio_public) name = data.display_name as string | null;
  }
  return {
    title: name ? `${name} — portfolio · Atelier OS` : 'Portfolio — Atelier OS',
    alternates: { canonical: `/portfolio/${id}` },
    // Wyłączone/nieistniejące portfolio nie powinno trafiać do wyszukiwarek.
    robots: name ? undefined : { index: false },
  };
}

export default function PortfolioLayout({ children }: { children: React.ReactNode }) {
  return children;
}
