import { ArrowRight, Gift, Info, RotateCcw, ShieldCheck } from 'lucide-react';

export function GiftExchangePanel({
  participants,
  assignments,
  giftDraws,
  selectedReceiver,
  isAdmin,
  isSpinning,
  onSelectReceiver,
  onRequestResetGiftDraws,
}) {
  const drawnCount = Object.keys(giftDraws).length;

  return (
    <div className="bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <h2 className="font-display text-lg sm:text-xl font-bold text-zinc-900 flex items-center gap-1.5 truncate">
            <Gift className="w-5 h-5 text-amber-600 shrink-0" />
            <span>ตารางจับสลากของขวัญ</span>
          </h2>
          {isAdmin && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-[10px] font-bold shrink-0">
              <ShieldCheck className="w-3 h-3" />
              <span>Admin</span>
            </span>
          )}
        </div>
        <span className="px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold shrink-0">
          {drawnCount} / {participants.length} คน
        </span>
      </div>

      {isAdmin ? (
        <p className="text-xs text-zinc-500 -mt-1">
          แตะเลือกชื่อผู้รับที่ยังไม่จับเพื่อเปลี่ยนคิวได้ทันที (ระบบกันจับได้ของตัวเอง 100%)
        </p>
      ) : (
        <div className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-xs text-zinc-600 flex items-center gap-1.5">
          <Info className="w-3.5 h-3.5 text-amber-700 shrink-0" />
          <span>
            เฉพาะ <strong className="text-zinc-900">Admin แพรว</strong>{' '}
            เป็นผู้หมุนจับของขวัญ • ทุกคนดูผลอัปเดตสดพร้อมกันได้ทันที
          </span>
        </div>
      )}

      {/* Results List: clean 2-col cards on mobile, 1-col rows on desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 lg:max-h-[440px] lg:overflow-y-auto lg:pr-1">
        {participants.map((receiver, idx) => {
          const draw = giftDraws[receiver];
          const isCurrentQueue =
            isAdmin && !draw && selectedReceiver === receiver;
          const giverColor = draw
            ? draw.color || assignments[draw.from] || null
            : null;
          const canSelect = isAdmin && !isSpinning && !draw;

          return (
            <div
              key={receiver}
              onClick={() => canSelect && onSelectReceiver(receiver)}
              role={canSelect ? 'button' : undefined}
              tabIndex={canSelect ? 0 : undefined}
              onKeyDown={(e) => {
                if (canSelect && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  onSelectReceiver(receiver);
                }
              }}
              className={`flex flex-col lg:flex-row lg:items-center justify-between gap-1.5 lg:gap-2 px-3 py-2.5 lg:py-2 rounded-xl border transition-colors ${
                canSelect ? 'cursor-pointer hover:border-zinc-900' : ''
              } ${
                isCurrentQueue
                  ? 'bg-amber-50 border-zinc-900'
                  : draw
                    ? 'bg-white border-[#E6E1D6]'
                    : 'bg-[#FAF8F5]/60 border-[#E6E1D6]'
              }`}
            >
              {/* Receiver */}
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                    isCurrentQueue
                      ? 'bg-zinc-900 text-amber-300'
                      : 'bg-[#F4F1EA] text-zinc-600'
                  }`}
                >
                  {idx + 1}
                </span>
                <span className="font-display font-semibold text-sm sm:text-[15px] text-zinc-900 truncate">
                  {receiver}
                </span>
                {isCurrentQueue && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-900 text-amber-300 font-bold shrink-0">
                    คิวนี้
                  </span>
                )}
              </div>

              {/* Drawn Gift Owner + Theme Color Dot */}
              <div className="flex items-center justify-start lg:justify-end gap-1.5 pl-7 lg:pl-0 shrink-0 min-w-0">
                {draw ? (
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-[#FAF8F5] border border-[#E6E1D6] text-xs font-semibold text-zinc-800 max-w-full">
                    <ArrowRight className="w-3 h-3 text-zinc-400 shrink-0 hidden sm:inline" />
                    {giverColor && (
                      <span
                        className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                        style={{ backgroundColor: giverColor.hex }}
                        title={giverColor.name}
                      />
                    )}
                    <span className="truncate">ของ {draw.from}</span>
                  </span>
                ) : (
                  <span className="text-xs text-zinc-400">
                    {isCurrentQueue ? 'กำลังรอหมุน...' : 'รอจับ...'}
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Admin-only Reset Gift Draws Button */}
      {isAdmin && drawnCount > 0 && (
        <div className="pt-2.5 border-t border-[#E6E1D6]">
          <button
            type="button"
            disabled={isSpinning}
            onClick={onRequestResetGiftDraws}
            className="w-full py-2 px-4 rounded-xl bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-semibold text-xs sm:text-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>รีเซ็ตผลจับของขวัญทั้งหมด (Admin)</span>
          </button>
        </div>
      )}
    </div>
  );
}
