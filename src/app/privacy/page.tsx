'use client';

import { LegalDocument, type LegalContent } from '@/components/legal/document';
import { AI_MIN_AGE, MIN_AGE } from '@/lib/declaration';
import type { Language } from '@/lib/i18n/types';
import { operatorLine } from '@/lib/legal';

const PRIVACY: Record<Language, LegalContent> = {
  pl: {
    title: 'Polityka prywatności',
    updated: 'Obowiązuje od 22 grudnia 2026',
    intro:
      'Zbieramy tylko to, czego serwis potrzebuje do działania. Nie ma tu reklam, analityki ani sprzedaży danych. Poniżej szczegóły wymagane przez RODO (rozporządzenie UE 2016/679).',
    sections: [
      {
        h: 'Kto odpowiada za dane',
        p: `${operatorLine('pl')} Operator jest administratorem Twoich danych osobowych. W sprawach danych napisz przez stronę „Kontakt i zgłoszenia” (/contact) i wybierz „Moje dane osobowe”.`,
      },
      {
        h: 'Jakie dane przetwarzamy',
        ul: [
          'Konto: adres e-mail, nazwa, avatar, opis i hasło, jeżeli je ustawisz. Hasło przechowuje dostawca logowania w postaci skrótu, więc nie możemy go odczytać.',
          'Logowanie przez Google lub Discord: adres e-mail, nazwa i avatar z tego konta.',
          'Data urodzenia oraz data i wersja zaakceptowanego regulaminu.',
          'Twoje treści: prace, opisy, oceny, komentarze, polubienia, myśli, tablice, dziennik ćwiczeń, zgłoszenia do konkursów i głosy.',
          'Znajomi, wiadomości prywatne i grupowe. Nie są szyfrowane metodą end-to-end. Operator zagląda do nich tylko wtedy, gdy wymaga tego zgłoszenie, bezpieczeństwo lub prawo.',
          'Rozmowy z mentorem AI i Twój klucz API, zapisany w postaci zaszyfrowanej.',
          'Powiadomienia push: adres urządzenia u dostawcy przeglądarki, tylko gdy je włączysz.',
          'Moderacja: zgłoszenia, decyzje, blokady i ich powody.',
          'Formularz kontaktowy: treść sprawy oraz podane imię i adres e-mail.',
          'Dane techniczne: adres IP, rodzaj przeglądarki, czas żądania i błędy.',
        ],
      },
      {
        h: 'Po co i na jakiej podstawie',
        ul: [
          'Prowadzenie konta, galerii, społeczności, mentora i konkursów: wykonanie umowy (art. 6 ust. 1 lit. b RODO).',
          'Sprawdzenie wieku: wykonanie umowy i nasz uzasadniony interes, czyli ochrona młodszych osób (art. 6 ust. 1 lit. b i f).',
          'Obsługa zgłoszeń, odwołań, reklamacji i praw do danych: obowiązek prawny (art. 6 ust. 1 lit. c).',
          'Bezpieczeństwo, ochrona przed nadużyciami i obrona przed roszczeniami: uzasadniony interes (art. 6 ust. 1 lit. f).',
          'Powiadomienia push: Twoja zgoda (art. 6 ust. 1 lit. a). Wycofasz ją w Ustawieniach lub w przeglądarce.',
        ],
        after: 'Adres e-mail i data urodzenia są potrzebne do założenia konta. Resztę podajesz dobrowolnie.',
      },
      {
        h: 'Co widzą inni',
        ul: [
          'Zalogowane osoby widzą Twój profil, opublikowane prace, oceny i komentarze.',
          'Bez logowania widoczne są prace wybrane na wystawę, publiczne portfolio i prace konkursowe. Mogą je znaleźć wyszukiwarki.',
          'Daty urodzenia, adresu e-mail, klucza API i rozmów z mentorem nie pokazujemy innym użytkownikom.',
        ],
      },
      {
        h: 'Komu przekazujemy dane',
        ul: [
          'Supabase: baza danych i logowanie. Baza znajduje się w Irlandii.',
          'Cloudflare: połączenie ze stroną i ochrona przed atakami.',
          'Brevo: wysyłka e-maili z kodem logowania i odpowiedziami.',
          'Google lub Discord: tylko gdy logujesz się przez nie. Avatar z takiego konta może ładować się z ich serwerów.',
          'Google (Gemini) lub Groq: wiadomości i zdjęcia wysłane do mentora, tylko gdy dodasz własny klucz. Przy bezpłatnym kluczu Gemini Google może używać tych treści do ulepszania swoich usług.',
          'Dostawca Twojej przeglądarki, np. Google, Mozilla, Apple lub Microsoft: powiadomienia push, gdy je włączysz.',
          'Organy publiczne, gdy wymaga tego prawo.',
        ],
        after: 'Linki do Buy Me a Coffee, Discorda i muzeów prowadzą na strony z własnymi zasadami prywatności.',
      },
      {
        h: 'Przekazywanie poza Europę',
        p: 'Część dostawców to firmy z USA (Supabase, Cloudflare, Google, Groq, Discord). Jeżeli dane trafiają poza Europejski Obszar Gospodarczy, podstawą jest decyzja Komisji Europejskiej o odpowiednim poziomie ochrony albo standardowe klauzule umowne. O ich kopię możesz poprosić przez formularz.',
      },
      {
        h: 'Jak długo trzymamy dane',
        ul: [
          'Konto i treści: do ich usunięcia przez Ciebie albo usunięcia konta.',
          'Czat z mentorem AI: do północy. Wcześniejsze wiadomości kasujemy przy pierwszym otwarciu serwisu po północy.',
          'Data urodzenia i akceptacja regulaminu: do usunięcia konta. Gdy podana data nie spełnia wymogu wieku, nie zapisujemy jej, tylko moment odmowy.',
          'Myśli: widoczne przez 24 godziny. Ostatnia zostaje w bazie do zastąpienia nową lub usunięcia konta.',
          'Decyzje moderacji i blokady: do usunięcia konta.',
          'Sprawy z formularza: do 12 miesięcy od zamknięcia, dłużej tylko gdy trwa spór lub wymaga tego prawo.',
          'Dane techniczne: tak długo, jak to potrzebne do wykrywania awarii i nadużyć.',
        ],
        after: 'Kopie zapasowe dostawców mogą zawierać usunięte dane jeszcze przez pewien czas, aż zostaną nadpisane.',
      },
      {
        h: 'Twoje prawa',
        ul: [
          'Dostęp do danych i ich kopia. Plik z danymi pobierzesz od razu w Ustawieniach.',
          'Poprawienie danych, ograniczenie przetwarzania i przeniesienie danych.',
          'Usunięcie danych. Konto usuniesz w Ustawieniach.',
          'Sprzeciw wobec przetwarzania opartego na uzasadnionym interesie.',
          'Wycofanie zgody w każdej chwili. Nie wpływa to na wcześniejsze przetwarzanie.',
          'Skarga do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl).',
        ],
        after: 'Na prośby odpowiadamy w ciągu miesiąca.',
      },
      {
        h: 'Decyzje automatyczne',
        p: 'Automatycznie sprawdzamy tylko wiek z podanej daty urodzenia. Od tego zależy dostęp do konta i funkcji AI. Możesz poprosić, żeby sprawdził to człowiek. Oceny mentora AI nie mają wpływu na Twoje prawa. Nie tworzymy profili reklamowych.',
      },
      {
        h: 'Pliki cookie i pamięć urządzenia',
        p: 'Zapisujemy na urządzeniu tylko to, co potrzebne do działania serwisu: cookie logowania i ochrony, język, motyw i ustawienia wyglądu, stan narzędzi do rysowania oraz pliki aplikacji potrzebne do szybkiego otwierania i powiadomień. Nie używamy cookie reklamowych ani analitycznych, dlatego nie pytamy o zgodę. Możesz je usunąć w przeglądarce, ale spowoduje to wylogowanie.',
      },
      {
        h: 'Wiek',
        p: `Serwis jest dla osób od ${MIN_AGE} lat, a funkcje AI od ${AI_MIN_AGE} lat. Jeżeli wiesz o koncie młodszego dziecka, napisz do nas.`,
      },
      {
        h: 'Bezpieczeństwo i zmiany',
        p: 'Połączenie ze stroną jest szyfrowane, klucze API są zaszyfrowane w bazie, a dostęp do danych ograniczają reguły na poziomie bazy. O istotnych zmianach tej polityki informujemy w serwisie.',
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    updated: 'In force from 22 December 2026',
    intro:
      'We collect only what the service needs to work. There are no ads, no analytics and no sale of data. Below are the details required by the GDPR (Regulation (EU) 2016/679).',
    sections: [
      {
        h: 'Who is responsible for the data',
        p: `${operatorLine('en')} The operator is the controller of your personal data. For data matters, write to us on the “Contact and reports” page (/contact) and choose “My personal data”.`,
      },
      {
        h: 'What data we process',
        ul: [
          'Account: email address, name, avatar, bio, and a password if you set one. The sign-in provider stores the password as a hash, so we cannot read it.',
          'Sign-in with Google or Discord: the email address, name and avatar from that account.',
          'Date of birth, and the date and version of the terms you accepted.',
          'Your content: artwork, descriptions, ratings, comments, likes, thoughts, boards, practice journal, contest entries and votes.',
          'Friends, private messages and group messages. They are not end-to-end encrypted. The operator looks at them only when a report, security or the law requires it.',
          'Conversations with the AI mentor and your API key, stored encrypted.',
          'Push notifications: the address of your device at the browser provider, only if you turn them on.',
          'Moderation: reports, decisions, suspensions and their reasons.',
          'Contact form: the content of your case and the name and email address you give.',
          'Technical data: IP address, browser type, request time and errors.',
        ],
      },
      {
        h: 'Purposes and legal bases',
        ul: [
          'Running the account, gallery, community, mentor and contests: performance of the contract (Art. 6(1)(b) GDPR).',
          'Checking age: performance of the contract and our legitimate interest in protecting younger people (Art. 6(1)(b) and (f)).',
          'Handling reports, appeals, complaints and data rights: legal obligation (Art. 6(1)(c)).',
          'Security, abuse prevention and defence against claims: legitimate interest (Art. 6(1)(f)).',
          'Push notifications: your consent (Art. 6(1)(a)). You can withdraw it in Settings or in the browser.',
        ],
        after: 'An email address and date of birth are needed to create an account. Everything else is voluntary.',
      },
      {
        h: 'What others can see',
        ul: [
          'Signed-in people can see your profile, published work, ratings and comments.',
          'Work picked for the exhibition, public portfolios and contest entries are visible without signing in. Search engines may find them.',
          'We do not show your date of birth, email address, API key or mentor conversations to other users.',
        ],
      },
      {
        h: 'Who receives the data',
        ul: [
          'Supabase: database and sign-in. The database is located in Ireland.',
          'Cloudflare: the connection to the site and protection against attacks.',
          'Brevo: emails with sign-in codes and answers.',
          'Google or Discord: only when you sign in with them. An avatar from such an account may load from their servers.',
          'Google (Gemini) or Groq: messages and photos sent to the mentor, only if you add your own key. With a free Gemini key, Google may use this content to improve its services.',
          'The provider of your browser, e.g. Google, Mozilla, Apple or Microsoft: push notifications, if you turn them on.',
          'Public authorities, when the law requires it.',
        ],
        after: 'Links to Buy Me a Coffee, Discord and museums lead to sites with their own privacy rules.',
      },
      {
        h: 'Transfers outside Europe',
        p: 'Some providers are US companies (Supabase, Cloudflare, Google, Groq, Discord). If data leaves the European Economic Area, the basis is an adequacy decision of the European Commission or standard contractual clauses. You can ask for a copy through the form.',
      },
      {
        h: 'How long we keep the data',
        ul: [
          'Account and content: until you delete them or delete the account.',
          'AI mentor chat: until midnight. Earlier messages are deleted the first time you open the service after midnight.',
          'Date of birth and acceptance of the terms: until the account is deleted. If the date does not meet the age requirement, we do not store it, only the time of the refusal.',
          'Thoughts: visible for 24 hours. The last one stays in the database until you replace it or delete the account.',
          'Moderation decisions and suspensions: until the account is deleted.',
          'Cases from the form: up to 12 months after closing, longer only if a dispute is ongoing or the law requires it.',
          'Technical data: as long as needed to detect faults and abuse.',
        ],
        after: 'Provider backups may contain deleted data for some time until they are overwritten.',
      },
      {
        h: 'Your rights',
        ul: [
          'Access to your data and a copy of it. You can download the file at once in Settings.',
          'Correction, restriction of processing and data portability.',
          'Erasure. You can delete the account in Settings.',
          'Objection to processing based on legitimate interest.',
          'Withdrawal of consent at any time. It does not affect earlier processing.',
          'A complaint to the President of the Personal Data Protection Office in Poland (uodo.gov.pl) or the authority in your country.',
        ],
        after: 'We answer requests within one month.',
      },
      {
        h: 'Automated decisions',
        p: 'The only thing we check automatically is your age, from the date of birth you enter. Access to the account and the AI features depends on it. You can ask for a person to check it. AI mentor ratings do not affect your rights. We do not build advertising profiles.',
      },
      {
        h: 'Cookies and device storage',
        p: 'We store on your device only what the service needs: sign-in and security cookies, language, theme and display settings, the state of the drawing tools, and app files for fast opening and notifications. We do not use advertising or analytics cookies, so we do not ask for consent. You can delete them in your browser, but this will sign you out.',
      },
      {
        h: 'Age',
        p: `The service is for people aged ${MIN_AGE} and over, and the AI features for people aged ${AI_MIN_AGE} and over. If you know about an account of a younger child, write to us.`,
      },
      {
        h: 'Security and changes',
        p: 'The connection to the site is encrypted, API keys are encrypted in the database, and access to data is limited by rules in the database itself. We announce material changes to this policy in the service.',
      },
    ],
  },
};

export default function PrivacyPage() {
  return <LegalDocument content={PRIVACY} />;
}
