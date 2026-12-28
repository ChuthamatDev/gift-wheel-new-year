import {
  Briefcase,
  ChevronRight,
  Images,
  Info,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { ALL_CAREERS } from '../../constants/careersData';

export function CareerResultsPanel({
  participants,
  assignments,
  careerAssignments,
  myIdentity,
  isSpinning,
  isAdmin,
  onPreviewCareer,
  onOpenGallery,
  onRequestResetCareers,
}) {
  const assignedCount = Object.keys(careerAssignments || {}).length;

  return (
    <div
      data-tour="results"
      className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 flex items-center gap-1.5 truncate">
            <Briefcase className="w-5 h-5 text-amber-600 shrink-0" />
            <span>ตารางอาชีพแต่งกาย ({participants.length} คน)</span>
          </h2>
          {isAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-[10px] font-bold shrink-0">
              <ShieldCheck className="w-3 h-3" />
              <span>Admin</span>
            </span>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold shrink-0">
          สุ่มแล้ว {assignedCount} คน
        </span>
      </div>

      {/* Optional Activity Banner + 20-Career Gallery Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
        <span className="text-xs text-zinc-600">
          <strong className="text-zinc-900">กิจกรรมเสริม ไม่บังคับหมุน</strong>{' '}
          • ใครอยากร่วมสนุกค่อยกดหมุน
        </span>
        <button
          type="button"
          onClick={onOpenGallery}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white hover:bg-zinc-900 hover:text-white border border-[#E6E1D6] hover:border-zinc-900 text-xs font-semibold text-zinc-800 transition-colors cursor-pointer shrink-0"
        >
          <Images className="w-3.5 h-3.5" />
          <span>ดูรายชื่อ {ALL_CAREERS.length} อาชีพ</span>
        </button>
      </div>

      {/* Mobile: clean 2-col stacked cards; Desktop: single-column rows */}
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:max-h-[480px] lg:overflow-y-auto lg:pr-1">
        {participants.map((name, idx) => {
          const career = careerAssignments?.[name] || null;
          const color = assignments?.[name] || null;
          const isMe = myIdentity === name;

          return (
            <div
              key={name}
              onClick={() => {
                if (career) {
                  onPreviewCareer({ name, career, color, isMe });
                }
              }}
              role={career ? 'button' : undefined}
              tabIndex={career ? 0 : undefined}
              onKeyDown={(e) => {
                if (career && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onPreviewCareer({ name, career, color, isMe });
                }
              }}
              title={
                career ? `กดดูรูปอาชีพของ ${name} (${career.title})` : undefined
              }
              className={`group flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-2 px-3 py-2.5 lg:py-2 rounded-xl border transition-colors ${
                career
                  ? 'cursor-pointer hover:border-zinc-900 active:bg-zinc-50'
                  : ''
              } ${
                isMe
                  ? 'bg-amber-50/70 border-zinc-900'
                  : 'bg-white border-[#E6E1D6]'
              }`}
            >
              {/* Name + Theme Color Dot */}
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    isMe
                      ? 'bg-zinc-900 text-white'
                      : 'bg-[#F4F1EA] text-zinc-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-display font-semibold text-sm sm:text-[15px] text-zinc-900 truncate">
                  {name}
                </span>
                {color && (
                  <span
                    className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: color.hex }}
                    title={`ธีม${color.name}`}
                  />
                )}
                {isMe && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-white font-semibold shrink-0">
                    คุณ
                  </span>
                )}
              </div>

              {/* Assigned Career Pill */}
              <div className="flex items-center justify-start lg:justify-end gap-1.5 pl-7 lg:pl-0 shrink-0 min-w-0">
                {career ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E6E1D6] group-hover:border-zinc-300 text-xs font-semibold text-zinc-800 max-w-full">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: career.hex }}
                    />
                    <span className="truncate">{career.wheelLabel}</span>
                    <ChevronRight className="w-3 h-3 text-zinc-400 group-hover:text-zinc-700 shrink-0" />
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <span className="w-2 h-2 rounded-full border border-dashed border-zinc-300" />
                    <span>ยังไม่สุ่ม (ไม่บังคับ)</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin-only Reset Career Assignments Button */}
      {isAdmin && assignedCount > 0 && (
        <div className="pt-2.5 border-t border-[#E6E1D6]">
          <button
            type="button"
            disabled={isSpinning}
            onClick={onRequestResetCareers}
            className="w-full py-2 px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตผลสุ่มอาชีพทั้งหมด (Admin)</span>
          </button>
        </div>
      )}

      {!isAdmin && (
        <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-xs text-zinc-600 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            แตะที่รายชื่อเพื่อดูรูปอาชีพ • ไม่บังคับหมุน (ถ้าหมุนแล้วล็อกผล 1 ครั้ง)
          </span>
        </div>
      )}
    </div>
  );
}
