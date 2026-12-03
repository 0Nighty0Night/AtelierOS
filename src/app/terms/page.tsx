'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import type { Language } from '@/lib/i18n/types';

const UPDATED_PL = '15 stycznia 2026';
const UPDATED_EN = 'January 15, 2026';

const CONTACT_LEGAL = 'legal@atelier-os.example';

interface Section {
  h: string;
  p?: string;
  ul?: string[];
}

interface PageContent {
  title: string;
  intro: string;
  updated: string;
  sections: Section[];
}

const TERMS: Record<Language, PageContent> = {
  pl: {
    title: 'Regulamin',
    intro:
      'Atelier OS to osobisty, niekomercyjny projekt edukacyjny służący rozwojowi rysunku. Korzystanie z Usługi oznacza akceptację niniejszego Regulaminu.',
    updated: UPDATED_PL,
    sections: [
      {
        h: '1. Postanowienia ogólne',
        p: 'Regulamin określa zasady korzystania z aplikacji Atelier OS. Korzystając z Usługi, akceptujesz Regulamin oraz Politykę prywatności.',
      },
      {
        h: '2. Definicje',
        ul: [
          'Usługa — aplikacja internetowa Atelier OS.',
          'Użytkownik — osoba fizyczna z aktywnym kontem.',
          'Treści — prace, komentarze, wiadomości i inne materiały dodawane przez Użytkownika.',
        ],
      },
      {
        h: '3. Konto i rejestracja',
        ul: [
          'Wymagany wiek: ukończone 16 lat. Osoby młodsze potrzebują zgody opiekuna prawnego.',
          'Jedno konto = jedna osoba. Nie udostępniaj hasła.',
          'Podajesz prawdziwy adres e-mail. Potwierdzenie konta odbywa się linkiem mailowym.',
        ],
      },
      {
        h: '4. Zasady korzystania',
        p: 'Zabronione jest:',
        ul: [
          'Publikowanie treści nielegalnych, obraźliwych, z zakresu mowy nienawiści.',
          'Spam, masowe zakładanie kont, scraping, boty.',
          'Próby obejścia zabezpieczeń i reverse-engineering kodu.',
          'Naruszanie praw autorskich innych osób.',
        ],
      },
      {
        h: '5. Treści Użytkownika',
        ul: [
          'Zachowujesz pełnię praw autorskich do swoich prac.',
          'Udzielasz Administratorowi niewyłącznej, nieodpłatnej licencji na przechowywanie, wyświetlanie i przetwarzanie Twoich Treści w zakresie niezbędnym do działania Usługi (w tym wysyłki do API mentora AI, gdy o to poprosisz).',
          'Publikując w Społeczności, udzielasz innym Użytkownikom licencji na oglądanie i komentowanie.',
        ],
      },
      {
        h: '6. Własność intelektualna',
        p: 'Kod, design i znaki towarowe Atelier OS należą do Administratora. Kopiowanie bez zgody jest zabronione.',
      },
      {
        h: '7. Odpowiedzialność',
        ul: [
          'Usługa świadczona jest „tak jak jest”. Nie gwarantujemy nieprzerwanego działania ani bezbłędności.',
          'Administrator nie odpowiada za utratę danych, błędy modeli AI, przerwy w działaniu ani za treści publikowane przez innych Użytkowników.',
        ],
      },
      {
        h: '8. Klucz API',
        ul: [
          'Podajesz klucz Gemini lub Groq na własną odpowiedzialność.',
          'Odpowiadasz za własne limity, koszty i zgodność z regulaminem dostawcy.',
          'Możesz usunąć klucz w każdej chwili w Ustawieniach.',
          'Klucz jest szyfrowany AES-256-GCM po stronie serwera; nie mamy do niego dostępu w formie jawnej.',
        ],
      },
      {
        h: '9. Rozwiązanie umowy',
        ul: [
          'Możesz usunąć konto w każdej chwili w Ustawieniach.',
          'Administrator może zablokować konto naruszające Regulamin, z informacją mailową.',
        ],
      },
      {
        h: '10. Zmiany Regulaminu',
        p: 'O istotnych zmianach informujemy e-mailem. Dalsze korzystanie z Usługi po zmianie oznacza akceptację nowej wersji.',
      },
      {
        h: '11. Prawo właściwe',
        p: 'Regulamin podlega prawu polskiemu. Spory rozstrzygają sądy właściwe dla siedziby Administratora, z zachowaniem praw konsumentów wynikających z bezwzględnie obowiązujących przepisów.',
      },
      {
        h: '12. Kontakt',
        p: `Kontakt w sprawach Regulaminu: ${CONTACT_LEGAL}.`,
      },
    ],
  },
  en: {
    title: 'Terms of Service',
    intro:
      'Atelier OS is a personal, non-commercial educational project for artistic development. Using the Service means you accept these Terms.',
    updated: UPDATED_EN,
    sections: [
      {
        h: '1. General provisions',
        p: 'These Terms define the rules for using the Atelier OS application. By using the Service, you accept these Terms and the Privacy Policy.',
      },
      {
        h: '2. Definitions',
        ul: [
          'Service — the Atelier OS web application.',
          'User — a natural person with an active account.',
          'Content — artwork, comments, messages and other materials added by the User.',
        ],
      },
      {
        h: '3. Account and registration',
        ul: [
          'Minimum age: 16. Younger users require legal guardian consent.',
          'One account per person. Do not share your password.',
          'Provide a real email address. Account confirmation happens via a link sent by email.',
        ],
      },
      {
        h: '4. Acceptable use',
        p: 'The following are prohibited:',
        ul: [
          'Publishing illegal, offensive or hateful content.',
          'Spam, mass account creation, scraping, bots.',
          'Attempting to bypass security or reverse-engineer the code.',
          'Infringing on the copyright of others.',
        ],
      },
      {
        h: '5. User content',
        ul: [
          'You retain full copyright in your artwork.',
          'You grant the Controller a non-exclusive, royalty-free license to store, display and process your Content as necessary to operate the Service (including sending to the AI mentor API when requested).',
          'Publishing in Community grants other Users the right to view and comment.',
        ],
      },
      {
        h: '6. Intellectual property',
        p: 'The Atelier OS code, design and trademarks belong to the Controller. Copying without permission is forbidden.',
      },
      {
        h: '7. Liability',
        ul: [
          'The Service is provided “as is”. We do not guarantee uninterrupted or error-free operation.',
          'The Controller is not liable for data loss, AI model errors, downtime, or content posted by other Users.',
        ],
      },
      {
        h: '8. API key',
        ul: [
          'You provide a Gemini or Groq API key at your own risk.',
          'You are responsible for your own limits, costs and compliance with the provider’s terms.',
          'You may remove the key at any time in Settings.',
          'The key is encrypted with AES-256-GCM server-side; we have no access to it in plaintext.',
        ],
      },
      {
        h: '9. Termination',
        ul: [
          'You may delete your account at any time in Settings.',
          'The Controller may suspend accounts violating these Terms, with an email notice.',
        ],
      },
      {
        h: '10. Changes to the Terms',
        p: 'Material changes will be communicated by email. Continued use of the Service after the change means acceptance of the new version.',
      },
      {
        h: '11. Governing law',
        p: 'These Terms are governed by Polish law. Disputes are resolved by the courts competent for the Controller’s seat, subject to consumer rights under mandatory provisions.',
      },
      {
        h: '12. Contact',
        p: `Contact for legal matters: ${CONTACT_LEGAL}.`,
      },
    ],
  },
};

export default function TermsPage() {
  const { t, language } = useI18n();
  const content = TERMS[language];

  return (
    <article className="mx-auto max-w-3xl space-y-6 py-12">
      <Link
        href="/login"
        className="inline-block text-sm text-primary underline underline-offset-2"
      >
        ← {t('legal.backToApp')}
      </Link>

      <header className="space-y-2">
        <h1 className="font-serif text-4xl font-medium tracking-tight text-ink">
          {content.title}
        </h1>
        <p className="text-xs uppercase tracking-[0.2em] text-ink-muted">
          {content.updated}
        </p>
      </header>

      <p className="text-sm leading-relaxed text-ink-muted">{content.intro}</p>

      <div className="space-y-4 text-sm leading-relaxed text-ink-muted">
        {content.sections.map((section, i) => (
          <section key={i} className="space-y-2">
            <h2 className="font-serif text-lg font-medium text-ink">
              {section.h}
            </h2>
            {section.p && <p>{section.p}</p>}
            {section.ul && (
              <ul className="list-disc space-y-1 pl-5">
                {section.ul.map((item, j) => (
                  <li key={j}>{item}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
