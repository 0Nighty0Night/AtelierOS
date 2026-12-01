'use client';

/**
 * Prosty, samowystarczalny emoji picker. Krótka lista najczęściej używanych
 * emoji zamiast pełnego unicode setu — ładuje się natychmiast, nie wymaga
 * osobnej zależności i pokrywa 99% codziennego użytku w czacie.
 */

const EMOJIS: ReadonlyArray<string> = [
  '😀', '😂', '🥲', '😍', '😎', '🤔', '😅', '😭', '😡', '🙃',
  '🙏', '👍', '👎', '👏', '🤝', '💪', '🫶',
  '🔥', '✨', '💯', '⭐', '🎨', '🖌️', '📷', '🌈', '☀️', '🌙',
  '❤️', '💔', '🎉', '💬', '📝', '🚀',
];

export function EmojiPicker({
  onPick,
}: {
  onPick: (emoji: string) => void;
}) {
  return (
    <div className="grid grid-cols-8 gap-0.5 sm:grid-cols-12">
      {EMOJIS.map((emoji) => (
        <button
          key={emoji}
          type="button"
          onClick={() => onPick(emoji)}
          className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition hover:bg-surface-2"
          aria-label={emoji}
        >
          {emoji}
        </button>
      ))}
    </div>
  );
}
