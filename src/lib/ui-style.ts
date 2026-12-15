/** Styl interfejsu (kształt, typografia, ozdobniki) — niezależny od palety kolorów. */
export const UI_STYLES = ['atelier', 'cyber', 'japan'] as const;
export type UiStyleId = (typeof UI_STYLES)[number];
export const UI_STYLE_KEY = 'atelier-ui-style';

export function isUiStyle(v: unknown): v is UiStyleId {
  return typeof v === 'string' && (UI_STYLES as readonly string[]).includes(v);
}

/** Atelier = brak atrybutu (domyślny wygląd); reszta to `html[data-style=…]`. */
export function applyUiStyle(id: UiStyleId): void {
  const root = document.documentElement;
  if (id === 'atelier') delete root.dataset.style;
  else root.dataset.style = id;
  localStorage.setItem(UI_STYLE_KEY, id);
}

/** Paleta proponowana przy wyborze stylu (Atelier zostawia obecną). */
export const STYLE_THEME: Partial<Record<UiStyleId, string>> = {
  cyber: 'neon',
  japan: 'sakura',
};
