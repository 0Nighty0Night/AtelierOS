
### Co jest zrobione

- ✅ Kod przepływu: `src/lib/mail.ts`, 3 endpointy auth, `/auth/callback`, `getOrigin()`, `rate-limit.ts`.
- ✅ `scripts/test-mail.mjs` (smoke test SMTP bez startu apki) — commit `5bf1415`.
- ✅ `.env.example` z przykładem SMTP — commit `5bf1415` (**wciąż przykład Resend**, do zmiany na Brevo).
- ✅ `src/lib/supabase/admin.ts` z `import 'server-only'` — commit `d200d74`.

### Co zostało (kolejność)

1. **Brevo → konto → weryfikacja domeny.** DNS w Cloudflare: rekordy DKIM/SPF od Brevo 1:1, `Proxy status = DNS only`. Jeśli jest już SPF na `@`, dołącz `include:spf.brevo.com` do istniejącego — **nie dodawaj drugiego rekordu SPF**. DMARC na start `p=none` (`v=DMARC1; p=none; rua=mailto:dmarc@twojadomena.pl`).
2. **`.env.local` na serwerze** z powyższymi wartościami.
3. **Restart procesu** — `mail.ts` czyta `process.env` raz, przy imporcie. Hot reload nie wystarczy.
4. **`bun scripts/test-mail.mjs twoj@email.pl`** na serwerze, w tym samym env co apka. `✓ Mail wysłany` = gotowe, cała apka zaczyna wysyłać bez zmian w kodzie.
5. Jeśli test zwróci błąd — typowo: `535` = złe `SMTP_USER` (login `@smtp-brevo.com`, nie e-mail konta), `550/403` = domena jeszcze nie zweryfikowana, `ECONNREFUSED` = `SMTP_HOST` nieustawiony (kod wpadł w `127.0.0.1:1025`).

### Zmiany zaproponowane, ale JESZCZE NIEZASTOSOWANE (do decyzji po powrocie)

Obecny stan repo: `mail.ts`, `/auth/callback`, `/login`, `en.ts`, `pl.ts` są w wersji **sprzed** propozycji poniżej. Wszystkie działają — poniższe poprawiają komunikaty i diagnostykę w edge case'ach, nie blokują wysyłki.

- **`src/lib/mail.ts` — hardening:** `const port = Number(process.env.SMTP_PORT) || 1025;` (pusty `SMTP_PORT=` dawał `0` → ECONNREFUSED bez sensownego błędu), krótsze timeouty (`connectionTimeout: 10_000`, `greetingTimeout: 10_000`, `socketTimeout: 15_000` — domyślne nodemailera potrafią zawiesić request na minuty), `assertSendable()` w `NODE_ENV=production` (rzuca konkretny błąd gdy `SMTP_HOST` brak albo `MAIL_FROM` wciąż `@atelier.local`, zamiast ogólnego 502).
- **`src/app/auth/callback/route.ts` — obsługa `?error=`:** Supabase przy wygasłym/zużytym tokenie dodaje `?error=access_denied&error_code=otp_expired`. Obecnie callback tego nie czyta i zawsze redirectuje na `/login?error=auth` („Could not sign in. Try again."). Powinno być: `error_code === 'otp_expired'` → `/login?error=link_expired`, żeby user wiedział, że ma poprosić o nowy link. Dodatkowo: `verifyOtp` niepowodzenie z `error.code === 'otp_expired'` → też `link_expired`.
- **`src/app/login/page.tsx` — obsługa `email_not_confirmed`:** gdy user próbuje się zalogować przed potwierdzeniem, Supabase zwraca `error.code === 'email_not_confirmed'`. Obecnie `setError(error.message)` → surowy angielski string z GoTrue. Powinno być: `t('auth.emailNotConfirmed')` + przycisk „Wyślij link ponownie" (endpoint `/api/auth/resend-confirmation` już istnieje, więc wystarczy wywołanie z UI).
- **i18n — klucze `auth.emailNotConfirmed` i `auth.linkExpired`** w `en.ts` (source of truth) i `pl.ts` (typ `Dictionary` wymusi kompletność). Potrzebne do powyższych dwóch punktów.
- **`.env.example` — przykład Resend → Brevo** (spójność z decyzją). Obecnie w repo wciąż `smtp.resend.com`.
- **`docs/EMAIL_SETUP.md` — pełna instrukcja** Brevo + Cloudflare DNS (krok po kroku z tabelą rekordów) + tabela troubleshootingu. Dyskutowana, ale nie wklejona do repo.

**Sensowna kolejność:** Brevo + DNS + `.env.local` + test **najpierw** (infrastruktura), potem powyższe punkty 1–4 jako UX-owe domknięcie. Kod wysyłki działa bez nich.

### Pułapki (do zapamiętania)

- `SMTP_HOST` nieustawiony → kod wpadnie w `127.0.0.1:1025` (Mailpit). Lokalnie OK (`docker run --rm -p 1025:1025 -p 8025:8025 axllent/mailpit`), w produkcji → `ECONNREFUSED`.
- **Restart po zmianie env** — hot reload nie przeładuje `SMTP_*` (czytane przy imporcie modułu).
- **Brevo:** `SMTP_USER` to login `@smtp-brevo.com`, `SMTP_PASS` to klucz `xkeysib-...`. Hasło panelu NIE zadziała.
- **`MAIL_FROM` ≠ dowolny adres:** musi być na domenie zweryfikowanej u providera. `@gmail.com` czy `@twojadomena.pl` bez weryfikacji → `403 / 550 Sender address rejected`.
- **`X-Forwarded-For`:** limiter IP jest best-effort (spoofowalny). Realna obrona przed floodem jest po stronie Supabase. Nie traktować jako granicy bezpieczeństwa.
