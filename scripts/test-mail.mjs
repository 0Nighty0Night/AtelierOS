#!/usr/bin/env bun
/**
 * Smoke test wysyłki maili — sprawdza SMTP bez uruchamiania aplikacji.
 *
 * Użycie:
 *   bun scripts/test-mail.mjs twoj@email.pl        # lokalnie (Bun sam wczytuje .env.local)
 *   node --env-file=.env.local scripts/test-mail.mjs twoj@email.pl   # przez Node
 *
 * Na produkcji uruchom na serwerze, w tym samym środowisku co aplikacja:
 *   bun scripts/test-mail.mjs twoj@email.pl
 *
 * Skrypt celowo NIE importuje src/lib/mail.ts — kopiuje tę samą konfigurację,
 * żeby działał w gołym Node/Bun, bez aliasów TS i zależności Next.
 */

import nodemailer from 'nodemailer';

const to = process.argv[2];
if (!to) {
  console.error('Użycie: bun scripts/test-mail.mjs <adres-odbiorcy>');
  process.exit(1);
}

// Identyczna logika co src/lib/mail.ts — w tym samym miejscu co reszta kodu.
const port = Number(process.env.SMTP_PORT) || 1025;
const host = process.env.SMTP_HOST ?? '127.0.0.1';
const user = process.env.SMTP_USER;
const pass = process.env.SMTP_PASS;
const from = process.env.MAIL_FROM ?? 'Atelier OS <no-reply@atelier.local>';

console.log('--- Konfiguracja SMTP ---');
console.log(`host     : ${host}`);
console.log(`port     : ${port} (secure/TLS: ${port === 465 ? 'tak' : 'nie, STARTTLS'})`);
console.log(`auth     : ${user ? `tak (user=${user})` : 'nie (brak SMTP_USER)'}`);
console.log(`pass     : ${pass ? `ustawiony (${pass.length} znaków)` : 'BRAK'}`);
console.log(`from     : ${from}`);
console.log(`odbiorca : ${to}`);
console.log('-------------------------');

if (host === '127.0.0.1' && process.env.NODE_ENV === 'production') {
  console.warn(
    '\nUWAGA: SMTP_HOST wskazuje 127.0.0.1 (domyślna wartość = Mailpit).\n' +
      'Na serwerze produkcyjnym oznacza to, że maile NIE wyjdą.\n'
  );
}
if (from.includes('@atelier.local')) {
  console.warn(
    '\nUWAGA: MAIL_FROM to domyślny adres .local. Provider SMTP odrzuci\n' +
      'taki nadawca. Ustaw adres na zweryfikowanej domenie.\n'
  );
}

const transport = nodemailer.createTransport({
  host,
  port,
  secure: port === 465,
  auth: user ? { user, pass } : undefined,
  connectionTimeout: 10_000,
  greetingTimeout: 10_000,
  socketTimeout: 15_000,
});

try {
  // verify() robi samo połączenie + AUTH, bez wysyłki — szybko pokazuje
  // czy problemem jest sieć/poświadczenia, a nie treść maila.
  await transport.verify();
  console.log('✓ Połączenie i uwierzytelnienie OK');

  const info = await transport.sendMail({
    from,
    to,
    subject: 'Test wysyłki — Atelier OS',
    text:
      'To jest test wysyłki z Atelier OS.\n\n' +
      'Jeśli to czytasz, konfiguracja SMTP działa poprawnie.\n' +
      `Wysłano: ${new Date().toISOString()}`,
  });

  console.log('✓ Mail wysłany');
  console.log(`  messageId: ${info.messageId}`);
  console.log(`  response : ${info.response}`);
  console.log('\nSprawdź skrzynkę (także SPAM) odbiorcy.');
} catch (err) {
  console.error('✗ BŁĄD WYSYŁKI');
  console.error(`  code       : ${err.code ?? '(brak)'}`);
  console.error(`  command    : ${err.command ?? '(brak)'}`);
  console.error(`  responseCode: ${err.responseCode ?? '(brak)'}`);
  console.error(`  message    : ${err.message}`);

  console.error('\nMożliwe przyczyny:');
  if (err.code === 'ECONNREFUSED') {
    console.error(
      '  ECONNREFUSED — nic nie nasłuchuje na tym hoście/porcie.\n' +
        '  Lokalnie: czy Mailpit działa? (docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit)\n' +
        '  Produkcja: SMTP_HOST nie jest ustawiony, kod wpadł w domyślne 127.0.0.1.'
    );
  } else if (err.code === 'ETIMEDOUT' || err.code === 'ESOCKET') {
    console.error(
      '  Timeout — firewall blokuje port wychodzący (częste u VPS: 465/587 zamknięte).\n' +
        '  Sprawdź: ufw status / iptables -L OUTPUT oraz politykę providera chmury.'
    );
  } else if (err.responseCode === 535 || err.responseCode === 534) {
    console.error(
      '  Błąd uwierzytelnienia — złe SMTP_USER / SMTP_PASS.\n' +
        '  Resend: SMTP_USER to dosłownie "resend", SMTP_PASS to klucz re_... (nie hasło panelu).'
    );
  } else if (err.responseCode === 550 || err.responseCode === 553) {
    console.error(
      '  Nadawca odrzucony — MAIL_FROM nie należy do domeny zweryfikowanej u providera.\n' +
        '  Resend: dodaj domenę w panelu, zweryfikuj DKIM/SPF, potem ustaw MAIL_FROM na tej domenie.'
    );
  } else if (err.responseCode === 403) {
    console.error(
      '  Provider odrzucił żądanie — typowo niewerifikowana domena nadawcy albo klucz z ograniczonymi uprawnieniami.'
    );
  } else if (/\bENOTFOUND\b/.test(err.code ?? '')) {
    console.error('  ENOTFOUND — literówka w SMTP_HOST.');
  }

  process.exit(1);
}
