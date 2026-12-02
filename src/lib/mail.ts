import nodemailer from 'nodemailer';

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
  buttonLabel: string;
  url: string;
  footnote: string;
}

function renderLayout({
  title,
  lead,
  buttonLabel,
  url,
  footnote,
}: EmailLayout): string {
  return `<!doctype html>
<html lang="pl">
  <body style="margin:0;padding:32px 16px;background:#f5f3ef;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif;color:#1c1a17;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e5e1da;border-radius:16px;">
      <tr>
        <td style="padding:32px;">
          <p style="margin:0 0 8px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;letter-spacing:0.35em;text-transform:uppercase;color:#8a8577;">Atelier OS</p>
          <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;">${title}</h1>
          <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#4a463d;">${lead}</p>
          <p style="margin:0 0 24px;">
            <a href="${url}" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#1c1a17;color:#ffffff;font-size:14px;font-weight:500;text-decoration:none;">${buttonLabel}</a>
          </p>
          <p style="margin:0 0 8px;font-size:12px;line-height:1.6;color:#8a8577;">
            Jeśli przycisk nie działa, wklej ten adres w przeglądarkę:
          </p>
          <p style="margin:0 0 16px;font-size:12px;line-height:1.6;word-break:break-all;">
            <a href="${url}" style="color:#8a8577;">${url}</a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:#8a8577;">${footnote}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export async function sendConfirmEmail(to: string, confirmUrl: string) {
  await transport.sendMail({
    from: MAIL_FROM,
    to,
    subject: 'Potwierdź rejestrację — Atelier OS',
    text:
      'Potwierdź konto w Atelier OS, otwierając link:\n\n' +
      `${confirmUrl}\n\nLink jest jednorazowy.`,
    html: renderLayout({
      title: 'Potwierdź rejestrację',
      lead: 'Kliknij poniższy przycisk, aby aktywować konto. Link jest jednorazowy.',
      buttonLabel: 'Aktywuj konto',
      url: confirmUrl,
      footnote:
        'Jeśli to nie Ty zakładałeś konto, zignoruj tę wiadomość — konto pozostanie nieaktywne.',
    }),
  });
}

export async function sendResetEmail(to: string, resetUrl: string) {
  await transport.sendMail({
    from: MAIL_FROM,
    to,
    subject: 'Ustaw nowe hasło — Atelier OS',
    text:
      'Ustaw nowe hasło w Atelier OS, otwierając link:\n\n' +
      `${resetUrl}\n\nLink jest jednorazowy. Jeśli nie prosiłeś o zmianę hasła, zignoruj tę wiadomość.`,
    html: renderLayout({
      title: 'Ustaw nowe hasło',
      lead: 'Kliknij poniższy przycisk, aby ustawić nowe hasło. Link jest jednorazowy.',
      buttonLabel: 'Ustaw nowe hasło',
      url: resetUrl,
      footnote:
        'Jeśli nie prosiłeś o zmianę hasła, zignoruj tę wiadomość — obecne hasło pozostanie bez zmian.',
    }),
  });
}
