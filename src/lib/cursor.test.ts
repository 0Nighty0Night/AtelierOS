import { describe, expect, it } from 'vitest';
import { pencilCursorActive } from './cursor';

describe('pencilCursorActive', () => {
  it('włącza się tylko po zgodzie użytkownika i bez dotyku', () => {
    expect(pencilCursorActive({ enabled: false, coarsePointer: false })).toBe(false);
    expect(pencilCursorActive({ enabled: true, coarsePointer: true })).toBe(false);
    expect(pencilCursorActive({ enabled: true, coarsePointer: false })).toBe(true);
  });
});
