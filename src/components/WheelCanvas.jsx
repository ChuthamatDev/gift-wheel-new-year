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
  mode,
  canSpin,
  isSpinning,
  spinDisabledReason,
  onSpinStart,
  onTick,
  onSpinComplete,
  buttonLabel,
}) {
  const wrapperRef = useRef(null);
  const canvasRef = useRef(null);
  const pointerRef = useRef(null);
  const rotationRef = useRef(0);
  const [canvasSize, setCanvasSize] = useState(380);

  // Reset wheel rotation smoothly when switching mode
  useEffect(() => {
    if (!isSpinning) {
      rotationRef.current = 0;
    }
  }, [mode, isSpinning]);

  const drawWheel = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.width / dpr;
    const height = canvas.height / dpr;
    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(cx, cy) - 4;

    ctx.clearRect(0, 0, width, height);

    const count = segments.length;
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
      ctx.font = `600 ${Math.max(14, radius * 0.095)}px Kanit, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const msg =
        mode === 'color' ? 'สุ่มครบทั้ง 9 คนแล้ว' : 'สุ่มครบทุกคนแล้ว';
      ctx.fillText(msg, cx, cy - 36);
      ctx.restore();
      return;
    }

    const arc = (2 * Math.PI) / count;
    const currentRotation = rotationRef.current;

    for (let i = 0; i < count; i++) {
      const seg = segments[i];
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
        13,
        Math.min(22, radius * (count <= 4 ? 0.13 : 0.11))
      );
      ctx.font = `700 ${fontSize}px Kanit, sans-serif`;
      ctx.fillText(seg.label, radius - 22, 0);
      ctx.restore();
    }

    // Solid brass-like pins around perimeter
    for (let i = 0; i < count; i++) {
      const pegAngle = currentRotation + i * arc;
      const px = cx + (radius - 7) * Math.cos(pegAngle);
      const py = cy + (radius - 7) * Math.sin(pegAngle);

      ctx.save();
      ctx.beginPath();
      ctx.arc(px, py, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#FAF8F5';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#18181B';
      ctx.stroke();
      ctx.restore();
    }
  }, [segments, mode]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;

    const updateSize = () => {
      const rect = wrapper.getBoundingClientRect();
      const nextSize = Math.max(240, Math.floor(rect.width - 16));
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
    drawWheel();
  }, [canvasSize, drawWheel]);

  const triggerPointerBounce = () => {
    const el = pointerRef.current;
    if (!el) return;
    el.classList.remove('pointer-tick');
    void el.offsetWidth;
    el.classList.add('pointer-tick');
  };

  const handleSpin = () => {
    if (isSpinning || !canSpin || segments.length === 0) return;

    const allowed = onSpinStart();
    if (!allowed) return;

    const frozenSegments = [...segments];
    const extraSpins = 6 + Math.floor(Math.random() * 4);
    const randomOffset = Math.random() * 2 * Math.PI;
    const startRot = rotationRef.current;
    const targetRot = startRot + extraSpins * 2 * Math.PI + randomOffset;
    const duration = 4800 + Math.random() * 800;
    const startTime = performance.now();

    let lastTickIndex = getIndexAtPointer(startRot, frozenSegments.length);

    const animate = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const easeOut = 1 - Math.pow(1 - progress, 3);
      rotationRef.current = startRot + (targetRot - startRot) * easeOut;

      drawWheel();

      const currentIndex = getIndexAtPointer(
        rotationRef.current,
        frozenSegments.length
      );
      if (currentIndex !== lastTickIndex) {
        lastTickIndex = currentIndex;
        onTick();
        triggerPointerBounce();
      }

      if (progress < 1) {
        requestAnimationFrame(animate);
      } else {
        rotationRef.current = rotationRef.current % (2 * Math.PI);
        drawWheel();
        const winningIdx = getIndexAtPointer(
          rotationRef.current,
          frozenSegments.length
        );
        onSpinComplete(frozenSegments[winningIdx]);
      }
    };

    requestAnimationFrame(animate);
  };

  return (
    <div className="flex flex-col items-center w-full">
      <div className="relative w-full max-w-[420px] aspect-square flex items-center justify-center my-2 select-none">
        {/* Pointer */}
        <div
          ref={pointerRef}
          className="absolute -top-3 left-1/2 -translate-x-1/2 z-30 pointer-events-none"
        >
          <svg
            width="42"
            height="48"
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
          className="w-full h-full rounded-full p-2 bg-zinc-900 border-4 border-zinc-900 relative flex items-center justify-center"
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
      <div className="w-full max-w-sm mt-5 flex flex-col items-center gap-2">
        <button
          type="button"
          onClick={handleSpin}
          disabled={!canSpin || isSpinning}
          className="w-full py-3.5 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 active:translate-y-px disabled:bg-zinc-200 disabled:text-zinc-500 text-white font-display font-bold text-lg tracking-wide transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {buttonLabel}
        </button>
        {spinDisabledReason ? (
          <p className="text-xs text-zinc-500 text-center">{spinDisabledReason}</p>
        ) : (
          <p className="text-xs text-zinc-500 text-center">
            กดปุ่มด้านบนหรือคลิกที่วงล้อเพื่อหมุน (หมุนได้คนละ 1 ครั้งเท่านั้น)
          </p>
        )}
      </div>
    </div>
  );
}
