import { Instagram, LogOut, MapPin, ShieldCheck } from 'lucide-react';
import { EVENT_INFO } from '../../constants/gameData';
import hostPhoto from '../../../image/p-tor.jpg';

export function Footer({
  syncStatus,
  isAdmin,
  adminEmail,
  isSpinning,
  onAdminSignOut,
}) {
  return (
    <footer className="mt-auto pt-3 border-t border-[#E6E1D6] flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-zinc-600">
      <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
        <div className="inline-flex items-center gap-1.5">
          <MapPin className="w-3.5 h-3.5 text-red-600 shrink-0" />
          <span>
            <strong className="text-zinc-900">สถานที่จัดงาน:</strong>{' '}
            {EVENT_INFO.venue}
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${
            syncStatus === 'cloud'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : syncStatus === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : syncStatus === 'connecting'
                  ? 'bg-zinc-100 border-zinc-200 text-zinc-600'
                  : 'bg-amber-50 border-amber-200 text-amber-800'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              syncStatus === 'cloud'
                ? 'bg-emerald-600'
                : syncStatus === 'error'
                  ? 'bg-red-600'
                  : syncStatus === 'connecting'
                    ? 'bg-zinc-400'
                    : 'bg-amber-500'
            }`}
          />
          {syncStatus === 'cloud'
            ? 'ซิงค์เรียลไทม์ทุกคน'
            : syncStatus === 'error'
              ? 'เชื่อม Supabase ไม่สำเร็จ'
              : syncStatus === 'connecting'
                ? 'กำลังเชื่อมต่อ...'
                : 'โหมดเครื่องนี้'}
        </span>

        {isAdmin && (
          <div className="inline-flex items-center gap-2 pl-3 pr-1.5 py-1 rounded-xl bg-zinc-900 text-amber-300 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span
              className="max-w-[140px] truncate"
              title={adminEmail || 'Admin'}
            >
              Admin
            </span>
            <button
              type="button"
              disabled={isSpinning}
              onClick={onAdminSignOut}
              title="ออกจากระบบ Admin"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 active:translate-y-px text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3 h-3 shrink-0" />
              <span>ออกจากระบบ</span>
            </button>
          </div>
        )}
      </div>

      <a
        href={EVENT_INFO.hostUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-800 font-medium transition-colors"
      >
        <img
          src={hostPhoto}
          alt="รูปเจ้าภาพงาน"
          className="w-8 h-8 rounded-full object-cover object-top border border-zinc-300 shrink-0"
        />
        <span className="inline-flex items-center gap-1.5">
          <span>เจ้าภาพโดย:</span>
          <strong className="text-zinc-900 underline">
            {EVENT_INFO.hostLabel}
          </strong>
          <Instagram className="w-3.5 h-3.5 text-pink-600 shrink-0" />
        </span>
      </a>
    </footer>
  );
}
