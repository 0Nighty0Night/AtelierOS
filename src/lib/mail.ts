import path from 'node:path';
import nodemailer from 'nodemailer';
import type { Language } from '@/lib/i18n/types';

/**
 * Transport SMTP.
 *
 * Domyślnie celuje w Mailpit (127.0.0.1:1025) — wyłącznie dev.
 *
 * Produkcja: Brevo (https://brevo.com).
 *   SMTP_HOST = smtp-relay.brevo.com
 *   SMTP_PORT = 587            — STARTTLS (najczęstszy wybór)
 *               465            — SSL od pierwszej ramki
 *               2525           — alternatywny port Brevo, gdy blokują 587
 *   SMTP_USER = <login SMTP z panelu Brevo>     // nie e-mail, osobny login
 *   SMTP_PASS = <klucz SMTP z panelu Brevo>     // osobny klucz, nie hasło
 *   MAIL_FROM = "Atelier OS <no-reply@twoja-domena.pl>"
 *     // Domena musi być zweryfikowana u Brevo (SPF + DKIM w DNS).
 *     // Sam adres nadawcy musi być dodany jako „verified sender” albo
 *     // należeć do zweryfikowanej domeny. Domyślny `no-reply@atelier.local`
 *     // zostanie odrzucony przez Brevo (5xx / sender not verified).
 *
 * `secure: port === 465` — 587 i 2525 używają STARTTLS (nodemailer negocjuje
 * go sam przy `secure: false`), 465 wymaga TLS od razu od pierwszej ramki.
 */
const port = Number(process.env.SMTP_PORT ?? 1025);

const transport = nodemailer.createTransport({
  host: process.env.SMTP_HOST ?? '127.0.0.1',
  port,
  secure: port === 465,
  auth: process.env.SMTP_USER
    ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
    : undefined,
});

export const MAIL_FROM =
  process.env.MAIL_FROM ?? 'Atelier OS <no-reply@atelier.local>';

interface EmailLayout {
  title: string;
  lead: string;
  footnote: string;
  /** Ukryty podgląd w skrzynce (preheader). */
  preheader: string;
  language?: Language;
  /** One-time code shown in large type. */
  code?: string;
  /** Button plus the same address as plain text below. */
  action?: { label: string; url: string };
}

/** Grafika nagłówka idzie jako załącznik CID — działa bez publicznego URL-a i bez „pokaż obrazy”. */
const BANNER_CID = 'atelier-banner@atelieros';
const bannerAttachment = {
  filename: 'atelier.png',
  path: path.join(process.cwd(), 'public', 'mail', 'banner.png'),
  cid: BANNER_CID,
};

const SERIF = "Georgia,'Times New Roman',serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

