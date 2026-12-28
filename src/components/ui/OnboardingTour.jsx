import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Compass, X } from 'lucide-react';
import { TOUR_STEPS } from '../../constants/tourSteps';

const SPOTLIGHT_PADDING = 6;
const CARD_WIDTH_DESKTOP = 336;
const ESTIMATED_CARD_HEIGHT = 215;

function computeTooltipPosition(rect, viewportW, viewportH) {
  const isMobile = viewportW < 640;

  if (isMobile) {
    // On mobile, anchor full-width card cleanly at top or bottom opposite the spotlight target
    const targetCenterY = rect ? rect.top + rect.height / 2 : viewportH / 2;
    const placeAtTop = targetCenterY > viewportH * 0.52;
    return {
      left: 12,
      right: 12,
      ...(placeAtTop ? { top: 12 } : { bottom: 12 }),
    };
  }

  if (!rect) {
    return {
      top: Math.max(24, (viewportH - ESTIMATED_CARD_HEIGHT) / 2),
      left: Math.max(16, (viewportW - CARD_WIDTH_DESKTOP) / 2),
      width: CARD_WIDTH_DESKTOP,
    };
  }

  const gap = 14;
  const margin = 16;
  const paddedTop = rect.top - SPOTLIGHT_PADDING;
  const paddedBottom = rect.bottom + SPOTLIGHT_PADDING;
  const paddedLeft = rect.left - SPOTLIGHT_PADDING;
  const paddedRight = rect.right + SPOTLIGHT_PADDING;

  const spaceBelow = viewportH - paddedBottom;
  const spaceAbove = paddedTop;
  const spaceRight = viewportW - paddedRight;
  const spaceLeft = paddedLeft;

  const clampLeft = (val) =>
    Math.min(Math.max(val, margin), viewportW - CARD_WIDTH_DESKTOP - margin);
  const clampTop = (val) =>
    Math.min(Math.max(val, margin), viewportH - ESTIMATED_CARD_HEIGHT - margin);

  // 1. Prefer below target
  if (spaceBelow >= ESTIMATED_CARD_HEIGHT + gap) {
    return {
      top: paddedBottom + gap,
      left: clampLeft(rect.left + rect.width / 2 - CARD_WIDTH_DESKTOP / 2),
      width: CARD_WIDTH_DESKTOP,
    };
  }

  // 2. Above target
  if (spaceAbove >= ESTIMATED_CARD_HEIGHT + gap) {
    return {
      top: Math.max(margin, paddedTop - ESTIMATED_CARD_HEIGHT - gap),
      left: clampLeft(rect.left + rect.width / 2 - CARD_WIDTH_DESKTOP / 2),
      width: CARD_WIDTH_DESKTOP,
    };
  }

  // 3. To the right (great for tall Wheel on left)
  if (spaceRight >= CARD_WIDTH_DESKTOP + gap + margin) {
    return {
      top: clampTop(rect.top + rect.height / 2 - ESTIMATED_CARD_HEIGHT / 2),
      left: paddedRight + gap,
      width: CARD_WIDTH_DESKTOP,
    };
  }

  // 4. To the left (great for tall Results / Host panel on right)
  if (spaceLeft >= CARD_WIDTH_DESKTOP + gap + margin) {
    return {
      top: clampTop(rect.top + rect.height / 2 - ESTIMATED_CARD_HEIGHT / 2),
      left: Math.max(margin, paddedLeft - CARD_WIDTH_DESKTOP - gap),
      width: CARD_WIDTH_DESKTOP,
    };
  }

  // 5. Fallback bottom-center
  return {
    bottom: 16,
    left: clampLeft((viewportW - CARD_WIDTH_DESKTOP) / 2),
    width: CARD_WIDTH_DESKTOP,
  };
}

