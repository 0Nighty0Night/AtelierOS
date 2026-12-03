'use client';

import Link from 'next/link';
import { useI18n } from '@/lib/i18n/context';
import type { Language } from '@/lib/i18n/types';

const UPDATED_PL = '15 stycznia 2026';
const UPDATED_EN = 'January 15, 2026';

const CONTACT_PRIVACY = 'privacy@atelier-os.example';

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

const PRIVACY: Record<Language, PageContent> = {
  pl: {
    title: 'Polityka prywatności',
    intro:
      'Dokument opisuje, jakie dane zbieramy, w jakim celu i jak długo je przechowujemy. Został napisany zgodnie z RODO (rozporządzenie Parlamentu Europejskiego i Rady (UE) 2016/679).',
    updated: UPDATED_PL,
    sections: [
      {
        h: '1. Administrator danych',
        p: `Administratorem Twoich danych osobowych jest twórca projektu Atelier OS („Administrator”). Kontakt w sprawach prywatności: ${CONTACT_PRIVACY}.`,
      },
      {
        h: '2. Jakie dane zbieramy',
        ul: [
          'Adres e-mail — wymagany do rejestracji i komunikacji.',
          'Hasło — przechowywane wyłącznie w postaci zaszyfrowanej przez Supabase Auth. Nie mamy dostępu do hasła w formie jawnej.',
          'Zdjęcia prac — przesyłane przez Ciebie do mentora AI, galerii i społeczności.',
          'Treść rozmów z mentorem — do utrzymania kontekstu odpowiedzi.',
          'Opcjonalny klucz API Gemini lub Groq — szyfrowany AES-256-GCM po stronie serwera; używany wyłącznie do wywołań API w Twoim imieniu.',
          'Metadane techniczne — data rejestracji, ostatnie logowanie, ustawienia motywu, status sesji mentora.',
        ],
      },
      {
        h: '3. Cel i podstawa prawna przetwarzania',
        ul: [
          'Świadczenie usługi (konto, mentor, galeria, społeczność) — art. 6 ust. 1 lit. b RODO.',
          'Bezpieczeństwo usługi i zapobieganie nadużyciom — art. 6 ust. 1 lit. f RODO (uzasadniony interes).',
          'Rozliczenia i obsługa płatności — art. 6 ust. 1 lit. b RODO (jeśli funkcja zostanie włączona).',
        ],
      },
      {
        h: '4. Odbiorcy danych',
        p: 'Dane mogą być przetwarzane przez następujących podmioty przetwarzające:',
        ul: [
          'Supabase Inc. — hosting bazy danych i uwierzytelnianie.',
          'Brevo (Sendinblue) — wysyłka maili transakcyjnych (potwierdzenie konta, reset hasła).',
          'Google LLC — API Gemini, tylko gdy podasz własny klucz.',
          'Groq Inc. — API Groq, tylko gdy wybierzesz ten silnik i podasz własny klucz.',
        ],
      },
      {
        h: '5. Przekazywanie danych poza EOG',
        p: 'Supabase i Google mogą przetwarzać dane poza EOG na podstawie standardowych klauzul umownych (SCC) zatwierdzonych przez Komisję Europejską.',
      },
      {
        h: '6. Okres przechowywania',
        ul: [
          'Konto i treści (prace, rozmowy): do momentu usunięcia konta.',
          'Myśli (thoughts): 24 godziny od publikacji.',
          'Tokeny potwierdzające / resetu hasła: 24 godziny.',
          'Logi techniczne serwera: do 30 dni.',
        ],
      },
      {
        h: '7. Twoje prawa',
        p: 'Zgodnie z RODO masz prawo do: dostępu do danych, sprostowania, usunięcia („prawo do bycia zapomnianym”), ograniczenia przetwarzania, przenoszenia danych, sprzeciwu oraz wniesienia skargi do Prezesa Urzędu Ochrony Danych Osobowych (uodo.gov.pl). Żądania można składać mailowo.',
      },
      {
        h: '8. Pliki cookies',
        p: 'Używamy wyłącznie niezbędnych plików cookies sesyjnych (Supabase Auth) — do utrzymania zalogowania. Nie stosujemy cookies marketingowych ani analitycznych.',
      },
      {
        h: '9. Bezpieczeństwo',
        ul: [
          'Hasła: bcrypt (Supabase Auth).',
          'Klucze API: AES-256-GCM, klucz główny poza repozytorium.',
          'Połączenia: HTTPS wymuszony w produkcji.',
          'Kopie zapasowe: dostawca bazy (Supabase) tworzy automatyczne snapshoty.',
        ],
      },
      {
        h: '10. Zmiany polityki',
        p: 'O istotnych zmianach informujemy e-mailem lub komunikatem w aplikacji.',
      },
    ],
  },
  en: {
    title: 'Privacy Policy',
    intro:
      'This document explains what data we collect, for what purpose, and for how long we retain it. It was written in line with the GDPR (Regulation (EU) 2016/679).',
    updated: UPDATED_EN,
    sections: [
      {
        h: '1. Data controller',
        p: `The controller of your personal data is the creator of the Atelier OS project (“Controller”). Privacy contact: ${CONTACT_PRIVACY}.`,
      },
      {
        h: '2. What data we collect',
        ul: [
          'Email address — required for registration and communication.',
          'Password — stored only in hashed form by Supabase Auth. We never see it in plaintext.',
          'Artwork photos — uploaded by you to the AI mentor, gallery, and community.',
          'Mentor chat history — for context and continuity.',
          'Optional Gemini or Groq API key — encrypted with AES-256-GCM server-side; used only for API calls on your behalf.',
          'Technical metadata — registration date, last login, theme settings, mentor session status.',
        ],
      },
      {
        h: '3. Purpose and legal basis',
        ul: [
          'Service delivery (account, mentor, gallery, community) — Art. 6(1)(b) GDPR.',
          'Service security and abuse prevention — Art. 6(1)(f) GDPR (legitimate interest).',
          'Billing and payments — Art. 6(1)(b) GDPR (if enabled in the future).',
        ],
      },
      {
        h: '4. Data recipients',
        p: 'Your data may be processed by the following processors:',
        ul: [
          'Supabase Inc. — database hosting and authentication.',
          'Brevo (Sendinblue) — transactional email (account confirmation, password reset).',
          'Google LLC — Gemini API, only if you provide your own key.',
          'Groq Inc. — Groq API, only if you choose that engine and provide your own key.',
        ],
      },
      {
        h: '5. Transfers outside the EEA',
        p: 'Supabase and Google may process data outside the EEA under the Standard Contractual Clauses (SCC) approved by the European Commission.',
      },
      {
        h: '6. Retention',
        ul: [
          'Account and content (artwork, chats): until account deletion.',
          'Thoughts: 24 hours after publishing.',
          'Confirmation / password reset tokens: 24 hours.',
          'Server technical logs: up to 30 days.',
        ],
      },
      {
        h: '7. Your rights',
        p: 'Under the GDPR you have the right to: access, rectification, erasure (“right to be forgotten”), restriction of processing, data portability, objection, and to lodge a complaint with your supervisory authority. Requests can be sent by email.',
      },
      {
        h: '8. Cookies',
        p: 'We only use essential session cookies (Supabase Auth) to keep you signed in. No marketing or analytics cookies.',
      },
      {
        h: '9. Security',
        ul: [
          'Passwords: bcrypt (Supabase Auth).',
          'API keys: AES-256-GCM, master key kept outside the repository.',
          'Connections: HTTPS enforced in production.',
          'Backups: Supabase takes automatic snapshots.',
        ],
      },
      {
        h: '10. Changes to this policy',
        p: 'Material changes will be communicated by email or in-app notice.',
      },
    ],
  },
};

export default function PrivacyPage() {
  const { t, language } = useI18n();
  const content = PRIVACY[language];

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
