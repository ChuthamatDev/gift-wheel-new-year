import { useEffect } from 'react';
import { Gift, Palette, X } from 'lucide-react';

export function ColorThemeModal({ personTheme, onClose }) {
  useEffect(() => {
    if (!personTheme) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [personTheme, onClose]);

  if (!personTheme) return null;

  const { name, color, isMe } = personTheme;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-zinc-950/60"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-pop bg-white w-full max-w-[340px] sm:max-w-sm max-h-[88dvh] overflow-y-auto rounded-2xl border-2 border-zinc-900"
      >
        {/* Full Color Header Preview */}
        <div
          className="relative px-5 pt-6 pb-7 text-center border-b border-black/10"
          style={{
            backgroundColor: color.hex,
            color: color.text,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่าง"
            className="absolute top-2.5 right-2.5 p-1.5 rounded-lg bg-black/15 hover:bg-black/25 transition-colors cursor-pointer"
            style={{ color: color.text }}
          >
            <X className="w-4 h-4" />
          </button>

          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/15 text-[11px] font-bold mb-2">
            <Palette className="w-3 h-3" />
            <span>ธีมสีของขวัญปีใหม่</span>
          </span>

          <h3 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">
            {color.name}
          </h3>
          <p className="text-xs font-semibold opacity-80 mt-1 uppercase tracking-wider">
            {color.hex}
          </p>
        </div>

        {/* Details Body */}
        <div className="p-4 sm:p-5 text-center flex flex-col gap-3">
          <div>
            <p className="text-xs text-zinc-500">เจ้าของธีมสีนี้</p>
            <div className="mt-0.5 flex items-center justify-center gap-1.5">
              <span className="font-display text-xl sm:text-2xl font-bold text-zinc-900">
                {name}
              </span>
              {isMe && (
                <span className="px-2 py-0.5 rounded-md bg-zinc-900 text-white text-[11px] font-bold">
                  คุณ
                </span>
              )}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] text-xs text-zinc-700 leading-relaxed flex items-start gap-2 text-left">
            <Gift className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <span>
              เตรียมของขวัญธีม <strong className="text-zinc-900">{color.name}</strong>{' '}
              งบ <strong className="text-zinc-900">150 บาท/ท่าน</strong>{' '}
              (ขอความร่วมมืองดอาหาร ขนม และเครื่องดื่ม)
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 px-5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-display font-bold text-sm transition-colors cursor-pointer"
          >
            ปิดหน้าต่าง
          </button>
        </div>
      </div>
    </div>
  );
}