export function OnboardingTour({ isOpen, onComplete }) {
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState(null);
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }));

  const currentStep = TOUR_STEPS[stepIndex] || TOUR_STEPS[0];
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TOUR_STEPS.length - 1;

  // Reset to step 0 whenever reopened
  useEffect(() => {
    if (isOpen) {
      setStepIndex(0);
    }
  }, [isOpen]);

  const measureTarget = useCallback(() => {
    if (!isOpen || !currentStep) return;
    setViewport({ w: window.innerWidth, h: window.innerHeight });

    const el = document.querySelector(currentStep.target);
    if (!el) {
      setTargetRect(null);
      return;
    }

    const r = el.getBoundingClientRect();
    // Clamp highlight box vertically so very tall panels still spotlight cleanly on mobile
    const maxHeight = Math.min(r.height, window.innerHeight * 0.56);
    setTargetRect({
      top: r.top,
      left: r.left,
      width: r.width,
      height: maxHeight,
      bottom: r.top + maxHeight,
      right: r.left + r.width,
    });
  }, [isOpen, currentStep]);

  // Smooth-scroll target element into view on each step change, then re-measure
  useEffect(() => {
    if (!isOpen || !currentStep) return;

    const el = document.querySelector(currentStep.target);
    if (el) {
      const r = el.getBoundingClientRect();
      const needsScroll =
        r.top < 16 || r.bottom > window.innerHeight - 16 || r.height > window.innerHeight * 0.65;
      if (needsScroll) {
        el.scrollIntoView({
          behavior: 'smooth',
          block: window.innerWidth < 640 ? 'center' : 'nearest',
        });
      }
    }

    measureTarget();
    const t1 = setTimeout(measureTarget, 160);
    const t2 = setTimeout(measureTarget, 420);

    window.addEventListener('resize', measureTarget);
    window.addEventListener('scroll', measureTarget, true);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', measureTarget);
      window.removeEventListener('scroll', measureTarget, true);
    };
  }, [isOpen, currentStep, measureTarget]);

  const handleNext = useCallback(() => {
    if (isLast) {
      onComplete();
    } else {
      setStepIndex((prev) => Math.min(prev + 1, TOUR_STEPS.length - 1));
    }
  }, [isLast, onComplete]);

  const handlePrev = useCallback(() => {
    setStepIndex((prev) => Math.max(prev - 1, 0));
  }, []);

  // Keyboard navigation
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onComplete();
      } else if (e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        handleNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onComplete, handleNext, handlePrev]);

  if (!isOpen) return null;

  const cutout = targetRect
    ? {
        x: Math.max(4, targetRect.left - SPOTLIGHT_PADDING),
        y: Math.max(4, targetRect.top - SPOTLIGHT_PADDING),
        w: Math.min(
          viewport.w - 8,
          targetRect.width + SPOTLIGHT_PADDING * 2
        ),
        h: Math.min(
          viewport.h - 8,
          targetRect.height + SPOTLIGHT_PADDING * 2
        ),
      }
    : null;

  const tooltipStyle = computeTooltipPosition(targetRect, viewport.w, viewport.h);

  return (
    <div
      className="fixed inset-0 z-[62]"
      role="dialog"
      aria-modal="true"
      aria-label="คู่มือแนะนำการใช้งาน"
    >
      {/* Crisp SVG Spotlight Backdrop */}
      <svg
        onClick={onComplete}
        className="fixed inset-0 w-full h-full cursor-pointer"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <mask id="onboarding-tour-mask">
            <rect width="100%" height="100%" fill="white" />
            {cutout && (
              <rect
                x={cutout.x}
                y={cutout.y}
                width={cutout.w}
                height={cutout.h}
                rx="14"
                ry="14"
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="rgba(9, 9, 11, 0.68)"
          mask="url(#onboarding-tour-mask)"
        />
      </svg>

      {/* Crisp Amber Highlight Ring around Active Element */}
      {cutout && (
        <div
          style={{
            top: cutout.y,
            left: cutout.x,
            width: cutout.w,
            height: cutout.h,
          }}
          className="fixed pointer-events-none rounded-[14px] border-2 border-amber-400 transition-all duration-200"
        />
      )}

      {/* Responsive Tooltip Card (Clean Editorial Light) */}
      <div
        style={tooltipStyle}
        onClick={(e) => e.stopPropagation()}
        className="fixed z-[63] modal-pop bg-white rounded-2xl border-2 border-zinc-900 p-4 sm:p-5 flex flex-col gap-3"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-400 border border-zinc-900 text-zinc-950 text-[11px] font-bold">
              <Compass className="w-3 h-3" />
              <span>{currentStep.badge}</span>
            </span>
            <span className="text-[11px] font-semibold text-zinc-400 tabular-nums">
              {stepIndex + 1} / {TOUR_STEPS.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onComplete}
            aria-label="ปิดคู่มือ"
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <h3 className="font-display text-base sm:text-lg font-bold text-zinc-900 leading-snug">
            {currentStep.title}
          </h3>
          <p className="text-xs sm:text-sm text-zinc-600 mt-1 leading-relaxed">
            {currentStep.description}
          </p>
        </div>

        {/* Step Progress Dots */}
        <div className="flex items-center gap-1.5">
          {TOUR_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIndex(idx)}
              aria-label={`ไปยังขั้นตอนที่ ${idx + 1}`}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                idx === stepIndex
                  ? 'w-6 bg-zinc-900'
                  : idx < stepIndex
                    ? 'w-2.5 bg-amber-400'
                    : 'w-2 bg-zinc-200'
              }`}
            />
          ))}
        </div>

        {/* Navigation Buttons */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={onComplete}
            className="text-xs font-medium text-zinc-500 hover:text-zinc-900 underline cursor-pointer px-1"
          >
            ข้ามคู่มือ
          </button>

          <div className="flex items-center gap-1.5">
            {!isFirst && (
              <button
                type="button"
                onClick={handlePrev}
                className="px-3 py-1.5 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-800 text-xs font-semibold inline-flex items-center gap-1 transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>ก่อนหน้า</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleNext}
              className="px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <span>{isLast ? 'เริ่มใช้งานเลย!' : 'ถัดไป'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
