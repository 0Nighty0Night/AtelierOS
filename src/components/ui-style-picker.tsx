'use client';

import { useEffect, useState } from 'react';
import { Check, Shapes } from 'lucide-react';
import { useI18n } from '@/lib/i18n/context';
import { useTheme } from '@/components/theme-provider';
import { applyUiStyle, isUiStyle, STYLE_THEME, UI_STYLE_KEY, UI_STYLES, type UiStyleId } from '@/lib/ui-style';

/** Wybór stylu interfejsu (Atelier / Cyber / Japonia). Zapis lokalny, jak kursor. */
export function UiStylePicker() {
  const { t } = useI18n();
  const { setTheme } = useTheme();
  const [style, setStyle] = useState<UiStyleId>('atelier');

  useEffect(() => {
    const v = localStorage.getItem(UI_STYLE_KEY);
    if (isUiStyle(v)) setStyle(v);
  }, []);

  function choose(id: UiStyleId) {
    setStyle(id);
    applyUiStyle(id);
    const theme = STYLE_THEME[id];
    if (theme) setTheme(theme);
  }

  return (
    <section className="space-y-4 rounded-2xl border border-line bg-surface/70 p-4 backdrop-blur-sm sm:p-5">
      <div className="flex items-center gap-2">
        <Shapes size={16} className="text-primary" strokeWidth={1.75} />
        <h2 className="font-serif text-xl text-ink">{t('settings.style')}</h2>
      </div>
      <p className="text-sm text-ink-muted">{t('settings.styleDesc')}</p>
      <div className="grid gap-3 sm:grid-cols-3">
        {UI_STYLES.map((id) => {
          const active = style === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => choose(id)}
              aria-pressed={active}
              className={`relative rounded-xl border p-4 text-left transition ${
                active ? 'border-primary bg-primary/10' : 'border-line hover:border-primary/50'
              }`}
            >
              {active && <Check size={14} className="absolute right-3 top-3 text-primary" />}
              <p className="font-serif text-lg text-ink">{t(`style.${id}.name`)}</p>
              <p className="mt-1 text-xs text-ink-muted">{t(`style.${id}.description`)}</p>
            </button>
          );
        })}
      </div>
    </section>
  );
}
