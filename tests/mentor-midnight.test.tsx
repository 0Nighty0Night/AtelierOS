import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { StatusProvider, useStatus } from '@/components/status-provider';

const lt = vi.fn().mockResolvedValue({ error: null });
const eq = vi.fn(() => ({ lt }));

vi.mock('@/components/session-provider', () => ({
  useSession: () => ({ user: { id: 'u1' } }),
}));

vi.mock('@/lib/supabase/client', () => ({
  createClient: () => ({
    from: () => ({
      delete: () => ({ eq }),
      select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null }) }) }),
      upsert: () => ({ select: async () => ({}) }),
    }),
  }),
}));

function Probe() {
  const { status, activated, activateToday } = useStatus();
  return (
    <button onClick={activateToday}>
      {status} {String(activated)}
    </button>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 22, 23, 59, 0));
  localStorage.clear();
  lt.mockClear();
});

afterEach(() => vi.useRealTimers());

it('switches the mentor off and deletes older chat at midnight', async () => {
  await act(async () => {
    render(
      <StatusProvider>
        <Probe />
      </StatusProvider>
    );
  });
  act(() => screen.getByRole('button').click());
  expect(screen.getByRole('button').textContent).toBe('online true');
  lt.mockClear();

  await act(async () => {
    await vi.advanceTimersByTimeAsync(2 * 60 * 1000);
  });

  expect(screen.getByRole('button').textContent).toBe('offline false');
  expect(eq).toHaveBeenCalledWith('user_id', 'u1');
  expect(lt).toHaveBeenCalledWith('created_at', new Date(2026, 11, 23).toISOString());
});
