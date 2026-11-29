import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { StatBar } from '@/components/stat-bar';

describe('StatBar', () => {
  it('wyświetla nazwę i wartość', () => {
    render(<StatBar label="Anatomia" value={42} />);
    expect(screen.getByText('Anatomia')).toBeInTheDocument();
    expect(screen.getByText('42 / 100')).toBeInTheDocument();
  });

  it('animuje pasek do podanej wartości', async () => {
    const { container } = render(<StatBar label="Test" value={75} />);
    const bar = container.querySelector('div[style]') as HTMLDivElement;
    await waitFor(() => {
      expect(bar.style.width).toBe('75%');
    });
  });
});
