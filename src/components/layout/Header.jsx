import {
  Briefcase,
  Gift,
  HelpCircle,
  Lock,
  LogOut,
  Palette,
  ShieldCheck,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ALL_COLORS } from '../../constants/gameData';
import { ALL_CAREERS } from '../../constants/careersData';

export function Header({
  mode,
  myIdentity,
  isSpinning,
  isUnlocked,
  prizeWinner,
  soundEnabled,
  isAdmin,
  onAdminSignOut,
  onOpenIdentityModal,
  onSwitchMode,
  onToggleSound,
  onStartTour,
}) {
  return (
    <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 lg:gap-4 pb-3 border-b border-[#E6E1D6]">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-amber-700">
            ปาร์ตี้จับสลากของขวัญปีใหม่
          </p>
          <h1 className="font-display text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-zinc-900">
            วงล้อสุ่มสี &amp; รางวัลใหญ่พิเศษ
          </h1>
        </div>

        {/* Mobile Quick Actions: Admin Logout + Help + Sound */}
        <div className="lg:hidden flex items-center gap-1.5 shrink-0">
          {isAdmin && (
            <button
              type="button"
              disabled={isSpinning}
              onClick={onAdminSignOut}
              title="ออกจากระบบ Admin"
              aria-label="ออกจากระบบ Admin"
              className="px-2.5 py-2 rounded-xl bg-zinc-900 hover:bg-red-700 text-amber-300 hover:text-white text-xs font-bold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <LogOut className="w-3.5 h-3.5 shrink-0" />
            </button>
          )}
          <button
            type="button"
            disabled={isSpinning}
            onClick={onStartTour}
            title="คู่มือวิธีใช้งาน"
            aria-label="คู่มือวิธีใช้งาน"
            className="p-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50"
          >
            <HelpCircle className="w-4 h-4 text-amber-700" />
          </button>
          <button
            type="button"
            onClick={onToggleSound}
            title="เปิด/ปิดเสียงเอฟเฟกต์"
            aria-label="เปิด/ปิดเสียงเอฟเฟกต์"
            className="p-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-zinc-900" />
            ) : (
              <VolumeX className="w-4 h-4 text-zinc-400" />
            )}
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-between lg:justify-end gap-2">
        {/* Identity Pill */}
        <button
          type="button"
          data-tour="identity"
          disabled={isSpinning}
          onClick={onOpenIdentityModal}
          className="px-3 py-1.5 sm:py-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-xs sm:text-sm font-medium text-zinc-900 flex items-center justify-center sm:justify-start gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-600" />
          <span>
            ตัวตน:{' '}
            <strong className="font-display">{myIdentity || 'เลือกชื่อ'}</strong>
          </span>
          <span className="text-[11px] sm:text-xs text-zinc-500 underline ml-0.5">
            เปลี่ยน
          </span>
        </button>

        {/* 4-Tab Mode Switcher (clean 2x2 grid on mobile, inline pills on sm+) */}
        <div
          data-tour="mode"
          className="w-full sm:w-auto bg-white border border-[#E6E1D6] p-1 rounded-xl grid grid-cols-2 sm:flex items-center gap-1"
        >
          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('color')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'color'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span>สุ่มสี ({ALL_COLORS.length})</span>
          </button>

          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('career')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'career'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span>สุ่มอาชีพ ({ALL_CAREERS.length})</span>
          </button>

          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('gift')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'gift'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span>จับของขวัญ</span>
          </button>

          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('prize')}
            className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap ${
              mode === 'prize'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            {!isUnlocked && !prizeWinner ? (
              <Lock className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Trophy className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">รางวัลใหญ่พิเศษ</span>
          </button>
        </div>

        {/* Desktop Admin Logout Pill */}
        {isAdmin && (
          <div className="hidden lg:inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-xl bg-zinc-900 text-amber-300 text-xs font-bold shrink-0">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
            <span>Admin</span>
            <button
              type="button"
              disabled={isSpinning}
              onClick={onAdminSignOut}
              title="ออกจากระบบ Admin"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3 h-3 shrink-0" />
              <span>ออก</span>
            </button>
          </div>
        )}

        {/* Desktop Help Tour Button */}
        <button
          type="button"
          disabled={isSpinning}
          onClick={onStartTour}
          title="ดูคู่มือวิธีใช้งาน"
          className="hidden lg:flex px-3 py-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
        >
          <HelpCircle className="w-4 h-4 text-amber-700" />
          <span>วิธีใช้งาน</span>
        </button>

        {/* Desktop Sound Toggle */}
        <button
          type="button"
          onClick={onToggleSound}
          title="เปิด/ปิดเสียงเอฟเฟกต์"
          className="hidden lg:flex p-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 items-center gap-1.5 text-sm font-medium transition-colors cursor-pointer"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-zinc-900" />
          ) : (
            <VolumeX className="w-4 h-4 text-zinc-400" />
          )}
          <span>{soundEnabled ? 'เปิดเสียง' : 'ปิดเสียง'}</span>
        </button>
      </div>
    </header>
  );
}
