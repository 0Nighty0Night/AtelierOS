import type { Language } from '@/lib/i18n/types';

/**
 * API routes return their error messages in Polish. The UI shows `error`
 * straight from the response, so English users used to see Polish text.
 *
 * This table maps each Polish API message to its English version. The client
 * patches `fetch` (see `installApiErrorLocalizer`) and swaps the message when
 * the UI language is English. Unknown messages pass through unchanged.
 */
const PL_TO_EN: Record<string, string> = {
  'Najpierw podaj datę urodzenia i zaakceptuj regulamin.': 'Enter your date of birth and accept the terms first.',
  'To konto nie spełnia wymogu wieku.': 'This account does not meet the age requirement.',
  'Funkcje AI są dostępne od 18 lat.': 'AI features are available from the age of 18.',
  'Podaj powód decyzji (co najmniej 3 znaki).': 'Give a reason for the decision (at least 3 characters).',
  'Adres e-mail nie zgadza się z adresem konta.': 'The email address does not match your account.',
  'Atelier jest już wybrane.': 'Atelier is already selected.',
  'To atelier jest już wybrane.': 'This atelier is already selected.',
  'Atelier można zmienić raz na 7 dni.': 'You can change your atelier once every 7 days.',
  'Atelier zmieniło się w międzyczasie. Odśwież stronę.': 'Your atelier changed in the meantime. Refresh the page.',
  'Brak dostępu do tej wiadomości.': 'You do not have access to this message.',
  'Brak klucza API dla wybranego providera. Dodaj go w Ustawieniach.': 'No API key for the selected provider. Add one in Settings.',
  'Brak oczekującego zaproszenia.': 'There is no pending invitation.',
  'Brak profilu.': 'Profile not found.',
  'Brak uprawnień.': 'You do not have permission to do that.',
  'Błąd odczytu kont.': 'Could not read accounts.',
  'Błąd serwera': 'Server error',
  'Błąd sieci': 'Network error',
  'Błąd uploadu': 'Upload failed',
  'Coś poszło nie tak. Spróbuj ponownie później.': 'Something went wrong. Please try again later.',
  'Daty są w złej kolejności: start < koniec zgłoszeń ≤ koniec głosowania.': 'Dates are out of order: start < entries end ≤ voting end.',
  'Głosowanie w tym konkursie jest zamknięte.': 'Voting in this contest is closed.',
  'Konkurs o takim adresie już istnieje.': 'A contest with this address already exists.',
  'Konto administratora nie może się usunąć. Najpierw odbierz uprawnienia.': 'An admin account cannot delete itself. Remove admin rights first.',
  'Konto jest zbanowane.': 'This account is banned.',
  'Limit uczestników tego konkursu jest wyczerpany.': 'This contest has reached its entry limit.',
  'Masz już pracę w tym konkursie.': 'You already have an entry in this contest.',
  'Model jest przeciążony, spróbuj ponownie za chwilę.': 'The model is overloaded. Try again in a moment.',
  'Limit dostawcy wyczerpany.': 'The provider limit has been reached.',
  'Nie ma takiego posta.': 'That post does not exist.',
  'Nie ma takiej wiadomości.': 'That message does not exist.',
  'Nie możesz usunąć wszystkich własnych postów tą drogą.': 'You cannot delete all of your own posts this way.',
  'Nie możesz zbanować samego siebie.': 'You cannot ban yourself.',
  'Nie można zbanować administratora.': 'An administrator cannot be banned.',
  'Nie oceniasz własnej pracy.': 'You cannot rate your own work.',
  'Nie udało się odbanować konta.': 'Could not unban the account.',
  'Nie udało się odczytać profilu.': 'Could not read the profile.',
  'Nie udało się odrzucić zgłoszeń.': 'Could not dismiss the reports.',
  'Nie udało się usunąć komentarza.': 'Could not delete the comment.',
  'Nie udało się usunąć posta.': 'Could not delete the post.',
  'Nie udało się usunąć postów.': 'Could not delete the posts.',
  'Nie udało się zapisać (czy migracja 0043 jest zastosowana?).': 'Could not save (is migration 0043 applied?).',
  'Nie udało się zapisać notatki (czy migracja 0043 jest zastosowana?).': 'Could not save the note (is migration 0043 applied?).',
  'Nie udało się zapisać.': 'Could not save.',
  'Nie udało się zbanować konta.': 'Could not ban the account.',
  'Nie udało się zmienić wyróżnienia.': 'Could not change the feature status.',
  'Nie zalogowany': 'Not signed in',
  'Nie zalogowany.': 'Not signed in.',
  'Nie znaleziono profilu.': 'Profile not found.',
  'Nie znaleziono zdjęcia w twojej galerii.': 'Photo not found in your gallery.',
  'Nie znaleziono.': 'Not found.',
  'Nieprawidłowa nazwa modelu.': 'Invalid model name.',
  'Nieprawidłowe commentId.': 'Invalid commentId.',
  'Nieprawidłowe dane wejściowe.': 'Invalid input.',
  'Nieprawidłowe dane.': 'Invalid data.',
  'Nieprawidłowe id.': 'Invalid id.',
  'Nieprawidłowe noteId.': 'Invalid noteId.',
  'Nieprawidłowe postId.': 'Invalid postId.',
  'Nieprawidłowe userId.': 'Invalid userId.',
  'Pisać można tylko do znajomych.': 'You can only message friends.',
  'Praca zebrała już komplet 25 ocen.': 'This work already has all 25 ratings.',
  'Pusta treść.': 'The content is empty.',
  'Sprawdź klucz API.': 'Check your API key.',
  'Ta praca ma już twoją ocenę.': 'You have already rated this work.',
  'Ta praca nie przyjmuje już ocen.': 'This work no longer accepts ratings.',
  'Ta praca została zdyskwalifikowana.': 'This entry has been disqualified.',
  'To zaproszenie nie jest skierowane do Ciebie.': 'This invitation is not addressed to you.',
  'To zdjęcie jest już udostępnione.': 'This photo is already shared.',
  'Twoje konto jest za młode, by głosować w tym konkursie.': 'Your account is too new to vote in this contest.',
  'Twoje konto jest za młode, by wziąć udział w tym konkursie.': 'Your account is too new to enter this contest.',
  'W tym konkursie głosują tylko uczestnicy z własną pracą.': 'Only entrants with their own entry can vote in this contest.',
  'W tym konkursie oddanego głosu nie można zmienić.': 'A vote cannot be changed in this contest.',
  'W tym konkursie wgrywasz nowy plik z pracą.': 'In this contest you upload a new file.',
  'W tym konkursie zgłaszasz pracę z własnej galerii.': 'In this contest you enter work from your own gallery.',
  'W tym konkursie zgłoszonej pracy nie można wycofać.': 'An entry cannot be withdrawn in this contest.',
  'Zbyt wiele żądań. Spróbuj ponownie za chwilę.': 'Too many requests. Try again in a moment.',
  'Zgłaszanie prac do krytyki jest dostępne w atelier Community.': 'Submitting work for critique is available in the Community atelier.',
  'Zgłoszenia do tego konkursu są zamknięte.': 'Entries for this contest are closed.',
  'Zgłoszenia są już zamknięte — pracy nie można wycofać.': 'Entries are closed, so the entry cannot be withdrawn.',
};

