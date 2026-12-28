import { useEffect, useState } from 'react';
import { Briefcase, X } from 'lucide-react';
import { getCareerImage } from '../../constants/careerImages';

/**
 * Fixed square aspect-ratio image container using object-contain so portrait,
 * square, landscape, and transparent PNG crests always render 100% uncropped
 * inside identical dimensions.
 */
export function CareerPhoto({ career, className = '', lazy = false }) {
  const [hasError, setHasError] = useState(false);
  const imgMeta = career ? getCareerImage(career.id) : null;

  useEffect(() => {
    setHasError(false);
  }, [career?.id]);

  if (!imgMeta || hasError) {
    return (
      <div
        className={`w-full aspect-square flex items-center justify-center ${className}`}
        style={{
          backgroundColor: career?.hex || '#18181B',
          color: career?.text || '#FFFFFF',
        }}
      >
        <Briefcase className="w-10 h-10 opacity-75" />
      </div>
    );
  }

  const isCrest = imgMeta.fit === 'contain';

  return (
    <div
      className={`w-full aspect-square overflow-hidden flex items-center justify-center ${
        isCrest ? 'bg-white p-3 sm:p-4' : 'bg-zinc-950'
      } ${className}`}
    >
      <img
        src={imgMeta.src}
        alt={career.title}
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        onError={() => setHasError(true)}
        className="w-full h-full object-contain"
      />
    </div>
  );
}

export function CareerDetailModal({ personCareer, onClose }) {
  useEffect(() => {
    if (!personCareer) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [personCareer, onClose]);

  if (!personCareer) return null;

  const { name, career, color, isMe } = personCareer;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[55] flex items-center justify-center p-3 sm:p-4 bg-zinc-950/65"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop bg-white w-full max-w-[340px] sm:max-w-[360px] max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-4 sm:p-5 flex flex-col items-center gap-3.5 text-center relative"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="ปิดหน้าต่าง"
          className="absolute top-3 right-3 z-10 p-1.5 rounded-lg bg-zinc-950/75 hover:bg-zinc-950 text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Fixed 1:1 Square Uncropped Photo */}
        <div className="w-full max-w-[300px] mx-auto rounded-xl overflow-hidden border border-[#E6E1D6]">
          <CareerPhoto career={career} />
        </div>

        {/* Career Name & Owner */}
        <div className="w-full flex flex-col items-center gap-1.5">
          <h3 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 leading-snug">
            {career.title}
          </h3>

          {name && (
            <div className="flex items-center justify-center flex-wrap gap-1.5">
              <span className="text-sm font-semibold text-zinc-600">
                {name}
              </span>
              {isMe && (
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[11px] font-bold">
                  คุณ
                </span>
              )}
              {color && (
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold border border-black/15"
                  style={{
                    backgroundColor: color.hex,
                    color: color.text,
                  }}
                >
                  {color.name}
                </span>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm transition-colors cursor-pointer"
        >
          ปิดหน้าต่าง
        </button>
      </div>
    </div>
  );
}
