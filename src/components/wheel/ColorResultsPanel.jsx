import { Eye, Info, Lock, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useState } from 'react';

export function ColorResultsPanel({
  participants,
  assignments,
  myIdentity,
  isSpinning,
  isAdmin,
  onRequestAdd,
  onRequestDelete,
  onPreviewTheme,
  onToast,
}) {
  const [newName, setNewName] = useState('');
  const assignedCount = Object.keys(assignments).length;

  const handleSubmitAdd = (e) => {
    e.preventDefault();
    if (isSpinning || !isAdmin) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      onToast('กรุณากรอกชื่อผู้ร่วมสนุกก่อนเพิ่ม', 'error');
      return;
    }
    if (participants.includes(trimmed)) {
      onToast(`มีชื่อ "${trimmed}" อยู่ในรายชื่อแล้ว`, 'error');
      return;
    }
    onRequestAdd(trimmed, () => setNewName(''));
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3">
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
        <form onSubmit={handleSubmitAdd} className="flex gap-2">
          <input
            type="text"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            disabled={isSpinning}
            placeholder="เพิ่มรายชื่อใหม่ (เฉพาะ Admin)..."
            maxLength={24}
            className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] focus:border-zinc-900 focus:bg-white focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
          />
          <button
            type="submit"
            disabled={isSpinning}
            className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-sm font-medium flex items-center gap-1 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Plus className="w-4 h-4" />
            <span>เพิ่ม</span>
          </button>
        </form>
      )}

      {/* 2 columns on mobile/tablet, compact 1 column on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-1.5 sm:gap-2">
        {participants.map((name, idx) => {
          const assigned = assignments[name];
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
                assigned ? `กดเพื่อดูธีมสีของ ${name} (${assigned.name})` : undefined
              }
              className={`flex items-center justify-between gap-2 px-2.5 sm:px-3 py-2 rounded-xl border transition-colors ${
                assigned ? 'cursor-pointer hover:border-zinc-900' : ''
              } ${
                isMe
                  ? 'bg-amber-50/70 border-amber-400'
                  : assigned
                    ? 'bg-zinc-50/70 border-zinc-200'
                    : 'bg-white border-zinc-200/80'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center text-[11px] sm:text-xs font-bold shrink-0 ${
                    isMe
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-display font-semibold text-sm sm:text-base text-zinc-900 truncate">
                  {name}
                </span>
                {isMe && (
                  <span className="hidden sm:inline-block text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-white font-medium shrink-0">
                    คุณ
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {assigned ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 sm:px-2.5 py-0.5 rounded-md text-[11px] sm:text-xs font-bold border border-black/15"
                    style={{
                      backgroundColor: assigned.hex,
                      color: assigned.text,
                    }}
                  >
                    <Lock className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-75" />
                    <span>{assigned.name}</span>
                    <Eye className="w-2.5 h-2.5 sm:w-3 sm:h-3 opacity-75 hidden sm:inline" />
                  </span>
                ) : (
                  <span className="text-[11px] sm:text-xs text-zinc-400 italic">
                    รอสุ่ม
                  </span>
                )}

                {isAdmin && (
                  <button
                    type="button"
                    disabled={isSpinning}
                    onClick={(e) => {
                      e.stopPropagation();
                      onRequestDelete(name);
                    }}
                    title={`ลบ ${name}`}
                    className="p-1 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    <Trash2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
            หากต้องการเพิ่ม ลบ หรือแก้ไขรายชื่อ กรุณาติดต่อ{' '}
            <strong className="text-zinc-900">Admin แพรว</strong>
          </span>
        </div>
      )}
    </div>
  );
}
