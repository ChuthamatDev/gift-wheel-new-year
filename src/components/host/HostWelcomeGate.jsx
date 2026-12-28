import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Flame,
  Loader2,
  MapPin,
  RotateCcw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { EVENT_INFO } from '../../constants/gameData';
import {
  pickOutsiderRoast,
  pickWelcomeLine,
} from '../../constants/hostQuotes';
import { fetchPartySummary } from '../../utils/partySummaryApi';
import hostPhoto from '../../../image/p-tor.jpg';

export function HostWelcomeGate({ onEnterParty, onRejectSound }) {
  const [summary, setSummary] = useState(null);
  const [isLoadingCount, setIsLoadingCount] = useState(true);
  const [welcomeLine] = useState(pickWelcomeLine);
  const [isOutsiderMode, setIsOutsiderMode] = useState(false);
  const [outsiderRoast, setOutsiderRoast] = useState(null);
  const [shakeKey, setShakeKey] = useState(0);

  useEffect(() => {
    let active = true;
    fetchPartySummary()
      .then((data) => {
        if (!active) return;
        setSummary(data);
      })
      .finally(() => {
        if (active) setIsLoadingCount(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const totalCount = summary?.totalParticipants ?? 9;
  const assignedCount = summary?.assignedCount ?? 0;

  const handleClickOutsider = () => {
    onRejectSound();
    setShakeKey((k) => k + 1);
    setOutsiderRoast((prev) =>
      pickOutsiderRoast(totalCount, prev?.title || '')
    );
    setIsOutsiderMode(true);
  };

  const handleBackToAsk = () => {
    setIsOutsiderMode(false);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex items-center justify-center p-3 sm:p-5">
      <div className="modal-pop bg-white w-full max-w-[365px] sm:max-w-[430px] rounded-2xl border-2 border-zinc-900 overflow-hidden">
        {/* Top Editorial Banner */}
        <div
          className={`px-4 py-2.5 border-b border-zinc-900 flex items-center justify-between gap-2 ${
            isOutsiderMode ? 'bg-red-700 text-white' : 'bg-zinc-900 text-white'
          }`}
        >
          <span className="inline-flex items-center gap-1.5 text-xs font-bold">
            {isOutsiderMode ? (
              <>
                <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />
                <span>ด่านสกัดคนนอก • บ้านแปดอุ้ม</span>
              </>
            ) : (
              <>
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
                <span>เจ้าภาพมาต้อนรับถึงหน้าประตู!</span>
              </>
            )}
          </span>
          <span className="px-2 py-0.5 rounded-md bg-amber-400 text-zinc-950 text-[10px] font-bold shrink-0">
            ปีใหม่ 2026
          </span>
        </div>

        {/* Host Photo Hero */}
        <div className="relative bg-zinc-950 flex items-center justify-center overflow-hidden">
          <img
            key={shakeKey}
            src={hostPhoto}
            alt="เจ้าภาพงานปีใหม่"
            className={`w-full h-[210px] sm:h-[240px] object-cover object-top ${
              shakeKey > 0 ? 'animate-rev-shake' : ''
            }`}
          />

          {/* Cheeky Corner Sticker */}
          <span
            className={`absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-md border border-zinc-950 text-[11px] font-bold -rotate-2 ${
              isOutsiderMode
                ? 'bg-red-600 text-white'
                : 'bg-amber-400 text-zinc-950'
            }`}
          >
            {isOutsiderMode ? 'คนนอกห้ามเข้าจ้า!' : 'สวัสดีจ้าวัยรุ่น~'}
          </span>

          {/* Live Participant Count Pill from GET /api/party-summary */}
          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex justify-center">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-950/90 border border-zinc-700 text-white text-xs font-semibold">
              {isLoadingCount ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 text-amber-400 animate-spin shrink-0" />
                  <span>กำลังเช็กยอดสมาชิกในแก๊ง...</span>
                </>
              ) : (
                <>
                  <Users className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>
                    ผู้ร่วมสนุกตอนนี้{' '}
                    <strong className="text-amber-300 tabular-nums">
                      {totalCount} คน
                    </strong>
                    {assignedCount > 0 && (
                      <span className="text-zinc-300">
                        {' '}
                        (สุ่มแล้ว {assignedCount} คน)
                      </span>
                    )}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 flex flex-col gap-3.5 text-center">
          {!isOutsiderMode ? (
            <>
              <div>
                <h1 className="font-display text-lg sm:text-xl font-bold text-zinc-900 leading-snug">
                  คุณคือผู้ร่วมสนุกกิจกรรมนี้ใช่ไหม?
                </h1>
                <p className="text-xs sm:text-sm text-zinc-600 mt-1.5 leading-relaxed bg-[#FAF8F5] border border-[#E6E1D6] rounded-xl px-3.5 py-2.5">
                  “{welcomeLine}”
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={onEnterParty}
                  className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 active:translate-y-px border-2 border-zinc-900 text-zinc-950 font-display font-bold text-sm sm:text-base transition-colors cursor-pointer flex items-center justify-center gap-2"
                >
                  <CheckCircle2 className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span>ใช่เลย! ฉันคือผู้ร่วมสนุกในแก๊ง</span>
                </button>

                <button
                  type="button"
                  onClick={handleClickOutsider}
                  className="w-full py-2.5 px-4 rounded-xl bg-white hover:bg-zinc-100 border border-zinc-300 text-zinc-700 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  ไม่ใช่ แค่หลงเข้ามาดูเฉยๆ
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="p-3.5 rounded-xl bg-red-50 border-2 border-red-200">
                <h2 className="font-display text-base sm:text-lg font-bold text-red-800">
                  {outsiderRoast?.title}
                </h2>
                <p className="text-xs sm:text-sm text-red-700 mt-1 leading-relaxed">
                  “{outsiderRoast?.body}”
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={handleClickOutsider}
                  className="w-full py-2.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-amber-300 font-display font-bold text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  ขอแอบดูหน่อยไม่ได้เหรอ? (กดซ้ำดูสิ)
                </button>

                <button
                  type="button"
                  onClick={handleBackToAsk}
                  className="w-full py-2 px-4 rounded-xl bg-[#FAF8F5] hover:bg-zinc-100 border border-[#E6E1D6] text-zinc-700 text-xs font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>โอ๊ย กดผิดจ้า! จริงๆ เป็นคนในแก๊ง</span>
                </button>
              </div>
            </>
          )}

          {/* Venue Footnote */}
          <p className="text-[11px] text-zinc-400 inline-flex items-center justify-center gap-1 pt-1 border-t border-[#E6E1D6]">
            <MapPin className="w-3 h-3 text-red-500 shrink-0" />
            <span>
              {EVENT_INFO.venue} • เจ้าภาพ {EVENT_INFO.hostLabel}
            </span>
          </p>
        </div>
      </div>
    </div>
  );
}