function renderLayout({
  title,
  lead,
  footnote,
  preheader,
  language = 'en',
  code,
  action,
}: EmailLayout): string {
  const codeBlock = code
    ? `<p style="margin:0 0 32px;font-family:${MONO};font-size:38px;line-height:1.2;letter-spacing:0.22em;color:#2a211a;">${code}</p>`
    : '';
  // Przycisk „kuloodporny”: tabela + bgcolor działa także w Outlooku.
  const button = action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 32px;"><tr>
              <td bgcolor="#7d5a34" style="border-radius:999px;background:#7d5a34;">
                <a href="${action.url}" style="display:inline-block;padding:15px 34px;font-family:${SERIF};font-size:16px;letter-spacing:0.03em;color:#fbf8f1;text-decoration:none;border-radius:999px;border-bottom:3px solid #b2603e;">${action.label}&nbsp;&nbsp;→</a>
              </td>
            </tr></table>`
    : '';
  const plainLink = action
    ? `<p style="margin:0 0 6px;font-family:${SERIF};font-size:13px;line-height:1.6;color:#8a7a64;">If the button does not work, paste this address into your browser:</p>
            <p style="margin:0 0 18px;font-family:${MONO};font-size:11px;line-height:1.6;word-break:break-all;"><a href="${action.url}" style="color:#7d5a34;">${action.url}</a></p>`
    : '';
  return `<!doctype html>
<html lang="${language}">
  <head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
  <body style="margin:0;padding:0;background:#efe9dd;">
    <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${preheader}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#efe9dd" style="background:#efe9dd;">
      <tr><td align="center" style="padding:32px 12px;">
        <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#fbf8f1;border:1px solid #e0d6c2;border-radius:18px;overflow:hidden;">
          <tr><td style="padding:0;line-height:0;font-size:0;">
            <img src="cid:${BANNER_CID}" width="560" alt="Atelier OS" style="display:block;width:100%;max-width:560px;height:auto;border:0;">
          </td></tr>
          <tr><td style="padding:36px 40px 8px;">
            <p style="margin:0 0 14px;font-family:${MONO};font-size:11px;letter-spacing:0.3em;text-transform:uppercase;color:#a0886a;">— Atelier OS</p>
            <h1 style="margin:0 0 16px;font-family:${SERIF};font-size:32px;line-height:1.15;font-weight:500;color:#2a211a;">${title}</h1>
            <p style="margin:0 0 30px;font-family:${SERIF};font-size:17px;line-height:1.65;color:#51463a;">${lead}</p>
            ${codeBlock}${button}
          </td></tr>
          <tr><td style="padding:0 40px;"><div style="height:1px;line-height:1px;background:#e0d6c2;">&nbsp;</div></td></tr>
          <tr><td style="padding:22px 40px 8px;">
            ${plainLink}
            <p style="margin:0;font-family:${SERIF};font-size:13px;line-height:1.6;color:#8a7a64;">${footnote}</p>
          </td></tr>
          <tr><td align="center" style="padding:26px 40px 30px;">
            <p style="margin:0;font-family:${MONO};font-size:10px;letter-spacing:0.3em;text-transform:uppercase;color:#b3a48a;">✦ &nbsp;a small studio on paper&nbsp; ✦</p>
          </td></tr>
        </table>
      </td></tr>
    </table>
  </body>
</html>`;
}

const CODE_MAIL = {
  en: {
    subject: (code: string) => `${code} is your Atelier OS code`,
    preheader: 'Type it on the page where you started.',
    title: 'Your studio code',
    lead: 'Type this code on the page where you started. It works once and expires soon.',
    footnote: 'If you did not ask for this code, ignore this message. Do not share it with anyone.',
  },
  pl: {
    subject: (code: string) => `${code} to Twój kod do Atelier OS`,
    preheader: 'Wpisz go na stronie, na której zaczynasz.',
    title: 'Twój kod do pracowni',
    lead: 'Wpisz ten kod na stronie, na której zaczynasz. Działa raz i wkrótce wygaśnie.',
    footnote: 'Jeśli to nie Ty prosisz o kod, zignoruj tę wiadomość. Nikomu go nie podawaj.',
  },
} satisfies Record<Language, unknown>;

/** The code is in the subject too, so it can be read from the notification. */
export async function sendCodeEmail(to: string, code: string, language: Language) {
  const copy = CODE_MAIL[language];
  await transport.sendMail({
    from: MAIL_FROM,
    to,
    subject: copy.subject(code),
    text: `${copy.lead}\n\n${code}\n\n${copy.footnote}`,
    attachments: [bannerAttachment],
    html: renderLayout({ ...copy, language, code }),
  });
}

export async function sendResetEmail(to: string, resetUrl: string) {
  await transport.sendMail({
    from: MAIL_FROM,
    to,
    subject: 'Set a new password — Atelier OS',
    text:
      'Set a new Atelier OS password by opening this link:\n\n' +
      `${resetUrl}\n\nThis link can be used only once. If you did not ask for a password change, ignore this message.`,
    attachments: [bannerAttachment],
    html: renderLayout({
      preheader: 'Set a new password for Atelier OS.',
      title: 'Set a new password',
      lead: 'Click the button below to choose a new password. This link can be used only once.',
      action: { label: 'Set new password', url: resetUrl },
      footnote:
        'If you did not ask for a password change, ignore this message — your current password stays the same.',
    }),
  });
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`).replace(/\n/g, '<br>');
}

const siteUrl = (path: string) => `${(process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '')}${path}`;

/** Plain letter without a button. Everything passed in is escaped, because it holds text typed by people. */
async function sendLetter(to: string, language: Language, subject: string, title: string, body: string, footnote: string) {
  await transport.sendMail({
    from: MAIL_FROM,
    to,
    subject,
    text: `${title}\n\n${body}\n\n${footnote}`,
    attachments: [bannerAttachment],
    html: renderLayout({
      preheader: escapeHtml(title),
      title: escapeHtml(title),
      lead: escapeHtml(body),
      footnote: escapeHtml(footnote),
      language,
    }),
  });
}

