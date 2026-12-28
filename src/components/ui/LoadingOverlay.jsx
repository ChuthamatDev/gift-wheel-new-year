import { Loader2 } from 'lucide-react';

export function InitialLoadingScreen() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-xs rounded-2xl border border-[#E6E1D6] p-6 text-center flex flex-col items-center gap-3">
        <div className="w-12 h-12 rounded-xl bg-zinc-900 text-amber-400 flex items-center justify-center">
          <Loader2 className="w-6 h-6 animate-spin" />
        </div>
        <div>
          <h1 className="font-display text-lg font-bold text-zinc-900">
            กำลังโหลดข้อมูลล่าสุด...
          </h1>
          <p className="text-xs text-zinc-500 mt-1">
            กำลังซิงค์รายชื่อและผลวงล้อจากเซิร์ฟเวอร์
          </p>
        </div>
      </div>
    </div>
  );
}

export function ApiLoadingOverlay({ text }) {
  if (!text) return null;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-zinc-950/45">
      <div className="modal-pop bg-white w-full max-w-[280px] rounded-2xl border-2 border-zinc-900 px-5 py-4 flex items-center gap-3">
        <Loader2 className="w-5 h-5 text-zinc-900 animate-spin shrink-0" />
        <span className="font-display text-sm font-semibold text-zinc-900 leading-snug">
          {text}
        </span>
      </div>
    </div>
  );
}
