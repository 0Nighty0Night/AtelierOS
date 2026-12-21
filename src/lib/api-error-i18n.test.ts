import { describe, expect, it } from 'vitest';
import { localizeApiError } from './api-error-i18n';

describe('localizeApiError', () => {
  it('translates known Polish messages for English', () => {
    expect(localizeApiError('Brak uprawnień.', 'en')).toBe('You do not have permission to do that.');
    expect(localizeApiError('Nieprawidłowy parametr: slug.', 'en')).toBe('Invalid parameter: slug.');
  });
  it('leaves Polish untouched for Polish and unknown messages for English', () => {
    expect(localizeApiError('Brak uprawnień.', 'pl')).toBe('Brak uprawnień.');
    expect(localizeApiError('Something custom', 'en')).toBe('Something custom');
  });
});
