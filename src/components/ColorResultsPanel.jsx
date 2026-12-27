import { Check, Copy, Lock } from 'lucide-react';
import { useState } from 'react';
import { PARTICIPANTS } from '../constants/gameData';

export function ColorResultsPanel({ assignments, myIdentity, onToast }) {
  const [copied, setCopied] = useState(false);
  const assignedCount = Object.keys(assignments).length;

  const handleCopy = async () => {
    const tsvText = PARTICIPANTS.map((name) => {
      const colorName = assignments[name] ? assignments[name].name : 'ยังไม่ได้สุ่ม';
      return `${name}\t${colorName}`;
    }).join('\n');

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
        <div>
          <h2 className="font-display text-xl font-bold text-zinc-900">
            ตารางผลสุ่มสี ({PARTICIPANTS.length} คน)
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            ทุกคนเห็นผลลัพธ์เดียวกันแบบเรียลไทม์ • หมุนแล้วล็อกถาวร
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold shrink-0">
          {assignedCount} / {PARTICIPANTS.length} คน
        </span>
      </div>

      <div className="flex flex-col gap-2 max-h-[430px] overflow-y-auto pr-1">
        {PARTICIPANTS.map((name, idx) => {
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

              <div className="flex items-center gap-2 shrink-0">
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
                  <span className="text-xs text-zinc-400 italic">
                    รอสุ่ม...
                  </span>
                )}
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
