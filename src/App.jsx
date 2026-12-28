import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Clock,
  Crown,
  Info,
  Instagram,
  Lock,
  LogOut,
  MapPin,
  Palette,
  ShieldCheck,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ALL_COLORS,
  EVENT_INFO,
  getAvailableColors,
  PRIZE_SLICE_COLORS,
} from './constants/gameData';
import {
  HOST_SONG_A_QUOTES,
  pickNextHostQuote,
} from './constants/hostQuotes';
import { PRIZE_UNLOCK_LABEL } from './constants/roastMessages';
import { useSound } from './hooks/useSound';
import { useSyncedWheelState } from './hooks/useSyncedWheelState';
import { usePrizeUnlockTimer } from './hooks/usePrizeUnlockTimer';
import { useAdminAuth } from './hooks/useAdminAuth';
import { ConfettiOverlay } from './components/ConfettiOverlay';
import { WheelCanvas } from './components/WheelCanvas';
import { ColorResultsPanel } from './components/ColorResultsPanel';
import { PrizeHistoryPanel } from './components/PrizeHistoryPanel';
import { IdentityModal } from './components/IdentityModal';
import { ResultModal } from './components/ResultModal';
import { ConfirmModal } from './components/ConfirmModal';
import { AdminAuthModal } from './components/AdminAuthModal';
import { ColorThemeModal } from './components/ColorThemeModal';
import {
  ApiLoadingOverlay,
  InitialLoadingScreen,
} from './components/LoadingOverlay';
import { HostShowcaseCard } from './components/HostShowcaseCard';
import { HostPosterModal } from './components/HostPosterModal';
import hostPhoto from '../image/p-tor.jpg';

function pad2(num) {
  return String(num).padStart(2, '0');
}

