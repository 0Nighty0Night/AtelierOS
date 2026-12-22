'use client';

import { LegalDocument, type LegalContent } from '@/components/legal/document';
import { AI_MIN_AGE, MIN_AGE } from '@/lib/declaration';
import type { Language } from '@/lib/i18n/types';
import { operatorLine } from '@/lib/legal';

/*
 * A material change here needs a new TERMS_VERSION in src/lib/declaration.ts:
 * every account is then asked to accept the terms again.
 */
const TERMS: Record<Language, LegalContent> = {
  pl: {
    title: 'Regulamin',
    updated: 'Obowiązuje od 22 grudnia 2026',
    intro:
      'AtelierOS to bezpłatny serwis dla osób, które uczą się rysować. Ten regulamin mówi, co możesz tu robić, czego robić nie wolno i jak się z nami kontaktować.',
    sections: [
      {
        h: 'Kto prowadzi serwis',
        p: `${operatorLine('pl')} Kontakt: formularz na stronie „Kontakt i zgłoszenia” (/contact). To także punkt kontaktowy dla użytkowników i organów w rozumieniu art. 11 i 12 rozporządzenia UE 2022/2065 (akt o usługach cyfrowych, DSA). Możesz pisać po polsku lub po angielsku.`,
      },
      {
        h: 'Co oferujemy',
        ul: [
          'Konto z galerią prac, dziennikiem ćwiczeń, statystykami i narzędziami do nauki rysunku.',
          'Atelier Community: publikowanie prac, oceny, komentarze, znajomi, wiadomości prywatne i grupy.',
          `Atelier Mentor: rozmowa ze sztuczną inteligencją o Twoich pracach, od ${AI_MIN_AGE} lat.`,
          'Konkursy i wystawy prac wybranych przez redakcję.',
        ],
        after: 'Serwis jest bezpłatny. Dostawca klucza AI (Google lub Groq) może pobierać opłaty według własnego cennika.',
      },
      {
        h: 'Czego potrzebujesz',
        p: 'Wystarczy urządzenie z internetem, aktualna przeglądarka z włączonym JavaScriptem i niezbędnymi plikami cookie oraz adres e-mail. Internet niesie zwykłe ryzyka, na przykład wyłudzanie danych lub szkodliwe oprogramowanie. Nie podawaj nikomu kodu logowania, chroń skrzynkę e-mail i aktualizuj przeglądarkę.',
      },
      {
        h: 'Konto i wiek',
        ul: [
          `Konto może założyć osoba, która ma co najmniej ${MIN_AGE} lat. Przy zakładaniu konta podajesz prawdziwą datę urodzenia.`,
          `Funkcje AI są dostępne od ${AI_MIN_AGE} lat, bo wymagają tego dostawcy modeli.`,
          'Umowę zawierasz bezpłatnie, na czas nieokreślony, gdy podasz datę urodzenia i zaakceptujesz regulamin.',
          'Konto jest osobiste. Odpowiadasz za to, co na nim robisz, i za bezpieczeństwo swojej skrzynki e-mail.',
          'Jeżeli dowiemy się, że konto należy do osoby poniżej wymaganego wieku, zablokujemy je.',
        ],
      },
      {
        h: 'Twoje prace i prawa autorskie',
        ul: [
          'Prawa do Twoich prac pozostają przy Tobie.',
          'Dajesz nam bezpłatną, niewyłączną licencję bez ograniczeń terytorialnych na zapisanie, zmniejszenie i wyświetlenie pracy w serwisie. Dotyczy tylko miejsc, w których ją publikujesz, i trwa do chwili jej usunięcia.',
          'Praca opublikowana w społeczności może zostać wybrana na publiczną wystawę AtelierOS, widoczną także bez logowania, z Twoją nazwą. W każdej chwili możesz usunąć post albo poprosić o zdjęcie go z wystawy.',
          'Nie używamy Twoich prac do trenowania modeli AI.',
          'Publikuj tylko prace, do których masz prawa. Przy studium cudzej pracy podaj autora, a przy pracy z pomocą AI napisz o tym.',
        ],
      },
      {
        h: 'Czego nie wolno',
        ul: [
          'Publikować treści nielegalnych, w tym seksualizujących dzieci, nawołujących do przemocy lub nienawiści, naruszających cudze prawa autorskie, wizerunek albo prywatność.',
          'Publikować pornografii i drastycznej przemocy. Studium aktu jest dozwolone, jeżeli ma charakter artystyczny i przedstawia osobę dorosłą.',
          'Nękać, grozić, podszywać się pod innych, wysyłać spamu i oszukiwać.',
          'Manipulować ocenami i głosami, na przykład przez dodatkowe konta.',
          'Omijać zabezpieczeń, masowo pobierać danych i przeciążać serwisu.',
        ],
      },
      {
        h: 'Zgłaszanie treści',
        p: 'Nielegalną treść może zgłosić każdy, także bez konta, przez stronę „Kontakt i zgłoszenia”. Podaj adres treści i powód. Potwierdzimy odbiór, jeżeli zostawisz adres e-mail, i odpiszemy, co postanowiliśmy. Zgłoszenia czyta człowiek. Bez zbędnej zwłoki zawiadamiamy organy ścigania, gdy podejrzewamy przestępstwo zagrażające życiu lub bezpieczeństwu człowieka.',
      },
      {
        h: 'Moderacja',
        p: 'Nie sprawdzamy treści przed publikacją i nie używamy do moderacji automatów. Gdy treść łamie prawo lub regulamin, człowiek może:',
        ul: [
          'usunąć post lub komentarz,',
          'zdyskwalifikować pracę w konkursie,',
          'zablokować konto przy poważnych albo powtarzanych naruszeniach.',
        ],
        after: 'Bierzemy pod uwagę wagę naruszenia, jego skutki, okoliczności oraz wolność wypowiedzi i twórczości. O decyzji i jej powodach informujemy w serwisie lub e-mailem. Osoba, która często wysyła oczywiście bezpodstawne zgłoszenia, może stracić możliwość ich składania.',
      },
      {
        h: 'Odwołanie od decyzji',
        p: 'Możesz się bezpłatnie odwołać przez stronę „Kontakt i zgłoszenia”, także z zablokowanego konta. Napisz, dlaczego decyzja jest błędna. Rozpatrzy to człowiek, a odpowiedź wyślemy w ciągu 14 dni. Niezależnie od odwołania możesz pójść do sądu.',
      },
      {
        h: 'Mentor AI',
        ul: [
          'Rozmawiasz ze sztuczną inteligencją, nie z człowiekiem. Odpowiedzi i oceny tworzy model Google Gemini lub Groq, automatycznie.',
          'AI może się mylić. Ocena jest wskazówką do nauki, a nie opinią o wartości pracy ani poradą zawodową.',
          'Używasz własnego klucza API i akceptujesz warunki jego dostawcy.',
          'Nie wysyłaj danych wrażliwych ani zdjęć innych osób bez ich zgody.',
        ],
      },
      {
        h: 'Konkursy',
        ul: [
          'Organizatorem konkursów jest operator serwisu, chyba że strona konkursu mówi inaczej.',
          'Temat, terminy, sposób oceny i nagrody są na stronie konkursu. Razem z tym regulaminem tworzą zasady konkursu.',
          'Zgłaszasz własną pracę. Zostaje ona pokazana na publicznej stronie konkursu.',
          'Wynik zależy od ocen lub decyzji jury opisanych na stronie konkursu, a nie od losowania.',
          'Osoba niepełnoletnia odbiera nagrodę za zgodą rodzica lub opiekuna. Podatek od nagrody rozlicza się według obowiązujących przepisów.',
          'Reklamację dotyczącą konkursu składasz tak samo jak każdą inną.',
        ],
      },
      {
        h: 'Reklamacje',
        p: 'Jeżeli coś nie działa albo działa niezgodnie z regulaminem, napisz przez stronę „Kontakt i zgłoszenia”. Opisz problem i podaj adres e-mail. Odpowiemy w ciągu 14 dni od otrzymania reklamacji.',
      },
      {
        h: 'Działanie serwisu i odpowiedzialność',
        p: 'Serwis może mieć przerwy, na przykład na aktualizacje. Trzymaj kopie ważnych prac także u siebie. Odpowiadamy na zasadach określonych w przepisach. Nic w tym regulaminie nie ogranicza praw konsumenta, w tym prawa do usługi zgodnej z umową.',
      },
      {
        h: 'Rezygnacja i usunięcie konta',
        ul: [
          'W każdej chwili możesz usunąć konto w Ustawieniach, bez podania powodu. To kończy umowę i usuwa Twoje treści z serwisu.',
          'W ciągu 14 dni od założenia konta możesz też odstąpić od umowy, pisząc do nas.',
          'Przed usunięciem możesz pobrać swoje dane w Ustawieniach.',
          'Możemy zakończyć umowę z ważnego powodu: przy poważnym naruszeniu regulaminu albo zamknięciu serwisu. O zamknięciu uprzedzimy co najmniej 14 dni wcześniej.',
        ],
      },
      {
        h: 'Zmiany regulaminu',
        p: 'Regulamin możemy zmienić z ważnego powodu, na przykład gdy zmienia się prawo, funkcje lub bezpieczeństwo serwisu. O istotnej zmianie informujemy w serwisie i prosimy o ponowną akceptację. Jeżeli nie chcesz zaakceptować zmian, możesz pobrać dane i usunąć konto.',
      },
      {
        h: 'Prawo i spory',
        p: 'Stosujemy prawo polskie. Jeżeli mieszkasz w innym kraju UE, zachowujesz ochronę, którą dają Ci tamtejsze przepisy bezwzględnie obowiązujące. Spory rozstrzyga sąd właściwy według przepisów. Bezpłatną pomoc konsumencką dają miejscy i powiatowi rzecznicy konsumentów oraz Inspekcja Handlowa, a informacje znajdziesz na uokik.gov.pl.',
      },
    ],
  },
  en: {
    title: 'Terms of Service',
    updated: 'In force from 22 December 2026',
    intro:
      'AtelierOS is a free service for people who are learning to draw. These terms say what you can do here, what is not allowed and how to contact us.',
    sections: [
      {
        h: 'Who runs the service',
        p: `${operatorLine('en')} Contact: the form on the “Contact and reports” page (/contact). It is also the point of contact for users and authorities under Articles 11 and 12 of Regulation (EU) 2022/2065 (the Digital Services Act, DSA). You can write in Polish or English.`,
      },
      {
        h: 'What we offer',
        ul: [
          'An account with an artwork gallery, a practice journal, statistics and drawing study tools.',
          'Atelier Community: publishing work, ratings, comments, friends, private messages and groups.',
          `Atelier Mentor: a conversation with AI about your work, from the age of ${AI_MIN_AGE}.`,
          'Contests and exhibitions of work picked by the editors.',
        ],
        after: 'The service is free. The provider of your AI key (Google or Groq) may charge you under its own price list.',
      },
      {
        h: 'What you need',
        p: 'A device with internet access, an up-to-date browser with JavaScript and necessary cookies enabled, and an email address. The internet carries ordinary risks, such as phishing or malware. Do not share your sign-in code, protect your mailbox and keep your browser up to date.',
      },
      {
        h: 'Account and age',
        ul: [
          `You can create an account if you are at least ${MIN_AGE} years old. You enter your real date of birth when you create it.`,
          `AI features are available from the age of ${AI_MIN_AGE}, because the model providers require it.`,
          'You enter into the contract free of charge and for an indefinite time when you enter your date of birth and accept these terms.',
          'The account is personal. You are responsible for what you do with it and for the security of your mailbox.',
          'If we learn that an account belongs to someone below the required age, we will block it.',
        ],
      },
      {
        h: 'Your work and copyright',
        ul: [
          'You keep the rights to your work.',
          'You give us a free, non-exclusive, worldwide licence to store, resize and display the work in the service. It covers only the places where you publish it and lasts until you remove it.',
          'Work published in the community may be picked for the public AtelierOS exhibition, visible without signing in, with your name. You can delete the post or ask us to take it off the exhibition at any time.',
          'We do not use your work to train AI models.',
          'Publish only work you have the rights to. Name the author when you study someone else’s work, and say so when you used AI.',
        ],
      },
      {
        h: 'What is not allowed',
        ul: [
          'Illegal content, including content that sexualises children, incites violence or hatred, or infringes someone’s copyright, image or privacy.',
          'Pornography and graphic violence. Nude studies are allowed if they are artistic and show an adult.',
          'Harassment, threats, impersonation, spam and fraud.',
          'Manipulating ratings and votes, for example with extra accounts.',
          'Bypassing security, mass data collection and overloading the service.',
        ],
      },
      {
        h: 'Reporting content',
        p: 'Anyone can report illegal content on the “Contact and reports” page, also without an account. Give the address of the content and the reason. We confirm receipt if you leave an email address, and tell you what we decided. A person reads the reports. We notify law enforcement without undue delay when we suspect a crime that threatens someone’s life or safety.',
      },
      {
        h: 'Moderation',
        p: 'We do not check content before it is published and do not use automated moderation. When content breaks the law or these terms, a person may:',
        ul: [
          'remove a post or a comment,',
          'disqualify a contest entry,',
          'suspend an account for serious or repeated breaches.',
        ],
        after: 'We consider how serious the breach is, its effects, the circumstances, and freedom of expression and of the arts. We give the decision and its reasons in the service or by email. A person who often sends clearly unfounded reports may lose the ability to submit them.',
      },
      {
        h: 'Appeals',
        p: 'You can appeal free of charge on the “Contact and reports” page, also from a suspended account. Tell us why the decision is wrong. A person will review it and we will answer within 14 days. You can go to court whether or not you appeal.',
      },
      {
        h: 'AI Mentor',
        ul: [
          'You are talking to AI, not a person. A Google Gemini or Groq model creates the answers and ratings automatically.',
          'AI can be wrong. A rating is a study hint, not an opinion on the value of your work or professional advice.',
          'You use your own API key and accept the terms of its provider.',
          'Do not send sensitive data, or photos of other people without their consent.',
        ],
      },
      {
        h: 'Contests',
        ul: [
          'The organiser is the operator of the service, unless the contest page says otherwise.',
          'The theme, dates, judging method and prizes are on the contest page. Together with these terms they form the contest rules.',
          'You enter your own work. It is shown on the public contest page.',
          'The result depends on ratings or a jury decision described on the contest page, not on chance.',
          'A minor receives a prize with the consent of a parent or guardian. Tax on a prize is settled under the applicable law.',
          'You make a complaint about a contest in the same way as any other.',
        ],
      },
      {
        h: 'Complaints',
        p: 'If something does not work or does not match these terms, write to us on the “Contact and reports” page. Describe the problem and leave an email address. We will answer within 14 days of receiving the complaint.',
      },
      {
        h: 'Availability and liability',
        p: 'The service may have breaks, for example for updates. Keep your own copies of important work. We are liable under the rules set by law. Nothing in these terms limits consumer rights, including the right to a service that conforms to the contract.',
      },
      {
        h: 'Leaving and deleting your account',
        ul: [
          'You can delete your account in Settings at any time without giving a reason. This ends the contract and removes your content from the service.',
          'You can also withdraw from the contract within 14 days of creating the account by writing to us.',
          'Before deleting the account you can download your data in Settings.',
          'We may end the contract for an important reason: a serious breach of these terms or closure of the service. We will announce a closure at least 14 days in advance.',
        ],
      },
      {
        h: 'Changes to these terms',
        p: 'We may change these terms for an important reason, for example a change in the law, the features or the security of the service. We announce a material change in the service and ask you to accept the terms again. If you do not want to accept the changes, you can download your data and delete your account.',
      },
      {
        h: 'Law and disputes',
        p: 'Polish law applies. If you live in another EU country, you keep the protection of its mandatory rules. Disputes are decided by the court that has jurisdiction under the law. In Poland, municipal and district consumer ombudsmen and the Trade Inspection give free help; see uokik.gov.pl.',
      },
    ],
  },
};

export default function TermsPage() {
  return <LegalDocument content={TERMS} />;
}
