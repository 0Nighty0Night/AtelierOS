import { test, expect, type Page } from '@playwright/test';

/**
 * E2E — obserwowanie artystów (backlog #11).
 *
 * DLACZEGO ENV-VARS, A NIE SEED:
 * `playwright.config.ts` nie ustawia `globalSetup` ani `storageState`,
 * w repo nie ma też wspólnego seedu do e2e. Zamiast wprowadzać nową
 * konwencję (i ryzykować, że trafi w konflikt z tym, co dopiero powstanie),
 * spec czyta współrzędne dwóch kont z env — te same, które deweloper
 * trzyma już w `.env.local` przy ręcznym klikaniu.
 *
 * URUCHOMIENIE:
 *   E2E_FOLLOWER_EMAIL=fan@example.com \
 *   E2E_FOLLOWER_PASSWORD=... \
 *   E2E_AUTHOR_EMAIL=artist@example.com \
 *   E2E_AUTHOR_PASSWORD=... \
 *   E2E_AUTHOR_ID=<uuid autora z auth.users> \
 *   E2E_AUTHOR_NAME="Nazwa widoczna w feedzie" \
 *   bun run test:e2e
 *
 * WYMAGANIA PO STRONIE BAZY:
 *   • migracja 0022_follows.sql uruchomiona,
 *   • autor ma co najmniej jedną opublikowaną pracę (`public.posts`),
 *   • kolumna `display_name` autora niepusta (na niej opiera się asercja
 *     w feedzie — PostCard renderuje ją jako podpis karty).
 *
 * ŚWIADOME OGRANICZENIA:
 *   • `signIn` zakłada standardowy formularz `<input type="email">` +
 *     `<input type="password">` i przycisk z etykietą `auth.login`
 *     („Zaloguj się” / „Sign in”); anchored regex wycina „Zaloguj się
 *     przez Google”.
 *   • Nie asertujemy pustego stanu „nic tu jeszcze nie ma” po unfollow —
 *     follower może naturalnie obserwować też inne konta. Weryfikujemy
 *     zniknięcie KONKRETNEGO autora.
 */

const ENV = {
  followerEmail: process.env.E2E_FOLLOWER_EMAIL,
  followerPassword: process.env.E2E_FOLLOWER_PASSWORD,
  authorEmail: process.env.E2E_AUTHOR_EMAIL,
  authorPassword: process.env.E2E_AUTHOR_PASSWORD,
  authorId: process.env.E2E_AUTHOR_ID,
  authorName: process.env.E2E_AUTHOR_NAME,
} as const;

const MISSING = Object.entries(ENV)
  .filter(([, value]) => !value)
  .map(([key]) => key);

const AUTHOR_ID = ENV.authorId as string;
const AUTHOR_NAME = ENV.authorName as string;

/** Etykiety przycisków obserwacji (PL/EN). */
const FOLLOW = /^(Obserwuj|Follow)$/;
const UNFOLLOW = /^(Przestań obserwować|Unfollow)$/;
const ANY_FOLLOW_STATE = /^(Obserwuj|Przestań obserwować|Follow|Unfollow)$/;
const FOLLOWING_TAB = /^(Tylko obserwowani|Only followed)$/;
const LOGIN_SUBMIT = /^(Zaloguj się|Sign in)$/;
// The code form is the default, the password form is one click away.
const USE_PASSWORD = /^(Wolę hasło|Use a password instead)$/;

test.describe('follows (backlog #11)', () => {
  test.skip(
    MISSING.length > 0,
    `Set env to run the follow E2E: ${MISSING.join(', ')}`
  );

  // Sprzątanie: jeśli poprzedni bieg zostawił obserwację, zdejmujemy ją,
  // żeby test zaczął od stanu „nie obserwuję autora”.
  test.beforeEach(async ({ page }) => {
    await signIn(page, ENV.followerEmail!, ENV.followerPassword!);

    await page.goto(`/u/${AUTHOR_ID}`);
    const toggle = page.getByRole('button', { name: ANY_FOLLOW_STATE });
    await expect(toggle).toBeVisible();

    const alreadyFollowing = await page
      .getByRole('button', { name: UNFOLLOW })
      .count();
    if (alreadyFollowing > 0) {
      await page.getByRole('button', { name: UNFOLLOW }).click();
      await expect(page.getByRole('button', { name: FOLLOW })).toBeEnabled();
    }
  });

  test('follow → praca w feedzie „Obserwowani” → unfollow', async ({
    page,
  }) => {
    // 1) Obserwacja
    await page.goto(`/u/${AUTHOR_ID}`);
    const followButton = page.getByRole('button', { name: FOLLOW });
    await expect(followButton).toBeVisible();
    await followButton.click();

    // 2) Czekamy, aż sieć wróci. Po kliknięciu stan przełącza się
    //    optymistycznie (etykieta „Przestań obserwować” + `disabled`),
    //    a po błędzie API cofa się do „Obserwuj”. Bez `toBeEnabled()`
    //    przegapilibyśmy cichy rollback.
    const unfollowButton = page.getByRole('button', { name: UNFOLLOW });
    await expect(unfollowButton).toBeVisible();
    await expect(unfollowButton).toBeEnabled();

    // 3) Feed „Obserwowani” zawiera pracę autora.
    await page.goto('/community');
    await page.getByRole('button', { name: FOLLOWING_TAB }).click();
    await expect(
      page.getByText(AUTHOR_NAME, { exact: true }).first()
    ).toBeVisible();

    // 4) Odobserwowanie wraca na profil, żeby użyć tego samego przycisku,
    //    co w kroku 1 (spójność z zachowaniem użytkownika).
    await page.goto(`/u/${AUTHOR_ID}`);
    const unfollowAgain = page.getByRole('button', { name: UNFOLLOW });
    await expect(unfollowAgain).toBeVisible();
    await unfollowAgain.click();
    await expect(page.getByRole('button', { name: FOLLOW })).toBeEnabled();

    // 5) Autor zniknął z trybu „Obserwowani”.
    await page.goto('/community');
    await page.getByRole('button', { name: FOLLOWING_TAB }).click();
    await expect(page.getByText(AUTHOR_NAME, { exact: true })).toHaveCount(0);
  });
});

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByRole('button', { name: USE_PASSWORD }).click();
  await page.locator('input[type="email"]').fill(email);
  await page.locator('input[type="password"]').fill(password);
  await page.getByRole('button', { name: LOGIN_SUBMIT }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'), {
    timeout: 15_000,
  });
}
