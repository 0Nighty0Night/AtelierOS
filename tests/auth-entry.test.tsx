import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { AuthEntry } from '@/components/auth/auth-entry';

const nav = vi.hoisted(() => ({ replace: vi.fn(), query: '' }));
const auth = vi.hoisted(() => ({ verifyOtp: vi.fn(), signInWithPassword: vi.fn(), signInWithOAuth: vi.fn() }));
vi.mock('next/navigation', () => ({
  useRouter: () => nav,
  useSearchParams: () => new URLSearchParams(nav.query),
}));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ auth }) }));
vi.mock('@/lib/i18n/context', () => ({ useI18n: () => ({ language: 'pl', t: (key: string) => key }) }));

const userAgent = vi.spyOn(navigator, 'userAgent', 'get');

beforeEach(() => {
  vi.clearAllMocks();
  nav.query = '';
  userAgent.mockReturnValue('Mozilla/5.0 Firefox/140.0');
  auth.verifyOtp.mockResolvedValue({ error: null });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({ ok: true, digits: 6 })));
});

async function askForCode() {
  fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'Ola@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'auth.codeSend' }));
  return screen.findByLabelText('auth.codeLabel');
}

test('a pasted code signs in at once and returns to where the guest was', async () => {
  nav.query = 'next=/sketch';
  render(<AuthEntry mode="register" />);
  const field = await askForCode();
  fireEvent.change(field, { target: { value: '482 913' } });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/sketch'));
  expect(auth.verifyOtp).toHaveBeenCalledTimes(1);
  expect(auth.verifyOtp).toHaveBeenCalledWith({ email: 'ola@example.com', token: '482913', type: 'email' });
});

test('a wrong code clears the field and stays on the page', async () => {
  auth.verifyOtp.mockResolvedValue({ error: { message: 'Token has expired or is invalid' } });
  render(<AuthEntry mode="login" />);
  const field = await askForCode();
  fireEvent.change(field, { target: { value: '000000' } });
  expect(await screen.findByText('auth.codeInvalid')).toBeInTheDocument();
  expect(field).toHaveValue('');
  expect(nav.replace).not.toHaveBeenCalled();
});

test('never leaves the site after sign-in', async () => {
  nav.query = 'next=//evil.example';
  render(<AuthEntry mode="login" />);
  fireEvent.change(await askForCode(), { target: { value: '482913' } });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/stats'));
});

test('hides Google inside social apps, where Google blocks it', () => {
  userAgent.mockReturnValue('Mozilla/5.0 (iPhone) AppleWebKit/605 musical_ly_38.1 BytedanceWebview/d8a21c6');
  render(<AuthEntry mode="register" />);
  expect(screen.queryByText('auth.googleSignUp')).toBeNull();
  expect(screen.getByText('auth.inAppNote')).toBeInTheDocument();
});

test('a password still works on the login screen only', async () => {
  auth.signInWithPassword.mockResolvedValue({ error: null });
  const { unmount } = render(<AuthEntry mode="login" />);
  fireEvent.click(screen.getByText('auth.usePassword'));
  fireEvent.change(screen.getByLabelText('auth.email'), { target: { value: 'ola@example.com' } });
  fireEvent.change(screen.getByLabelText('auth.password'), { target: { value: 'secret-pass' } });
  fireEvent.click(screen.getByRole('button', { name: 'auth.login' }));
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith('/stats'));
  unmount();
  render(<AuthEntry mode="register" />);
  expect(screen.queryByText('auth.usePassword')).toBeNull();
});
