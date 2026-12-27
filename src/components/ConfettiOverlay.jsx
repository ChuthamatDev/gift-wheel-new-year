import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';

const CONFETTI_COLORS = [
  '#DC2626',
  '#EA580C',
  '#EAB308',
  '#16A34A',
  '#0284C7',
  '#9333EA',
  '#DB2777',
  '#18181B',
];

export const ConfettiOverlay = forwardRef(function ConfettiOverlay(_, ref) {
  const canvasRef = useRef(null);
  const particlesRef = useRef([]);
  const animIdRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handleResize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    handleResize();
    window.addEventListener('resize', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      if (animIdRef.current) {
        cancelAnimationFrame(animIdRef.current);
      }
    };
  }, []);

  useImperativeHandle(ref, () => ({
    launch() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;

      for (let i = 0; i < 110; i++) {
        particlesRef.current.push({
          x: window.innerWidth * (0.2 + Math.random() * 0.6),
          y: window.innerHeight * 0.35 + (Math.random() - 0.5) * 90,
          vx: (Math.random() - 0.5) * 14,
          vy: -Math.random() * 13 - 4,
          size: Math.random() * 7 + 5,
          color:
            CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rotation: Math.random() * 360,
          rotSpeed: (Math.random() - 0.5) * 12,
          gravity: 0.32,
          opacity: 1,
        });
      }

      if (!animIdRef.current) {
        const tick = () => {
          const ctx = canvas.getContext('2d');
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const particles = particlesRef.current;
          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.vy += p.gravity;
            p.vx *= 0.99;
            p.rotation += p.rotSpeed;
            p.opacity -= 0.0085;

            if (p.opacity <= 0 || p.y > canvas.height + 20) {
              particles.splice(i, 1);
              continue;
            }

            ctx.save();
            ctx.globalAlpha = Math.max(0, p.opacity);
            ctx.translate(p.x, p.y);
            ctx.rotate((p.rotation * Math.PI) / 180);
            ctx.fillStyle = p.color;
            ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
            ctx.restore();
          }

          if (particles.length > 0) {
            animIdRef.current = requestAnimationFrame(tick);
          } else {
            animIdRef.current = null;
            ctx.clearRect(0, 0, canvas.width, canvas.height);
          }
        };
        animIdRef.current = requestAnimationFrame(tick);
      }
    },
  }));

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-full h-full pointer-events-none z-[60]"
    />
  );
});
