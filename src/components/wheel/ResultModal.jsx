import { Briefcase, Crown, Flame, Gift, Shirt, Trophy } from 'lucide-react';
import { CareerPhoto } from './CareerDetailModal';

export function ResultModal({ result, onClose, onRevealWinner }) {
  if (!result) return null;

  if (result.type === 'eliminated') {
    const isFinale = Boolean(result.pendingFinalWinner);

    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-[340px] sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-5 sm:p-6 text-center">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-2.5 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-600">
            <Flame className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-red-100 border border-red-200 text-red-800 text-[11px] sm:text-xs font-bold mb-1.5">
            <span>ตกรอบคนที่ {result.round}</span>
            <span>•</span>
            <span>{result.roastBadge}</span>
          </div>

          <h3 className="font-display text-2xl sm:text-4xl font-bold text-zinc-900 mb-2.5">
            {result.person}
          </h3>

          <div className="my-2.5 p-3.5 sm:p-4 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-center">
            <p className="font-display text-sm sm:text-lg font-bold text-red-700 leading-snug">
              {result.roastTitle}
            </p>
            <p className="text-xs sm:text-sm text-zinc-700 mt-1.5 leading-relaxed">
              {result.roastBody}
            </p>
          </div>

          {!isFinale && (
            <p className="text-xs font-medium text-zinc-500 mt-2">
              เหลือผู้รอดชีวิตในวงล้ออีก {result.survivorsLeft} คน
            </p>
          )}

          <div className="mt-4">
            {isFinale ? (
              <button
                type="button"
                onClick={() => onRevealWinner(result.pendingFinalWinner)}
                className="w-full py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 border-2 border-zinc-900 text-zinc-950 font-display font-bold text-sm sm:text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Trophy className="w-4 h-4 sm:w-5 sm:h-5" />
                <span>ประกาศผู้โชคดีคนสุดท้าย!</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 sm:py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm sm:text-base transition-colors cursor-pointer"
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
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-[340px] sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-5 sm:p-7 text-center">
          <div className="w-14 h-14 sm:w-16 sm:h-16 mx-auto mb-2.5 rounded-2xl bg-amber-400 border-2 border-zinc-900 flex items-center justify-center text-zinc-950">
            <Crown className="w-7 h-7 sm:w-8 sm:h-8" />
          </div>

          <span className="inline-block px-3 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[11px] sm:text-xs font-bold mb-1.5">
            ผู้รอดชีวิตคนสุดท้าย!
          </span>

          <h3 className="font-display text-2xl sm:text-4xl font-bold text-zinc-900 mb-2.5">
            {result.person}
          </h3>

          <div className="my-3 px-4 py-3 rounded-xl bg-amber-50 border-2 border-amber-400">
            <p className="font-display text-lg sm:text-2xl font-bold text-amber-950">
              ผู้โชคดีรับรางวัลใหญ่พิเศษ!
            </p>
            <p className="text-xs text-amber-800 mt-1">
              ยินดีด้วย! คุณคือผู้ยืนหนึ่งคนสุดท้ายในคืนข้ามปีนี้
            </p>
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 sm:py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm sm:text-base transition-colors cursor-pointer"
            >
              รับรางวัลและปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (result.type === 'gift_draw') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-[340px] sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-5 sm:p-7 text-center">
          <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-2.5 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
            <Gift className="w-6 h-6 sm:w-7 sm:h-7" />
          </div>

          <p className="text-xs sm:text-sm text-zinc-500 font-medium mb-1">
            ผลจับสลากแลกของขวัญปีใหม่
          </p>

          <h3 className="font-display text-2xl sm:text-3xl font-bold text-zinc-900 mb-3">
            {result.receiver}
          </h3>

          <div className="my-3 p-4 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] flex flex-col items-center gap-2">
            <span className="text-xs text-zinc-500">ได้รับของขวัญของ</span>
            <p className="font-display text-2xl sm:text-3xl font-bold text-zinc-900">
              {result.from}
            </p>
            {result.color && (
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs sm:text-sm font-bold border border-black/15"
                style={{
                  backgroundColor: result.color.hex,
                  color: result.color.text,
                }}
              >
                ธีม{result.color.name}
              </span>
            )}
          </div>

          <div className="mt-5">
            <button
              type="button"
              onClick={onClose}
              className="w-full py-2.5 sm:py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm sm:text-base transition-colors cursor-pointer"
            >
              รับทราบและปิดหน้าต่าง
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (result.type === 'career') {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60">
        <div className="modal-pop bg-white w-full max-w-[350px] sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 text-center">
          {/* Reference Costume Photo */}
          <div className="relative border-b border-zinc-200">
            <CareerPhoto career={result.career} className="h-48 sm:h-56" />
            <span
              className="absolute bottom-2.5 left-2.5 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-bold border border-black/20"
              style={{
                backgroundColor: result.career.hex,
                color: result.career.text,
              }}
            >
              <Briefcase className="w-3 h-3" />
              <span>{result.career.badge}</span>
            </span>
          </div>

          <div className="p-4 sm:p-5 flex flex-col gap-2.5">
            <div>
              <p className="text-xs text-zinc-500 font-medium">
                ผลสุ่มอาชีพแต่งกายเข้างานปีใหม่
              </p>
              <h3 className="font-display text-xl sm:text-2xl font-bold text-zinc-900 mt-0.5">
                {result.person}
              </h3>
            </div>

            <div
              className="px-4 py-2.5 rounded-xl border border-black/15"
              style={{
                backgroundColor: result.career.hex,
                color: result.career.text,
              }}
            >
              <p className="font-display text-lg sm:text-2xl font-bold leading-snug">
                {result.career.title}
              </p>
            </div>

            <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-left flex items-start gap-2">
              <Shirt className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs sm:text-sm text-zinc-700 leading-relaxed">
                <p className="text-[11px] font-bold text-amber-800">
                  ไอเดียชุด &amp; พร็อพแต่งกาย
                </p>
                <p>{result.career.props}</p>
              </div>
            </div>

            <p className="text-xs sm:text-sm text-zinc-700 font-medium bg-amber-50/80 border border-amber-200 rounded-xl px-3.5 py-2.5 leading-relaxed">
              {result.career.roast}
            </p>

            <button
              type="button"
              onClick={onClose}
              className="mt-1 w-full py-2.5 sm:py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm sm:text-base transition-colors cursor-pointer"
            >
              รับทราบ เตรียมหาชุดเลย!
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/55">
      <div className="modal-pop bg-white w-full max-w-[340px] sm:max-w-md max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900 p-5 sm:p-7 text-center">
        <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto mb-2.5 rounded-2xl bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
          <Gift className="w-6 h-6 sm:w-7 sm:h-7" />
        </div>

        <p className="text-xs sm:text-sm text-zinc-500 font-medium mb-1">
          ผลสุ่มสีของขวัญปีใหม่
        </p>

        <h3 className="font-display text-2xl sm:text-4xl font-bold text-zinc-900 mb-3">
          {result.person}
        </h3>

        <div className="flex flex-col items-center justify-center gap-1.5 my-3">
          <span className="text-xs text-zinc-500">
            สีธีมของขวัญที่คุณจับได้คือ
          </span>
          <div
            className="px-7 py-3 rounded-xl font-display text-xl sm:text-3xl font-bold border-2 border-black/15"
            style={{
              backgroundColor: result.color.hex,
              color: result.color.text,
            }}
          >
            {result.color.name}
          </div>
        </div>

        <div className="mt-5">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 sm:py-3 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm sm:text-base transition-colors cursor-pointer"
          >
            รับทราบและปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
