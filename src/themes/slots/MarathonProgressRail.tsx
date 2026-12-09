import { computeMarathonRail } from '../../engine/timing';
import type { ThemeSlotContext } from '../../types';

export function MarathonProgressRail({
  context,
}: {
  context: ThemeSlotContext;
}) {
  const model = computeMarathonRail(context);

  return (
    <div
      className="w-full max-w-[min(86vw,920px)] px-2 pt-2 transition-opacity duration-300"
      style={{ opacity: model.faint ? 0.35 : 1 }}
      role="progressbar"
      aria-label={model.ariaLabel}
      aria-valuemin={model.valueMin}
      aria-valuemax={model.valueMax}
      aria-valuenow={model.valueNow}
      aria-valuetext={model.valueText}
    >
      <div
        className={`flex w-full items-start ${model.compressed ? 'gap-1' : 'gap-2'}`}
      >
        {model.segments.map((seg) => (
          <div
            key={seg.id}
            className="flex min-w-0 flex-col items-center gap-1.5"
            style={{ flexGrow: seg.weight, flexBasis: 0 }}
          >
            <div
              className="relative h-2.5 w-full overflow-hidden rounded-[3px]"
              style={{
                backgroundColor: 'var(--track)',
                border: seg.isOverflow
                  ? '1px dashed var(--accent)'
                  : '1px solid var(--outline)',
              }}
            >
              <div
                className="h-full transition-[width] duration-300 ease-out"
                style={{
                  width: `${Math.round(seg.fill * 100)}%`,
                  backgroundColor: 'var(--accent)',
                }}
              />
            </div>

            {seg.label && (
              <span
                className="select-none tabular-nums"
                style={{
                  fontFamily: 'var(--mono-font)',
                  fontSize: '11px',
                  lineHeight: '14px',
                  color: seg.isCurrent ? 'var(--digit)' : 'var(--muted)',
                  fontWeight: seg.isCurrent ? 600 : 400,
                }}
              >
                {seg.label}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