const PATTERNS: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
  [/^Nieprawidłowy parametr: (.+)\.$/, (m) => `Invalid parameter: ${m[1]}.`],
];

/** Returns the English version of a Polish API error, or the input if unknown. */
export function localizeApiError(message: string, language: Language): string {
  if (language !== 'en') return message;
  const exact = PL_TO_EN[message];
  if (exact) return exact;
  for (const [re, fn] of PATTERNS) {
    const m = message.match(re);
    if (m) return fn(m);
  }
  return message;
}

type FetchFn = typeof fetch;
const PATCHED = Symbol.for('atelier-os.apiErrorLocalizer');

/**
 * Wraps `window.fetch` so JSON error bodies from `/api/*` are shown in the UI
 * language. `getLanguage` is read on every response, so language switches
 * apply without reinstalling.
 */
export function installApiErrorLocalizer(getLanguage: () => Language): void {
  const w = window as unknown as Record<symbol, unknown> & { fetch: FetchFn };
  if (w[PATCHED]) return;
  w[PATCHED] = true;
  const original = w.fetch.bind(window);

  w.fetch = async (input, init) => {
    const res = await original(input, init);
    try {
      if (res.ok || getLanguage() !== 'en') return res;
      const type = res.headers.get('content-type') ?? '';
      if (!type.includes('application/json')) return res;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (!new URL(url, window.location.href).pathname.startsWith('/api/')) return res;

      const body = (await res.clone().json()) as { error?: unknown };
      if (typeof body?.error !== 'string') return res;
      const localized = localizeApiError(body.error, 'en');
      if (localized === body.error) return res;

      return new Response(JSON.stringify({ ...body, error: localized }), {
        status: res.status,
        statusText: res.statusText,
        headers: res.headers,
      });
    } catch {
      return res;
    }
  };
}
