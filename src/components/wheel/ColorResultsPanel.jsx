import {
  Briefcase,
  ChevronRight,
  Info,
  Lock,
  Plus,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useState } from 'react';
import { normalizeParticipantName } from '../../constants/gameData';

export function ColorResultsPanel({
  participants,
  assignments,
  careerAssignments,
  myIdentity,
  isSpinning,
  isAdmin,
  isMutationLocked,
  onRequestAdd,
  onRequestDelete,
  onPreviewTheme,
  onPreviewCareer,
  onToast,
}) {
  const [newName, setNewName] = useState('');
  const assignedCount = Object.keys(assignments).length;

  const handleSubmitAdd = (e) => {
    e.preventDefault();
    if (isSpinning || !isAdmin) return;
    if (isMutationLocked) {
      onToast(
        'ล็อกการเพิ่ม/ลบรายชื่อ เนื่องจากเริ่มจับของขวัญหรือคัดออกรางวัลใหญ่แล้ว (รีเซ็ตก่อนจึงแก้ได้)',
        'error'
      );
      return;
    }
    const trimmed = normalizeParticipantName(newName);
    if (!trimmed) {
      onToast('กรุณากรอกชื่อผู้ร่วมสนุกก่อนเพิ่ม', 'error');
      return;
    }
    if (
      participants.some(
        (p) =>
          normalizeParticipantName(p).toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      onToast(`มีชื่อ "${trimmed}" อยู่ในรายชื่อแล้ว`, 'error');
      return;
    }
    onRequestAdd(trimmed, () => setNewName(''));
  };

  return (
    <div
      data-tour="results"
      className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 truncate">
            ตารางผลสุ่มสี ({participants.length} คน)
          </h2>
          {isAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-[10px] font-bold shrink-0">
              <ShieldCheck className="w-3 h-3" />
              <span>Admin</span>
            </span>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
          {assignedCount} / {participants.length} คน
        </span>
      </div>

      {/* Add Participant Form — visible ONLY to verified single Admin */}
      {isAdmin && (
        <div className="flex flex-col gap-2">
          <form onSubmit={handleSubmitAdd} className="flex gap-2">
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              disabled={isSpinning || isMutationLocked}
              placeholder={
                isMutationLocked
                  ? 'ล็อกชั่วคราวระหว่างจับของขวัญ/รางวัลใหญ่...'
                  : 'เพิ่มรายชื่อใหม่ (เฉพาะ Admin)...'
              }
              maxLength={24}
              className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] focus:border-zinc-900 focus:bg-white focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400 disabled:opacity-60 disabled:cursor-not-allowed"
            />
            <button
              type="submit"
              disabled={isSpinning || isMutationLocked}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-sm font-medium flex items-center gap-1 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Plus className="w-4 h-4" />
              <span>เพิ่ม</span>
            </button>
          </form>

          {isMutationLocked && (
            <div className="px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-1.5 leading-snug">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0 mt-0.5" />
              <span>
                ล็อกการเพิ่ม/ลบรายชื่อชั่วคราว เนื่องจากเริ่มจับของขวัญหรือคัดออกรางวัลใหญ่ไปแล้ว
                (หากต้องการแก้ไข ให้กดรีเซ็ตโหมดที่เริ่มไปแล้วก่อน)
              </span>
            </div>
          )}
        </div>
      )}

      {/* Mobile: clean 2-column stacked cards (airy, minimal color dot, zero visual clutter)
          Desktop (lg+): crisp single-column rows */}
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:max-h-[480px] lg:overflow-y-auto lg:pr-1">
        {participants.map((name, idx) => {
          const assigned = assignments[name];
          const career = careerAssignments?.[name] || null;
          const isMe = myIdentity === name;

          return (
            <div
              key={name}
              onClick={() => {
                if (assigned) {
                  onPreviewTheme({ name, color: assigned, isMe });
                }
              }}
              role={assigned ? 'button' : undefined}
              tabIndex={assigned ? 0 : undefined}
              onKeyDown={(e) => {
                if (assigned && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onPreviewTheme({ name, color: assigned, isMe });
                }
              }}
              title={
                assigned
                  ? `กดเพื่อดูธีมสีของ ${name} (${assigned.name})`
                  : undefined
              }
              className={`group flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-2 px-3 py-2.5 lg:py-2 rounded-xl border transition-colors ${
                assigned
                  ? 'cursor-pointer hover:border-zinc-900 active:bg-zinc-50'
                  : ''
              } ${
                isMe
                  ? 'bg-amber-50/70 border-zinc-900'
                  : 'bg-white border-[#E6E1D6]'
              }`}
            >
              {/* Top line on mobile / Left side on desktop: index + name */}
              <div className="flex items-center justify-between lg:justify-start gap-2 min-w-0">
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
                  {isMe && (
                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-white font-semibold shrink-0">
                      คุณ
                    </span>
                  )}
                </div>

                {/* Mobile Admin Delete icon neatly on top-right */}
                {isAdmin && (
                  <button
                    type="button"
                    disabled={isSpinning || isMutationLocked}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDelete(name);
                    }}
                    title={
                      isMutationLocked
                        ? 'ล็อกการลบรายชื่อระหว่างจับของขวัญ/รางวัลใหญ่'
                        : `ลบ ${name}`
                    }
                    className="lg:hidden p-1 -mr-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Bottom line on mobile / Right side on desktop: color pill + optional career chip */}
              <div className="flex flex-wrap items-center justify-start lg:justify-end gap-1.5 pl-7 lg:pl-0 shrink-0 min-w-0">
                {assigned ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E6E1D6] group-hover:border-zinc-300 text-xs font-semibold text-zinc-800">
                    <span
                      className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                      style={{ backgroundColor: assigned.hex }}
                    />
                    <span>{assigned.name}</span>
                    <ChevronRight className="w-3 h-3 text-zinc-400 group-hover:text-zinc-700 shrink-0" />
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-xs text-zinc-400">
                    <span className="w-2 h-2 rounded-full border border-dashed border-zinc-300" />
                    <span>รอสุ่ม</span>
                  </span>
                )}

                {career && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onPreviewCareer?.({
                        name,
                        career,
                        color: assigned || null,
                        isMe,
                      });
                    }}
                    title={`กดดูรูปอาชีพของ ${name} (${career.title})`}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-50 hover:bg-amber-100 border border-amber-200 text-[11px] font-semibold text-amber-950 transition-colors cursor-pointer max-w-full"
                  >
                    <Briefcase className="w-3 h-3 text-amber-700 shrink-0" />
                    <span className="truncate max-w-[96px] sm:max-w-[120px]">
                      {career.wheelLabel}
                    </span>
                  </button>
                )}

                {/* Desktop Admin Delete icon */}
                {isAdmin && (
                  <button
                    type="button"
                    disabled={isSpinning || isMutationLocked}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDelete(name);
                    }}
                    title={
                      isMutationLocked
                        ? 'ล็อกการลบรายชื่อระหว่างจับของขวัญ/รางวัลใหญ่'
                        : `ลบ ${name}`
                    }
                    className="hidden lg:inline-flex p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {!isAdmin && (
        <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-xs text-zinc-600 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            แตะที่รายชื่อเพื่อดูธีมสี • ต้องการเพิ่ม/ลบรายชื่อติดต่อ{' '}
            <strong className="text-zinc-900">Admin แพรว</strong>
          </span>
        </div>
      )}
    </div>
  );
}
