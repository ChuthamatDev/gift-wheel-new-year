import { useEffect, useState } from 'react';
import {
  Flame,
  Instagram,
  Maximize2,
  RefreshCw,
  X,
} from 'lucide-react';
import { EVENT_INFO } from '../constants/gameData';
import {
  getHostRank,
  HOST_SONG_A_QUOTES,
  pickNextHostQuote,
  pickRevPopWord,
} from '../constants/hostQuotes';
import hostPhoto from '../../image/p-tor.jpg';

export function HostShowcaseCard({
  hostRevCount,
  onRevHost,
  variant = 'default', // 'default' | 'waiting'
  isPrizeUnlocked = false,
}) {
  const [quote, setQuote] = useState(HOST_SONG_A_QUOTES[0]);
  const [shakeKey, setShakeKey] = useState(0);
  const [popWords, setPopWords] = useState([]);
  const [isPosterOpen, setIsPosterOpen] = useState(false);

  const rank = getHostRank(hostRevCount);

  useEffect(() => {
    if (!isPosterOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setIsPosterOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPosterOpen]);

  const handleRev = () => {
    onRevHost();
    setShakeKey((k) => k + 1);
    setQuote((prev) => pickNextHostQuote(prev));

    const popId = `${Date.now()}-${Math.random()}`;
    const word = pickRevPopWord();
    const leftPct = 25 + Math.floor(Math.random() * 50);
    setPopWords((prev) => [...prev.slice(-4), { id: popId, word, leftPct }]);
    setTimeout(() => {
      setPopWords((prev) => prev.filter((item) => item.id !== popId));
    }, 900);
  };

  const handleNextQuote = () => {
    setQuote((prev) => pickNextHostQuote(prev));
  };

  const isWaiting = variant === 'waiting';

  return (
    <>
      <div
        className={
          isWaiting
            ? 'rounded-xl bg-[#FAF8F5] border border-[#E6E1D6] p-3.5 sm:p-4 flex flex-col gap-3'
            : 'bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col gap-3'
        }
      >
        {/* Top Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {isWaiting ? (
              <span className="px-2.5 py-0.5 rounded-md bg-amber-400 border border-zinc-900 text-zinc-950 text-xs font-bold">
                รอหน่อยนะจ้ะ~
              </span>
            ) : (
              <span className="px-2.5 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-xs font-bold">
                เจ้าภาพสุดตึง
              </span>
            )}
            <span className="px-2 py-0.5 rounded-md bg-amber-50 border border-amber-200 text-amber-900 text-[11px] font-semibold">
              ฉายา: {rank}
            </span>
          </div>

          <a
            href={EVENT_INFO.hostUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs font-semibold text-zinc-700 hover:text-zinc-950 underline shrink-0"
          >
            <Instagram className="w-3.5 h-3.5 text-pink-600" />
            <span>{EVENT_INFO.hostLabel}</span>
          </a>
        </div>

        {/* Waiting Sub-message in Prize Tab */}
        {isWaiting && (
          <p className="text-xs sm:text-sm font-medium text-zinc-700 leading-snug">
            {isPrizeUnlocked
              ? 'ถึงเวลาแล้วจ้า! กดหมุนวงล้อฝั่งซ้ายเพื่อเริ่มคัดออกคนแรกได้เลย'
              : 'ใจเย็นๆ รอหน่อยนะจ้ะ~ เปิดหมุนคัดออกวันที่ 31/12/2026 เวลา 22:00 น. ระหว่างรอมากดเบิ้ลรถเป็นกำลังใจให้เจ้าภาพก่อนได้!'}
          </p>
        )}

        {/* Photo + Song-A Quote */}
        <div className="flex gap-3 sm:gap-3.5 items-stretch">
          {/* Interactive Photo Frame */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsPosterOpen(true)}
              title="คลิกดูโปสเตอร์เจ้าภาพเต็มตัว"
              className={`group relative block overflow-hidden rounded-xl border-2 border-zinc-900 bg-zinc-950 cursor-pointer ${
                isWaiting
                  ? 'w-28 h-36 sm:w-32 sm:h-40'
                  : 'w-24 h-28 sm:w-28 sm:h-32'
              }`}
            >
              <img
                key={shakeKey}
                src={hostPhoto}
                alt="เจ้าภาพงานปีใหม่ทรงเอ"
                className={`w-full h-full object-cover object-top ${
                  shakeKey > 0 ? 'animate-rev-shake' : ''
                }`}
              />
              <span className="absolute bottom-1.5 right-1.5 p-1 rounded-md bg-zinc-950/85 text-white opacity-90 group-hover:opacity-100 transition-opacity">
                <Maximize2 className="w-3 h-3" />
              </span>
            </button>

            {/* Floating "บรื้นนน!" words */}
            {popWords.map((item) => (
              <span
                key={item.id}
                style={{ left: `${item.leftPct}%` }}
                className="animate-pop-float pointer-events-none absolute top-2 z-20 px-2 py-0.5 rounded-md bg-amber-400 border border-zinc-900 text-zinc-950 text-[11px] font-bold whitespace-nowrap"
              >
                {item.word}
              </span>
            ))}
          </div>

          {/* Quote Speech Bubble & Controls */}
          <div className="flex-1 min-w-0 flex flex-col justify-between gap-2.5">
            <div className="p-3 rounded-xl bg-white border border-[#E6E1D6] flex-1 flex flex-col justify-center">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 mb-1">
                คำคมทรงเอประจำวัน
              </span>
              <p className="font-display text-xs sm:text-sm font-semibold text-zinc-900 leading-relaxed">
                “{quote}”
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleRev}
                className="flex-1 min-w-[140px] py-2 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-px border-2 border-zinc-900 text-zinc-950 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Flame className="w-4 h-4 shrink-0" />
                <span>{isWaiting ? 'เบิ้ลรถรอเวลา' : 'เบิ้ลรถให้เจ้าภาพ'}</span>
                <span className="px-1.5 py-0.5 rounded-md bg-zinc-900 text-amber-300 text-[11px] font-bold tabular-nums">
                  {hostRevCount}
                </span>
              </button>

              <button
                type="button"
                onClick={handleNextQuote}
                title="สุ่มคำคมทรงเอใหม่"
                className="p-2 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-700 transition-colors cursor-pointer shrink-0"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Screen Song-A Poster Modal */}
      {isPosterOpen && (
        <div
          onClick={() => setIsPosterOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/75"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="modal-pop bg-zinc-950 text-white w-full max-w-md rounded-2xl border-2 border-amber-400 overflow-hidden"
          >
            {/* Poster Top Bar */}
            <div className="px-4 py-3 bg-zinc-900 border-b border-zinc-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-amber-400 text-zinc-950 text-xs font-bold">
                  โปสเตอร์เจ้าภาพ
                </span>
                <span className="text-xs font-semibold text-amber-300">
                  {rank}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsPosterOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Full Uncropped Photo */}
            <div className="relative bg-black flex items-center justify-center max-h-[54vh] overflow-hidden">
              <img
                key={`poster-${shakeKey}`}
                src={hostPhoto}
                alt="รูปเจ้าภาพเต็มตัว"
                className={`w-full max-h-[54vh] object-contain ${
                  shakeKey > 0 ? 'animate-rev-shake' : ''
                }`}
              />
              {popWords.map((item) => (
                <span
                  key={`poster-${item.id}`}
                  style={{ left: `${item.leftPct}%` }}
                  className="animate-pop-float pointer-events-none absolute top-10 z-20 px-3 py-1 rounded-lg bg-amber-400 border-2 border-zinc-950 text-zinc-950 text-sm font-bold whitespace-nowrap"
                >
                  {item.word}
                </span>
              ))}
            </div>

            {/* Poster Quote & Actions */}
            <div className="p-5 flex flex-col gap-3.5 bg-zinc-950">
              <div className="text-center">
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400 mb-1">
                  คำคมทรงเอ • {EVENT_INFO.venue}
                </p>
                <p className="font-display text-base sm:text-lg font-bold text-white leading-snug">
                  “{quote}”
                </p>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleRev}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-zinc-950 font-display font-bold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <Flame className="w-4 h-4" />
                  <span>เบิ้ลรถให้เจ้าภาพ ({hostRevCount})</span>
                </button>
                <a
                  href={EVENT_INFO.hostUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-white text-sm font-medium inline-flex items-center gap-1.5 transition-colors shrink-0"
                >
                  <Instagram className="w-4 h-4 text-pink-400" />
                  <span>IG</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
