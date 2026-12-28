import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Clock, Crown, Lock, Trophy } from 'lucide-react';
import {
  ALL_COLORS,
  EVENT_INFO,
  getAvailableColors,
  PRIZE_SLICE_COLORS,
  SESSION_GATE_PASSED_KEY,
} from './constants/gameData';
import {
  HOST_SONG_A_QUOTES,
  pickNextHostQuote,
} from './constants/hostQuotes';
import { PRIZE_UNLOCK_LABEL } from './constants/roastMessages';
import { TOUR_STORAGE_KEY } from './constants/tourSteps';
import { useSound } from './hooks/useSound';
import { useSyncedWheelState } from './hooks/useSyncedWheelState';
import { usePrizeUnlockTimer } from './hooks/usePrizeUnlockTimer';
import { useAdminAuth } from './hooks/useAdminAuth';
import {
  ApiLoadingOverlay,
  ConfettiOverlay,
  ConfirmModal,
  InitialLoadingScreen,
  OnboardingTour,
  ToastContainer,
} from './components/ui';
import { Footer, Header, RulesTicker } from './components/layout';
import {
  ColorResultsPanel,
  ColorThemeModal,
  PrizeHistoryPanel,
  ResultModal,
  WheelCanvas,
} from './components/wheel';
import { AdminAuthModal, IdentityModal } from './components/auth';
import {
  HostPosterModal,
  HostShowcaseCard,
  HostWelcomeGate,
} from './components/host';

function pad2(num) {
  return String(num).padStart(2, '0');
}

function readInitialGatePassed() {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('admin') === '1') return true;
    return sessionStorage.getItem(SESSION_GATE_PASSED_KEY) === '1';
  } catch {
    return false;
  }
}

export function App() {
  const [mode, setMode] = useState('color'); // 'color' | 'prize'
  const [isGatePassed, setIsGatePassed] = useState(readInitialGatePassed);
  const [isSpinning, setIsSpinning] = useState(false);
  const [isIdentityModalOpen, setIsIdentityModalOpen] = useState(false);
  const [modalResult, setModalResult] = useState(null);
  const [confirmState, setConfirmState] = useState(null);
  const [previewTheme, setPreviewTheme] = useState(null);
  const [authActionLoadingText, setAuthActionLoadingText] = useState('');
  const [toasts, setToasts] = useState([]);
  const [hostQuote, setHostQuote] = useState(HOST_SONG_A_QUOTES[0]);
  const [isHostPosterOpen, setIsHostPosterOpen] = useState(false);
  const [isTourOpen, setIsTourOpen] = useState(false);

  const confettiRef = useRef(null);
  const hostPosterRef = useRef(null);
  const hasAutoPromptedTourRef = useRef(false);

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
    isAdmin,
    adminEmail,
    isAuthLoading,
    isAdminModalOpen,
    closeAdminModal,
    signInAsAdmin,
    signOutAdmin,
  } = useAdminAuth();

  const isGateAllowed = isGatePassed || isAdmin || isAdminModalOpen;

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
  } = useSyncedWheelState({ enabled: isGateAllowed });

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

  const handlePassWelcomeGate = useCallback(() => {
    initAudio();
    playRevSound();
    try {
      sessionStorage.setItem(SESSION_GATE_PASSED_KEY, '1');
    } catch {
      // Ignore storage errors
    }
    setIsGatePassed(true);
  }, [initAudio, playRevSound]);

  const handleWelcomeRejectSound = useCallback(() => {
    initAudio();
    playEliminateSound();
  }, [initAudio, playEliminateSound]);

  const handleSwitchMode = (nextMode) => {
    if (isSpinning) return;
    setMode(nextMode);
  };

  const handleStartTour = useCallback(() => {
    if (isSpinning) return;
    if (mode !== 'color') {
      setMode('color');
    }
    setIsTourOpen(true);
  }, [isSpinning, mode]);

  const handleCompleteTour = useCallback(() => {
    setIsTourOpen(false);
    try {
      localStorage.setItem(TOUR_STORAGE_KEY, '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  // Auto-launch guided tour once for first-time visitors after passing gate & choosing identity
  useEffect(() => {
    if (hasAutoPromptedTourRef.current) return;
    if (
      !isGateAllowed ||
      isInitialLoading ||
      isAuthLoading ||
      !myIdentity ||
      isIdentityModalOpen ||
      isAdminModalOpen ||
      Boolean(modalResult) ||
      isHostPosterOpen
    ) {
      return;
    }
    hasAutoPromptedTourRef.current = true;
    try {
      const done = localStorage.getItem(TOUR_STORAGE_KEY);
      if (!done) {
        const timer = setTimeout(() => {
          setMode('color');
          setIsTourOpen(true);
        }, 350);
        return () => clearTimeout(timer);
      }
    } catch {
      // Ignore
    }
  }, [
    isGateAllowed,
    isInitialLoading,
    isAuthLoading,
    myIdentity,
    isIdentityModalOpen,
    isAdminModalOpen,
    modalResult,
    isHostPosterOpen,
  ]);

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

  if (!isGateAllowed) {
    return (
      <HostWelcomeGate
        onEnterParty={handlePassWelcomeGate}
        onRejectSound={handleWelcomeRejectSound}
      />
    );
  }

  if (isInitialLoading || isAuthLoading) {
    return <InitialLoadingScreen />;
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-zinc-900 flex flex-col">
      <ConfettiOverlay ref={confettiRef} />
      <ApiLoadingOverlay text={apiLoadingText || authActionLoadingText} />
      <ToastContainer toasts={toasts} />

      <div className="max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex-1 flex flex-col gap-3.5">
        <Header
          mode={mode}
          myIdentity={myIdentity}
          isSpinning={isSpinning}
          isUnlocked={isUnlocked}
          prizeWinner={prizeWinner}
          soundEnabled={soundEnabled}
          onOpenIdentityModal={() => setIsIdentityModalOpen(true)}
          onSwitchMode={handleSwitchMode}
          onToggleSound={toggleSound}
          onStartTour={handleStartTour}
        />

        <RulesTicker text={tickerText} />

        {/* Main Content Grid */}
        <main className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
          {/* Left: Wheel */}
          <section
            data-tour="wheel"
            className="lg:col-span-7 bg-white rounded-2xl border border-[#E6E1D6] p-4 sm:p-5 flex flex-col items-center"
          >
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

        <Footer
          syncStatus={syncStatus}
          isAdmin={isAdmin}
          adminEmail={adminEmail}
          onAdminSignOut={handleAdminSignOut}
        />
      </div>

      {/* Modals */}
      <IdentityModal
        isOpen={(!myIdentity || isIdentityModalOpen) && !isAdminModalOpen}
        participants={participants}
        assignments={assignments}
        currentIdentity={myIdentity}
        onSelectIdentity={handleSelectIdentity}
        onClose={myIdentity ? () => setIsIdentityModalOpen(false) : null}
      />

      <ResultModal
        result={modalResult}
        onClose={() => setModalResult(null)}
        onRevealWinner={handleRevealWinner}
      />

      <ConfirmModal
        confirmState={confirmState}
        onConfirm={() => confirmState?.onConfirm?.()}
        onCancel={() => setConfirmState(null)}
      />

      <AdminAuthModal
        isOpen={isAdminModalOpen}
        onClose={closeAdminModal}
        onSignIn={handleAdminSignIn}
      />

      <ColorThemeModal
        personTheme={previewTheme}
        onClose={() => setPreviewTheme(null)}
      />

      <OnboardingTour isOpen={isTourOpen} onComplete={handleCompleteTour} />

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
