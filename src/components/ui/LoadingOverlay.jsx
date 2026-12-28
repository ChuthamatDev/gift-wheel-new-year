import { Loader2, RefreshCw, WifiOff } from 'lucide-react';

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

export function ConnectionErrorScreen({ onRetry }) {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-sm rounded-2xl border-2 border-zinc-900 p-6 text-center flex flex-col items-center gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-red-50 border border-red-200 text-red-600 flex items-center justify-center">
          <WifiOff className="w-6 h-6" />
        </div>
        <div>
          <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-900">
            เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ
          </h1>
          <p className="text-xs sm:text-sm text-zinc-600 mt-1 leading-relaxed">
            ไม่สามารถดึงข้อมูลล่าสุดจากฐานข้อมูลได้ในขณะนี้ กรุณาตรวจสอบอินเทอร์เน็ตแล้วลองเชื่อมต่อใหม่อีกครั้ง
          </p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
        >
          <RefreshCw className="w-4 h-4" />
          <span>ลองเชื่อมต่อใหม่</span>
        </button>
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
