import { useEffect, useState } from 'react';
import { Briefcase, Flame, Shirt, X } from 'lucide-react';
import { getCareerImage } from '../../constants/careerImages';

export function CareerPhoto({
  career,
  className = 'h-52 sm:h-60',
  lazy = false,
}) {
  const [hasError, setHasError] = useState(false);
  const imgMeta = career ? getCareerImage(career.id) : null;

  useEffect(() => {
    setHasError(false);
  }, [career?.id]);

  if (!imgMeta || hasError) {
    return (
      <div
        className={`w-full ${className} flex items-center justify-center`}
        style={{
          backgroundColor: career?.hex || '#18181B',
          color: career?.text || '#FFFFFF',
        }}
      >
        <Briefcase className="w-10 h-10 opacity-75" />
      </div>
    );
  }

  const isContain = imgMeta.fit === 'contain';

  return (
    <div
      className={`w-full ${className} overflow-hidden flex items-center justify-center ${
        isContain ? 'bg-white p-3 sm:p-4' : 'bg-zinc-950'
      }`}
    >
      <img
        src={imgMeta.src}
        alt={career.title}
        loading={lazy ? 'lazy' : 'eager'}
        decoding="async"
        onError={() => setHasError(true)}
        className={
          isContain
            ? 'w-full h-full object-contain'
            : 'w-full h-full object-cover object-top'
        }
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
        className="modal-pop bg-white w-full max-w-[350px] sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900"
      >
        {/* Career Reference Photo + Close Button */}
        <div className="relative border-b border-zinc-200">
          <CareerPhoto career={career} className="h-52 sm:h-60" />
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-zinc-950/75 hover:bg-zinc-950 text-white transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <span
            className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border border-black/20"
            style={{
              backgroundColor: career.hex,
              color: career.text,
            }}
          >
            <Briefcase className="w-3 h-3" />
            <span>{career.badge}</span>
          </span>
        </div>

        {/* Career Title Strip */}
        <div
          className="px-4 py-3 text-center border-b border-black/10"
          style={{
            backgroundColor: career.hex,
            color: career.text,
          }}
        >
          <h3 className="font-display text-xl sm:text-2xl font-bold tracking-tight leading-snug">
            {career.title}
          </h3>
        </div>

        {/* Details Body */}
        <div className="p-4 sm:p-5 flex flex-col gap-3">
          {name && (
            <div className="text-center">
              <p className="text-xs text-zinc-500">ผู้รับบทบาทแต่งกายเข้างาน</p>
              <div className="mt-0.5 flex items-center justify-center flex-wrap gap-1.5">
                <span className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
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
                    ธีม{color.name}
                  </span>
                )}
              </div>
            </div>
          )}

          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-xs sm:text-sm text-zinc-700 leading-relaxed flex items-start gap-2.5">
            <Shirt className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800 mb-0.5">
                ไอเดียชุด &amp; พร็อพแต่งกาย
              </p>
              <p>{career.props}</p>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 text-xs sm:text-sm text-zinc-800 leading-relaxed flex items-start gap-2.5">
            <Flame className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            <p className="font-medium">{career.roast}</p>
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
    </div>
  );
}
