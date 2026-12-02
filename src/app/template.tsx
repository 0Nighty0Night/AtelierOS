import { PageTransition } from '@/components/page-transition';

/**
 * Root template — remontowany przy każdej nawigacji (w przeciwieństwie do
 * `layout.tsx`, który żyje przez cały czas życia aplikacji). Właśnie dlatego
 * animacja wejścia strony jest tu, a nie w layoutcie: chcemy ją odpalać przy
 * każdej zmianie trasy, ale NIE chcemy remontować providerów (Session,
 * Theme, Status, I18n, Nav, FriendsRail).
 */
export default function Template({ children }: { children: React.ReactNode }) {
  return <PageTransition>{children}</PageTransition>;
}
