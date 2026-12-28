import { useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';

export function ConfirmModal({ confirmState, onConfirm, onCancel }) {
  useEffect(() => {
    if (!confirmState) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [confirmState, onCancel]);

  if (!confirmState) return null;

  const { title, message, confirmLabel = 'ยืนยัน', variant = 'primary' } =
    confirmState;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-[320px] sm:max-w-sm max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-5 sm:p-6 text-center">
        <div
          className={`w-12 h-12 mx-auto mb-3 rounded-xl border flex items-center justify-center ${
            variant === 'danger'
              ? 'bg-red-50 border-red-200 text-red-600'
              : 'bg-amber-50 border-amber-200 text-amber-700'
          }`}
        >
          <AlertTriangle className="w-6 h-6" />
        </div>

        <h3 className="font-display text-xl font-bold text-zinc-900 mb-2">
          {title}
        </h3>
        <p className="text-sm text-zinc-600 mb-6 leading-relaxed">{message}</p>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 py-2.5 px-4 rounded-xl bg-zinc-100 hover:bg-zinc-200 border border-zinc-300 text-zinc-800 font-medium text-sm transition-colors cursor-pointer"
          >
            ยกเลิก
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`flex-1 py-2.5 px-4 rounded-xl font-bold text-sm transition-colors cursor-pointer ${
              variant === 'danger'
                ? 'bg-red-600 hover:bg-red-700 text-white'
                : 'bg-zinc-900 hover:bg-zinc-800 text-white'
            }`}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
