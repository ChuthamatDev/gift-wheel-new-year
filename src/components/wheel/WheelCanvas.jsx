import { useCallback, useEffect, useRef, useState } from 'react';

function getIndexAtPointer(rotation, count) {
  if (count <= 0) return -1;
  const arc = (2 * Math.PI) / count;
  const pointerAngle = 1.5 * Math.PI;
  const normalizedRot =
    ((rotation % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const relAngle = (pointerAngle - normalizedRot + 2 * Math.PI) % (2 * Math.PI);
  return Math.floor(relAngle / arc) % count;
}

export function WheelCanvas({
  segments,
  canSpin,
  isSpinning,
  onSpinStart,
  onTick,
  onSpinComplete,
  buttonLabel,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef(null);
  const rotationRef = useRef(0);
  const rafIdRef = useRef(null);
  const isSpinningRef = useRef(false);
  const activeSegmentsRef = useRef(segments);
  const onTickRef = useRef(onTick);
  const onSpinCompleteRef = useRef(onSpinComplete);
  const [canvasSize, setCanvasSize] = useState(360);

  useEffect(() => {
    onTickRef.current = onTick;
    onSpinCompleteRef.current = onSpinComplete;
  }, [onTick, onSpinComplete]);

  useEffect(() => {
    return () => {
      isSpinningRef.current = false;
      if (rafIdRef.current) {
        cancelAnimationFrame(rafIdRef.current);
      }
    };
  }, []);

  const drawWheel = useCallback((segmentsToDraw) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const list = segmentsToDraw || activeSegmentsRef.current;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(cx, cy) - 4;

    ctx.clearRect(0, 0, width, height);

    const count = list.length;
    if (count === 0) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = '#F4F1EA';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#D6CFC2';
      ctx.stroke();

      ctx.fillStyle = '#71717A';
      ctx.font = `600 ${Math.max(14, radius * 0.095)}px "IBM Plex Sans Thai", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ไม่มีรายการในวงล้อ', cx, cy - 36);
      ctx.restore();
      return;
    }

    if (count === 1) {
      const seg = list[0];
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      ctx.fillStyle = seg.hex;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#FAF8F5';
      ctx.stroke();

      ctx.fillStyle = seg.text;
      ctx.font = `700 ${Math.max(18, radius * 0.14)}px "IBM Plex Sans Thai", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(seg.label, cx, cy - radius * 0.45);
      ctx.restore();
      return;
    }

    const arc = (2 * Math.PI) / count;
    const currentRotation = rotationRef.current;

    for (let i = 0; i < count; i++) {
      const seg = list[i];
      const startAngle = currentRotation + i * arc;
      const endAngle = startAngle + arc;

      ctx.save();
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, radius, startAngle, endAngle);
      ctx.closePath();

      ctx.fillStyle = seg.hex;
      ctx.fill();

      ctx.lineWidth = 2;
      ctx.strokeStyle = seg.hex === '#FFFFFF' ? '#E4E4E7' : '#FAF8F5';
      ctx.stroke();

      ctx.translate(cx, cy);
      ctx.rotate(startAngle + arc / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = seg.text;

      const fontSize = Math.max(
        10,
        Math.min(
          20,
          radius *
            (count >= 16
              ? 0.068
              : count >= 10
                ? 0.088
                : count <= 4
                  ? 0.13
                  : 0.105)
        )
      );
      ctx.font = `700 ${fontSize}px "IBM Plex Sans Thai", sans-serif`;
      const textInset = count >= 16 ? 13 : 18;
      const maxLabelWidth = Math.max(48, radius - (count >= 16 ? 56 : 66));
      ctx.fillText(seg.label, radius - textInset, 0, maxLabelWidth);
      ctx.restore();
    }

    // Perimeter pins
    const pegRadius = count >= 16 ? 3 : 4;
    for (let i = 0; i < count; i++) {
      const pegAngle = currentRotation + i * arc;
      const px = cx + (radius - 6) * Math.cos(pegAngle);
      const py = cy + (radius - 6) * Math.sin(pegAngle);

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, pegRadius, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F5';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#18181B';
      ctx.stroke();
      ctx.restore();
    }
  }, []);

  // Only sync visual segments when NOT mid-spin so cross-tab updates never desync the animation
  useEffect(() => {
    if (!isSpinningRef.current) {
      activeSegmentsRef.current = segments;
      drawWheel(segments);
    }
  }, [segments, drawWheel]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const updateSize = () => {
      const nextSize = Math.max(220, Math.floor(wrapper.clientWidth - 12));
      setCanvasSize(nextSize);
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = canvasSize * dpr;
    canvas.height = canvasSize * dpr;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawWheel(activeSegmentsRef.current);
  }, [canvasSize, drawWheel]);

  // Redraw once Google Fonts finish loading so canvas text never sticks in fallback font
  useEffect(() => {
    let active = true;
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (active) drawWheel(activeSegmentsRef.current);
      });
    }
    return () => {
      active = false;
    };
  }, [drawWheel]);

  const triggerPointerBounce = () => {
    const el = pointerRef.current;
    if (!el) return;
    el.classList.remove('pointer-tick');
    void el.offsetWidth;
    el.classList.add('pointer-tick');
  };

  const handleSpin = () => {
    if (isSpinningRef.current || isSpinning || !canSpin || segments.length === 0) {
      return;
    }

    const allowed = onSpinStart();
    if (!allowed) return;

    isSpinningRef.current = true;
    const frozenSegments = [...segments];
    activeSegmentsRef.current = frozenSegments;

    const extraSpins = 6 + Math.floor(Math.random() * 4);
    const randomOffset = Math.random() * 2 * Math.PI;
    const startRot = rotationRef.current;
    const targetRot = startRot + extraSpins * 2 * Math.PI + randomOffset;
    const duration = 4800 + Math.random() * 800;
    const startTime = performance.now();

    let lastTickIndex = getIndexAtPointer(startRot, frozenSegments.length);

    const animate = (now) => {
      if (!isSpinningRef.current) return;

      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      rotationRef.current = startRot + (targetRot - startRot) * easeOut;

      drawWheel(frozenSegments);

      const currentIndex = getIndexAtPointer(
        rotationRef.current,
        frozenSegments.length
      );
      if (currentIndex !== lastTickIndex) {
        lastTickIndex = currentIndex;
        onTickRef.current();
        triggerPointerBounce();
      }

      if (progress < 1) {
        rafIdRef.current = requestAnimationFrame(animate);
      } else {
        rafIdRef.current = null;
        isSpinningRef.current = false;
        rotationRef.current = rotationRef.current % (2 * Math.PI);
        drawWheel(frozenSegments);
        const winningIdx = getIndexAtPointer(
          rotationRef.current,
          frozenSegments.length
        );
        onSpinCompleteRef.current(frozenSegments[winningIdx]);
      }
    };

    rafIdRef.current = requestAnimationFrame(animate);
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-[320px] sm:max-w-[360px] lg:max-w-[375px] aspect-square flex items-center justify-center my-1.5 select-none">
        {/* Pointer */}
        <div
          ref={pointerRef}
          className="absolute -top-3.5 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
        >
          <svg
            width="38"
            height="44"
            viewBox="0 0 42 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M21 46L4 12C2.2 8.2 5 3.5 9.2 3.5H32.8C37 3.5 39.8 8.2 38 12L21 46Z"
              fill="#DC2626"
              stroke="#18181B"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="21" cy="14" r="4" fill="#FAF8F5" />
          </svg>
        </div>

        {/* Solid rim */}
        <div
          ref={wrapperRef}
          className="w-full h-full rounded-full p-1.5 bg-zinc-900 border-2 border-zinc-900 relative flex items-center justify-center"
        >
          <canvas
            ref={canvasRef}
            onClick={handleSpin}
            style={{ width: canvasSize, height: canvasSize }}
            className={`rounded-full block ${
              canSpin && !isSpinning ? 'cursor-pointer' : 'cursor-default'
            }`}
          />

          {/* Center hub button */}
          <button
            type="button"
            onClick={handleSpin}
            disabled={!canSpin || isSpinning}
            className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-200 disabled:text-zinc-400 border-4 border-zinc-900 flex items-center justify-center text-zinc-950 font-display font-bold text-sm sm:text-base transition-colors z-20 cursor-pointer disabled:cursor-not-allowed"
          >
            {isSpinning ? '...' : 'หมุน!'}
          </button>
        </div>
      </div>

      {/* Main action button */}
      <div className="w-full max-w-sm mt-3.5 flex flex-col items-center">
        <button
          type="button"
          onClick={handleSpin}
          disabled={!canSpin || isSpinning}
          className="w-full py-3 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 active:translate-y-px disabled:bg-zinc-200 disabled:text-zinc-500 text-white font-display font-bold text-base sm:text-lg tracking-wide transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}
