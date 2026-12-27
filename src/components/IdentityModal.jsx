import { useEffect } from 'react';
import { CheckCircle2, Lock, UserCheck } from 'lucide-react';

export function IdentityModal({
  isOpen,
  participants,
  assignments,
  currentIdentity,
  onSelectIdentity,
  onClose,
}) {
  useEffect(() => {
    if (!isOpen || !onClose) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-lg rounded-2xl border border-zinc-200 p-6 sm:p-7">
        <div className="flex items-start justify-between gap-4 mb-5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-700 bg-amber-100 px-2.5 py-1 rounded-md mb-2">
              <UserCheck className="w-3.5 h-3.5" />
              <span>ยืนยันตัวตนก่อนใช้งาน</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-zinc-900">
              คุณคือใครในรายชื่อนี้?
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 max-h-[340px] overflow-y-auto pr-1">
          {participants.map((name) => {
            const assigned = assignments[name];
            const isSelected = currentIdentity === name;

            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelectIdentity(name)}
                className={`flex flex-col items-start justify-between gap-2 p-3.5 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : assigned
                      ? 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 text-zinc-900'
                      : 'border-zinc-200 bg-white hover:border-zinc-900 text-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between w-full">
                  <span className="font-display font-bold text-base truncate">
                    {name}
                  </span>
                  {assigned ? (
                    <Lock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-zinc-300' : 'text-zinc-400'
                      }`}
                    />
                  ) : (
                    <CheckCircle2
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-amber-400' : 'text-zinc-300'
                      }`}
                    />
                  )}
                </div>

                {assigned ? (
                  <span
                    className="inline-block px-2 py-0.5 rounded-md text-xs font-semibold border border-black/10"
                    style={{
                      backgroundColor: assigned.hex,
                      color: assigned.text,
                    }}
                  >
                    {assigned.name} (หมุนแล้ว)
                  </span>
                ) : (
                  <span
                    className={`text-xs ${
                      isSelected
                        ? 'text-zinc-300'
                        : 'text-emerald-700 font-medium'
                    }`}
                  >
                    ยังไม่ได้หมุน
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {currentIdentity && onClose && (
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-sm font-medium text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
