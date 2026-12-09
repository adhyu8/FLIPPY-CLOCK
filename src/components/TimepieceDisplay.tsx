import { Fragment } from 'react';
import type { ThemeDefinition, ThemeSlotContext, TimeGroup } from '../types';
import { FlipCard } from './FlipCard';

interface TimepieceDisplayProps {
  groups: TimeGroup[];
  theme: ThemeDefinition;
  slotContext: ThemeSlotContext;
  flipMs: number;
  showHinge?: boolean;
  onCardFlip?: () => void;
}

/**
 * Shared physical timepiece stage used by all 5 modes.
 * Reads structural capabilities from the passed ThemeDefinition so modes
 * never import or branch on theme-specific code.
 */
export function TimepieceDisplay({
  groups,
  theme,
  slotContext,
  flipMs,
  showHinge = true,
  onCardFlip,
}: TimepieceDisplayProps) {
  const isFourGroup = groups.length >= 4;
  const isThreeGroup = groups.length === 3;
  const FooterSlot = theme.FooterSlot;

  const pairSizeClass = isFourGroup
    ? 'card-size-pair-4'
    : isThreeGroup
      ? 'card-size-pair-3'
      : 'card-size-pair-2';
  const singleSizeClass = isFourGroup
    ? 'card-size-single-8'
    : isThreeGroup
      ? 'card-size-single-6'
      : 'card-size-single-4';

  const groupGapClass = theme.showColonDividers
    ? isFourGroup
      ? 'gap-[clamp(5px,1.2vw,18px)]'
      : 'gap-[clamp(8px,1.8vw,22px)]'
    : isFourGroup
      ? 'gap-[clamp(8px,1.8vw,24px)]'
      : 'gap-[clamp(12px,2.2vw,28px)]';

  const cardsRow = (
    <div className="flex flex-col items-center gap-3">
      <div className="relative flex items-center justify-center">
        {/* Classic / Custom full-viewport-width midline hinge aligned strictly to cards */}
        {theme.fullViewportHinge && showHinge && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-1/2 z-0 w-screen -translate-x-1/2 -translate-y-1/2"
            style={{
              height: 'var(--hinge-height)',
              backgroundColor: 'var(--hinge)',
              opacity: 0.72,
            }}
          />
        )}

        <div
          className={`relative z-10 flex items-center justify-center ${groupGapClass}`}
        >
          {groups.map((group, idx) => (
            <Fragment key={group.id}>
              {idx > 0 && theme.showColonDividers && (
                <div
                  aria-hidden="true"
                  className="flex flex-col items-center justify-center gap-[clamp(14px,3.2vh,32px)]"
                >
                  <span
                    className={`block h-[clamp(6px,1.2vh,13px)] w-[clamp(6px,1.2vh,13px)] rounded-[2px] ${
                      group.id === 'centis' ? 'invisible' : ''
                    }`}
                    style={{ backgroundColor: 'var(--muted)' }}
                  />
                  <span
                    className="block h-[clamp(6px,1.2vh,13px)] w-[clamp(6px,1.2vh,13px)] rounded-[2px]"
                    style={{ backgroundColor: 'var(--muted)' }}
                  />
                </div>
              )}

              {theme.digitGrouping === 'single' ? (
                <div className="flex items-center gap-[clamp(4px,0.7vw,10px)]">
                  {group.value.split('').map((digitChar, dIdx) => (
                    <FlipCard
                      key={`${group.id}-${dIdx}`}
                      value={digitChar}
                      sizeClassName={singleSizeClass}
                      variant="single"
                      tag={dIdx === 0 ? group.tag : undefined}
                      showHinge={showHinge}
                      showHingePins={theme.hasBezel}
                      flipMs={flipMs}
                      fastFlip={group.fastFlip}
                      onFlip={group.silent ? undefined : onCardFlip}
                      ariaLabel={
                        dIdx === 0 ? `${group.label}: ${group.value}` : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                <FlipCard
                  value={group.value}
                  sizeClassName={pairSizeClass}
                  variant="pair"
                  tag={group.tag}
                  showHinge={showHinge}
                  showHingePins={theme.hasBezel}
                  flipMs={flipMs}
                  fastFlip={group.fastFlip}
                  onFlip={group.silent ? undefined : onCardFlip}
                  ariaLabel={`${group.label}: ${group.value}`}
                />
              )}
            </Fragment>
          ))}
        </div>
      </div>

      {theme.showUnitLabels && (
        <div
          className={`grid w-full ${
            isFourGroup
              ? 'grid-cols-4'
              : isThreeGroup
                ? 'grid-cols-3'
                : 'grid-cols-2'
          } ${groupGapClass}`}
        >
          {groups.map((group) => (
            <span
              key={`label-${group.id}`}
              className={`text-center uppercase select-none ${
                isFourGroup
                  ? 'tracking-[0.12em] sm:tracking-[0.2em]'
                  : 'tracking-[0.2em]'
              }`}
              style={{
                fontFamily: 'var(--mono-font)',
                fontSize: '11px',
                color: 'var(--muted)',
              }}
            >
              {group.label}
            </span>
          ))}
        </div>
      )}
    </div>
  );

  // Retro framed housing bezel: hinge stays strictly inside the brass frame
  if (theme.hasBezel) {
    return (
      <div className="flex flex-col items-center justify-center">
        <div
          className="relative flex flex-col items-center rounded-[12px] p-[clamp(14px,2.2vw,28px)]"
          style={{
            border: '1.5px solid var(--bezel)',
            backgroundColor: 'var(--bg)',
          }}
        >
          {cardsRow}
          {FooterSlot && <FooterSlot context={slotContext} />}
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-4">
      {cardsRow}
      {FooterSlot && <FooterSlot context={slotContext} />}
    </div>
  );
}
