import type { Metadata } from 'next';
import { ContactForm } from '@/components/legal/contact-form';
import { REQUEST_KINDS, type RequestKind } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Contact | Kontakt',
  alternates: { canonical: '/contact' },
};

type Params = Record<string, string | string[] | undefined>;

const text = (value: string | string[] | undefined) => (typeof value === 'string' ? value.slice(0, 1000) : '');

export default async function ContactPage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  const kind = REQUEST_KINDS.find((k) => k === params.kind) as RequestKind | undefined;
  return <ContactForm initialKind={kind ?? 'content'} initialUrl={text(params.url)} reference={text(params.ref).slice(0, 8)} />;
}
