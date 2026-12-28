import { Crown, Flame, RotateCcw, ShieldCheck, Trophy } from 'lucide-react';
import { HostShowcaseCard } from '../host/HostShowcaseCard';

export function PrizeHistoryPanel({
  participants,
  prizeEliminated,
  prizeWinner,
  isUnlocked,
  isAdmin,
  isSpinning,
  hostQuote,
  hostRevCount,
  onRevHost,
  onNextQuote,
  onOpenPoster,
  onRequestResetPrize,
}) {
  const eliminatedSet = new Set(prizeEliminated.map((e) => e.name));
  const survivors = participants.filter((name) => !eliminatedSet.has(name));

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3.5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600 shrink-0" />
            <span>กระดานคัดออกรางวัลใหญ่พิเศษ</span>
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            คัดออกทีละคน • ผู้รอดชีวิตคนสุดท้ายรับรางวัลใหญ่พิเศษ
          </p>
        </div>
        <span
          className={`px-2.5 py-0.5 rounded-full border text-xs font-semibold shrink-0 ${
            prizeWinner
              ? 'bg-amber-100 border-amber-300 text-amber-900'
              : 'bg-zinc-100 border-zinc-200 text-zinc-700'
          }`}
        >
          {prizeWinner
            ? 'ได้ผู้ชนะแล้ว'
            : `รอด ${survivors.length} / ${participants.length} คน`}
        </span>
      </div>

      {/* Grand Prize Winner Card */}
      {prizeWinner && (
        <div className="p-4 rounded-xl bg-amber-50 border-2 border-amber-400 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-amber-400 border border-zinc-900 flex items-center justify-center text-zinc-950 shrink-0">
              <Crown className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-800">
                ผู้โชคดีคนสุดท้าย
              </p>
              <p className="font-display text-xl font-bold text-zinc-900 truncate">
                {prizeWinner.name}
              </p>
              <p className="text-xs text-amber-800">
                คว้ารางวัลใหญ่พิเศษ • เวลา {prizeWinner.time} น.
              </p>
            </div>
          </div>
          <span className="px-3 py-1.5 rounded-xl bg-zinc-900 text-white font-display font-bold text-xs shrink-0">
            รางวัลใหญ่พิเศษ
          </span>
        </div>
      )}

      {/* Remaining Survivors */}
      {!prizeWinner && (
        <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 mb-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
            <span>ผู้ที่ยังมีสิทธิ์ลุ้น ({survivors.length} คน)</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {survivors.map((name) => (
              <span
                key={name}
                className="px-2.5 py-1 rounded-lg bg-white border border-zinc-200 text-xs font-semibold text-zinc-900"
              >
                {name}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Eliminated List */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
          <span className="inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-red-600" />
            ทำเนียบผู้ตกรอบ ({prizeEliminated.length} คน)
          </span>
          {!isUnlocked && !prizeWinner && (
            <span className="text-amber-700">รอเปิดหมุน 31/12 22:00 น.</span>
          )}
        </div>

        {prizeEliminated.length === 0 ? (
          <HostShowcaseCard
            variant="waiting"
            quote={hostQuote}
            hostRevCount={hostRevCount}
            onRevHost={onRevHost}
            onNextQuote={onNextQuote}
            onOpenPoster={onOpenPoster}
            isPrizeUnlocked={isUnlocked}
          />
        ) : (
          <div className="flex flex-col gap-2 max-h-[300px] overflow-y-auto pr-1">
            {prizeEliminated.map((item) => (
              <div
                key={`${item.round}-${item.name}`}
                className="px-3.5 py-2.5 rounded-xl bg-zinc-50 border border-zinc-200 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="px-2 py-0.5 rounded-md bg-red-100 border border-red-200 text-red-800 text-[11px] font-bold shrink-0">
                      ออกคนที่ {item.round}
                    </span>
                    <span className="font-display font-bold text-sm sm:text-base text-zinc-900 line-through decoration-red-500/70 truncate">
                      {item.name}
                    </span>
                  </div>
                  <span className="text-[11px] text-zinc-400 shrink-0">
                    {item.time} น.
                  </span>
                </div>
                <p className="text-xs text-zinc-600 leading-snug">
                  “{item.roastTitle}”
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Admin-only Reset Grand Prize Board Button */}
      {isAdmin && (prizeEliminated.length > 0 || Boolean(prizeWinner)) && (
        <div className="pt-2.5 border-t border-[#E6E1D6]">
          <button
            type="button"
            disabled={isSpinning}
            onClick={onRequestResetPrize}
            className="w-full py-2 px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตผลรางวัลใหญ่พิเศษทั้งหมด (Admin)</span>
          </button>
        </div>
      )}
    </div>
  );
}
