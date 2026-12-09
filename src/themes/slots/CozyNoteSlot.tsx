import type { ThemeSlotContext } from '../../types';

export function CozyNoteSlot({ context }: { context: ThemeSlotContext }) {
  if (context.mode === 'timer') return null;
  return (
    <p
      className="mt-2 text-center italic select-none transition-opacity duration-300"
      style={{
        fontFamily: "'Fraunces', Georgia, serif",
        fontSize: '18px',
        lineHeight: '26px',
        color: 'var(--muted)',
        opacity: context.isScreensaver ? 0.35 : 0.9,
      }}
    >
      Take a breath.
    </p>
  );
}

export function CustomNoteSlot({ context }: { context: ThemeSlotContext }) {
  if (context.mode === 'timer') return null;
  const note = context.customNote?.trim();
  if (!note) return null;

  return (
    <p
      className="mt-2 text-center text-sm select-none transition-opacity duration-300"
      style={{
        fontFamily: 'var(--ui-font)',
        color: 'var(--muted)',
        opacity: context.isScreensaver ? 0.35 : 0.85,
      }}
    >
      {note}
    </p>
  );
}
