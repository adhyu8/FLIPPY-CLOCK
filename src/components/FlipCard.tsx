import { useEffect, useRef, useState } from 'react';

export interface FlipCardProps {
  /** Any short string to render & flip (e.g. "01", "17", "0", "120", "A") */
  value: string;
  /** Viewport-responsive size utility class (e.g. "card-size-pair-2") */
  sizeClassName: string;
  /** Glyph sizing variant */
  variant?: 'pair' | 'single' | 'mini';
  /** Optional small tag rendered inside bottom-left of card (e.g. "AM" / "PM") */
  tag?: string;
  /** Show horizontal center hinge line */
  showHinge?: boolean;
  /** Show subtle brass mechanical hinge pins on left/right edges (Retro) */
  showHingePins?: boolean;
  /** Flip animation duration in ms (matches --flip-ms for cleanup fallback) */
  flipMs?: number;
  /** Override CSS --flip-ms locally with a fast animation for high-frequency counters */
  fastFlip?: boolean;
  /** Optional accessible label */
  ariaLabel?: string;
  /** Optional callback triggered when a real flip starts */
  onFlip?: () => void;
}

export function FlipCard({
  value,
  sizeClassName,
  variant = 'pair',
  tag,
  showHinge = true,
  showHingePins = false,
  flipMs = 450,
  fastFlip = false,
  ariaLabel,
  onFlip,
}: FlipCardProps) {
  const [displayValue, setDisplayValue] = useState(value);
  const [prevValue, setPrevValue] = useState(value);
  const [isFlipping, setIsFlipping] = useState(false);
  const [flipKey, setFlipKey] = useState(0);

  const onFlipRef = useRef(onFlip);
  onFlipRef.current = onFlip;

  const effectiveFlipMs = fastFlip ? 85 : flipMs;
  const flipMsRef = useRef(effectiveFlipMs);
  flipMsRef.current = effectiveFlipMs;

  const currentValRef = useRef(value);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    if (value === currentValRef.current) return;

    const oldVal = currentValRef.current;
    currentValRef.current = value;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      setPrevValue(value);
      setDisplayValue(value);
      setIsFlipping(false);
      return;
    }

    setPrevValue(oldVal);
    setDisplayValue(value);
    setIsFlipping(true);
    setFlipKey((k) => k + 1);
    onFlipRef.current?.();

    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }
    timerRef.current = window.setTimeout(() => {
      setIsFlipping(false);
      setPrevValue(value);
      timerRef.current = null;
    }, Math.max(60, flipMsRef.current + 40));
  }, [value]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  const glyphClass =
    variant === 'mini'
      ? 'flip-glyph flip-glyph-mini'
      : value.length >= 3
        ? 'flip-glyph flip-glyph-wide'
        : variant === 'single'
          ? 'flip-glyph flip-glyph-single'
          : 'flip-glyph';

  return (
    <div
      className={`flip-card-stage ${sizeClassName}${fastFlip ? ' flip-speed-fast' : ''}`}
      aria-label={ariaLabel}
      role={ariaLabel ? 'img' : undefined}
    >
      <div className="flip-card-inner">
        {/* 1. Static top half: always shows NEW value */}
        <div className="flip-half flip-half-top" aria-hidden="true">
          <span className={glyphClass}>
            <span className="flip-glyph-text">{displayValue}</span>
          </span>
        </div>

        {/* 2. Static bottom half: shows OLD value while flipping, NEW value at rest */}
        <div className="flip-half flip-half-bottom" aria-hidden="true">
          <span className={glyphClass}>
            <span className="flip-glyph-text">
              {isFlipping ? prevValue : displayValue}
            </span>
          </span>
        </div>

        {/* 3 & 4. Animated mechanical flaps */}
        {isFlipping && (
          <>
            <div
              key={`top-${flipKey}`}
              className="flip-half flip-half-top flip-flap-top"
              aria-hidden="true"
            >
              <span className={glyphClass}>
                <span className="flip-glyph-text">{prevValue}</span>
              </span>
            </div>
            <div
              key={`bot-${flipKey}`}
              className="flip-half flip-half-bottom flip-flap-bottom"
              aria-hidden="true"
              onAnimationEnd={(e) => {
                if (e.animationName !== 'flip-bottom-rise') return;
                if (timerRef.current !== null) {
                  window.clearTimeout(timerRef.current);
                  timerRef.current = null;
                }
                setIsFlipping(false);
                setPrevValue(displayValue);
              }}
            >
              <span className={glyphClass}>
                <span className="flip-glyph-text">{displayValue}</span>
              </span>
            </div>
          </>
        )}

        {/* Center hinge */}
        {showHinge && <div className="flip-hinge-line" aria-hidden="true" />}

        {/* Optional AM/PM tag inside bottom-left */}
        {tag && (
          <span
            className="pointer-events-none absolute bottom-[4.5%] left-[5.5%] z-20 font-semibold tracking-wider select-none"
            style={{
              fontFamily: 'var(--ui-font)',
              fontSize: 'clamp(0.7rem, 4.4cqh, 1.35rem)',
              color: 'var(--digit)',
              opacity: 0.78,
            }}
          >
            {tag}
          </span>
        )}
      </div>

      {/* Retro mechanical brass hinge pins on card outer left/right edges */}
      {showHingePins && (
        <>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -left-[3px] z-20 h-[14px] w-[6px] -translate-y-1/2 rounded-[2px]"
            style={{ backgroundColor: 'var(--bezel)' }}
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 -right-[3px] z-20 h-[14px] w-[6px] -translate-y-1/2 rounded-[2px]"
            style={{ backgroundColor: 'var(--bezel)' }}
          />
        </>
      )}
    </div>
  );
}
