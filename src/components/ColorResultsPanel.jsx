import { Check, Copy, Lock, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';

export function ColorResultsPanel({
  participants,
  assignments,
  myIdentity,
  isSpinning,
  onRequestAdd,
  onRequestDelete,
  onToast,
}) {
  const [copied, setCopied] = useState(false);
  const [newName, setNewName] = useState('');
  const assignedCount = Object.keys(assignments).length;

  const handleSubmitAdd = (e) => {
    e.preventDefault();
    if (isSpinning) return;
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

  const handleCopy = async () => {
    const tsvText = participants
      .map((name) => {
        const colorName = assignments[name]
          ? assignments[name].name
          : 'ยังไม่ได้สุ่ม';
        return `${name}\t${colorName}`;
      })
      .join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(tsvText);
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = tsvText;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(true);
      onToast('คัดลอกผลแล้ว! นำไปวาง (Ctrl+V) ใน Google Sheet ได้เลย', 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      onToast('ไม่สามารถคัดลอกได้ กรุณาลองใหม่อีกครั้ง', 'error');
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-xl font-bold text-zinc-900">
          ตารางผลสุ่มสี ({participants.length} คน)
        </h2>
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
          {assignedCount} / {participants.length} คน
        </span>
      </div>

      {/* Add Participant Form */}
      <form onSubmit={handleSubmitAdd} className="flex gap-2">
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          disabled={isSpinning}
          placeholder="เพิ่มรายชื่อใหม่..."
          maxLength={24}
          className="flex-1 min-w-0 px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] focus:border-zinc-900 focus:bg-white focus:outline-none text-sm text-zinc-900 placeholder:text-zinc-400"
        />
        <button
          type="submit"
          disabled={isSpinning}
          className="px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 disabled:bg-zinc-300 text-white text-sm font-medium flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
        >
          <Plus className="w-4 h-4" />
          <span>เพิ่ม</span>
        </button>
      </form>

      <div className="flex flex-col gap-2 max-h-[380px] overflow-y-auto pr-1">
        {participants.map((name, idx) => {
          const assigned = assignments[name];
          const isMe = myIdentity === name;

          return (
            <div
              key={name}
              className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border ${
                isMe
                  ? 'bg-amber-50/70 border-amber-400'
                  : assigned
                    ? 'bg-zinc-50/70 border-zinc-200'
                    : 'bg-white border-zinc-200/80'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                    isMe
                      ? 'bg-zinc-900 text-white'
                      : 'bg-zinc-100 text-zinc-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-display font-semibold text-base text-zinc-900 truncate">
                  {name}
                </span>
                {isMe && (
                  <span className="text-[11px] px-2 py-0.5 rounded-md bg-zinc-900 text-white font-medium shrink-0">
                    คุณ
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {assigned ? (
                  <span
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-bold border border-black/15"
                    style={{
                      backgroundColor: assigned.hex,
                      color: assigned.text,
                    }}
                  >
                    <Lock className="w-3 h-3 opacity-75" />
                    {assigned.name}
                  </span>
                ) : (
                  <span className="text-xs text-zinc-400 italic mr-1">
                    รอสุ่ม...
                  </span>
                )}

                <button
                  type="button"
                  disabled={isSpinning}
                  onClick={() => onRequestDelete(name)}
                  title={`ลบ ${name}`}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pt-3 border-t border-zinc-200">
        <button
          type="button"
          onClick={handleCopy}
          className="w-full py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-900 font-medium text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 text-emerald-700" />
              <span>คัดลอกลงคลิปบอร์ดแล้ว</span>
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 text-zinc-600" />
              <span>คัดลอกผลลง Google Sheet</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
