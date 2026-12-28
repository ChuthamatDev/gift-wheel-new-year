import { useEffect, useMemo } from 'react';
import { Briefcase, Sparkles, X } from 'lucide-react';
import { ALL_CAREERS } from '../../constants/careersData';
import { CareerPhoto } from './CareerDetailModal';

export function CareerGalleryModal({
  isOpen,
  isSubModalOpen,
  careerAssignments,
  assignments,
  myIdentity,
  onSelectCareer,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen || isSubModalOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, isSubModalOpen, onClose]);

  const ownerByCareerId = useMemo(() => {
    const map = {};
    for (const [person, career] of Object.entries(careerAssignments || {})) {
      if (career?.id) {
        map[career.id] = map[career.id]
          ? `${map[career.id]}, ${person}`
          : person;
      }
    }
    return map;
  }, [careerAssignments]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-zinc-950/65"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop bg-white w-full max-w-3xl max-h-[88dvh] flex flex-col rounded-2xl border-2 border-zinc-900 overflow-hidden"
      >
        {/* Header */}
        <div className="px-4 sm:px-5 py-3.5 bg-[#FAF8F5] border-b border-[#E6E1D6] flex items-start justify-between gap-3 shrink-0">
          <div>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 border border-amber-300 text-amber-900 text-[11px] font-bold mb-1">
              <Sparkles className="w-3 h-3" />
              <span>กิจกรรมเสริม • ไม่บังคับหมุน</span>
            </span>
            <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 flex items-center gap-1.5">
              <Briefcase className="w-5 h-5 text-amber-600 shrink-0" />
              <span>รวมตัวอย่างทั้ง {ALL_CAREERS.length} อาชีพสุดปั่น</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              แตะที่การ์ดเพื่อดูภาพเต็ม ไอเดียพร็อพแต่งกาย และแคปชันแซวได้อิสระโดยไม่ต้องหมุนก่อน
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Grid */}
        <div className="p-3.5 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3">
          {ALL_CAREERS.map((career, idx) => {
            const owner = ownerByCareerId[career.id] || null;
            return (
              <button
                key={career.id}
                type="button"
                onClick={() =>
                  onSelectCareer({
                    name: owner || null,
                    career,
                    color: owner ? assignments?.[owner] || null : null,
                    isMe: Boolean(owner && owner === myIdentity),
                  })
                }
                className="group text-left bg-white rounded-xl border border-[#E6E1D6] hover:border-zinc-900 overflow-hidden flex flex-col transition-colors cursor-pointer"
              >
                <div className="relative border-b border-[#E6E1D6]">
                  <CareerPhoto
                    career={career}
                    className="h-28 sm:h-32"
                    lazy
                  />
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-zinc-950/80 text-white text-[10px] font-bold tabular-nums">
                    #{idx + 1}
                  </span>
                  {owner && (
                    <span className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-emerald-600 text-white text-[10px] font-bold max-w-[85%] truncate">
                      {owner}
                    </span>
                  )}
                </div>

                <div className="p-2.5 flex flex-col gap-0.5 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: career.hex }}
                    />
                    <span className="font-display font-bold text-xs sm:text-sm text-zinc-900 truncate">
                      {career.wheelLabel}
                    </span>
                  </div>
                  <p className="text-[11px] text-zinc-500 line-clamp-2 leading-snug">
                    {career.title}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#FAF8F5] border-t border-[#E6E1D6] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            ปิดแกลเลอรี
          </button>
        </div>
      </div>
    </div>
  );
}
