import { Trophy } from 'lucide-react';
import { PRIZE_PER_PERSON } from '../constants/gameData';

export function PrizeHistoryPanel({
  participantCount,
  prizeHistory,
  removeWinnerOnNext,
  onToggleRemoveWinner,
}) {
  const totalPrize = participantCount * PRIZE_PER_PERSON;

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-5 sm:p-6 flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-xl font-bold text-zinc-900 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-amber-600" />
            <span>ประวัติผู้โชคดีรางวัลใหญ่</span>
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            กองกลาง {PRIZE_PER_PERSON} บาท × {participantCount} คน = {totalPrize} บาท
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold shrink-0">
          {prizeHistory.length} รอบ
        </span>
      </div>

      <label className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] cursor-pointer hover:border-zinc-400 transition-colors">
        <div className="flex flex-col">
          <span className="text-sm font-medium text-zinc-900">
            ตัดชื่อผู้ชนะออกในรอบถัดไป
          </span>
          <span className="text-xs text-zinc-500">
            ป้องกันการสุ่มได้ชื่อเดิมซ้ำหากสุ่มหลายรางวัล
          </span>
        </div>
        <div className="relative inline-flex items-center shrink-0">
          <input
            type="checkbox"
            checked={removeWinnerOnNext}
            onChange={onToggleRemoveWinner}
            className="sr-only peer"
          />
          <div className="w-11 h-6 bg-zinc-300 rounded-full peer peer-checked:bg-zinc-900 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:after:translate-x-full" />
        </div>
      </label>

      <div className="flex flex-col gap-2.5 max-h-[360px] overflow-y-auto pr-1">
        {prizeHistory.length === 0 ? (
          <div className="text-center py-8 px-4 rounded-xl bg-[#FAF8F5] border border-dashed border-zinc-300 text-zinc-500 text-sm">
            ยังไม่มีประวัติการสุ่มรางวัลใหญ่
            <br />
            กดปุ่มหมุนวงล้อเพื่อลุ้นรับ {totalPrize} บาท
          </div>
        ) : (
          prizeHistory.map((item) => (
            <div
              key={`${item.round}-${item.name}-${item.time}`}
              className="flex items-center justify-between px-4 py-3 rounded-xl bg-amber-50/70 border border-amber-200"
            >
              <div className="flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
                  <Trophy className="w-4 h-4" />
                </span>
                <div>
                  <div className="font-display font-bold text-base text-zinc-900">
                    {item.name}
                  </div>
                  <div className="text-xs text-zinc-500">
                    รอบที่ {item.round} • เวลา {item.time} น.
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-zinc-900 text-white text-xs font-semibold">
                {item.amount ?? totalPrize}฿
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
