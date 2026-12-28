import {
  Lock,
  Palette,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ALL_COLORS } from '../../constants/gameData';

export function Header({
  mode,
  myIdentity,
  isSpinning,
  isUnlocked,
  prizeWinner,
  soundEnabled,
  onOpenIdentityModal,
  onSwitchMode,
  onToggleSound,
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

        {/* Mobile Sound Toggle */}
        <button
          type="button"
          onClick={onToggleSound}
          title="เปิด/ปิดเสียงเอฟเฟกต์"
          className="lg:hidden p-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-zinc-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
        >
          {soundEnabled ? (
            <Volume2 className="w-4 h-4 text-zinc-900" />
          ) : (
            <VolumeX className="w-4 h-4 text-zinc-400" />
          )}
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
        {/* Identity Pill */}
        <button
          type="button"
          disabled={isSpinning}
          onClick={onOpenIdentityModal}
          className="px-3 py-1.5 sm:py-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-xs sm:text-sm font-medium text-zinc-900 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
        >
          <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-600" />
          <span>
            <span className="hidden sm:inline">ตัวตน: </span>
            <strong className="font-display">{myIdentity || 'เลือกชื่อ'}</strong>
          </span>
          <span className="text-[11px] sm:text-xs text-zinc-500 underline">
            เปลี่ยน
          </span>
        </button>

        {/* Mode Switcher */}
        <div className="bg-white border border-[#E6E1D6] p-1 rounded-xl flex items-center gap-1">
          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('color')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'color'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            <Palette className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span>สุ่มสี ({ALL_COLORS.length})</span>
          </button>
          <button
            type="button"
            disabled={isSpinning}
            onClick={() => onSwitchMode('prize')}
            className={`px-2.5 sm:px-3.5 py-1.5 rounded-lg font-display font-semibold text-xs sm:text-sm flex items-center gap-1.5 transition-colors cursor-pointer ${
              mode === 'prize'
                ? 'bg-zinc-900 text-white'
                : 'text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100'
            }`}
          >
            {!isUnlocked && !prizeWinner ? (
              <Lock className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            ) : (
              <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            )}
            <span>รางวัลใหญ่พิเศษ</span>
          </button>
        </div>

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