/**
 * Confirms a message from the public contact form. It never repeats what was
 * typed there: anyone can enter somebody else's address in that form.
 */
export async function sendRequestReceivedEmail(to: string, reference: string, language: Language) {
  const pl = language === 'pl';
  await sendLetter(
    to,
    language,
    pl ? `Mamy Twoją wiadomość (${reference})` : `We have your message (${reference})`,
    pl ? 'Wiadomość dotarła' : 'Your message has arrived',
    pl
      ? `Numer sprawy: ${reference}. Przeczyta ją człowiek, a odpowiedź przyjdzie na ten adres. Na reklamacje odpowiadamy w ciągu 14 dni.`
      : `Reference: ${reference}. A person will read it and the answer will come to this address. We answer complaints within 14 days.`,
    pl
      ? 'Jeśli to nie Ty wysyłasz tę wiadomość, zignoruj ją. Ktoś mógł pomylić adres.'
      : 'If you did not send it, ignore this message. Someone may have mistyped their address.'
  );
}

export async function sendRequestAnswerEmail(to: string, reference: string, answer: string, language: Language) {
  const pl = language === 'pl';
  await sendLetter(
    to,
    language,
    pl ? `Odpowiedź w sprawie ${reference}` : `Answer to your message ${reference}`,
    pl ? 'Odpowiedź na Twoją wiadomość' : 'An answer to your message',
    answer,
    pl
      ? `Decyzję podjął człowiek, bez automatów. Jeśli się z nią nie zgadzasz, odpisz przez formularz ${siteUrl('/contact')} i podaj numer ${reference}. Możesz też pójść do sądu, a w sprawach treści do Prezesa UKE (koordynatora usług cyfrowych).`
      : `A person made this decision, not an automated system. If you disagree, reply through the form at ${siteUrl('/contact')} and give the number ${reference}. You can also go to court or, in matters of content, to the Polish Digital Services Coordinator (President of UKE).`
  );
}

const DECISION_LABEL = {
  post_removed: ['Usunęliśmy Twój post', 'We removed your post'],
  posts_removed: ['Usunęliśmy Twoje posty', 'We removed your posts'],
  comment_removed: ['Usunęliśmy Twój komentarz', 'We removed your comment'],
  account_suspended: ['Zablokowaliśmy Twoje konto', 'We suspended your account'],
  contest_disqualified: ['Zdyskwalifikowaliśmy Twoją pracę w konkursie', 'We disqualified your contest entry'],
} as const;

/** Statement of reasons. In both languages, because the account does not store one. */
export async function sendDecisionEmail(
  to: string,
  d: { action: keyof typeof DECISION_LABEL; ground: 'terms' | 'law'; reason: string; excerpt: string | null }
) {
  const [pl, en] = DECISION_LABEL[d.action];
  const quote = d.excerpt ? `„${d.excerpt}”\n\n` : '';
  await sendLetter(
    to,
    'pl',
    `${pl} / ${en}`,
    pl,
    `${quote}Powód / Reason: ${d.reason}\n\n` +
      `Podstawa / Ground: ${d.ground === 'law' ? 'treść niezgodna z prawem / illegal content' : 'naruszenie regulaminu / breach of the terms'}`,
    `Decyzję podjął człowiek, bez automatów. Możesz się odwołać przez ${siteUrl('/contact?kind=appeal')} w ciągu 6 miesięcy albo pójść do sądu.\n\n` +
      `A person made this decision. You can appeal at ${siteUrl('/contact?kind=appeal')} within 6 months or go to court.`
  );
}

/** Tells the site owner that a new message waits in the admin panel. No content, only the kind. */
export async function sendRequestAlert(to: string, reference: string, kind: string) {
  await sendLetter(
    to,
    'pl',
    `Nowa wiadomość w panelu: ${kind} (${reference})`,
    'Nowa wiadomość od użytkownika',
    `Rodzaj: ${kind}. Numer: ${reference}. Treść i odpowiedź: ${siteUrl('/admin')}, zakładka Prawne.`,
    'Zgłoszenia nielegalnych treści sprawdzaj jak najszybciej.'
  );
}
