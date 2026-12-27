import { Gift, Lock, Trophy } from 'lucide-react';

export function ResultModal({ result, onClose }) {
  if (!result) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-md rounded-2xl border-2 border-zinc-900 p-6 sm:p-8 text-center">
        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
          {result.type === 'color' ? (
            <Gift className="w-7 h-7" />
          ) : (
            <Trophy className="w-7 h-7" />
          )}
        </div>

        <p className="text-sm text-zinc-500 font-medium mb-1">
          {result.type === 'color'
            ? 'ผลสุ่มสีของขวัญปีใหม่ (บันทึกถาวรแล้ว)'
            : `ผู้โชคดีรางวัลใหญ่ (รอบที่ ${result.round})`}
        </p>

        <h3 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900 mb-4">
          {result.person}
        </h3>

        {result.type === 'color' ? (
          <div className="flex flex-col items-center justify-center gap-2 my-4">
            <span className="text-xs text-zinc-500">
              สีธีมของขวัญที่คุณจับได้คือ
            </span>
            <div
              className="px-8 py-3.5 rounded-xl font-display text-2xl sm:text-3xl font-bold border-2 border-black/15"
              style={{
                backgroundColor: result.color.hex,
                color: result.color.text,
              }}
            >
              {result.color.name}
            </div>
            <div className="inline-flex items-center gap-1.5 text-xs text-zinc-500 mt-1">
              <Lock className="w-3.5 h-3.5" />
              <span>ล็อกผลเรียบร้อย ไม่สามารถหมุนซ้ำได้</span>
            </div>
          </div>
        ) : (
          <div className="my-4">
            <div className="px-5 py-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 font-display text-xl font-bold">
              รับเงินรางวัลใหญ่ 450 บาท!
            </div>
          </div>
        )}

        <div className="mt-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-base transition-colors cursor-pointer"
          >
            รับทราบและปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