export function App() {
  const [mode, setMode] = useState('color'); // 'color' | 'prize'
  const [isSpinning, setIsSpinning] = useState(false);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [modalResult, setModalResult] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [previewTheme, setPreviewTheme] = useState(null);
  const [authActionLoadingText, setAuthActionLoadingText] = useState('');
  const [toasts, setToasts] = useState([]);
  const [hostQuote, setHostQuote] = useState(HOST_SONG_A_QUOTES[0]);
  const [isHostPosterOpen, setIsHostPosterOpen] = useState(false);

  const confettiRef = useRef(null);
  const hostPosterRef = useRef(null);
  const {
    soundEnabled,
    toggleSound,
    initAudio,
    playTickSound,
    playWinSound,
    playEliminateSound,
    playRevSound,
  } = useSound();

  const {
    participants,
    assignments,
    prizeEliminated,
    prizeWinner,
    hostRevCount,
    syncStatus,
    isInitialLoading,
    apiLoadingText,
    myIdentity,
    setMyIdentity,
    addParticipant,
    removeParticipant,
    commitColorAssignment,
    eliminatePrizeParticipant,
    incrementHostRev,
    canPersonSpinColor,
    canSpinPrize,
  } = useSyncedWheelState();

  const {
    isAdmin,
    adminEmail,
    isAuthLoading,
    isAdminModalOpen,
    closeAdminModal,
    signInAsAdmin,
    signOutAdmin,
  } = useAdminAuth();

  const { isUnlocked, isTimeReached, isTestUnlocked, remaining } =
    usePrizeUnlockTimer();

  const showToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random()}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }, []);

  const segments = useMemo(() => {
    if (mode === 'color') {
      const available = getAvailableColors(assignments);
      return available.map((c) => ({
        label: c.name,
        hex: c.hex,
        text: c.text,
        data: c,
      }));
    }

    const eliminatedNames = new Set(prizeEliminated.map((e) => e.name));
    const survivors = participants.filter((name) => !eliminatedNames.has(name));
    return survivors.map((name) => {
      const origIdx = participants.indexOf(name);
      const colorStyle =
        PRIZE_SLICE_COLORS[origIdx % PRIZE_SLICE_COLORS.length];
      return {
        label: name,
        hex: colorStyle.hex,
        text: colorStyle.text,
        data: name,
      };
    });
  }, [mode, assignments, participants, prizeEliminated]);

  const myAssignedColor = myIdentity ? assignments[myIdentity] : null;
  const canSpin = useMemo(() => {
    if (isSpinning) return false;
    if (mode === 'color') {
      return segments.length > 0 && Boolean(myIdentity) && !myAssignedColor;
    }
    return isUnlocked && !prizeWinner && segments.length >= 2;
  }, [
    isSpinning,
    mode,
    segments.length,
    myIdentity,
    myAssignedColor,
    isUnlocked,
    prizeWinner,
  ]);

  const spinButtonLabel = useMemo(() => {
    if (isSpinning) {
      return mode === 'color'
        ? 'กำลังหมุนวงล้อ...'
        : 'กำลังหมุนคัดออก... ลุ้นระทึก!';
    }
    if (mode === 'color') {
      if (!myIdentity) return 'กรุณาเลือกชื่อของคุณก่อน';
      if (myAssignedColor) {
        return `${myIdentity} หมุนรับ${myAssignedColor.name}แล้ว`;
      }
      return `หมุนสุ่มสีให้ "${myIdentity}"`;
    }
    if (prizeWinner) {
      return `ผู้โชคดีรางวัลใหญ่พิเศษคือ "${prizeWinner.name}"`;
    }
    if (!isUnlocked) {
      return `เปิดหมุน ${PRIZE_UNLOCK_LABEL}`;
    }
    if (segments.length < 2) {
      return 'ต้องมีผู้ร่วมสนุกอย่างน้อย 2 คน';
    }
    if (segments.length === 2) {
      return 'หมุนรอบชิง! คัดออกคนสุดท้าย';
    }
    return `หมุนคัดออกคนที่ ${prizeEliminated.length + 1}`;
  }, [
    isSpinning,
    mode,
    myIdentity,
    myAssignedColor,
    prizeWinner,
    isUnlocked,
    segments.length,
    prizeEliminated.length,
  ]);

  const handleSpinStart = useCallback(() => {
    if (mode === 'color') {
      if (!myIdentity) {
        setIsIdentityModalOpen(true);
        return false;
      }
      if (!canPersonSpinColor(myIdentity)) {
        showToast(`${myIdentity} หมุนรับสีไปแล้ว หรือไม่พบรายชื่อในระบบ`, 'error');
        return false;
      }
    } else {
      if (!isUnlocked) {
        showToast(`รางวัลใหญ่พิเศษเปิดหมุนวันที่ ${PRIZE_UNLOCK_LABEL}`, 'error');
        return false;
      }
      if (!canSpinPrize()) {
        showToast('การคัดออกรางวัลใหญ่พิเศษจบลงแล้ว', 'info');
        return false;
      }
    }
    initAudio();
    setIsSpinning(true);
    return true;
  }, [
    mode,
    myIdentity,
    canPersonSpinColor,
    isUnlocked,
    canSpinPrize,
    showToast,
    initAudio,
  ]);

  const handleSpinComplete = useCallback(
    async (winningSegment) => {
      setIsSpinning(false);
      if (!winningSegment) return;

      if (mode === 'color') {
        const result = await commitColorAssignment(
          myIdentity,
          winningSegment.data
        );
        if (!result.ok) {
          showToast(
            result.reason === 'already_spun'
              ? `${myIdentity} มีผลสุ่มอยู่แล้ว`
              : result.reason === 'network_error'
                ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
                : 'ไม่พบรายชื่อของคุณในระบบ',
            'error'
          );
          return;
        }
        playWinSound();
        confettiRef.current?.launch();
        setModalResult({
          type: 'color',
          person: myIdentity,
          color: result.assignedColor,
        });
      } else {
        const result = await eliminatePrizeParticipant(winningSegment.data);
        if (!result.ok) {
          showToast(
            result.reason === 'network_error'
              ? 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
              : 'รายชื่อนี้ถูกคัดออกไปแล้ว หรือเกมจบลงแล้ว',
            'info'
          );
          return;
        }
        playEliminateSound();
        setModalResult({
          type: 'eliminated',
          person: result.entry.name,
          round: result.entry.round,
          roastBadge: result.entry.roastBadge,
          roastTitle: result.entry.roastTitle,
          roastBody: result.entry.roastBody,
          survivorsLeft: result.survivorsLeft,
          pendingFinalWinner: result.finalWinner,
        });
      }
    },
    [
      mode,
      myIdentity,
      commitColorAssignment,
      eliminatePrizeParticipant,
      playWinSound,
      playEliminateSound,
      showToast,
    ]
  );

  const handleRevealWinner = useCallback(
    (winner) => {
      if (!winner) return;
      playWinSound();
      confettiRef.current?.launch();
      setModalResult({
        type: 'prize_winner',
        person: winner.name,
      });
    },
    [playWinSound]
  );

  const handleRevHost = useCallback(() => {
    initAudio();
    playRevSound();
    incrementHostRev();
    setHostQuote((prev) => pickNextHostQuote(prev));
  }, [initAudio, playRevSound, incrementHostRev]);

  const handleNextHostQuote = useCallback(() => {
    setHostQuote((prev) => pickNextHostQuote(prev));
  }, []);

  const handleOpenHostPoster = useCallback(() => {
    setIsHostPosterOpen(true);
    hostPosterRef.current?.playFromHook();
  }, []);

  const handleSwitchMode = (nextMode) => {
    if (isSpinning) return;
    setMode(nextMode);
  };

  const handleSelectIdentity = (name) => {
    setMyIdentity(name);
    setIsIdentityModalOpen(false);
    showToast(`เลือกตัวตนเป็น "${name}" ในแท็บนี้แล้ว`, 'info');
  };

  const handleAdminSignIn = useCallback(
    async (email, password) => {
      const res = await signInAsAdmin(email, password);
      if (res.ok) {
        showToast('เข้าสู่ระบบสิทธิ์ Admin เรียบร้อยแล้ว', 'success');
      }
      return res;
    },
    [signInAsAdmin, showToast]
  );

  const handleAdminSignOut = useCallback(async () => {
    setAuthActionLoadingText('กำลังออกจากระบบ Admin...');
    try {
      await signOutAdmin();
      showToast('ออกจากระบบ Admin แล้ว', 'info');
    } finally {
      setAuthActionLoadingText('');
    }
  }, [signOutAdmin, showToast]);

  const handleRequestAddParticipant = (name, onAfterAdd) => {
    if (!isAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่สามารถเพิ่มรายชื่อได้', 'error');
      return;
    }
    setConfirmState({
      title: 'ยืนยันการเพิ่มรายชื่อ',
      message: `คุณต้องการเพิ่ม "${name}" เข้ารายชื่อผู้ร่วมสนุกใช่หรือไม่?`,
      confirmLabel: 'เพิ่มรายชื่อ',
      variant: 'primary',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await addParticipant(name);
        if (res.ok) {
          onAfterAdd?.();
          showToast(`เพิ่ม "${res.name}" เข้ารายชื่อแล้ว`, 'success');
        } else if (res.reason === 'duplicate') {
          showToast(`มีชื่อ "${name}" อยู่ในรายชื่อแล้ว`, 'error');
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบผ่าน ?admin=1)', 'error');
        } else if (res.reason === 'network_error') {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const handleRequestDeleteParticipant = (name) => {
    if (!isAdmin) {
      showToast('เฉพาะ Admin เท่านั้นที่สามารถลบรายชื่อได้', 'error');
      return;
    }
    if (participants.length <= 2) {
      showToast('ต้องมีรายชื่อผู้ร่วมสนุกอย่างน้อย 2 คน', 'error');
      return;
    }
    const hasAssigned = Boolean(assignments[name]);
    setConfirmState({
      title: 'ยืนยันการลบรายชื่อ',
      message: hasAssigned
        ? `คุณต้องการลบ "${name}" ออกจากรายชื่อใช่หรือไม่? (สีและผลคัดออกของ ${name} จะถูกล้างออกด้วย)`
        : `คุณต้องการลบ "${name}" ออกจากรายชื่อใช่หรือไม่?`,
      confirmLabel: 'ลบรายชื่อ',
      variant: 'danger',
      onConfirm: async () => {
        setConfirmState(null);
        const res = await removeParticipant(name);
        if (res.ok) {
          showToast(`ลบ "${name}" ออกจากรายชื่อแล้ว`, 'info');
        } else if (res.reason === 'unauthorized') {
          showToast('ไม่มีสิทธิ์ Admin (กรุณาเข้าสู่ระบบผ่าน ?admin=1)', 'error');
        } else if (res.reason === 'min_participants') {
          showToast('ต้องมีรายชื่อผู้ร่วมสนุกอย่างน้อย 2 คน', 'error');
        } else if (res.reason === 'network_error') {
          showToast('เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ กรุณาลองใหม่', 'error');
        }
      },
    });
  };

  const tickerText = `งบของขวัญ 150 บาท/ท่าน • รางวัลใหญ่พิเศษ เปิดหมุนคัดออก ${PRIZE_UNLOCK_LABEL} (คนสุดท้ายรับรางวัล!) • การสุ่มสีหมุนได้ท่านละ 1 ครั้ง • ขอความร่วมมืองดอาหาร ขนม และเครื่องดื่ม (สิ่งของอื่นๆ เลือกได้ตามอิสระ) • ต้องการเพิ่ม/ลบ/แก้ไขรายชื่อ ติดต่อ Admin แพรว • สถานที่จัดงาน: ${EVENT_INFO.venue}`;

  if (isInitialLoading || isAuthLoading) {
    return <InitialLoadingScreen />;
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col">
      <ConfettiOverlay ref={confettiRef} />
      <ApiLoadingOverlay text={apiLoadingText || authActionLoadingText} />

      {/* Toast Container */}
      <div className="fixed bottom-5 right-5 z-[65] flex flex-col gap-2 pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`px-4 py-3 rounded-xl border text-sm font-medium ${
              t.type === 'success'
                ? 'bg-emerald-900 text-white border-emerald-950'
                : t.type === 'error'
                  ? 'bg-red-700 text-white border-red-900'
                  : 'bg-zinc-900 text-white border-zinc-950'
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>

      {/* Main Layout */}
      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex-1 flex flex-col gap-3.5">
        {/* Header */}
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
              onClick={toggleSound}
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
              onClick={() => setIsIdentityModalOpen(true)}
              className="px-3 py-1.5 sm:py-2 rounded-xl bg-white border border-[#E6E1D6] hover:border-zinc-900 text-xs sm:text-sm font-medium text-zinc-900 flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <User className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-zinc-600" />
              <span>
                <span className="hidden sm:inline">ตัวตน: </span>
                <strong className="font-display">
                  {myIdentity || 'เลือกชื่อ'}
                </strong>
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
                onClick={() => handleSwitchMode('color')}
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
                onClick={() => handleSwitchMode('prize')}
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
              onClick={toggleSound}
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

        {/* Rules Ticker Banner */}
        <section className="rounded-xl bg-black text-white border border-zinc-800 overflow-hidden flex items-center">
          <div className="bg-zinc-900 border-r border-zinc-800 px-2.5 sm:px-3.5 py-2 flex items-center gap-1.5 text-xs font-semibold text-amber-400 shrink-0 z-10">
            <Info className="w-3.5 h-3.5" />
            <span>
              กติกา<span className="hidden sm:inline">การร่วมสนุก</span>
            </span>
          </div>
          <div className="flex-1 overflow-hidden py-2">
            <div className="animate-marquee text-xs sm:text-sm font-medium text-white whitespace-nowrap">
              <span className="px-4">{tickerText}</span>
              <span className="px-4" aria-hidden="true">
                {tickerText}
              </span>
            </div>
          </div>
        </section>

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* Left: Wheel */}
          <section className="lg:col-span-7 bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col items-center">
            {/* Turn / Mode Status */}
            <div className="w-full flex flex-col items-center text-center mb-2">
              {mode === 'color' ? (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-[#FAF8F5] border border-[#E6E1D6]">
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      {myIdentity
                        ? `ชื่อของคุณ: ${myIdentity}`
                        : 'ยังไม่ได้เลือกชื่อ'}
                    </span>
                    {myAssignedColor && (
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewTheme({
                            name: myIdentity,
                            color: myAssignedColor,
                            isMe: true,
                          })
                        }
                        title="กดเพื่อดูธีมสีของคุณ"
                        className="px-2 py-0.5 rounded-md text-xs font-bold border border-black/15 cursor-pointer hover:opacity-90 transition-opacity"
                        style={{
                          backgroundColor: myAssignedColor.hex,
                          color: myAssignedColor.text,
                        }}
                      >
                        ได้{myAssignedColor.name}แล้ว
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    เหลือสีในวงล้อ {segments.length} จาก {ALL_COLORS.length} สี
                  </p>
                </>
              ) : prizeWinner ? (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-100 border border-amber-300">
                    <Crown className="w-4 h-4 text-amber-800" />
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      ผู้โชคดีรางวัลใหญ่พิเศษ: {prizeWinner.name}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    จบการคัดออกแล้ว • ล็อกผลถาวร
                  </p>
                </>
              ) : !isUnlocked ? (
                <div className="w-full max-w-md px-4 py-2.5 rounded-xl bg-zinc-900 text-white flex flex-col sm:flex-row items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-semibold">
                    <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>เปิดหมุน {PRIZE_UNLOCK_LABEL}</span>
                  </div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-zinc-800 border border-zinc-700 text-amber-300 text-xs font-bold tabular-nums shrink-0">
                    <Clock className="w-3.5 h-3.5" />
                    <span>
                      อีก {remaining.days} วัน {pad2(remaining.hours)}:
                      {pad2(remaining.minutes)}:{pad2(remaining.seconds)}
                    </span>
                  </div>
                </div>
              ) : (
                <>
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-amber-50 border border-amber-200">
                    <Trophy className="w-4 h-4 text-amber-700" />
                    <span className="font-display text-base sm:text-lg font-bold text-zinc-900">
                      คัดออกทีละคน • คนสุดท้ายรับรางวัลใหญ่พิเศษ
                    </span>
                    {isTestUnlocked && !isTimeReached && (
                      <span className="px-2 py-0.5 rounded bg-zinc-900 text-amber-300 text-[10px] font-bold">
                        โหมดทดสอบ
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-zinc-500 mt-1">
                    วงล้อชี้ชื่อใคร = ตกรอบ! • เหลือผู้รอดชีวิต {segments.length}{' '}
                    คน
                  </p>
                </>
              )}
            </div>

            <WheelCanvas
              key={mode}
              segments={segments}
              canSpin={canSpin}
              isSpinning={isSpinning}
              onSpinStart={handleSpinStart}
              onTick={playTickSound}
              onSpinComplete={handleSpinComplete}
              buttonLabel={spinButtonLabel}
            />
          </section>

          {/* Right: Results / Elimination Board + Host Showcase */}
          <aside className="lg:col-span-5 flex flex-col gap-4">
            {mode === 'color' ? (
              <>
                <ColorResultsPanel
                  participants={participants}
                  assignments={assignments}
                  myIdentity={myIdentity}
                  isSpinning={isSpinning}
                  isAdmin={isAdmin}
                  onRequestAdd={handleRequestAddParticipant}
                  onRequestDelete={handleRequestDeleteParticipant}
                  onPreviewTheme={setPreviewTheme}
                  onToast={showToast}
                />
                <HostShowcaseCard
                  quote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                />
              </>
            ) : (
              <>
                <PrizeHistoryPanel
                  participants={participants}
                  prizeEliminated={prizeEliminated}
                  prizeWinner={prizeWinner}
                  isUnlocked={isUnlocked}
                  hostQuote={hostQuote}
                  hostRevCount={hostRevCount}
                  onRevHost={handleRevHost}
                  onNextQuote={handleNextHostQuote}
                  onOpenPoster={handleOpenHostPoster}
                />
                {prizeEliminated.length > 0 && (
                  <HostShowcaseCard
                    quote={hostQuote}
                    hostRevCount={hostRevCount}
                    onRevHost={handleRevHost}
                    onNextQuote={handleNextHostQuote}
                    onOpenPoster={handleOpenHostPoster}
                  />
                )}
              </>
            )}
          </aside>
        </main>

        {/* Event Venue, Live Sync Badge & Host Footer */}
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
              <div className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-0.5 rounded-full bg-zinc-900 text-amber-300 text-[11px] font-semibold">
                <ShieldCheck className="w-3 h-3 shrink-0" />
                <span className="max-w-[140px] truncate" title={adminEmail || 'Admin'}>
                  Admin
                </span>
                <button
                  type="button"
                  onClick={handleAdminSignOut}
                  title="ออกจากระบบ Admin"
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white text-[10px] font-medium transition-colors cursor-pointer"
                >
                  <LogOut className="w-2.5 h-2.5" />
                  <span>ออก</span>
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
      </div>

      {/* Identity Selection Modal */}
      <IdentityModal
        isOpen={(!myIdentity || isIdentityModalOpen) && !isAdminModalOpen}
        participants={participants}
        assignments={assignments}
        currentIdentity={myIdentity}
        onSelectIdentity={handleSelectIdentity}
        onClose={myIdentity ? () => setIsIdentityModalOpen(false) : null}
      />

      {/* Spin Result Modal */}
      <ResultModal
        result={modalResult}
        onClose={() => setModalResult(null)}
        onRevealWinner={handleRevealWinner}
      />

      {/* Confirm Modal for Create / Delete */}
      <ConfirmModal
        confirmState={confirmState}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

      {/* Hidden Admin Login Modal (opened ONLY via ?admin=1) */}
      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={closeAdminModal}
        onSignIn={handleAdminSignIn}
      />

      {/* Tap-to-View Color Theme Modal */}
      <ColorThemeModal
        personTheme={previewTheme}
        onClose={() => setPreviewTheme(null)}
      />

      {/* Pre-cued Host Poster Modal + Instant YouTube Player (01:08) */}
      <HostPosterModal
        ref={hostPosterRef}
        isOpen={isHostPosterOpen}
        onClose={() => setIsHostPosterOpen(false)}
        quote={hostQuote}
        hostRevCount={hostRevCount}
        onRevHost={handleRevHost}
        soundEnabled={soundEnabled}
      />
    </div>
  );
}

export default App;
