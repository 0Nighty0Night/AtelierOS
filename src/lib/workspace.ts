/**
 * Wariant konta (plan: docs/atelier-os-community-plan.md, Sektory 11–12).
 * Czysta logika współdzielona przez AuthGate, nawigację i API.
 */

import type { DeclarationStatus } from '@/lib/declaration';
import { safeNext } from '@/lib/request-origin';

export type WorkspaceMode = 'mentor' | 'community';

export const WORKSPACE_MODES: readonly WorkspaceMode[] = ['mentor', 'community'];

export const GUIDE_PATH = '/guide';

export const ONBOARDING_ATELIER_PATH = '/onboarding/atelier';

export const ONBOARDING_AGE_PATH = '/onboarding/age';

/** Pages a signed-in person may open before giving the birth date and accepting the terms. */
const OPEN_BEFORE_DECLARATION = [
  '/login',
  '/register',
  '/forgot-password',
  '/reset-password',
  '/privacy',
  '/terms',
  '/contact',
  '/auth',
  '/showcase',
  '/portfolio',
  '/today',
  ONBOARDING_AGE_PATH,
];

export function needsDeclaration(pathname: string, status: DeclarationStatus | undefined): boolean {
  if (!status || status === 'ok' || pathname === '/') return false;
  return !OPEN_BEFORE_DECLARATION.some((p) => under(pathname, p));
}

/** Trasy, które istnieją tylko w jednym wariancie. */
const ONLY_IN: Record<WorkspaceMode, readonly string[]> = {
  mentor: ['/chat'],
  // Krytyka jest wspólna: Mentor też ogląda i ocenia prace Community.
  // Zgłaszanie prac do oceny ludzi — tylko Community; Mentor oddaje prace mentorowi.
  community: ['/critique/new'],
};

/** Pozycje nawigacji ukryte w wariancie (trasa nadal działa — Mentor ocenia prace z feedu). */
const HIDDEN_IN_NAV: Record<WorkspaceMode, readonly string[]> = {
  mentor: ['/critique'],
  community: [],
};

export function isWorkspaceMode(value: unknown): value is WorkspaceMode {
  return value === 'mentor' || value === 'community';
}

function under(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

/** Pierwszy ekran po wyborze / po wejściu na trasę drugiego wariantu. */
export function workspaceHome(mode: WorkspaceMode): string {
  return mode === 'community' ? '/critique' : '/stats';
}

/**
 * Dokąd przekierować zalogowanego użytkownika, albo `null` — zostaje.
 * `mode === null` → jeszcze nie wybrał atelier.
 */
export function workspaceRedirect(
  pathname: string,
  mode: WorkspaceMode | null
): string | null {
  const onOnboarding = under(pathname, ONBOARDING_ATELIER_PATH);
  if (mode === null) return onOnboarding ? null : ONBOARDING_ATELIER_PATH;
  // Świeżo założone konto ląduje w samouczku, żeby ogarnąć, co jest gdzie.
  if (onOnboarding) return GUIDE_PATH;
  const other: WorkspaceMode = mode === 'mentor' ? 'community' : 'mentor';
  return ONLY_IN[other].some((p) => under(pathname, p)) ? workspaceHome(mode) : null;
}

/** Onboarding URL that remembers where the new user was going. `/stats` is only the sign-in default. */
export function onboardingUrl(from: string, path: string = ONBOARDING_ATELIER_PATH): string {
  return from === '/stats' ? path : `${path}?next=${encodeURIComponent(from)}`;
}

/** Where to go after choosing an atelier: the remembered page, otherwise the guide. */
export function afterOnboarding(search: string): string {
  return safeNext(new URLSearchParams(search).get('next'), GUIDE_PATH);
}

/** Czy pozycja nawigacji jest widoczna w danym wariancie. */
export function visibleIn(href: string, mode: WorkspaceMode): boolean {
  return !HIDDEN_IN_NAV[mode].includes(href) && workspaceRedirect(href, mode) === null;
}
