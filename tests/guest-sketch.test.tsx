import { beforeEach, expect, test, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { SketchPad } from '@/app/sketch/sketch-pad';
import { GUEST_SKETCH_KEY, loadGuestSketch } from '@/lib/guest-sketch';

const session = vi.hoisted(() => ({ user: null as { id: string } | null, loading: false }));
vi.mock('@/components/session-provider', () => ({ useSession: () => session }));
vi.mock('@/lib/i18n/context', () => ({
  useI18n: () => ({ language: 'en', t: (key: string) => key }),
}));
vi.mock('@/lib/community-client', () => ({ saveGalleryImage: vi.fn() }));

beforeEach(() => {
  session.user = null;
  localStorage.clear();
  // jsdom has no canvas.
  const ctx = { fillRect: vi.fn(), beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(), drawImage: vi.fn() };
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never);
  vi.spyOn(HTMLCanvasElement.prototype, 'toDataURL').mockReturnValue('data:image/jpeg;base64,AA');
});

const draw = () => {
  const page = screen.getByLabelText('sketch.canvas');
  fireEvent.pointerDown(page, { button: 0, pointerId: 1 });
  fireEvent.pointerUp(page, { pointerId: 1 });
};

test('a guest can draw, keeps the drawing locally, and can undo it', () => {
  render(<SketchPad />);
  expect(screen.queryByText('sketch.keep')).toBeNull();
  draw();
  expect(loadGuestSketch()?.dataUrl).toBe('data:image/jpeg;base64,AA');
  expect(screen.getByRole('link', { name: /sketch.keep/ })).toHaveAttribute('href', '/register?next=/sketch');
  fireEvent.click(screen.getByLabelText('sketch.undo'));
  expect(loadGuestSketch()).toBeNull();
});

test('clearing the page can be undone', () => {
  render(<SketchPad />);
  draw();
  fireEvent.click(screen.getByLabelText('sketch.clear'));
  expect(loadGuestSketch()).toBeNull();
  fireEvent.click(screen.getByLabelText('sketch.undo'));
  expect(loadGuestSketch()).not.toBeNull();
});

test('ignores a damaged stored value', () => {
  localStorage.setItem(GUEST_SKETCH_KEY, '{"dataUrl":"javascript:alert(1)"}');
  expect(loadGuestSketch()).toBeNull();
});
