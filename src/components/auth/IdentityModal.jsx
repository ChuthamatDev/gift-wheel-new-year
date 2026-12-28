import { useEffect } from 'react';
import { Briefcase, CheckCircle2, Lock, UserCheck } from 'lucide-react';

export function IdentityModal({
  isOpen,
  participants,
  assignments,
  careerAssignments,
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
    <div className="fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-[360px] sm:max-w-lg max-h-[85dvh] flex flex-col rounded-2xl border border-zinc-200 p-4 sm:p-6">
        <div className="flex items-start justify-between gap-3 mb-3.5 sm:mb-4 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-700 bg-amber-100 px-2.5 py-0.5 rounded-md mb-1.5">
              <UserCheck className="w-3.5 h-3.5" />
              <span>ยืนยันตัวตนก่อนใช้งาน</span>
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-bold text-zinc-900">
              เลือกชื่อตัวเองว่าเป็นใคร
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              หากไม่มีชื่อในรายการ กรุณาติดต่อ{' '}
              <strong className="text-zinc-800">Admin แพรว</strong>
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 overflow-y-auto pr-1 flex-1">
          {participants.map((name) => {
            const assigned = assignments[name];
            const career = careerAssignments?.[name] || null;
            const isSelected = currentIdentity === name;

            return (
              <button
                key={name}
                type="button"
                onClick={() => onSelectIdentity(name)}
                className={`flex flex-col items-start justify-between gap-1.5 p-2.5 sm:p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-zinc-900 bg-zinc-900 text-white'
                    : assigned
                      ? 'border-zinc-200 bg-zinc-50 hover:border-zinc-300 text-zinc-900'
                      : 'border-zinc-200 bg-white hover:border-zinc-900 text-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between w-full gap-1">
                  <span className="font-display font-bold text-sm sm:text-base truncate">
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

                <div className="flex flex-wrap items-center gap-1 w-full">
                  {assigned ? (
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-semibold border max-w-full ${
                        isSelected
                          ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
                          : 'bg-[#FAF8F5] border-[#E6E1D6] text-zinc-700'
                      }`}
                    >
                      <span
                        className="w-2 h-2 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: assigned.hex }}
                      />
                      <span className="truncate">{assigned.name}</span>
                    </span>
                  ) : (
                    <span
                      className={`text-[11px] sm:text-xs ${
                        isSelected
                          ? 'text-zinc-300'
                          : 'text-emerald-700 font-medium'
                      }`}
                    >
                      ยังไม่ได้หมุน
                    </span>
                  )}

                  {career && (
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border max-w-full ${
                        isSelected
                          ? 'bg-amber-400/20 border-amber-400/40 text-amber-200'
                          : 'bg-amber-50 border-amber-200 text-amber-950'
                      }`}
                    >
                      <Briefcase
                        className={`w-2.5 h-2.5 shrink-0 ${
                          isSelected ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      />
                      <span className="truncate">{career.wheelLabel}</span>
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {currentIdentity && onClose && (
          <div className="mt-3.5 sm:mt-4 flex justify-end shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium text-zinc-600 hover:bg-zinc-100 transition-colors cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
