/**
 * Who runs this deployment. The e-services act (art. 5) and GDPR (art. 13)
 * require the name, address and e-mail of the provider on the site, so they
 * are configured per deployment and never invented in code.
 */
export const OPERATOR = {
  name: process.env.NEXT_PUBLIC_OPERATOR_NAME?.trim() || null,
  address: process.env.NEXT_PUBLIC_OPERATOR_ADDRESS?.trim() || null,
  email: process.env.NEXT_PUBLIC_CONTACT_EMAIL?.trim() || null,
};

/** First sentence of the terms and the privacy policy. Neutral until the deployment is configured. */
export function operatorLine(language: 'pl' | 'en'): string {
  const { name, address, email } = OPERATOR;
  const who = [name ?? (language === 'pl' ? 'twórca projektu AtelierOS' : 'the creator of the AtelierOS project'), address, email]
    .filter(Boolean)
    .join(', ');
  return language === 'pl' ? `Serwis prowadzi ${who} („operator”).` : `The service is run by ${who} (the “operator”).`;
}

export const REQUEST_KINDS = ['content', 'appeal', 'complaint', 'privacy', 'other'] as const;
export type RequestKind = (typeof REQUEST_KINDS)[number];

export const REQUEST_CATEGORIES = [
  'child_safety',
  'illegal',
  'copyright',
  'harassment',
  'privacy',
  'sexual',
  'violence',
  'spam',
  'other',
] as const;
export type RequestCategory = (typeof REQUEST_CATEGORIES)[number];

/** Answered messages are deleted after this time (see the privacy policy). */
export const REQUEST_RETENTION_DAYS = 365;

export interface LegalRequest {
  id: string;
  kind: RequestKind;
  category: RequestCategory | null;
  target_url: string | null;
  message: string;
  contact_name: string | null;
  contact_email: string | null;
  language: 'pl' | 'en';
  requester_id: string | null;
  status: 'open' | 'resolved' | 'dismissed';
  response: string | null;
  created_at: string;
  resolved_at: string | null;
}
