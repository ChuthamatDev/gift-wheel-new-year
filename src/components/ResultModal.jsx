import { Crown, Flame, Gift, Trophy } from 'lucide-react';

export function ResultModal({ result, onClose, onRevealWinner }) {
  if (!result) return null;

  if (result.type === 'eliminated') {
    const isFinale = Boolean(result.pendingFinalWinner);

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-md rounded-2xl border-2 border-zinc-900 p-6 sm:p-7 text-center">
          <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <Flame className="w-7 h-7" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-100 border border-red-200 text-red-800 text-xs font-bold mb-2">
            <span>ตกรอบคนที่ {result.round}</span>
            <span>•</span>
            <span>{result.roastBadge}</span>
          </div>

          <h3 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900 mb-3">
            {result.person}
          </h3>

          <div className="my-3 p-4 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-center">
            <p className="font-display text-base sm:text-lg font-bold text-red-700 leading-snug">
              {result.roastTitle}
            </p>
            <p className="text-sm text-zinc-700 mt-1.5 leading-relaxed">
              {result.roastBody}
            </p>
          </div>

          {!isFinale && (
            <p className="text-xs font-medium text-zinc-500 mt-2">
              เหลือผู้รอดชีวิตในวงล้ออีก {result.survivorsLeft} คน
            </p>
          )}

          <div className="mt-5">
            {isFinale ? (
              <button
                type="button"
                onClick={() => onRevealWinner(result.pendingFinalWinner)}
                className="w-full py-3.5 px-6 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-zinc-900 text-zinc-950 font-display font-bold text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Trophy className="w-5 h-5" />
                <span>ประกาศผู้โชคดีคนสุดท้าย!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-3 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-base transition-colors cursor-pointer"
              >
                ทำใจแล้ว ปิดหน้าต่าง
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (result.type === 'prize_winner') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-md rounded-2xl border-2 border-zinc-900 p-6 sm:p-8 text-center">
          <div className="w-16 h-16 mx-auto mb-3 rounded-2xl bg-amber-400 border-2 border-zinc-900 flex items-center justify-center text-zinc-950">
            <Crown className="w-8 h-8" />
          </div>

          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-xs font-bold mb-2">
            ผู้รอดชีวิตคนสุดท้าย!
          </span>

          <h3 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900 mb-3">
            {result.person}
          </h3>

          <div className="my-4 px-5 py-3.5 rounded-xl bg-amber-50 border-2 border-amber-400">
            <p className="font-display text-xl sm:text-2xl font-bold text-amber-950">
              รับเงินรางวัลใหญ่ {result.amount} บาท!
            </p>
            <p className="text-xs text-amber-800 mt-1">
              ยินดีด้วย! เพื่อนทุกคนร่วมลงขันให้คุณรวยคนเดียวในคืนนี้
            </p>
          </div>

          <div className="mt-6">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 px-6 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-base transition-colors cursor-pointer"
            >
              รับทรัพย์และปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-md rounded-2xl border-2 border-zinc-900 p-6 sm:p-8 text-center">
        <div className="w-14 h-14 mx-auto mb-3 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
          <Gift className="w-7 h-7" />
        </div>

        <p className="text-sm text-zinc-500 font-medium mb-1">
          ผลสุ่มสีของขวัญปีใหม่
        </p>

        <h3 className="font-display text-3xl sm:text-4xl font-bold text-zinc-900 mb-4">
          {result.person}
        </h3>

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
        </div>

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
