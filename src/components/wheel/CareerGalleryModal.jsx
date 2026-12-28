import { useEffect, useMemo } from 'react';
import { Briefcase, ChevronRight, Image as ImageIcon, Sparkles, X } from 'lucide-react';
import { ALL_CAREERS } from '../../constants/careersData';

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

  const ownersByCareerId = useMemo(() => {
    const map = {};
    for (const [person, career] of Object.entries(careerAssignments || {})) {
      if (career?.id) {
        if (!map[career.id]) map[career.id] = [];
        map[career.id].push(person);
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
        className="modal-pop bg-white w-full max-w-2xl max-h-[86dvh] flex flex-col rounded-2xl border-2 border-zinc-900 overflow-hidden"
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
              <span>รายการอาชีพทั้งหมด ({ALL_CAREERS.length} อาชีพ)</span>
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              แตะที่ชื่ออาชีพเพื่อเปิดดูรูปภาพประกอบ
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

        {/* Clean Scrollable Career List (tap any row to view full square photo) */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {ALL_CAREERS.map((career, idx) => {
              const owners = ownersByCareerId[career.id] || [];
              const primaryOwner = owners[0] || null;
              const ownerLabel = owners.join(', ');

              return (
                <button
                  key={career.id}
                  type="button"
                  onClick={() =>
                    onSelectCareer({
                      name: ownerLabel || null,
                      career,
                      color:
                        owners.length === 1 && primaryOwner
                          ? assignments?.[primaryOwner] || null
                          : null,
                      isMe: owners.includes(myIdentity),
                    })
                  }
                  className="group w-full text-left px-3 py-2.5 rounded-xl bg-white hover:bg-[#FAF8F5] border border-[#E6E1D6] hover:border-zinc-900 flex items-center justify-between gap-2.5 transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rounded-full bg-[#F4F1EA] text-zinc-700 text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                      {idx + 1}
                    </span>
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: career.hex }}
                    />
                    <div className="min-w-0">
                      <p className="font-display font-bold text-sm text-zinc-900 truncate">
                        {career.title}
                      </p>
                      {ownerLabel && (
                        <p className="text-[11px] font-semibold text-emerald-700 truncate">
                          สุ่มได้โดย: {ownerLabel}
                        </p>
                      )}
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#FAF8F5] group-hover:bg-zinc-900 group-hover:text-white border border-[#E6E1D6] group-hover:border-zinc-900 text-[11px] font-semibold text-zinc-700 transition-colors shrink-0">
                    <ImageIcon className="w-3 h-3" />
                    <span>ดูรูป</span>
                    <ChevronRight className="w-3 h-3" />
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-5 py-3 bg-[#FAF8F5] border-t border-[#E6E1D6] flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
